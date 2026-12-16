// ARCH-18 浏览器 QA：真实 WebGL 场景，经 headless Chrome CDP 验证 10 场景、S00~S09 构件变化、
// 分层显隐、剖切、相机预设、Node/Browser 哈希一致性与无 JS/WebGL 错误。
import fs from 'node:fs';
import path from 'node:path';
import { startSession, EXP_DIR, sleep, W, H } from './browser_harness.mjs';

const SCENE = 'experiments/ArchitectureFoundation06/src/scenes/index.html';
const hashJson = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'validation', 'hash_test_results.json'), 'utf8'));
const session = await startSession({ debugPort: 9406 });
const results = [];
const hashCompare = {};
const add = (id, desc, ok, detail, evidence) => {
  results.push({ id, description: desc, ok: !!ok, detail: String(detail), evidence: evidence ?? null });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${desc} :: ${detail}`);
};

try {
  await session.navigate(session.sceneUrl(SCENE));
  await session.waitReady(120000);
  await sleep(700);

  const boot = await session.evaluate('({ init: window.__initError || null, boot: window.ARCH18.getInfo().bootError || null, panel: window.__panelLoadError || null })');
  add('B01', '场景加载完成且无初始化错误', !boot.init && !boot.boot, JSON.stringify(boot));

  const info0 = await session.evaluate('window.ARCH18.getInfo()');
  add('B02', 'WebGL 渲染器可用、Three.js 已加载、画布为 1280×720',
    info0.ready && info0.three && info0.canvas && info0.canvas.width === W && info0.canvas.height === H,
    `three=r${info0.three} canvas=${JSON.stringify(info0.canvas)} grading=${info0.grading}`);

  const scenarios = ['FULL', 'SECTION', 'WP_A', 'WP_B', 'NODE_WALL_SLAB', 'NODE_JOINT',
    'NODE_PIPE', 'BACKFILL_BEFORE', 'BACKFILL_DURING', 'BACKFILL_AFTER'];
  for (const s of scenarios) {
    await session.evaluate(`window.ARCH18.setScenario(${JSON.stringify(s)}); window.ARCH18.setStage('S09');`);
    await sleep(200);
    const info = await session.evaluate('window.ARCH18.getInfo()');
    const probe = await session.evaluate('window.ARCH18.probe()');
    const expected = (hashJson.scenarios || {})[s] || {};
    hashCompare[s] = {
      browser: info.hash, browserFull: info.hashFull,
      node: expected.hash || null, nodeFull: expected.hashFull || null,
      match: info.hash === expected.hash && info.hashFull === expected.hashFull
    };
    add(`B03-${s}`, `场景 ${s}：浏览器哈希/构件数/关系数与 Node 模型一致`,
      hashCompare[s].match && info.components === expected.components &&
      info.relations === expected.relations && info.meshCount === info.components,
      `hash=${info.hash}/${expected.hash} full=${info.hashFull}/${expected.hashFull} comps=${info.components}/${expected.components} rels=${info.relations}/${expected.relations} mesh=${info.meshCount}`);
    add(`B04-${s}`, `场景 ${s}：WebGL 画面非空、无 GL 错误且可见构件 > 0`,
      probe.nonBackgroundRatio > 0.05 && probe.glError === 0 && info.visible > 0,
      `nonBg=${Number(probe.nonBackgroundRatio).toFixed(3)} glError=${probe.glError} visible=${info.visible}/${info.components}`);
  }

  // S00~S09 真实构件状态变化
  await session.evaluate("window.ARCH18.setScenario('FULL'); window.ARCH18.setView('section');");
  const samples = {};
  for (let i = 0; i <= 9; i++) {
    const id = 'S' + String(i).padStart(2, '0');
    await session.evaluate(`window.ARCH18.setStage(${JSON.stringify(id)});`);
    await sleep(90);
    samples[id] = await session.evaluate(`(() => { const A=window.ARCH18, info=A.getInfo(), s=A.getState();
      const pick=id=>{const v=s.states.get(id); return v?{v:v.visible,y:v.scaleY,o:v.offset_mm}:null;};
      return { stage:info.stage, visible:info.visible, total:info.total,
        cushion:pick('CUSHION_BASE'), slab:pick('SLAB_BASE'), wall:pick('WALL_EXT_1'),
        roof:pick('SLAB_ROOF'), bf:pick('BACKFILL_1_W'), top:pick('TOP_SOIL'),
        growing:(s.summary&&s.summary.growing)||0 }; })()`);
  }
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'browser_stage_samples.json'), JSON.stringify(samples, null, 2) + '\n');

  const st = id => samples[id];
  const changing = !st('S00').cushion.v && st('S02').cushion.v && st('S02').cushion.y < 0.999 &&
    st('S04').slab.v && st('S04').slab.y < 0.999 &&
    st('S05').wall.v && st('S05').wall.y < 0.999 &&
    st('S06').roof.v && st('S06').roof.y < 0.999 &&
    st('S08').bf.v && st('S08').bf.y < 0.999 && st('S09').top.v;
  add('B05', 'S00~S09 驱动真实对象变化（visible / scaleY 逐阶段出现与生长）', changing,
    `S00 cushion=${st('S00').cushion && st('S00').cushion.v} S02 cushion.y=${st('S02').cushion && st('S02').cushion.y} S04 slab.y=${st('S04').slab && st('S04').slab.y} S05 wall.y=${st('S05').wall && st('S05').wall.y} S06 roof.y=${st('S06').roof && st('S06').roof.y} S08 bf.y=${st('S08').bf && st('S08').bf.y} S09 top=${st('S09').top && st('S09').top.v}`);

  const exclusive = !st('S04').bf.v && !st('S07').bf.v && st('S08').bf.v &&
    !st('S05').roof.v && st('S06').roof.v && !st('S08').top.v && st('S09').top.v;
  add('B06', '阶段互斥：回填不早于 S08、顶板不早于 S06、覆土仅在 S09', exclusive,
    `bf@S04=${st('S04').bf.v} bf@S07=${st('S07').bf.v} bf@S08=${st('S08').bf.v} roof@S05=${st('S05').roof.v} roof@S06=${st('S06').roof.v} top@S08=${st('S08').top.v} top@S09=${st('S09').top.v}`);

  // 分层显隐
  await session.evaluate("window.ARCH18.setScenario('FULL'); window.ARCH18.setStage('S09'); window.ARCH18.setView('overview');");
  await sleep(120);
  const visibleAll = await session.evaluate('window.ARCH18.getInfo().visible');
  const layers = await session.evaluate(`(() => { const A=window.ARCH18, out={};
    for (const k of ['waterproof','backfill','structure','soil']) {
      A.setLayer(k,false); out[k]=A.getInfo().visible; A.setLayer(k,true);
    } return out; })()`);
  const restored = await session.evaluate('window.ARCH18.getInfo().visible');
  add('B07', '分层显隐：逐层关闭防水/回填/结构/土层均真实减少可见构件并可恢复',
    visibleAll > 0 && Object.values(layers).every(v => v < visibleAll) && restored === visibleAll,
    `base=${visibleAll} afterOff=${JSON.stringify(layers)}`);

  // 剖切
  await session.evaluate("window.ARCH18.setCut('none');");
  await sleep(100);
  const p0 = await session.evaluate('window.ARCH18.probe()');
  await session.evaluate("window.ARCH18.setCut('x', 0);");
  await sleep(120);
  const p1 = await session.evaluate('window.ARCH18.probe()');
  const cut = await session.evaluate('window.ARCH18.getCut()');
  add('B08', '剖切：setCut 真实改变裁剪平面与画面（非仅相机移动）',
    cut.x === 0 && Math.abs(p1.nonBackgroundRatio - p0.nonBackgroundRatio) > 0.002,
    `cut=${JSON.stringify(cut)} nonBg ${Number(p0.nonBackgroundRatio).toFixed(3)}→${Number(p1.nonBackgroundRatio).toFixed(3)}`);
  await session.evaluate("window.ARCH18.setCut('none');");

  // 相机预设
  const cam = {};
  for (const v of ['overview', 'section', 'slab_node', 'joint_node', 'pipe_node', 'plan']) {
    await session.evaluate(`window.ARCH18.setView(${JSON.stringify(v)});`);
    await sleep(60);
    cam[v] = await session.evaluate('window.ARCH18.probeCamera()');
  }
  const uniq = new Set(Object.values(cam).map(c => JSON.stringify([c.position.map(n => n.toFixed(2)), c.target.map(n => n.toFixed(2))])));
  add('B09', '相机预设：6 种视角产生至少 5 组不同的相机位置/目标', uniq.size >= 5,
    `unique=${uniq.size}/6 overview.pos=${cam.overview.position.map(n => n.toFixed(1))} pipe_node.pos=${cam.pipe_node.position.map(n => n.toFixed(1))}`);

  // 节点场景
  await session.evaluate("window.ARCH18.setScenario('NODE_PIPE'); window.ARCH18.setStage('S07');");
  await sleep(120);
  const pipeScene = await session.evaluate(`(() => { const sc=window.ARCH18.getScene(); return sc.components.map(c=>c.id); })()`);
  await session.evaluate("window.ARCH18.setScenario('NODE_JOINT');");
  await sleep(120);
  const jointScene = await session.evaluate(`(() => { const sc=window.ARCH18.getScene(); return sc.components.map(c=>c.id); })()`);
  add('B10', '节点场景切换：穿墙套管与后浇带节点构件真实存在',
    ['NODE_PIPE_SLEEVE', 'NODE_PIPE_BODY', 'NODE_PIPE_RING'].every(id => pipeScene.includes(id)) &&
    ['NODE_JOINT_STRIP', 'NODE_JOINT_BAND'].every(id => jointScene.includes(id)),
    `pipe=${pipeScene.length} joint=${jointScene.length}`);

  // 浏览器内确定性
  const det = await session.evaluate(`(() => { const A=window.ARCH18;
    A.setScenario('FULL'); const h1=A.getInfo().hash;
    A.setScenario('WP_B'); A.setScenario('FULL'); const h2=A.getInfo().hash;
    return {h1,h2}; })()`);
  add('B11', '浏览器内重复生成确定性（切走再切回哈希一致）',
    det.h1 === det.h2 && det.h1 === (hashJson.scenarios.FULL || {}).hash,
    `h1=${det.h1} h2=${det.h2}`);

  const pageErrors = session.pageErrors.filter(e =>
    !/favicon|panel\.js|Failed to load resource|404/i.test(e));
  add('B12', '浏览器运行期间无未捕获 JS / WebGL 错误',
    pageErrors.length === 0 && Object.values(hashCompare).every(x => x.match),
    pageErrors.length ? pageErrors.slice(0, 3).join(' | ') : `no page errors; hash match=${Object.values(hashCompare).filter(x => x.match).length}/10`);

  // ARCH-18-FIX-01: 固定相机下的真实构件进度证据（相机不作为动画证据）。
  await session.evaluate("window.ARCH18.setScenario('FULL'); window.ARCH18.setView('section'); window.ARCH18.setStage('S04', 0);");
  await sleep(120);
  const cameraFixed0 = await session.evaluate('window.ARCH18.probeCamera()');
  const slab0 = await session.evaluate("window.ARCH18.probeComponent('SLAB_BASE')");
  await session.evaluate('window.ARCH18.setProgress(0.5);');
  await sleep(120);
  const slabMid = await session.evaluate("window.ARCH18.probeComponent('SLAB_BASE')");
  await session.evaluate('window.ARCH18.setProgress(1);');
  await sleep(120);
  const slab1 = await session.evaluate("window.ARCH18.probeComponent('SLAB_BASE')");
  const cameraFixed1 = await session.evaluate('window.ARCH18.probeCamera()');
  const fixedCameraOk = JSON.stringify(cameraFixed0) === JSON.stringify(cameraFixed1) &&
    slab0.visible === false && slabMid.scaleY > 0 && slabMid.scaleY < 1 && slab1.scaleY === 1 &&
    slabMid.position[1] !== slab1.position[1];
  add('B13', '固定相机下 S04 底板构件随 progress 真实生长（非相机/字幕证据）', fixedCameraOk,
    `camera=${JSON.stringify(cameraFixed0.position)}→${JSON.stringify(cameraFixed1.position)} slab scale=${slab0.scaleY}→${slabMid.scaleY}→${slab1.scaleY} y=${slabMid.position[1].toFixed(3)}→${slab1.position[1].toFixed(3)}`,
    { cameraFixed0, cameraFixed1, slab0, slabMid, slab1 });

  await session.evaluate("window.ARCH18.setStage('S00', 0);");
  await sleep(120);
  const camExc0 = await session.evaluate('window.ARCH18.probeCamera()');
  const soil0 = await session.evaluate("window.ARCH18.probeComponents(['SOIL_fill_PIT','SOIL_EXCAVATION'])");
  await session.evaluate('window.ARCH18.setProgress(0.5);');
  await sleep(120);
  const soilMid = await session.evaluate("window.ARCH18.probeComponents(['SOIL_fill_PIT','SOIL_EXCAVATION'])");
  await session.evaluate('window.ARCH18.setProgress(1);');
  await sleep(120);
  const soil1 = await session.evaluate("window.ARCH18.probeComponents(['SOIL_fill_PIT','SOIL_EXCAVATION'])");
  const camExc1 = await session.evaluate('window.ARCH18.probeCamera()');
  const excavationOk = JSON.stringify(camExc0) === JSON.stringify(camExc1) &&
    soil0['SOIL_fill_PIT'].visible === true && soil1['SOIL_fill_PIT'].visible === false &&
    soil0['SOIL_EXCAVATION'].visible === false && soil1['SOIL_EXCAVATION'].visible === true &&
    soilMid['SOIL_EXCAVATION'].scaleY > 0 && soilMid['SOIL_EXCAVATION'].scaleY < 1;
  add('B14', '固定相机下 S00 坑内土体退场与基坑空间形成', excavationOk,
    `pit=${soil0['SOIL_fill_PIT'].visible}→${soil1['SOIL_fill_PIT'].visible} void=${soil0['SOIL_EXCAVATION'].visible}→${soil1['SOIL_EXCAVATION'].visible} mid=${soilMid['SOIL_EXCAVATION'].scaleY}`,
    { camExc0, camExc1, soil0, soilMid, soil1 });

  await session.evaluate("window.ARCH18.setScenario('NODE_PIPE'); window.ARCH18.setStage('S07', 1);");
  await sleep(120);
  const pipeNode = await session.evaluate("window.ARCH18.getScene().components.map(c=>c.id)");
  const pipeOk = ['NODE_PIPE_SLEEVE','NODE_PIPE_BODY','NODE_PIPE_RING','NODE_PIPE_WP_WALL',
    'NODE_PIPE_WP_ROOT_W','NODE_PIPE_WP_ROOT_E','NODE_PIPE_WP_ROOT_S','NODE_PIPE_WP_ROOT_N']
    .every(id => pipeNode.includes(id));
  add('B15', '穿墙节点含大面防水与四个管根收头构件', pipeOk,
    `components=${pipeNode.length} missing=${['NODE_PIPE_WP_WALL','NODE_PIPE_WP_ROOT_W'].filter(id=>!pipeNode.includes(id)).join(',') || 'none'}`);
} catch (err) {
  add('B-EXCEPTION', '浏览器 QA 执行异常', false, String(err && err.stack || err));
} finally {
  const passed = results.filter(r => r.ok).length;
  const report = {
    generated_by: 'tests/run_browser_qa.mjs', generated_at: new Date().toISOString(),
    stage: 'ARCH-18', scene: SCENE, viewport: [W, H],
    summary: { total: results.length, passed, failed: results.length - passed, ok: passed === results.length },
    hash_compare: hashCompare, results, page_errors: session.pageErrors
  };
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'browser_qa_report.json'), JSON.stringify(report, null, 2) + '\n');
  fs.appendFileSync(path.join(EXP_DIR, 'logs', 'browser_qa.log'), `[${new Date().toISOString()}] ${passed}/${results.length} hashMatch=${Object.values(hashCompare).filter(x => x.match).length}/10\n`);
  console.log(`SUMMARY browser QA ${passed}/${results.length}`);
  await session.close();
}
if (results.some(r => !r.ok)) process.exit(1);
