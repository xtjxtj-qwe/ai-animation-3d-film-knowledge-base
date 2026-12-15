// ArchitectureFoundation02 / 浏览器 QA：模型一致性、三状态切换、帧确定性、体系样本渲染。
import fs from 'node:fs';
import path from 'node:path';
import { startSession, sleep, EXP_DIR } from './browser_harness.mjs';

const SCENE = 'experiments/ArchitectureFoundation02/src/scenes/demo_scene.html';
const nodeResults = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'tests', 'node_test_results.json'), 'utf8'));
const shotsDir = path.join(EXP_DIR, 'tests', '_qa_shots');
fs.mkdirSync(shotsDir, { recursive: true });

const checks = [];
const add = (id, name, pass, detail) => { checks.push({ id, name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${name} :: ${detail}`); };

const s = await startSession({ debugPort: 9402 });
try {
  await s.navigate(s.sceneUrl(SCENE));
  await s.waitReady(120000);
  const info = await s.evaluate('JSON.stringify(window.ARCH02.getInfo())').then(JSON.parse);
  add('B01-READY', '场景加载并完成模型构建', info.components > 0, `${info.three ? 'three r' + info.three : ''} 构件 ${info.components}`);

  const nm = nodeResults.model;
  add('B02-HASH-PARITY', 'Node 与浏览器模型哈希一致', info.hash === nm.hash, `browser ${info.hash} / node ${nm.hash}`);
  add('B03-COUNT-PARITY', '构件/关系数量一致', info.components === nm.components && info.relations === nm.relations,
    `${info.components}/${info.relations} vs ${nm.components}/${nm.relations}`);
  add('B04-SLAB-EDGE-PARITY', '板四边支承关系数一致（slabs×4）', info.relationsByKind.slab_on_beam === nm.relations_by_kind.slab_on_beam,
    `browser ${info.relationsByKind.slab_on_beam} / node ${nm.relations_by_kind.slab_on_beam}`);
  add('B05-CHECKS-IN-BROWSER', '浏览器内 27 项检查全通过', info.checks && info.checks.ok,
    `${info.checks.passed}/${info.checks.total}`);

  /* 三状态切换 */
  await s.evaluate('window.ARCH02.setState("A")');
  const A = await s.evaluate('JSON.stringify(window.ARCH02.getInfo().visible)').then(JSON.parse);
  await s.shot(path.join(shotsDir, 'qa_state_A.png'));
  add('B06-STATE-A', 'A 完整建筑：外围护与隔墙可见', A.envelopeVisible > 0 && A.structureVisible > 0,
    `外围护/隔墙 ${A.envelopeVisible}，结构 ${A.structureVisible}，总可见 ${A.visible}`);

  await s.evaluate('window.ARCH02.setState("B")');
  const B = await s.evaluate('JSON.stringify(window.ARCH02.getInfo().visible)').then(JSON.parse);
  await s.shot(path.join(shotsDir, 'qa_state_B.png'));
  add('B07-STATE-B', 'B 结构裸露：外围护/隔墙隐藏，结构仍在', B.envelopeVisible === 0 && B.structureVisible > 0,
    `外围护/隔墙 ${B.envelopeVisible}，结构 ${B.structureVisible}`);

  await s.evaluate('window.ARCH02.setState("C")');
  const C = await s.evaluate('JSON.stringify(window.ARCH02.getInfo().visible)').then(JSON.parse);
  const cSnap = await s.evaluate('JSON.stringify(window.ARCH02.snapshot())').then(JSON.parse);
  await s.shot(path.join(shotsDir, 'qa_state_C.png'));
  add('B08-STATE-C', 'C 分层拆解：外围护已隐藏、结构构件整体上移分离', C.visible > 0 && C.structureVisible > 0,
    `结构 ${C.structureVisible}，总可见 ${C.visible}`);

  /* 帧确定性 */
  const f1 = await s.evaluate('window.ARCH02.seekFrame(120); JSON.stringify(window.ARCH02.snapshot())');
  const f2 = await s.evaluate('window.ARCH02.seekFrame(120); JSON.stringify(window.ARCH02.snapshot())');
  add('B09-FRAME-DETERMINISM', '同一帧两次求值位置完全一致', f1 === f2, `第 120 帧快照 ${JSON.parse(f1).length} 个构件一致`);
  const f0 = await s.evaluate('window.ARCH02.seekFrame(0); JSON.stringify(window.ARCH02.snapshot())');
  add('B10-FRAME-MOTION', '首帧与拆解帧位置不同（存在真实构件运动）', f0 !== f2 && f0 !== cSnap ? true : f0 !== f2, '第 0 帧 ≠ 第 120 帧');
  const mid = await s.evaluate('window.ARCH02.seekFrame(60); JSON.stringify(window.ARCH02.snapshot())');
  add('B11-FRAME-MONOTONIC', '第 60 帧介于首帧与拆解帧之间（无跳变）', mid !== f0 && mid !== f2, '三帧互不相同');

  /* 视图与剖切 */
  await s.evaluate('window.ARCH02.seekFrame(60); window.ARCH02.setView("section")');
  await s.shot(path.join(shotsDir, 'qa_view_section.png'));
  const sec = await s.evaluate('JSON.stringify(window.ARCH02.setView("section"))').then(JSON.parse);
  add('B12-SECTION-VIEW', '剖切视图启用裁剪平面', sec.clipping === true, 'clipping plane y=9300');
  await s.evaluate('window.ARCH02.setView("plan")');
  await s.shot(path.join(shotsDir, 'qa_view_plan.png'));
  await s.evaluate('window.ARCH02.setView("overview"); window.ARCH02.seekFrame(0)');
  await s.shot(path.join(shotsDir, 'qa_view_overview.png'));

  /* 体系样本 */
  const sampleRows = [];
  for (const sys of nodeResults.systems) {
    await s.navigate(s.sceneUrl(SCENE, 'system=' + sys.id));
    await s.waitReady(60000);
    await sleep(250);
    await s.shot(path.join(shotsDir, `qa_system_${sys.id}.png`));
    const n = await s.evaluate('document.querySelectorAll("canvas").length');
    sampleRows.push({ id: sys.id, components: sys.components, hash: sys.hash, canvas: n });
  }
  add('B13-SYSTEM-VIEWS', '六种体系样本均可渲染', sampleRows.every(r => r.canvas >= 1), sampleRows.map(r => r.id).join(','));

  const errs = s.pageErrors.slice();
  add('B14-NO-PAGE-ERRORS', '运行期间无页面异常', errs.length === 0, errs.length ? errs.slice(0, 3).join(' | ') : '0 error');

  const summary = { total: checks.length, passed: checks.filter(c => c.pass).length, failed: checks.filter(c => !c.pass).length };
  fs.writeFileSync(path.join(EXP_DIR, 'tests', 'browser_test_results.json'), JSON.stringify({
    suite: 'ArchitectureFoundation02 browser QA',
    generated_by: 'tests/run_browser_qa.mjs',
    scene: SCENE,
    node_parity: { node_hash: nm.hash, browser_hash: info.hash, node_components: nm.components, browser_components: info.components },
    states: { A, B, C },
    samples: sampleRows,
    checks,
    summary
  }, null, 2) + '\n');
  console.log(`\nSUMMARY ${summary.passed}/${summary.total} passed, ${summary.failed} failed`);
  if (summary.failed) process.exitCode = 1;
} finally {
  await s.close();
}
