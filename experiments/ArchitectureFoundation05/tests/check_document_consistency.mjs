// ARCH-17-FIX-01 轻量文档一致性检查。
// 唯一参数源：config/foundation.js（不修改）。检查土层标高、桩距 3d 适用范围、
// ARCH-18/19 状态、ARCH-01~16 保护、GAP 与真实性等级。
// 产出 validation/document_consistency_report.json；真实执行日志另存 logs/document_consistency.log。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const REPO = path.resolve(EXP, '..', '..');
const BASELINE = '6ad12469b32d41e232a84ddeedd12927d3ed9de4';

const readExp = f => fs.readFileSync(path.join(EXP, f), 'utf8');
const readRepo = f => fs.readFileSync(path.join(REPO, f), 'utf8');
const existsExp = f => fs.existsSync(path.join(EXP, f));

const results = [];
const check = (id, desc, ok, detail = '') => {
  results.push({ id, desc, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${desc}${detail ? ' — ' + detail : ''}`);
};

/* ---------- 唯一参数源 ---------- */
const P = require(path.join(EXP, 'config/foundation.js'));
const layers = (P.soil && P.soil.layers) || [];
const pair = l => `${l.top}~${l.bottom}`;
const AUTH = [
  { key: 'fill', top: 0, bottom: -800 },
  { key: 'bearing_clay', top: -800, bottom: -3200 },
  { key: 'soft_clay', top: -3200, bottom: -7000 },
  { key: 'bearing_sand', top: -7000, bottom: -13500 },
  { key: 'weathered_rock', top: -13500, bottom: -22000 }
];

/* DC01：五层土边界与唯一参数源一致（同时校验参数源本身正确） */
const actualPairs = layers.map(pair).join(' | ');
const expectedPairs = AUTH.map(pair).join(' | ');
const configOk = layers.length === 5 && AUTH.every((a, i) =>
  layers[i].key === a.key && layers[i].top === a.top && layers[i].bottom === a.bottom);
check('DC01', '五层土边界与 config/foundation.js 一致（参数源仍为权威值）',
  configOk, `config=${actualPairs}`);

/* DC02：风化岩顶部必须为 -13500mm（参数源 + 所有引用五层剖面的文档） */
const rockTop = layers.find(l => l.key === 'weathered_rock');
const rockDocs = [
  ['STAGE17_REPORT.md', readExp('STAGE17_REPORT.md'), 'weathered_rock -13500~-22000'],
  ['lessons/ARCH-17-04-soil-strata-groundwater.md', readExp('lessons/ARCH-17-04-soil-strata-groundwater.md'), '-13500 | -22000'],
  ['drawings/soil_strata_groundwater.svg', readExp('drawings/soil_strata_groundwater.svg'), '-13500 ~ -22000 mm'],
  ['00_Overview/GAPS.md', readRepo('00_Overview/GAPS.md'), '风化岩 -13500~-22000']
];
const rockOk = rockTop && rockTop.top === -13500 && rockTop.bottom === -22000 &&
  rockDocs.every(([, text, token]) => text.includes(token));
check('DC02', '风化岩顶部为 -13500mm（配置与剖面文档一致）', rockOk,
  `config.top=${rockTop ? rockTop.top : 'n/a'}；文档缺项=${rockDocs.filter(([, t, k]) => !t.includes(k)).map(([f]) => f).join(',') || '无'}`);

/* DC03：阶段报告/知识文档不得继续出现旧的 -12000mm 土层边界 */
const docFiles = [
  'STAGE17_REPORT.md', 'README.md',
  'lessons/ARCH-17-01-foundation-overview.md',
  'lessons/ARCH-17-02-shallow-foundations.md',
  'lessons/ARCH-17-03-deep-foundations-piles.md',
  'lessons/ARCH-17-04-soil-strata-groundwater.md',
  'lessons/ARCH-17-05-foundation-details-rebar.md',
  'lessons/ARCH-17-06-foundation-construction.md',
  'lessons/ARCH-17-07-foundation-superstructure.md',
  'lessons/ARCH-17-08-procedural-foundation-system.md',
  'lessons/GLOSSARY.md',
  'knowledge/KNOWLEDGE_ARCH17_FOUNDATION_SYSTEMS.md',
  'knowledge/PROCEDURAL_FOUNDATION_MODELING.md',
  'knowledge/VALIDATION_AND_AUTHENTICITY.md',
  'drawings/soil_strata_groundwater.svg'
];
const repoDocFiles = [
  '00_Overview/GAPS.md', '00_Overview/INDEX.md',
  '00_Overview/CHANGELOG.md', '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md'
];
const stale = [];
// 报告：把 §17 修正记录之前的“正文/现行参数”部分单独检查，不得有旧边界；
//      §17 内允许出现 -12000 但仅限“修正前（错误）”对照行（历史记录，非现行描述）。
const reportText = readExp('STAGE17_REPORT.md');
const cut = reportText.indexOf('## 17.');
const reportBody = cut >= 0 ? reportText.slice(0, cut) : reportText;
if (reportBody.includes('-12000')) stale.push('AF05/STAGE17_REPORT.md(正文)');
const fixSection = cut >= 0 ? reportText.slice(cut) : '';
for (const line of fixSection.split('\n')) {
  if (!line.includes('-12000')) continue;
  const allowed = line.includes('修正前') || line.includes('错误') || line.includes('无残留') ||
    line.includes('旧') || line.trim().startsWith('|');
  if (!allowed) stale.push('AF05/STAGE17_REPORT.md(§17非对照行)');
}
// 其余 ARCH-17 文档与 overview 文档：不得有任何 -12000。
for (const f of docFiles.filter(f => f !== 'STAGE17_REPORT.md')) {
  if (existsExp(f) && readExp(f).includes('-12000')) stale.push('AF05/' + f);
}
for (const f of repoDocFiles) {
  if (readRepo(f).includes('-12000')) stale.push(f);
}
check('DC03', '现行正文无旧 -12000mm 土层边界（§17 对照行除外）', stale.length === 0,
  stale.length ? '残留=' + [...new Set(stale)].join(',') : `扫描 ${docFiles.length + repoDocFiles.length} 份文档，正文无残留`);

/* DC04：桩距 3d 文字包含教学条件/适用范围说明（DP3/NEG-12 保留） */
const pileFiles = [
  'lessons/ARCH-17-03-deep-foundations-piles.md',
  'lessons/ARCH-17-02-shallow-foundations.md',
  'knowledge/KNOWLEDGE_ARCH17_FOUNDATION_SYSTEMS.md',
  'knowledge/VALIDATION_AND_AUTHENTICITY.md'
];
const scopeRe = /教学|本教学模型|适用范围|教学模型采用的桩距检查阈值/;
const realRe = /桩型|施工方法|地质条件|地层条件|适用规范|设计要求/;
const pileBad = pileFiles.filter(f => {
  const t = readExp(f);
  return !/3d/.test(t) || !scopeRe.test(t) || !realRe.test(t);
});
const dp3Neg12 = readExp('lessons/ARCH-17-03-deep-foundations-piles.md');
const checksOk = dp3Neg12.includes('DP3') && dp3Neg12.includes('NEG-12');
check('DC04', '桩距 3d 均标注教学条件/适用范围，DP3 与 NEG-12 保留',
  pileBad.length === 0 && checksOk,
  pileBad.length ? '缺说明=' + pileBad.join(',') : '4/4 文件含适用范围说明；DP3/NEG-12 在位');

/* DC05：ARCH-18、ARCH-19 仍为独立未开始课程 */
const road = readRepo('00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md');
const line18 = road.split('\n').find(l => /^\|\s*ARCH-18\b/.test(l)) || '';
const line19 = road.split('\n').find(l => /^\|\s*ARCH-19\b/.test(l)) || '';
// 每门课仍各自有独立定义行且标“未开始”；汇总行仍计 2 门未开始。
const a18ok = /^\|\s*ARCH-18\b/.test(line18) && line18.includes('未开始') && line18.includes('地下结构');
const a19ok = /^\|\s*ARCH-19\b/.test(line19) && line19.includes('未开始') && line19.includes('楼盖体系');
const summaryOk = /2（ARCH-18\/19[^\n]*未开始）/.test(road) || /ARCH-18\/19[^\n]{0,20}未开始/.test(road);
check('DC05', 'ARCH-18、ARCH-19 仍独立未开始，未合并/未删除',
  a18ok && a19ok && summaryOk,
  `ARCH-18=${a18ok ? '未开始/独立行' : '状态异常'}；ARCH-19=${a19ok ? '未开始/独立行' : '状态异常'}；汇总计数=${summaryOk}`);

/* DC06：不得修改 ARCH-01～16 历史归档文件（相对基线） */
let changedArch = '';
try {
  changedArch = execFileSync('git', ['diff', '--name-only', BASELINE, '--',
    'experiments/ArchitectureFoundation01', 'experiments/ArchitectureFoundation02',
    'experiments/ArchitectureFoundation03', 'experiments/ArchitectureFoundation04'],
    { cwd: REPO, encoding: 'utf8' }).trim();
} catch (e) {
  changedArch = 'GIT_ERROR:' + (e.message || String(e)).slice(0, 120);
}
check('DC06', 'ARCH-01～16 历史归档文件未修改（相对基线）', changedArch === '',
  changedArch === '' ? '0 文件变更' : changedArch);

/* DC07：GAP-123～129 全部 OPEN（保护范围） */
const gapsText = readRepo('00_Overview/GAPS.md');
const gapBad = [];
for (let n = 123; n <= 129; n++) {
  const re = new RegExp(`\\|\\s*GAP-${n}\\s*\\|`);
  const openRe = new RegExp(`GAP-${n}[^\\n]*\\|\\s*OPEN\\s*\\|`);
  if (!re.test(gapsText) || !openRe.test(gapsText) || !reportText.includes(`GAP-${n}`)) gapBad.push(n);
}
check('DC07', 'GAP-123～129 全部保持 OPEN', gapBad.length === 0,
  gapBad.length ? '异常=' + gapBad.join(',') : '7/7 OPEN');

/* DC08：真实性等级仍为 STRUCTURE_VALIDATED（未越级） */
const gradeOk = reportText.includes('STRUCTURE_VALIDATED') &&
  readExp('knowledge/VALIDATION_AND_AUTHENTICITY.md').includes('STRUCTURE_VALIDATED') &&
  readExp('README.md').includes('STRUCTURE_VALIDATED') &&
  !/等级[：:]\s*(PHYSICS|ENGINEERING)_VALIDATED/.test(reportText);
check('DC08', '真实性等级保持 STRUCTURE_VALIDATED，未越级', gradeOk, '报告/README/知识库一致');

/* ---------- 输出 ---------- */
const ok = results.every(r => r.ok);
const out = {
  generated_by: 'tests/check_document_consistency.mjs',
  generated_at: new Date().toISOString(),
  stage: 'ARCH-17', task: 'ARCH-17-FIX-01',
  authority: 'experiments/ArchitectureFoundation05/config/foundation.js',
  soil_layers: layers.map(l => ({ key: l.key, top: l.top, bottom: l.bottom })),
  ok, total: results.length, passed: results.filter(r => r.ok).length,
  results
};
fs.writeFileSync(path.join(EXP, 'validation/document_consistency_report.json'), JSON.stringify(out, null, 2) + '\n');
console.log(`DOCUMENT CONSISTENCY ${out.passed}/${out.total} ok=${ok}`);
process.exit(ok ? 0 : 1);
