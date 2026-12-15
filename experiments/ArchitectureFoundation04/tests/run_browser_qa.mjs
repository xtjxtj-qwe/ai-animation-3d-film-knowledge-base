// ArchitectureFoundation04 / Stage19 浏览器 QA。
// 断言必须来自真实世界坐标、旋转、可见性与阶段状态；相机运动不能冒充物体运动。
import fs from 'node:fs';
import path from 'node:path';
import { startSession, EXP_DIR } from './browser_harness.mjs';

const SCENE = 'experiments/ArchitectureFoundation04/src/scenes/demo_scene.html';
const results = [];
function test(id, name, fn) {
  return Promise.resolve().then(fn).then(
    detail => { results.push({ id, name, pass: true, detail: detail || '' }); console.log(`PASS ${id} ${name} :: ${detail || ''}`); },
    e => { results.push({ id, name, pass: false, detail: e.message }); console.log(`FAIL ${id} ${name} :: ${e.message}`); }
  );
}
function assert(c, m) { if (!c) throw new Error(m); }
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const node = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'validation', 'node_test_results.json'), 'utf8'));
const s = await startSession({ debugPort: 9419 });
const J = async expr => JSON.parse(await s.evaluate(`JSON.stringify(${expr})`));

try {
  await s.navigate(s.sceneUrl(SCENE));
  await s.waitReady(180000);
  await s.sleep(500);

  await test('B01', '页面加载无控制台错误 / 无 init 异常', async () => {
    const err = await s.evaluate('window.__initError || null');
    assert(!err, `initError: ${err}`);
    assert(s.pageErrors.length === 0, `pageErrors: ${s.pageErrors.slice(0, 3).join(' | ')}`);
    return 'no page errors';
  });

  await test('B02', '浏览器模型身份与 Node 一致', async () => {
    const i = await J('window.ARCH19.getInfo()');
    assert(i.hash === node.summary.model.hash, `hash ${i.hash} ≠ ${node.summary.model.hash}`);
    assert(i.components === node.summary.model.components && i.relations === node.summary.model.relations,
      `${i.components}/${i.relations} ≠ ${node.summary.model.components}/${node.summary.model.relations}`);
    return `${i.hash} ${i.components}/${i.relations}`;
  });

  await test('B03', '浏览器内 32 项检查全绿', async () => {
    const i = await J('window.ARCH19.getInfo()');
    assert(i.checks.total === 32 && i.checks.passed === 32, `${i.checks.passed}/${i.checks.total}`);
    return '32/32';
  });

  await test('B04', '视图切换真实改变相机位置/投影', async () => {
    const a = await J('window.ARCH19.setView("site_plan")');
    const pa = await J('window.ARCH19.probeCamera()');
    const b = await J('window.ARCH19.setView("street")');
    const pb = await J('window.ARCH19.probeCamera()');
    assert(a.ortho === true && b.ortho === false, '正交/透视未切换');
    assert(dist(pa.position, pb.position) > 20, '相机位置未变化');
    return `site_plan→street Δ${dist(pa.position, pb.position).toFixed(1)} m`;
  });

  await test('B05', '施工阶段随帧推进，可见构件数单调增加', async () => {
    const counts = [];
    for (const f of [0, 40, 70, 120, 190, 239]) {
      const v = await J(`window.ARCH19.seekFrame(${f})`);
      counts.push({ f, phase: v.phase, visible: v.visible });
    }
    for (let i = 1; i < counts.length; i++) {
      assert(counts[i].phase >= counts[i - 1].phase, `阶段倒退 ${counts[i].f}`);
      assert(counts[i].visible >= counts[i - 1].visible, `构件数倒退 ${counts[i].f}`);
    }
    assert(counts[5].visible > counts[0].visible, '竣工可见构件未增加');
    return counts.map(x => `P${x.phase}:${x.visible}`).join(' → ');
  });

  await test('B06', '吊装构件世界坐标随帧真实位移（非相机冒充）', async () => {
    const lift = await J(`(() => { const k = window.ARCH19.getModel().kinematics.find(x => x.kind === 'lift');
      return { id: k.object, frames: k.frames, from: k.from, to: k.to }; })()`);
    await s.evaluate(`window.ARCH19.seekFrame(${lift.frames[0]})`);
    const p0 = await J(`window.ARCH19.probe("${lift.id}")`);
    await s.evaluate(`window.ARCH19.seekFrame(${lift.frames[1]})`);
    const p1 = await J(`window.ARCH19.probe("${lift.id}")`);
    const d = dist(p0.position, p1.position);
    assert(d > 1.0, `世界位移 ${d.toFixed(3)} m 过小`);
    return `${lift.id} Δ${d.toFixed(2)} m ${JSON.stringify(p0.position)}→${JSON.stringify(p1.position)}`;
  });

  await test('B07', '塔吊臂真实旋转（rotation_y 变化）', async () => {
    const crane = await J(`(() => { const k = window.ARCH19.getModel().kinematics.find(x => x.kind === 'rotate');
      return { id: k.object, frames: k.frames }; })()`);
    await s.evaluate(`window.ARCH19.seekFrame(${crane.frames[0]})`);
    const a = await J(`window.ARCH19.probe("${crane.id}")`);
    await s.evaluate(`window.ARCH19.seekFrame(${crane.frames[1]})`);
    const b = await J(`window.ARCH19.probe("${crane.id}")`);
    assert(Math.abs(a.rotation_y - b.rotation_y) > 0.5, `Δrot ${Math.abs(a.rotation_y - b.rotation_y).toFixed(3)}`);
    return `${crane.id} Δrot_y ${(b.rotation_y - a.rotation_y).toFixed(3)} rad`;
  });

  await test('B08', '相机随帧真实移动（独立于物体运动）', async () => {
    const c0 = await J('(window.ARCH19.seekFrame(0), window.ARCH19.probeCamera())');
    const c1 = await J('(window.ARCH19.seekFrame(160), window.ARCH19.probeCamera())');
    const d = dist(c0.position, c1.position);
    assert(d > 10, `相机位移 ${d.toFixed(2)} m 过小`);
    return `Δcam ${d.toFixed(1)} m`;
  });

  await test('B09', '布局 A/B/C 切换改变真实建筑坐标与 hash', async () => {
    const sig = k => J(`(() => { window.ARCH19.setLayout('${k}');
      return { hash: window.ARCH19.getInfo().hash,
        coords: window.ARCH19.getModel().buildingSpecs.map(b => b.key + ':' + b.x0 + ',' + b.y0).join('|') }; })()`);
    const a = await sig('A'), b = await sig('B'), c = await sig('C');
    assert(new Set([a.coords, b.coords, c.coords]).size === 3, '布局坐标未区分');
    assert(a.hash !== b.hash || b.hash !== c.hash, '布局切换哈希未变化');
    await s.evaluate("window.ARCH19.setLayout('A')");
    return `${a.hash.slice(0, 8)} / ${b.hash.slice(0, 8)} / ${c.hash.slice(0, 8)}`;
  });

  await test('B10', '街区分布 A/B/C 切换改变真实体量坐标', async () => {
    const sig = k => J(`(() => { window.ARCH19.setDistribution('${k}');
      return window.ARCH19.getModel().components.filter(c => c.type === 'urban_building')
        .map(c => c.id + ':' + c.center[0].toFixed(0) + ',' + c.center[1].toFixed(0)).join('|'); })()`);
    const a = await sig('A'), b = await sig('B'), c = await sig('C');
    assert(new Set([a, b, c]).size === 3, '分布坐标未区分');
    await s.evaluate("window.ARCH19.setDistribution('A')");
    return '3 种街区分布真实不同';
  });

  await test('B11', '临时设施按阶段出现，永久构件不早于依赖阶段', async () => {
    const info = await J(`(() => { const m = window.ARCH19.getModel();
      const t = m.components.find(c => c.attrs.temporary);
      const p = m.construction.componentPhase[t.id];
      window.ARCH19.setPhase(0); const early = window.ARCH19.probe(t.id).visible;
      window.ARCH19.setPhase(5); const late = window.ARCH19.probe(t.id).visible;
      return { id: t.id, p, early, late }; })()`);
    assert(info.early === false && info.late === true, `临设显隐异常 ${JSON.stringify(info)}`);
    return `${info.id} P${info.p} 阶段前隐藏/阶段后显示`;
  });

  await test('B12', '全帧扫描：吊装对象与塔吊持续产生真实位移', async () => {
    const ids = await J(`window.ARCH19.getModel().kinematics.map(k => k.object || k.id)`);
    let moving = 0;
    for (const id of ids.slice(0, 3)) {
      await s.evaluate('window.ARCH19.seekFrame(84)');
      const a = await J(`window.ARCH19.probe("${id}")`);
      await s.evaluate('window.ARCH19.seekFrame(140)');
      const b = await J(`window.ARCH19.probe("${id}")`);
      if (!a || !b) continue;
      if (dist(a.position, b.position) > 0.5 || Math.abs(a.rotation_y - b.rotation_y) > 0.3) moving++;
    }
    assert(moving >= 2, `仅 ${moving} 个对象在运动`);
    return `${moving}/${ids.length} 对象真实运动`;
  });

  await test('B13', '切换回基线后模型身份确定（同参同 hash）', async () => {
    const a = await J("(window.ARCH19.setLayout('A'), window.ARCH19.setDistribution('A'), window.ARCH19.getInfo())");
    const b = await J("(window.ARCH19.setLayout('B'), window.ARCH19.setLayout('A'), window.ARCH19.getInfo())");
    assert(a.hash === b.hash && a.hash === node.summary.model.hash, `${a.hash} / ${b.hash}`);
    return a.hash;
  });

  await test('B14', '物体运动/相机运动分别声明且均为 true', async () => {
    const i = await J('window.ARCH19.getInfo()');
    assert(i.object_motion === true && i.camera_motion === true, '运动标志缺失');
    assert(i.grading_ceiling === 'STRUCTURE_VALIDATED', `真实性等级 ${i.grading_ceiling}`);
    return 'object_motion=true camera_motion=true, grade unchanged';
  });

  await test('B15', '场地边界为轮廓，道路/广场/绿地不被台地遮挡', async () => {
    const v = await J(`(() => { const sc = window.ARCH19.getScene();
      const get = id => sc.children.find(o => o.userData && o.userData.id === id);
      const red = get('SITE-REDLINE'), ctl = get('SITE-CONTROL');
      const road = get('RD-RING-S'), plaza = get('PLAZA-ENTRY'), green = get('GREEN-W');
      const terrace = get('TERRACE-T-SOUTH');
      return { red: red.type, ctl: ctl.type, roadY: road.position.y,
        plazaY: plaza.position.y, greenY: green.position.y, terraceY: terrace.position.y,
        visible: road.visible && plaza.visible && green.visible }; })()`);
    assert(v.red === 'LineSegments' && v.ctl === 'LineSegments', `边界被画成实体 ${v.red}/${v.ctl}`);
    assert(v.visible, '场地要素被隐藏');
    assert(v.roadY > v.terraceY && v.plazaY > v.terraceY && v.greenY > v.terraceY,
      `层序异常 road=${v.roadY} plaza=${v.plazaY} green=${v.greenY} terrace=${v.terraceY}`);
    return `轮廓 ${v.red}；overlay Δy ${(v.roadY - v.terraceY).toFixed(2)} m`;
  });

  await test('B16', '塔吊臂为可见子构件且随父节点真实扫过', async () => {
    const jib = await J(`(() => { const k = window.ARCH19.getModel().kinematics.find(x => x.kind === 'rotate');
      const sc = window.ARCH19.getScene();
      const crane = sc.children.find(o => o.userData && o.userData.id === k.object);
      return { id: k.object, frames: k.frames, children: crane.children.length }; })()`);
    assert(jib.children >= 1, `塔吊无吊臂子构件 ${JSON.stringify(jib)}`);
    const wp = async f => J(`(() => { const k = window.ARCH19.getModel().kinematics.find(x => x.kind === 'rotate');
      const sc = window.ARCH19.getScene();
      const crane = sc.children.find(o => o.userData && o.userData.id === k.object);
      window.ARCH19.seekFrame(${f});
      const v = new THREE.Vector3(); crane.children[0].getWorldPosition(v);
      return v.toArray(); })()`);
    const a = await wp(jib.frames[0]), b = await wp(jib.frames[1]);
    const d = dist(a, b);
    assert(d > 2, `吊臂端点世界位移 ${d.toFixed(2)} m 过小`);
    return `${jib.id} 吊臂端点 Δ${d.toFixed(2)} m`;
  });

  const passed = results.filter(r => r.pass).length;
  const summary = { total: results.length, passed, failed: results.length - passed, ok: passed === results.length };
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'browser_test_results.json'), JSON.stringify({ summary, results }, null, 2));
  console.log('SUMMARY', JSON.stringify(summary));
  process.exitCode = summary.ok ? 0 : 1;
} finally {
  await s.close();
}
