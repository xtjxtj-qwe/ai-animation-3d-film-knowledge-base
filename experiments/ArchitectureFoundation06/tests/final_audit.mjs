// ARCH-18 最终交叉审计：模型哈希、浏览器 vs Node、视频 SHA、清单、文档与日志一致性。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const read = f => JSON.parse(fs.readFileSync(path.join(EXP, f), 'utf8'));
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const { build } = require(path.join(EXP, 'src/core/model18.js'));
const results = [];
const logLines = [];
const check = (id, desc, ok, detail = '') => {
  results.push({ id, desc, ok: !!ok, detail });
  const line = `${ok ? 'PASS' : 'FAIL'} ${id} ${desc}${detail ? ' — ' + detail : ''}`;
  logLines.push(line);
  console.log(line);
};

/* 1. 当前 Node 模型哈希 vs 哈希测试记录 */
const hashRes = read('validation/hash_test_results.json');
const scenarios = hashRes.scenarios || {};
const keys = Object.keys(scenarios);
for (const key of keys) {
  const m = build({ scenario: key });
  check(`AUD-H-${key}`, `场景 ${key} 当前模型哈希与 hash_test_results 一致`,
    m.hash === scenarios[key].hash && m.hashFull === scenarios[key].hashFull,
    `hash=${m.hash}/${scenarios[key].hash} full=${m.hashFull}/${scenarios[key].hashFull}`);
  check(`AUD-C-${key}`, `场景 ${key} 构件数/关系数与记录一致`,
    m.components.length === scenarios[key].components && m.relations.length === scenarios[key].relations,
    `${m.components.length}/${scenarios[key].components} comps, ${m.relations.length}/${scenarios[key].relations} rels`);
}

/* 2. 各验证脚本汇总 */
const model = read('validation/model_structure_checks.json');
const modelOk = model.all_scenarios_ok === true && keys.length === 10 &&
  keys.every(k => model.scenario_matrix[k] && model.scenario_matrix[k].ok);
check('AUD-01', '模型结构检查 10 场景全部通过且覆盖全部分组', modelOk,
  `scenarios=${keys.length} groups=${Object.keys(model.by_group || {}).join(',')}`);
const node = read('validation/node_test_results.json');
check('AUD-02', 'Node 测试全部通过', node.summary.ok && node.summary.passed === node.summary.total,
  `${node.summary.passed}/${node.summary.total}`);
const neg = read('validation/negative_test_results.json');
check('AUD-03', '负向测试全部通过', neg.summary.ok && neg.summary.passed === neg.summary.total,
  `${neg.summary.passed}/${neg.summary.total}`);
const hashSum = hashRes.summary;
check('AUD-04', '哈希测试全部通过', hashSum.ok && hashSum.passed === hashSum.total,
  `${hashSum.passed}/${hashSum.total}`);
const browser = read('validation/browser_qa_report.json');
check('AUD-05', '浏览器 QA 全部通过且无页面错误',
  browser.summary.ok && (browser.page_errors || []).length === 0,
  `${browser.summary.passed}/${browser.summary.total} page_errors=${(browser.page_errors || []).length}`);
const cmp = browser.hash_compare || {};
const cmpOk = keys.length === 10 && keys.every(k => cmp[k] && cmp[k].match &&
  cmp[k].browser === scenarios[k].hash && cmp[k].node === scenarios[k].hash);
check('AUD-06', '浏览器与 Node 十场景哈希全部一致', cmpOk,
  `${keys.filter(k => cmp[k] && cmp[k].match).length}/10`);

/* 3. 截图 */
const shots = read('validation/scene_screenshots.json');
const missingShots = shots.shots.filter(s => !s.ok || !fs.existsSync(path.join(EXP, s.file))).map(s => s.file);
check('AUD-07', '截图 8 视图 + 12 关键帧全部存在且有效',
  shots.shots.length === 20 && missingShots.length === 0,
  `shots=${shots.shots.length} missing=${missingShots.length}`);

/* 4. 视频 SHA 与检查 */
const video = read('validation/video_render_report.json');
const videoPath = path.join(EXP, video.file);
const actualSha = fs.existsSync(videoPath) ? sha(videoPath) : null;
check('AUD-08', '视频文件存在、SHA256 与报告一致且检查全部通过',
  video.ok === true && actualSha === video.sha256 && video.video.nb_frames === 360 &&
  video.video.width === 1280 && video.video.height === 720 &&
  (video.checks || []).every(c => c.ok),
  `sha=${actualSha} frames=${video.video.nb_frames}`);

/* 5. 清单哈希 */
const manifest = read('validation/render_manifest.json');
const stale = manifest.key_files.filter(f => {
  const p = path.join(EXP, f.path);
  return !fs.existsSync(p) || sha(p) !== f.sha256;
}).map(f => f.path);
check('AUD-09', '渲染清单关键文件哈希与实际文件一致',
  stale.length === 0 && (manifest.missing_required || []).length === 0,
  `files=${manifest.key_files.length} stale=${stale.length} missing=${(manifest.missing_required || []).length}`);

/* 6. 文档一致性 */
const docPath = path.join(EXP, 'validation', 'document_consistency_report.json');
const doc = fs.existsSync(docPath) ? read('validation/document_consistency_report.json') : null;
check('AUD-10', '文档一致性检查存在且全部通过',
  !!doc && doc.ok === true && doc.passed === doc.total,
  doc ? `${doc.passed}/${doc.total}` : 'missing document_consistency_report.json');

/* 7. 日志 */
const requiredLogs = [
  'model_checks.log', 'negative_tests.log', 'hash_tests.log', 'node_tests.log',
  'browser_qa.log', 'capture_scene.log', 'video_check.log', 'document_consistency.log',
  'progress_tests.log'
];
const missingLogs = requiredLogs.filter(f => !fs.existsSync(path.join(EXP, 'logs', f)));
check('AUD-11', '各验证脚本真实执行日志全部存在', missingLogs.length === 0,
  missingLogs.length ? 'missing=' + missingLogs.join(',') : `${requiredLogs.length} logs`);

/* 8. 真实性/状态边界 */
const P = require(path.join(EXP, 'config/basement.js'));
const statusOk = P.meta.status === '开发完成 / 待独立审核' &&
  P.meta.grading_ceiling === 'STRUCTURE_VALIDATED' && P.meta.schema === 'arch18-full-v1';
check('AUD-12', '阶段状态为“开发完成 / 待独立审核”且真实性未越级', statusOk,
  `status=${P.meta.status} grading=${P.meta.grading_ceiling} schema=${P.meta.schema}`);

/* 9. ARCH-18-FIX-01：阶段内进度测试与真实构件逐帧证据 */
const progressPath = path.join(EXP, 'validation', 'progress_state_tests.json');
const progress = fs.existsSync(progressPath) ? read('validation/progress_state_tests.json') : null;
check('AUD-13', '阶段内进度采样测试全部通过',
  !!progress && progress.summary.ok === true && progress.summary.passed === progress.summary.total,
  progress ? `${progress.summary.passed}/${progress.summary.total}` : 'missing progress_state_tests.json');
const evidencePath = path.join(EXP, 'validation', 'component_progress_evidence.json');
const evidence = fs.existsSync(evidencePath) ? read('validation/component_progress_evidence.json') : null;
check('AUD-14', '逐帧证据由构件状态驱动、无相机动画伪装且覆盖 360 帧',
  !!evidence && evidence.frames === 360 && evidence.camera_motion_used === false &&
  evidence.component_state_changes >= 358,
  evidence ? `frames=${evidence.frames} camera_motion_used=${evidence.camera_motion_used} changes=${evidence.component_state_changes}` : 'missing component_progress_evidence.json');
const classOk = model.classification && model.classification.failed === 0 &&
  model.classification.not_applicable > 0 &&
  Object.values(model.scenario_matrix || {}).every(x =>
    typeof x.applicable === 'number' && typeof x.passed === 'number' &&
    typeof x.not_applicable === 'number' && typeof x.failed === 'number' &&
    x.passed === x.applicable && x.failed === 0);
check('AUD-15', '三分类检查按场景报告 PASS/FAIL/NOT_APPLICABLE，且不适用项不计入通过',
  classOk, model.classification
    ? `PASS=${model.classification.passed} FAIL=${model.classification.failed} NA=${model.classification.not_applicable}`
    : 'missing classification');

/* 10. ARCH-18-FIX-02：节点特写字幕与阶段语义一致性（只校验讲解语义，不改模型/测试标准） */
const meta = read('src/remotion/lesson_meta.json');
const platesReportPath = path.join(EXP, 'renders', 'plates', 'plate_report.json');
const platesReport = fs.existsSync(platesReportPath)
  ? JSON.parse(fs.readFileSync(platesReportPath, 'utf8')) : null;
const subOf = prefix => {
  const f = (meta.framesData || []).find(x => String(x.subtitle || '').startsWith(prefix));
  return f ? String(f.subtitle) : '';
};
const sWall = subOf('墙底节点'), sJoint = subOf('后浇带节点'), sPipe = subOf('穿墙管道');
const nodeSubtitleOk =
  /已完成结构/.test(sWall) && /S07/.test(sWall) && /阴阳角附加层/.test(sWall) && !/止水钢板随进度出现/.test(sWall) &&
  /已完成结构/.test(sJoint) && /不模拟后期浇筑工艺/.test(sJoint) &&
  /已安装完成/.test(sPipe) && /S07/.test(sPipe) && /管根/.test(sPipe);
const chF = (meta.chapters || []).find(c => c.id === 'CH-F');
const chapterOk = !!chF && chF.start === 330 && chF.end === 360 && /防水节点特写/.test(chF.label);
const plateSemanticsOk = !!platesReport && platesReport.subtitle_revision === 'ARCH-18-FIX-02' &&
  platesReport.node_subtitle_semantics && platesReport.node_subtitle_semantics.NODE_WALL_SLAB &&
  platesReport.node_subtitle_semantics.NODE_JOINT && platesReport.node_subtitle_semantics.NODE_PIPE;
check('AUD-16', '节点特写字幕区分已完成结构与 S07 后续防水处理，后浇带不暗示完整浇筑工艺，章节与画面一致',
  nodeSubtitleOk && chapterOk && plateSemanticsOk,
  `wall=${!!sWall} joint=${!!sJoint} pipe=${!!sPipe} CH-F=${chF ? chF.start + '-' + chF.end : 'missing'} semantics=${plateSemanticsOk}`);

const ok = results.every(r => r.ok);
const finishedAt = new Date().toISOString();
const out = {
  generated_by: 'tests/final_audit.mjs', generated_at: finishedAt,
  stage: 'ARCH-18', ok, total: results.length,
  passed: results.filter(r => r.ok).length, results
};
fs.writeFileSync(path.join(EXP, 'validation', 'final_audit.json'), JSON.stringify(out, null, 2) + '\n');
const summaryLine = `FINAL AUDIT ${out.passed}/${out.total} ok=${ok}`;
fs.appendFileSync(path.join(EXP, 'logs', 'final_run_ARCH18.log'),
  `[${finishedAt}] FINAL AUDIT ${out.passed}/${out.total} ok=${ok}\n`);
// 完整逐项输出与汇总行使用同一完成时间戳，追加写入 logs/final_audit.log，保留历史运行记录。
fs.appendFileSync(path.join(EXP, 'logs', 'final_audit.log'),
  `\n[${finishedAt}] ===== FINAL AUDIT FULL OUTPUT (${results.length} checks) =====\n` +
  `${logLines.join('\n')}\n${summaryLine}\n`);
console.log(summaryLine);
process.exit(ok ? 0 : 1);
