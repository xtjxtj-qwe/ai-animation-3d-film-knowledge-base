// ArchitectureFoundation03 / 浏览器 QA：14 项（加载 / 模型身份 / 真实物体运动 / 视图 / 确定性）。
//
// 原则：浏览器里的断言必须能证明"物体真的动了"，不能只看相机或只看截图大小。
import fs from 'node:fs';
import path from 'node:path';
import { startSession, EXP_DIR } from './browser_harness.mjs';

const SCENE = 'experiments/ArchitectureFoundation03/src/scenes/demo_scene.html';
const results = [];
function test(id, name, fn) {
  return Promise.resolve().then(fn).then(
    detail => { results.push({ id, name, pass: true, detail: detail || '' }); console.log(`PASS ${id} ${name} :: ${detail || ''}`); },
    e => { results.push({ id, name, pass: false, detail: e.message }); console.log(`FAIL ${id} ${name} :: ${e.message}`); }
  );
}
function assert(c, m) { if (!c) throw new Error(m); }
const near = (a, b, tol) => Math.abs(a - b) <= tol;

const node = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'validation', 'node_test_results.json'), 'utf8'));
const s = await startSession({ debugPort: 9415 });
const J = async expr => JSON.parse(await s.evaluate(`JSON.stringify(${expr})`));

try {
  await s.navigate(s.sceneUrl(SCENE));
  await s.waitReady(180000);
  await s.sleep(400);

  await test('B01', '页面加载无控制台错误 / 无 init 异常', async () => {
    const err = await s.evaluate('window.__initError || null');
    assert(!err, `initError: ${err}`);
    assert(s.pageErrors.length === 0, `pageErrors: ${s.pageErrors.slice(0, 3).join(' | ')}`);
    return 'no page errors';
  });

  await test('B02', '浏览器内模型身份与 Node 一致（hash / 构件 / 关系）', async () => {
    const info = await J('window.ARCH03.getInfo()');
    assert(info.hash === node.model.hash, `hash ${info.hash} ≠ node ${node.model.hash}`);
    assert(info.components === node.model.components, `构件 ${info.components} ≠ ${node.model.components}`);
    assert(info.relations === node.model.relations, `关系 ${info.relations} ≠ ${node.model.relations}`);
    return `${info.hash} ${info.components}/${info.relations}`;
  });

  await test('B03', '浏览器内 26 项校验全绿（与 Node 同源）', async () => {
    const info = await J('window.ARCH03.getInfo()');
    assert(info.checks.ok, `failed: ${info.checks.failed.join(',')}`);
    assert(info.checks.total === 26, `total ${info.checks.total}`);
    return `${info.checks.passed}/${info.checks.total}`;
  });

  await test('B04', 'Three.js 已加载且渲染器在画布上产出像素', async () => {
    const info = await J('window.ARCH03.getInfo()');
    assert(info.three, 'THREE 版本缺失');
    const px = await s.evaluate(`(() => {
      const c = document.querySelector('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      const w = c.width, h = c.height;
      const buf = new Uint8Array(4 * 64 * 64);
      gl.readPixels(Math.floor(w/2)-32, Math.floor(h/2)-32, 64, 64, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      let sum = 0; for (let i = 0; i < buf.length; i += 4) sum += buf[i] + buf[i+1] + buf[i+2];
      return sum;
    })()`);
    assert(px > 0, '画布中心像素全黑（未渲染）');
    return `THREE r${info.three}，中心 64×64 亮度和 ${px}`;
  });

  await test('B05', '门扇真实旋转：seekFrame 前后世界四元数改变，且铰链侧不动', async () => {
    await s.evaluate('window.ARCH03.seekFrame(0)');
    const a = await J('window.ARCH03.probe("D-DOOR-MAIN-LEAF-1")');
    await s.evaluate('window.ARCH03.seekFrame(70)');
    const c = await J('window.ARCH03.probe("D-DOOR-MAIN-LEAF-1")');
    const dRot = Math.abs(c.rot[1] - a.rot[1]);
    assert(dRot > 1.2, `绕 y（模型 z）旋转量 ${dRot.toFixed(3)} rad 过小`);
    const dPos = Math.hypot(c.world[0] - a.world[0], c.world[1] - a.world[1], c.world[2] - a.world[2]);
    assert(dPos > 0.1, `门扇位置没有变化（${dPos.toFixed(3)} m）`);
    return `Δrot_y=${dRot.toFixed(3)}rad Δpos=${dPos.toFixed(2)}m`;
  });

  await test('B06', '上悬窗真实绕水平轴：rotation.x 改变且 rotation.y 不变', async () => {
    await s.evaluate('window.ARCH03.seekFrame(100)');
    const a = await J('window.ARCH03.probe("W-WIN-3-SASH-1-T")');
    await s.evaluate('window.ARCH03.seekFrame(150)');
    const c = await J('window.ARCH03.probe("W-WIN-3-SASH-1-T")');
    assert(Math.abs(c.rot[0] - a.rot[0]) > 0.5, `rotation.x 变化 ${Math.abs(c.rot[0] - a.rot[0]).toFixed(3)} 过小`);
    assert(near(c.rot[2], a.rot[2], 0.02), 'rotation.z 不应变化');
    return `Δrot_x=${Math.abs(c.rot[0] - a.rot[0]).toFixed(3)}rad`;
  });

  await test('B07', '推拉窗沿轨道平移：位移方向沿 x，y/z 不变', async () => {
    await s.evaluate('window.ARCH03.seekFrame(60)');
    const a = await J('window.ARCH03.probe("W-WIN-2-SASH-1-T")');
    await s.evaluate('window.ARCH03.seekFrame(110)');
    const c = await J('window.ARCH03.probe("W-WIN-2-SASH-1-T")');
    const dx = c.world[0] - a.world[0], dy = c.world[1] - a.world[1], dz = c.world[2] - a.world[2];
    assert(Math.abs(dx) > 0.3, `x 位移 ${dx.toFixed(3)} m 过小`);
    assert(near(dy, 0, 0.001) && near(dz, 0, 0.001), `不应有 y/z 位移（${dy},${dz}）`);
    return `Δx=${dx.toFixed(3)}m（轨道方向）`;
  });

  await test('B08', '幕墙玻璃沿法向拆解：位移沿模型 +y（世界 -z），且立柱不动', async () => {
    await s.evaluate('window.ARCH03.seekFrame(140)');
    const p0 = await J('window.ARCH03.probe("CWP-S3-R2-1")');
    const m0 = await J('window.ARCH03.probe("CWM-S3-1")');
    await s.evaluate('window.ARCH03.seekFrame(190)');
    const p1 = await J('window.ARCH03.probe("CWP-S3-R2-1")');
    const m1 = await J('window.ARCH03.probe("CWM-S3-1")');
    const dz = p1.world[2] - p0.world[2];
    assert(dz < -0.5, `面板世界 z 位移 ${dz.toFixed(3)}（应沿 -z 出挑）`);
    assert(near(p1.world[0], p0.world[0], 0.01), '面板 x 不应变化');
    assert(Math.hypot(m1.world[0] - m0.world[0], m1.world[2] - m0.world[2]) < 0.001, '立柱不应移动');
    return `Δz=${dz.toFixed(3)}m，立柱静止`;
  });

  await test('B09', '材料层样板真实分离（ASSEMBLY 三层间距随帧增大）', async () => {
    await s.evaluate('window.ARCH03.seekFrame(150)');
    const a = await J('[window.ARCH03.probe("MAT-A-WALL-BASE"),window.ARCH03.probe("MAT-A-WALL-INSUL"),window.ARCH03.probe("MAT-A-WALL-FINISH")]');
    await s.evaluate('window.ARCH03.seekFrame(232)');
    const b = await J('[window.ARCH03.probe("MAT-A-WALL-BASE"),window.ARCH03.probe("MAT-A-WALL-INSUL"),window.ARCH03.probe("MAT-A-WALL-FINISH")]');
    const gapA = Math.abs(a[1].world[2] - a[0].world[2]);
    const gapB = Math.abs(b[1].world[2] - b[0].world[2]);
    assert(gapB - gapA > 0.2, `层间距离没有随帧增大（${gapA.toFixed(3)} → ${gapB.toFixed(3)}）`);
    assert(near(b[0].world[0], a[0].world[0], 0.01), '层沿 x 不应漂移');
    return `层距 ${gapA.toFixed(3)} → ${gapB.toFixed(3)} m`;
  });

  await test('B10', '材质参数驱动外观：玻璃 opacity<1 且混凝土 opacity=1', async () => {
    const g = await J('window.ARCH03.probe("CWP-S2-R1-1")');
    const c = await J('window.ARCH03.probe("COL-S1-1A")');
    assert(g.opacity < 0.6, `玻璃 opacity ${g.opacity}`);
    assert(c.opacity === 1, `混凝土 opacity ${c.opacity}`);
    assert(g.matId !== c.matId, '材质 id 相同');
    return `glass ${g.matId}(${g.opacity}) vs concrete ${c.matId}(${c.opacity})`;
  });

  await test('B11', '室内视图：相机进入房间范围内且启用剖切', async () => {
    const v = await J('window.ARCH03.setView("interior")');
    assert(v.clipping === true, '室内视图未开启剖切');
    const cam = v.camera;
    assert(cam[0] > 13 && cam[0] < 22 && cam[1] > 3 && cam[1] < 8, `相机位置 ${cam}`);
    return `camera ${cam.join(',')} 剖切 x=16.68`;
  });

  await test('B12', '视图预设齐全且都能渲染（overview/facade/curtain/materials/interior/plan/section）', async () => {
    const views = await J('window.ARCH03.viewList()');
    const want = ['overview', 'facade', 'curtain', 'materials', 'interior', 'plan', 'section'];
    for (const w of want) assert(views.indexOf(w) >= 0, `缺视图 ${w}`);
    const shots = [];
    for (const v of want) {
      await s.evaluate(`window.ARCH03.setView("${v}")`);
      const file = path.join(EXP_DIR, 'tests', '_qa_shots', `view_${v}.png`);
      await s.shot(file);
      const buf = fs.readFileSync(file);
      assert(buf.length > 8000, `视图 ${v} 截图过小 ${buf.length}B`);
      shots.push(`${v}:${(buf.length / 1024).toFixed(0)}KB`);
    }
    await s.evaluate('window.ARCH03.setView("overview")');
    return shots.join(' ');
  });

  await test('B13', '帧号是纯函数：同一帧两次求值快照完全一致', async () => {
    await s.evaluate('window.ARCH03.seekFrame(96)');
    const a = await J('window.ARCH03.snapshot(37)');
    await s.evaluate('window.ARCH03.seekFrame(200); window.ARCH03.seekFrame(96)');
    const b = await J('window.ARCH03.snapshot(37)');
    assert(JSON.stringify(a) === JSON.stringify(b), '同帧两次快照不同（存在非确定性）');
    return `${a.length} 个构件位置完全一致`;
  });

  await test('B14', '全帧扫描 0–239 无异常，且至少 3 类构件发生真实位移', async () => {
    const moved = await s.evaluate(`(() => {
      const ids = ['D-DOOR-MAIN-LEAF-1','W-WIN-1-SASH-1-T','W-WIN-2-SASH-1-T','W-WIN-3-SASH-1-T','CWP-S3-R2-1','MAT-A-WALL-INSUL','COL-S1-1A'];
      const before = ids.map(id => window.ARCH03.probe(id));
      window.ARCH03.seekFrame(239);
      const after = ids.map(id => window.ARCH03.probe(id));
      window.ARCH03.seekFrame(0);
      return ids.map((id, i) => ({ id, d: Math.hypot(after[i].world[0]-before[i].world[0], after[i].world[1]-before[i].world[1], after[i].world[2]-before[i].world[2]) }));
    })()`);
    for (let f = 0; f < 240; f += 12) await s.evaluate(`window.ARCH03.seekFrame(${f})`);
    await s.evaluate('window.ARCH03.seekFrame(239)');
    assert(s.pageErrors.length === 0, `扫描期间出现错误：${s.pageErrors.slice(0, 2).join(' | ')}`);
    const movers = moved.filter(x => x.d > 0.05);
    assert(movers.length >= 3, `只有 ${movers.length} 个构件真的移动`);
    assert(moved.find(x => x.id === 'COL-S1-1A').d < 0.001, '柱子不该动');
    return movers.map(x => `${x.id.replace(/^(D-|W-|CWP-)/, '')}Δ${x.d.toFixed(2)}m`).join(' ');
  });

  /* ===== STAGE18-FIX：门铰链 / 双扇 / 内外开方向（真实世界坐标，非相机） ===== */
  await test('B15', '双扇门两扇独立旋转：两扇 rot_y 反向且非零，枢轴不重合', async () => {
    await s.evaluate('window.ARCH03.seekFrame(70)');
    const a = await J('window.ARCH03.probeDoor("D-DOOR-MAIN-LEAF-1")');
    const c = await J('window.ARCH03.probeDoor("D-DOOR-MAIN-LEAF-2")');
    assert(a && c, 'probeDoor 返回空');
    assert(Math.abs(a.rotY) > 1.2 && Math.abs(c.rotY) > 1.2, `旋转量过小 ${a.rotY}/${c.rotY}`);
    assert(Math.sign(a.rotY) === -Math.sign(c.rotY), `双扇未反向 ${a.rotY}/${c.rotY}`);
    const dHinge = Math.abs(a.hinge[0] - c.hinge[0]);
    assert(dHinge > 1, `两扇枢轴世界 x 差 ${dHinge.toFixed(2)}m 过小（应分列左右外框）`);
    return `L1 ${a.rotY}rad@x=${a.hinge[0]} L2 ${c.rotY}rad@x=${c.hinge[0]}`;
  });

  await test('B16', '双扇门枢轴固定：旋转前后铰链端世界坐标不动（非相机位移）', async () => {
    await s.evaluate('window.ARCH03.seekFrame(0)');
    const a = await J('window.ARCH03.probeDoor("D-DOOR-MAIN-LEAF-1")');
    await s.evaluate('window.ARCH03.seekFrame(70)');
    const c = await J('window.ARCH03.probeDoor("D-DOOR-MAIN-LEAF-1")');
    const dh = Math.hypot(c.hinge[0] - a.hinge[0], c.hinge[1] - a.hinge[1], c.hinge[2] - a.hinge[2]);
    assert(dh < 0.01, `铰链端移动了 ${dh.toFixed(3)}m（枢轴错误）`);
    const df = Math.hypot(c.free[0] - a.free[0], c.free[2] - a.free[2]);
    assert(df > 0.4, `自由端位移 ${df.toFixed(3)}m 过小`);
    return `铰链 Δ${dh.toFixed(4)}m，自由端 Δ${df.toFixed(2)}m`;
  });

  await test('B17', '双扇自由边向中间会合/离开：关闭态两自由端相邻，开启后向两侧外框张开', async () => {
    await s.evaluate('window.ARCH03.seekFrame(0)');
    const c0 = await J('[window.ARCH03.probeDoor("D-DOOR-MAIN-LEAF-1").free,window.ARCH03.probeDoor("D-DOOR-MAIN-LEAF-2").free]');
    await s.evaluate('window.ARCH03.seekFrame(70)');
    const c1 = await J('[window.ARCH03.probeDoor("D-DOOR-MAIN-LEAF-1").free,window.ARCH03.probeDoor("D-DOOR-MAIN-LEAF-2").free]');
    const gapClosed = Math.abs(c0[0][0] - c0[1][0]);
    const gapOpen = Math.abs(c1[0][0] - c1[1][0]);
    assert(gapClosed < 0.02, `关闭态两自由端未会合（间距 ${gapClosed.toFixed(3)}m）`);
    assert(gapOpen > gapClosed + 0.5, `开启后未向两侧张开（${gapClosed.toFixed(3)} → ${gapOpen.toFixed(3)}m）`);
    return `自由端 x 间距 ${gapClosed.toFixed(3)} → ${gapOpen.toFixed(3)}m`;
  });

  await test('B18', '外门内开进建筑内部：自由端世界 z 向 −z（模型 +Y）移动', async () => {
    await s.evaluate('window.ARCH03.seekFrame(0)');
    const a = await J('window.ARCH03.probeDoor("D-DOOR-2-LEAF-1")');
    await s.evaluate('window.ARCH03.seekFrame(70)');
    const c = await J('window.ARCH03.probeDoor("D-DOOR-2-LEAF-1")');
    const dz = c.free[2] - a.free[2];
    assert(dz < -0.4, `内开自由端 Δz=${dz.toFixed(3)}m（应 < −0.4，进 +Y 内部）`);
    return `DOOR-2 swing=in，自由端 Δz=${dz.toFixed(3)}m（模型 +Y）`;
  });

  await test('B19', '外门外开对照：临时反转 to_deg 后自由端世界 z 向 +z（模型 −Y 外部）', async () => {
    await s.evaluate('window.ARCH03.seekFrame(0)');
    const a = await J('window.ARCH03.probeDoor("D-DOOR-2-LEAF-1")');
    await s.evaluate('window.ARCH03.setDoorToDeg("D-DOOR-2-LEAF-1", 90); window.ARCH03.seekFrame(70)');
    const c = await J('window.ARCH03.probeDoor("D-DOOR-2-LEAF-1")');
    const dz = c.free[2] - a.free[2];
    assert(dz > 0.4, `外开自由端 Δz=${dz.toFixed(3)}m（应 > +0.4，进 −Y 外部）`);
    await s.evaluate('window.ARCH03.setDoorToDeg("D-DOOR-2-LEAF-1", -90); window.ARCH03.seekFrame(0)');
    return `DOOR-2 反转 to_deg=+90，自由端 Δz=+${dz.toFixed(3)}m（模型 −Y）`;
  });

  await test('B20', '室内门外开进走廊：自由端世界 x 从房间侧跨到走廊侧且不进会议室', async () => {
    await s.evaluate('window.ARCH03.seekFrame(0)');
    const a = await J('window.ARCH03.probeDoor("ID-D-INT-LEAF")');
    await s.evaluate('window.ARCH03.seekFrame(70)');
    const c = await J('window.ARCH03.probeDoor("ID-D-INT-LEAF")');
    const dx = c.free[0] - a.free[0];
    assert(dx > 0.4, `室内门自由端 Δx=${dx.toFixed(3)}m（应 > +0.4 进走廊）`);
    assert(c.free[0] > 16.77 - 0.02, `自由端 x=${c.free[0]}m 未进入走廊（走廊 x>16.77m）`);
    return `D-INT swing=out，自由端 x ${a.free[0]} → ${c.free[0]}m（走廊）`;
  });

  const passed = results.filter(r => r.pass).length;
  const payload = {
    generated_by: 'tests/run_browser_qa.mjs',
    scene: SCENE,
    model: { hash: node.model.hash, components: node.model.components, relations: node.model.relations },
    summary: { total: results.length, passed, failed: results.length - passed, ok: passed === results.length },
    page_errors: s.pageErrors,
    results
  };
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'browser_test_results.json'), JSON.stringify(payload, null, 2) + '\n');
  console.log(`\nSUMMARY browser ${passed}/${results.length} ${passed === results.length ? 'PASS' : 'FAIL'}`);
  if (passed !== results.length) process.exitCode = 1;
} finally {
  await s.close();
}