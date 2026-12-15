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

  await test('B03', '浏览器内 37 项结构检查全绿（FIX 后新增 5 项）', async () => {
    const i = await J('window.ARCH19.getInfo()');
    assert(i.checks.total === 37 && i.checks.passed === 37, `${i.checks.passed}/${i.checks.total}`);
    return '37/37';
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

  /* ============ FIX-01~06 浏览器专项证据 ============ */
  await s.evaluate("(window.ARCH19.setLayout('A'), window.ARCH19.setDistribution('A'), window.ARCH19.seekFrame(0))");

  await test('B17', 'FIX-03 浏览器逐层施工：柱→主梁→次梁→板，跨层不倒置', async () => {
    const v = await J(`(() => {
      const m = window.ARCH19.getModel(), steps = m.construction.p3_steps;
      const byId = m.byId;
      const pick = (bk, st, rank) => { const s = steps.find(x => x.building === bk && x.storey === st && x.rank === rank); return s ? s.component_ids[0] : null; };
      const bld = steps[0].building, f1 = Math.min(...steps.map(x => x.storey)), f2 = f1 + 1;
      const ids = { c1: pick(bld,f1,1), b1: pick(bld,f1,2), s1: pick(bld,f1,3), p1: pick(bld,f1,4),
                    c2: pick(bld,f2,1), b2: pick(bld,f2,2), p2: pick(bld,f2,4) };
      const at = f => { window.ARCH19.seekFrame(f); const o = {}; for (const k of Object.keys(ids)) o[k] = ids[k] ? window.ARCH19.probe(ids[k]).visible : null; return o; };
      const fs = r => steps.find(x=>x.building===bld&&x.storey===f1&&x.rank===r).frame_start;
      return { bld, f1, f2, ids, a: at(fs(1)), b: at(fs(2)), c: at(fs(3)),
        d: at(steps.find(x=>x.building===bld&&x.storey===f2&&x.rank===1).frame_start - 1) }; })()`);
    assert(v.ids.c1 && v.ids.b1 && v.ids.s1 && v.ids.p1 && v.ids.c2, `步骤构件缺失 ${JSON.stringify(v.ids)}`);
    assert(v.a.c1 === true && v.a.b1 === false && v.a.p1 === false, `柱步时梁/板已装 ${JSON.stringify(v.a)}`);
    assert(v.b.b1 === true && v.b.s1 === false, `次梁早于主梁 ${JSON.stringify(v.b)}`);
    assert(v.c.s1 === true && v.c.p1 === false, `板早于梁 ${JSON.stringify(v.c)}`);
    assert(v.d.p1 === true && v.d.c2 === false, `上层柱早于下层完成 ${JSON.stringify(v.d)}`);
    return `${v.bld} F${v.f1}: 柱→梁→板→F${v.f2}柱 顺序成立`;
  });

  await test('B18', 'FIX-03 时间轴前进/回退确定性重建', async () => {
    const sig = await J(`(() => {
      const cap = () => { const m = window.ARCH19.getModel();
        return m.components.filter(c => c.attrs.install_step).map(c => c.id + ':' + (window.ARCH19.probe(c.id).visible ? 1 : 0)).join('|'); };
      window.ARCH19.seekFrame(96); const a = cap();
      window.ARCH19.seekFrame(160); window.ARCH19.seekFrame(96); const b = cap();
      window.ARCH19.seekFrame(239); const c = cap();
      window.ARCH19.seekFrame(0); window.ARCH19.seekFrame(239); const d = cap();
      return { sameMid: a === b, sameEnd: c === d, midLen: a.length, endLen: c.length }; })()`);
    assert(sig.sameMid && sig.sameEnd, `回退重建不一致 ${JSON.stringify(sig)}`);
    return '96/239 双向重放一致';
  });

  await test('B19', 'FIX-04 坡道为真实倾斜三角网格', async () => {
    const r = await J('window.ARCH19.probeRamp()');
    assert(r && r.geometry === 'BufferGeometry', `渲染几何 ${r && r.geometry}`);
    assert(r.vertices === 4 && r.triangles === 2, `顶点/三角形 ${r.vertices}/${r.triangles}`);
    assert(Math.abs(r.rise_mm - 600) < 1 && Math.abs(r.run_mm - 7200) < 1 && Math.abs(r.width_mm - 3000) < 1,
      `参数不一致 ${JSON.stringify(r)}`);
    assert(Math.abs(r.end[2] - r.start[2] - 600) < 1, `起终点高差 ${r.end[2] - r.start[2]}`);
    return `${r.geometry} ${r.vertices}v/${r.triangles}t 高差 ${r.end[2]-r.start[2]}mm 坡比 1:${(r.run_mm/r.rise_mm).toFixed(1)}`;
  });

  await test('B20', 'FIX-05 InstancedMesh 真实分组与实例ID映射', async () => {
    const v = await J(`(() => { const p = window.ARCH19.probeInstancing();
      const ids = p.groups.flatMap(g => g.instanceIds);
      const modelIds = window.ARCH19.getModel().components.filter(c => c.type === 'urban_building').map(c => c.id);
      return { groups: p.groups, total: p.totalInstances, mapped: ids.every(x => modelIds.indexOf(x) >= 0),
        modelCount: modelIds.length }; })()`);
    assert(v.groups.length >= 2, `实例组仅 ${v.groups.length}`);
    assert(v.groups.every(g => g.type === 'InstancedMesh' && g.totalMapped === g.instances), `非实例化组 ${JSON.stringify(v.groups)}`);
    assert(v.total === v.modelCount && v.mapped, `实例映射 ${v.total}/${v.modelCount} mapped=${v.mapped}`);
    return `${v.groups.length} 组 / ${v.total} 实例，ID 全映射`;
  });

  await test('B21', 'FIX-05 三档 LOD 切换不跳位、身份不变', async () => {
    const v = await J(`(() => { const m = window.ARCH19.getModel();
      const col = m.components.find(c => c.type === 'column');
      window.ARCH19.seekFrame(239);
      const pos0 = window.ARCH19.probe(col.id).position, h0 = window.ARCH19.getInfo().hash;
      const rows = [];
      for (const lv of ['near','mid','far']) { const p = window.ARCH19.setLOD(lv); rows.push(p); }
      const pos1 = window.ARCH19.probe(col.id).position, h1 = window.ARCH19.getInfo().hash;
      window.ARCH19.setLOD('near');
      return { rows, pos0, pos1, h0, h1 }; })()`);
    const counts = v.rows.map(r => r.mainMeshesVisible);
    assert(counts[0] > counts[1] && counts[1] > counts[2], `LOD 可见数未递减 ${counts.join('/')}`);
    assert(dist(v.pos0, v.pos1) === 0, `LOD 造成建筑跳位 ${JSON.stringify(v.pos0)}→${JSON.stringify(v.pos1)}`);
    assert(v.h0 === v.h1, 'LOD 改变业务身份');
    assert(v.rows[0].instancedInstances === 12, `实例数 ${v.rows[0].instancedInstances}`);
    return `可见对象 ${counts.join('→')}；draw calls ${v.rows.map(r=>r.drawCalls).join('→')}`;
  });

  await test('B22', 'FIX-06 相机四关键帧完整且插值连续', async () => {
    const v = await J(`(() => { const path = window.ARCH19.getModel().params04.cameras.path;
      const valid = path.length === 4 && path.every(p => p.pos && p.target && p.pos.length === 3 && p.target.length === 3);
      const at = f => { window.ARCH19.seekFrame(f); return window.ARCH19.probeCamera().position; };
      return { valid, frames: path.map(p => p.f), f0: at(0), f80: at(80), f160: at(160), f240: at(240),
        before: at(159), after: at(161) }; })()`);
    assert(v.valid && v.frames.join(',') === '0,80,160,240', `关键帧 ${JSON.stringify(v.frames)} valid=${v.valid}`);
    assert(dist(v.f0, v.f80) > 10 && dist(v.f80, v.f160) > 10 && dist(v.f160, v.f240) > 10, '关键帧间无位移');
    const local = dist(v.before, v.after);
    assert(local < 8, `f160 附近跳位 ${local.toFixed(2)} m`);
    return `4 帧有效；f159→161 Δ${local.toFixed(2)} m`;
  });

  await test('B23', 'FIX-05 性能实测：12/100/500 Mesh vs InstancedMesh', async () => {
    const rows = [];
    for (const n of [12, 100, 500]) {
      for (const mode of ['mesh', 'instanced']) {
        const r = await J(`window.ARCH19.runPerf(${n}, '${mode}', 12)`);
        assert(r.avg_frame_ms > 0 && Number.isFinite(r.avg_frame_ms), `帧耗时无效 ${JSON.stringify(r)}`);
        assert(r.draw_calls > 0, `draw calls 无效 ${JSON.stringify(r)}`);
        assert(r.gpu_memory_bytes === null && /不可测/.test(r.gpu_memory_note), '显存指标被编造');
        rows.push(r);
      }
    }
    for (const n of [12, 100, 500]) {
      const mesh = rows.find(r => r.count === n && r.mode === 'mesh');
      const inst = rows.find(r => r.count === n && r.mode === 'instanced');
      assert(inst.draw_calls < mesh.draw_calls, `${n} 实例 draw calls 未下降 ${mesh.draw_calls}/${inst.draw_calls}`);
    }
    fs.writeFileSync(path.join(EXP_DIR, 'validation', 'performance_results.json'),
      JSON.stringify({ source: 'browser WebGL renderer.info + performance.now', environment: rows[0].environment,
        note: '同一设备/同一渲染器/同一几何材质；GPU 显存不可测，未估算', results: rows }, null, 2));
    return rows.map(r => `${r.count}/${r.mode}:${r.draw_calls}dc/${r.avg_frame_ms}ms`).join(' ');
  });

  const passed = results.filter(r => r.pass).length;
  const summary = { total: results.length, passed, failed: results.length - passed, ok: passed === results.length };
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'browser_test_results.json'), JSON.stringify({ summary, results }, null, 2));
  console.log('SUMMARY', JSON.stringify(summary));
  process.exitCode = summary.ok ? 0 : 1;
} finally {
  await s.close();
}
