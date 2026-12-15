/* ArchitectureFoundation04 / Stage 19 unified model builder.
 *
 * 统一模型：ARCH-13 场地 + ARCH-14 施工 + ARCH-15 街区 + ARCH-16 程序化。
 * 四门课程不是孤立样例：同一 model 派生出 components / relations / construction / kinematics / spaces。
 *
 * 复用（不复制实现）：
 *   - units / geometry：require ArchitectureFoundation01（底层未改一行）
 *   - 参数化构件规则：沿用 Stage16 的"轴网 + 楼层 + 截面"驱动（本文件按场地尺度重写生成器）
 *   - 关系表达 {id, kind, from, to, plane, note} 与哈希：沿用 Stage17/18 范式
 *
 * 几何内核仍是 AABB：box 盒体；道路/红线/控制线是"空间占位"盒体（非实体墙），
 * 不得把 AABB 通过当成规范符合性（GAP-109/118/122 延续）。
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || require('../../../ArchitectureFoundation01/src/core/units.js');
  const cfg = ARCHKB.demoParams04 || require('../../config/demo.js');

  const TOL = units.TOL_MM;

  function mk(id, type, group, system, role, x0, x1, y0, y1, z0, z1, attrs) {
    const bbox = { min: [x0, y0, z0], max: [x1, y1, z1] };
    const size = [x1 - x0, y1 - y0, z1 - z0];
    return {
      id, type, group, system, role, bbox, size,
      center: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
      z_range: [z0, z1], volume_mm3: size[0] * size[1] * size[2],
      attrs: Object.assign({}, attrs || {})
    };
  }

  function overlap2(A, B) {
    const x = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0);
    const y = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0);
    return (x > TOL && y > TOL) ? x * y : 0;
  }

  /* FIX-08：full hash 的单一真值函数。build 与负向测试共用，避免"测试复刻算法"的假证据。
   * units.stableStringify 对对象键排序 → 字段书写顺序不影响结果；数组顺序参与哈希。 */
  function fullHashPayload(m) {
    const P = m.params || {};
    const p4 = m.params04 || {};
    const urbanCfg = p4.urban || {};
    const constr = p4.construction || {};
    const c = m.construction || {};
    return {
      schema: 'stage19-full-v2',
      geometry: m.components.map(x => ({ i: x.id, t: x.type, b: x.bbox, s: x.size })),
      layout_identity: { key: m.layoutKey, layout: m.layout },
      distribution_identity: { key: m.distribKey, distribution: urbanCfg.distributions[m.distribKey] || null },
      construction: {
        phases: constr.phases,
        sequence: constr.sequence,
        phase_frames: constr.phase_frames,
        tempIds: c.tempIds,
        componentPhase: c.componentPhase,
        p3_steps: c.p3_steps,
        componentInstallStep: c.componentInstallStep
      },
      kinematics: m.kinematics,
      cameras: { path: P.cameras && P.cameras.path },
      timeline: { frames: P.timeline && P.timeline.frames, layout_switch: P.timeline && P.timeline.layout_switch }
    };
  }
  function hashFullOf(m) { return units.hashOf(fullHashPayload(m)); }
  function hashGeometryOf(m) {
    return units.hashOf(m.components.map(x => ({ i: x.id, t: x.type, b: x.bbox, s: x.size })));
  }

  const csOf = deg => Math.round(Math.cos((deg || 0) * Math.PI / 180));
  const snOf = deg => Math.round(Math.sin((deg || 0) * Math.PI / 180));

  /* FIX-01：统一建筑局部→世界变换。局部原点 (0,0)，范围 [0,W]×[0,D]，
   * 旋转中心为局部形心 (W/2,D/2)；loc.x0/y0 是旋转后世界 AABB 左下角。
   * 所有构件、轴网节点、基础、围护、屋面、室内与 footprint 必须共用同一 xf。 */
  function makeXform(loc, W, D) {
    const rot = loc.rot || 0;
    const rad = rot * Math.PI / 180;
    /* 仅支持 0/90/180/270，取整避免 6e-17 级浮点漂移 */
    const cs = Math.round(Math.cos(rad)), sn = Math.round(Math.sin(rad));
    const swap = (rot === 90 || rot === 270);
    const AW = swap ? D : W, AD = swap ? W : D;
    const cx = W / 2, cy = D / 2;
    const wx = loc.x0 + AW / 2, wy = loc.y0 + AD / 2;
    const T = (u, v) => {
      const du = u - cx, dv = v - cy;
      return [wx + du * cs - dv * sn, wy + du * sn + dv * cs];
    };
    /* 局部轴对齐盒 [u0,u1]×[v0,v1] → 世界 AABB（四角变换取包围） */
    const TBox = (u0, u1, v0, v1) => {
      const pts = [T(u0, v0), T(u1, v0), T(u0, v1), T(u1, v1)];
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      return [Math.min.apply(null, xs), Math.max.apply(null, xs),
        Math.min.apply(null, ys), Math.max.apply(null, ys)];
    };
    return { rot, W, D, AW, AD, cx, cy, wx, wy, T, TBox };
  }

  function build(rawOverride) {
    const P = Object.assign({}, cfg);
    const override = rawOverride || {};
    const site = Object.assign({}, P.site, override.site || {});
    const bldCfg = Object.assign({}, P.buildings, override.buildings || {});
    const urbanCfg = Object.assign({}, P.urban, override.urban || {});
    const constr = Object.assign({}, P.construction, override.construction || {});
    const layoutKey = (override.layout && site.layouts[override.layout]) ? override.layout : site.default_layout;
    const distribKey = (override.distribution && urbanCfg.distributions[override.distribution]) ? override.distribution : urbanCfg.default_distribution;
    const layout = site.layouts[layoutKey];

    const comps = [];
    const relations = [];
    const spaces = [];
    const construction = { phases: constr.phases, sequence: constr.sequence, componentPhase: {}, dependencies: [], lifts: constr.lifts, tempIds: [] };
    const kinematics = [];
    const push = c => { comps.push(c); return c; };
    const rel = (id, kind, from, to, note, extra) => relations.push(Object.assign({
      id, kind, from, to, tolerance_mm: TOL, note
    }, extra || {}));

    const boundary = site.boundary;
    const datum = site.datum_level_mm;

    /* =============== ARCH-13：场地边界、控制线、台地、道路、出入口 =============== */
    const lineW = 120;
    push(mk('SITE-REDLINE', 'site_boundary', 'site', 'SITE', 'boundary',
      boundary.x0, boundary.x1, boundary.y0, boundary.y1, datum - 20, datum,
      { kind: 'property_line', note: '用地红线（教学假设地块，非产权数据）' }));
    /* 控制线 = 红线内缩 setbacks */
    const ctl = {
      x0: boundary.x0 + site.setbacks.west, x1: boundary.x1 - site.setbacks.east,
      y0: boundary.y0 + site.setbacks.south, y1: boundary.y1 - site.setbacks.north
    };
    push(mk('SITE-CONTROL', 'control_line', 'site', 'SITE', 'boundary',
      ctl.x0, ctl.x1, ctl.y0, ctl.y1, datum - 20, datum,
      { kind: 'building_control_line', inset: site.control_inset, note: '建筑控制线：建筑不得越过' }));
    spaces.push({ id: 'SITE-REDLINE', kind: 'site', x0: boundary.x0, x1: boundary.x1, y0: boundary.y0, y1: boundary.y1 });
    spaces.push({ id: 'SITE-CONTROL', kind: 'control', x0: ctl.x0, x1: ctl.x1, y0: ctl.y0, y1: ctl.y1 });

    for (const t of site.terraces) {
      push(mk('TERRACE-' + t.id, 'terrace', 'site', 'SITE', 'ground',
        boundary.x0, boundary.x1, t.y0, t.y1, t.z - 200, t.z,
        { terrace: t.id, level_mm: t.z, note: '场地台地：南低北高，高差 ' + (site.terraces[1].z - site.terraces[0].z) + ' mm' }));
      spaces.push({ id: 'TERRACE-' + t.id, kind: 'terrace', x0: boundary.x0, x1: boundary.x1, y0: t.y0, y1: t.y1, z: t.z });
    }
    const ramp = site.ramp;
    /* FIX-04：坡面为真实倾斜三角网格（局部 mm）。起点接南台地(z=0)，终点接北台地(z=rise)。
     * 顶点顺序：低台地左右两点(a,b) + 高台地左右两点(c,d)；三角形 a-b-c 与 b-d-c。 */
    const rp0 = ramp.start, rp1 = ramp.end, halfW = ramp.width_mm / 2;
    const rampVertices = [
      [rp0[0] - halfW, rp0[1], rp0[2]], // a 低-左
      [rp0[0] + halfW, rp0[1], rp0[2]], // b 低-右
      [rp1[0] - halfW, rp1[1], rp1[2]], // c 高-左
      [rp1[0] + halfW, rp1[1], rp1[2]]  // d 高-右
    ];
    const rampSurface = {
      start: rp0.slice(), end: rp1.slice(), direction: ramp.direction,
      width_mm: ramp.width_mm,
      horizontal_run_mm: Math.hypot(rp1[0] - rp0[0], rp1[1] - rp0[1]),
      rise_mm: rp1[2] - rp0[2],
      slope_ratio: Math.hypot(rp1[0] - rp0[0], rp1[1] - rp0[1]) / (rp1[2] - rp0[2]),
      vertices: rampVertices, triangles: [[0, 1, 2], [1, 3, 2]],
      note: ramp.note
    };
    push(mk('SITE-RAMP', 'ramp', 'site', 'SITE', 'access',
      ramp.x0, ramp.x1, ramp.y0, ramp.y1, Math.min(rp0[2], rp1[2]), Math.max(rp0[2], rp1[2]),
      { kind: 'accessible_ramp', surface: rampSurface,
        rise_mm: rampSurface.rise_mm, run_mm: rampSurface.horizontal_run_mm,
        slope_ratio: rampSurface.slope_ratio, note: ramp.note }));

    for (const rd of site.roads) {
      push(mk(rd.id, 'road', 'site', 'SITE', 'access',
        rd.x0, rd.x1, rd.y0, rd.y1, datum - 30, datum,
        { role: rd.role, note: '场地道路空间占位（非路面结构设计）' }));
      spaces.push({ id: rd.id, kind: 'road', x0: rd.x0, x1: rd.x1, y0: rd.y0, y1: rd.y1 });
    }
    let lastGateBox = null;
    const bboxOfLastGate = () => lastGateBox;
    for (const g of site.gates) {
      const isS = g.side === 'S';
      /* 门是出入口通道：从红线边界延伸到内侧环路，因此与道路真实相接 */
      push(mk(g.id, 'gate', 'site', 'SITE', 'access',
        isS ? g.x0 : boundary.x1 - (site.roads.find(r=>r.id==='RD-RING-E') ? (boundary.x1 - site.roads.find(r=>r.id==='RD-RING-E').x0) + lineW : lineW),
        isS ? g.x1 : boundary.x1,
        isS ? boundary.y0 : g.y0,
        isS ? (site.roads.find(r=>r.id==='RD-RING-S') ? site.roads.find(r=>r.id==='RD-RING-S').y1 + lineW : boundary.y0 + lineW) : g.y1,
        datum - 20, datum, { side: g.side, role: g.role, note: g.note }));
      lastGateBox = { x0: comps[comps.length - 1].bbox.min[0], x1: comps[comps.length - 1].bbox.max[0],
        y0: comps[comps.length - 1].bbox.min[1], y1: comps[comps.length - 1].bbox.max[1] };
      /* 出入口必须接到某条道路 */
      const gateBox = bboxOfLastGate();
      const gateRoad = site.roads.find(r => gateBox && overlap2(gateBox,
        { x0: r.x0, x1: r.x1, y0: r.y0, y1: r.y1 }) > 0);
      if (gateRoad) rel('REL-' + g.id + '-ROAD', 'gate_to_road', g.id, gateRoad.id, '出入口接场地道路');
      else rel('REL-' + g.id + '-ORPHAN', 'orphan_gate', g.id, '__MISSING__', '出入口未接任何道路（负向证据）');
    }
    for (const p of site.plazas) {
      push(mk(p.id, 'plaza', 'site', 'SITE', 'open_space', p.x0, p.x1, p.y0, p.y1, datum - 25, datum,
        { role: p.role, note: '广场开放空间占位' }));
      spaces.push({ id: p.id, kind: 'plaza', x0: p.x0, x1: p.x1, y0: p.y0, y1: p.y1 });
    }
    for (const gr of site.greens) {
      push(mk(gr.id, 'green', 'site', 'SITE', 'open_space', gr.x0, gr.x1, gr.y0, gr.y1, datum - 20, datum,
        { note: '绿地空间占位（不含植被几何）' }));
    }

    /* =============== ARCH-16：参数化建筑生成器（轴网 + 楼层 + 体量） =============== */
    /* 台地标高：按建筑中心 y 选台地 */
    const terraceZ = cy => site.terraces.find(t => cy >= t.y0 && cy < t.y1) || site.terraces[0];
    /* 轴号：x 轴 1..n，y 轴 A..n */
    const axisX = i => String(i + 1);
    const axisY = i => String.fromCharCode(65 + i);
    const buildingSpecs = [];

    function placeBuilding(key, spec, loc) {
      const xs = spec.x_spans, ys = spec.y_spans;
      const W = xs[xs.length - 1], D = ys[ys.length - 1];
      const rot = loc.rot || 0;
      /* FIX-01：唯一变换；platform/构件/footprint/buildingSpecs 全部取自 xf */
      const xf = makeXform(loc, W, D);
      const tz = terraceZ(xf.wy);
      const z0 = tz.z;
      const ch = xf.TBox(0, W, 0, D);
      const meta = { building: key, rot_deg: rot, base_x: loc.x0, base_y: loc.y0, base_z: z0,
        rot_center_local: [xf.cx, xf.cy], rot_center_world: [xf.wx, xf.wy, z0],
        rot_matrix: [csOf(rot), -snOf(rot), snOf(rot), csOf(rot)],
        bays_x: xs.length - 1, bays_y: ys.length - 1, storeys: spec.storeys };
      /* footprint 与 buildingSpecs 使用同一世界 AABB（不再手填未旋转旧范围） */
      buildingSpecs.push(Object.assign({ key }, meta, { x0: ch[0], x1: ch[1], y0: ch[2], y1: ch[3], z: z0 }));
      spaces.push({ id: key + '-FOOTPRINT', kind: 'footprint', x0: ch[0], x1: ch[1], y0: ch[2], y1: ch[3], z: z0 });

      const phaseOf = type => {
        const row = constr.sequence.find(s => s.type === type);
        return row ? row.phase : 5;
      };
      const add = (id, type, group, role, ax0, ax1, ay0, ay1, az0, az1, extra) => {
        const c = push(mk(id, type, group, 'BUILDING', role, ax0, ax1, ay0, ay1, az0, az1,
          Object.assign({}, meta, extra || {})));
        const ph = phaseOf(type);
        c.attrs.phase = ph;
        construction.componentPhase[id] = ph;
        return c;
      };

      /* 基础：每柱位一块（P2）。教学假设，不做承载力验算（GAP-110 延续） */
      for (let iy = 0; iy < ys.length; iy++) {
        for (let ix = 0; ix < xs.length; ix++) {
          const fb = xf.TBox(xs[ix] - 450, xs[ix] + 450, ys[iy] - 450, ys[iy] + 450);
          const id = key + '-FND-' + axisX(ix) + axisY(iy);
          add(id, 'foundation', 'structure', 'structural',
            fb[0], fb[1], fb[2], fb[3], z0 - 900, z0,
            { axis: axisX(ix) + axisY(iy), local_center: [xs[ix], ys[iy]],
              world_center: xf.T(xs[ix], ys[iy]), note: '独立基础（教学假设 900×900×900）' });
        }
      }
      /* 逐层：柱 → 梁 → 板 → 围护 → 屋面/隔墙/吊顶 */
      for (let lv = 1; lv <= spec.storeys; lv++) {
        const fl = z0 + (lv - 1) * spec.storey_mm;
        const top = fl + spec.storey_mm;
        /* 柱：同一 xf 变换（FIX-01） */
        for (let iy = 0; iy < ys.length; iy++) {
          for (let ix = 0; ix < xs.length; ix++) {
            const cb = xf.TBox(xs[ix] - spec.col.w / 2, xs[ix] + spec.col.w / 2,
              ys[iy] - spec.col.d / 2, ys[iy] + spec.col.d / 2);
            const id = key + `-F${lv}-COL-${axisX(ix)}${axisY(iy)}`;
            add(id, 'column', 'structure', 'structural',
              cb[0], cb[1], cb[2], cb[3], fl, top - spec.slab_mm,
              { axis: axisX(ix) + axisY(iy), storey: lv,
                local_center: [xs[ix], ys[iy]], world_center: xf.T(xs[ix], ys[iy]),
                support_z: lv === 1 ? z0 : z0 + (lv - 1) * spec.storey_mm,
                note: '框架柱（教学截面）' });
            if (lv === 1) {
              const fnd = key + '-FND-' + axisX(ix) + axisY(iy);
              rel(`REL-${id}-FND`, 'column_on_foundation', fnd, id, '柱落于独立基础', { plane: 'z', contact_z: z0 });
            }
          }
        }
        /* 主梁（局部 x 向）+ 次梁（局部 y 向），均经同一 xf 变换 */
        for (let iy = 0; iy < ys.length; iy++) {
          for (let ix = 0; ix < xs.length - 1; ix++) {
            const bb = xf.TBox(xs[ix], xs[ix + 1], ys[iy] - spec.beam_main.w / 2, ys[iy] + spec.beam_main.w / 2);
            const id = key + `-F${lv}-BM-${axisX(ix)}${axisY(iy)}-${axisX(ix + 1)}${axisY(iy)}`;
            add(id, 'beam', 'structure', 'structural',
              bb[0], bb[1], bb[2], bb[3],
              top - spec.slab_mm - spec.beam_main.h, top - spec.slab_mm,
              { axis: `${axisX(ix)}${axisY(iy)}-${axisX(ix + 1)}${axisY(iy)}`, storey: lv, beam_class: 'main',
                local_endpoints: [[xs[ix], ys[iy]], [xs[ix + 1], ys[iy]]],
                world_endpoints: [xf.T(xs[ix], ys[iy]), xf.T(xs[ix + 1], ys[iy])] });
            rel(`REL-${id}-L`, 'beam_end_on_column', key + `-F${lv}-COL-${axisX(ix)}${axisY(iy)}`, id,
              '梁端搭左柱', { plane: 'beam_axis' });
            rel(`REL-${id}-R`, 'beam_end_on_column', key + `-F${lv}-COL-${axisX(ix + 1)}${axisY(iy)}`, id,
              '梁端搭右柱', { plane: 'beam_axis' });
          }
        }
        for (let ix = 0; ix < xs.length; ix++) {
          for (let iy = 0; iy < ys.length - 1; iy++) {
            const bb = xf.TBox(xs[ix] - spec.beam_second.w / 2, xs[ix] + spec.beam_second.w / 2, ys[iy], ys[iy + 1]);
            const id = key + `-F${lv}-BM2-${axisX(ix)}${axisY(iy)}-${axisX(ix)}${axisY(iy + 1)}`;
            add(id, 'beam', 'structure', 'structural',
              bb[0], bb[1], bb[2], bb[3],
              top - spec.slab_mm - spec.beam_second.h, top - spec.slab_mm,
              { axis: `${axisX(ix)}${axisY(iy)}-${axisX(ix)}${axisY(iy + 1)}`, storey: lv, beam_class: 'second',
                local_endpoints: [[xs[ix], ys[iy]], [xs[ix], ys[iy + 1]]],
                world_endpoints: [xf.T(xs[ix], ys[iy]), xf.T(xs[ix], ys[iy + 1])] });
          }
        }
        /* 板：每跨一块，经 xf 变换 */
        for (let iy = 0; iy < ys.length - 1; iy++) {
          for (let ix = 0; ix < xs.length - 1; ix++) {
            const sb = xf.TBox(xs[ix], xs[ix + 1], ys[iy], ys[iy + 1]);
            const id = key + `-F${lv}-SLB-${axisX(ix)}${axisY(iy)}`;
            add(id, 'slab', 'structure', 'structural',
              sb[0], sb[1], sb[2], sb[3], top - spec.slab_mm, top,
              { bay: `${axisX(ix)}${axisY(iy)}`, storey: lv,
                local_center: [(xs[ix] + xs[ix + 1]) / 2, (ys[iy] + ys[iy + 1]) / 2] });
            rel(`REL-${id}-SUP`, 'slab_on_beam', key + `-F${lv}-BM-${axisX(ix)}${axisY(iy)}-${axisX(ix + 1)}${axisY(iy)}`, id,
              '板支承于主梁', { plane: 'z', contact_z: top - spec.slab_mm });
          }
        }
        /* 围护：四面墙段（局部坐标定义后经 xf 变换，FIX-01） */
        const wt = spec.envelope.thickness;
        const walls = [
          { id: 'S', box: xf.TBox(0, W, -wt, 0) },
          { id: 'N', box: xf.TBox(0, W, D, D + wt) },
          { id: 'W', box: xf.TBox(-wt, 0, 0, D) },
          { id: 'E', box: xf.TBox(W, W + wt, 0, D) }
        ];
        for (const w of walls) {
          const id = key + `-F${lv}-ENV-${w.id}`;
          add(id, 'envelope', 'envelope', 'non_structural', w.box[0], w.box[1], w.box[2], w.box[3], fl, top - spec.slab_mm,
            { side: w.id, storey: lv, note: '外围护墙段（教学简化；洞口与幕墙细节见 ARCH-10）' });
        }
      }
      /* 屋面 P5：经 xf 变换 */
      const roofZ = z0 + spec.storeys * spec.storey_mm;
      const rb = xf.TBox(0, W, 0, D);
      add(key + '-ROOF', 'roof', 'envelope', 'non_structural', rb[0], rb[1], rb[2], rb[3],
        roofZ - spec.slab_mm, roofZ, { note: '屋面（不含出屋面构造，GAP-115 延续）' });

      /* 室内 P5：隔墙、吊顶、面层（局部坐标经 xf 变换） */
      const px = W * 0.55;
      const pb = xf.TBox(px - 60, px + 60, 1000, D - 1000);
      add(key + '-PART', 'partition', 'interior', 'non_structural', pb[0], pb[1], pb[2], pb[3], z0, z0 + 2700,
        { storey: 1, note: '室内隔墙样板' });
      const cb = xf.TBox(200, W - 200, 200, D - 200);
      add(key + '-CEIL', 'ceiling', 'interior', 'non_structural', cb[0], cb[1], cb[2], cb[3],
        roofZ - spec.storey_mm + 2600, roofZ - spec.storey_mm + 2620,
        { storey: spec.storeys, note: '吊顶样板' });
      const fb = xf.TBox(200, W - 200, 200, D - 200);
      add(key + '-FINISH', 'finishes', 'interior', 'non_structural', fb[0], fb[1], fb[2], fb[3],
        z0 + 1, z0 + 21, { note: '地面面层样板 20 mm' });
    }

    for (const key of Object.keys(layout.buildings)) {
      if (!bldCfg[key]) continue;
      placeBuilding(key, bldCfg[key], layout.buildings[key]);
    }

    /* =============== ARCH-15：街区（地块 + 道路网 + 高度分布 + 退界） =============== */
    for (const blk of urbanCfg.blocks) {
      push(mk(blk.id, 'urban_block', 'urban', 'URBAN', 'parcel',
        blk.x0, blk.x1, blk.y0, blk.y1, datum - 15, datum,
        { note: '街区地块（由场地道路划分）' }));
      spaces.push({ id: blk.id, kind: 'block', x0: blk.x0, x1: blk.x1, y0: blk.y0, y1: blk.y1 });
    }
    /* 高度分布：每个街区按 distribution 放 3 栋不同体量建筑（不是复制一栋） */
    const urbanDist = urbanCfg.distributions[distribKey];
    const placedUrban = [];
    const reservedMain = buildingSpecs.map(bs => ({ id: bs.key, x0: bs.x0, x1: bs.x1, y0: bs.y0, y1: bs.y1 }));
    urbanCfg.blocks.forEach((blk, bi) => {
      urbanDist.forEach(([modId, u, v], mi) => {
        const mod = urbanCfg.modules.find(x => x.id === modId);
        if (!mod) return;
        const w = mod.w, d = mod.d;
        const bx = blk.x0 + (blk.x1 - blk.x0 - w) * u;
        const wantY = blk.y0 + (blk.y1 - blk.y0 - d) * v;
        /* 布局生成器：配置 u/v 是期望位。若压到主楼或已放置体量，则在本地块内
         * 沿 y 搜索最近可用位置（步长 1000 mm，边界内缩 500 mm）。这是空间关系
         * 驱动的真实避让，不是把错误位置改名为正确；无可用位置时保留冲突并让 UB7 失败。 */
        const hits = y => {
          const r = { x0: bx, x1: bx + w, y0: y, y1: y + d };
          return reservedMain.concat(placedUrban).some(o => overlap2(r, o) > 0);
        };
        let by = wantY, relocated = false;
        if (hits(wantY)) {
          const lo = blk.y0 + 500, hi = blk.y1 - d - 500;
          let best = null, bestDist = Infinity;
          for (let y = lo; y <= hi; y += 1000) {
            if (hits(y)) continue;
            const dd = Math.abs(y - wantY);
            if (dd < bestDist) { bestDist = dd; best = y; }
          }
          if (best !== null) { by = best; relocated = true; }
        }
        const tz = terraceZ(by + d / 2);
        const h = mod.storeys * 3000;
        const id = `URB-${bi + 1}-${mi + 1}-${modId}`;
        const c = push(mk(id, 'urban_building', 'urban', 'URBAN', 'massing',
          bx, bx + w, by, by + d, tz.z, tz.z + h,
          { block: blk.id, module: modId, role: mod.role, storeys: mod.storeys,
            height_mm: h, wanted_uv: [u, v], placed_v: (by - blk.y0) / (blk.y1 - blk.y0 - d),
            relocated, note: '街区体量（远景 box-only LOD；非逐构件建模）' }));
        c.attrs.phase = 5;
        construction.componentPhase[id] = 5;
        rel(`REL-${id}-PARCEL`, 'building_on_parcel', id, blk.id, '街区建筑落在地块内', { plane: 'z' });
        spaces.push({ id: id + '-FOOTPRINT', kind: 'urban_footprint', x0: bx, x1: bx + w, y0: by, y1: by + d });
        placedUrban.push({ id, x0: bx, x1: bx + w, y0: by, y1: by + d });
      });
    });

    /* =============== ARCH-14：临时设施（非永久构件） =============== */
    for (const f of constr.temp_facilities) {
      let c;
      if (f.kind === 'tower_crane') {
        c = push(mk(f.id, 'tower_crane', 'temporary', 'TEMP', 'facility',
          f.x - 400, f.x + 400, f.y - 400, f.y + 400, datum, datum + f.mast_h,
          { kind: f.kind, jib_mm: f.jib, active_phases: f.active_phases, note: f.note }));
      } else if (f.kind === 'construction_hoist') {
        c = push(mk(f.id, 'construction_hoist', 'temporary', 'TEMP', 'facility',
          f.x - 500, f.x + 500, f.y - 300, f.y + 300, datum, datum + f.h,
          { kind: f.kind, active_phases: f.active_phases, note: f.note }));
      } else {
        c = push(mk(f.id, 'scaffold', 'temporary', 'TEMP', 'facility',
          f.x0, f.x1, f.y0, f.y1, datum, datum + f.h,
          { kind: f.kind, active_phases: f.active_phases, note: f.note }));
      }
      c.attrs.temporary = true;
      c.attrs.phase = f.active_phases[0];
      construction.componentPhase[f.id] = f.active_phases[0];
      construction.tempIds.push(f.id);
    }
    /* 场地准备/基坑：施工阶段的空间占位（阶段 0/1 出现，后续被永久构件替换） */
    const clearing = push(mk('SITE-CLEARING', 'site_clearing', 'temporary', 'TEMP', 'facility',
      ctl.x0 + 2000, ctl.x1 - 2000, ctl.y0 + 2000, ctl.y1 - 2000, datum - 5, datum,
      { note: '场地准备状态占位（P0）' }));
    clearing.attrs.phase = 0; construction.componentPhase[clearing.id] = 0; construction.tempIds.push(clearing.id);
    const fence = push(mk('SITE-FENCE', 'fence', 'temporary', 'TEMP', 'facility',
      boundary.x0 + 400, boundary.x1 - 400, boundary.y0 + 400, boundary.y1 - 400, datum, datum + 1800,
      { note: '施工围挡占位（P0）' }));
    fence.attrs.phase = 0; construction.componentPhase[fence.id] = 0; construction.tempIds.push(fence.id);

    /* 永久建筑基坑：每栋一个（P1），依附建筑轴网 */
    for (const bs of buildingSpecs) {
      const id = bs.key + '-EXCAVATION';
      const c = push(mk(id, 'excavation', 'temporary', 'TEMP', 'facility',
        bs.x0 - 600, bs.x1 + 600, bs.y0 - 600, bs.y1 + 600, bs.z - 1200, bs.z,
        { building: bs.key, note: '基坑开挖空间占位（P1）' }));
      c.attrs.phase = 1; construction.componentPhase[id] = 1; construction.tempIds.push(id);
    }

    /* 施工依赖表（真实字符串引用） */
    for (const s of constr.sequence) {
      for (const d of s.depends_on || []) construction.dependencies.push({ type: s.type, phase: s.phase, depends_on: d });
    }

    /* =============== 运动学：吊装（真实平移路径）+ 塔吊回转 ===============
     * FIX-02：安装目标/目标 bbox 从实际构件推导，不再手填。
     * 坐标语义 = mesh.position 驱动的构件 bbox 中心。 */
    const compIndex = new Map(comps.map(c => [c.id, c]));
    for (const lift of constr.lifts) {
      const targetComp = compIndex.get(lift.object_id);
      if (!targetComp) {
        /* 目标构件不存在仍生成运动，但用标记让 CS9 检出（不静默跳过） */
        kinematics.push({ id: 'KIN-' + lift.id, kind: 'lift', axis: 'xyz',
          object: lift.object_id, source_position: lift.source_position,
          lift_path: [lift.source_position, lift.lift_via, lift.source_position],
          installation_target: null, expected_component_bbox: null,
          from: lift.source_position, via: lift.lift_via, to: lift.source_position,
          frames: [lift.start_frame, lift.end_frame], missing_target: true, note: lift.note });
        continue;
      }
      const instCenter = targetComp.center.slice();
      const instBBox = { min: targetComp.bbox.min.slice(), max: targetComp.bbox.max.slice() };
      /* 柱：验证柱底与基础顶吻合；梁：验证梁端与对应柱支承吻合 */
      let supportCheck = null;
      if (targetComp.type === 'column') {
        const fndId = targetComp.attrs.building + '-FND-' + targetComp.attrs.axis;
        const fnd = compIndex.get(fndId);
        supportCheck = { kind: 'column_bottom_on_foundation_top', support_id: fndId,
          column_bottom_z: instBBox.min[2], support_top_z: fnd ? fnd.bbox.max[2] : null,
          gap_mm: fnd ? instBBox.min[2] - fnd.bbox.max[2] : null };
      } else if (targetComp.type === 'beam') {
        const ends = (targetComp.attrs.world_endpoints || []).map(p => p.slice());
        const cols = [];
        for (const ep of ends) {
          let best = null, bd = Infinity;
          for (const c of comps) {
            if (c.type !== 'column' || c.attrs.storey !== targetComp.attrs.storey || c.attrs.building !== targetComp.attrs.building) continue;
            const d = Math.hypot(c.center[0] - ep[0], c.center[1] - ep[1]);
            if (d < bd) { bd = d; best = c; }
          }
          cols.push({ endpoint: ep, column_id: best ? best.id : null,
            column_center: best ? best.center.slice() : null, planar_gap_mm: best ? bd : null });
        }
        supportCheck = { kind: 'beam_ends_on_columns', ends: cols };
      }
      const path = [lift.source_position.slice(), lift.lift_via.slice(), instCenter.slice()];
      kinematics.push({
        id: 'KIN-' + lift.id, kind: 'lift', axis: 'xyz',
        object: lift.object_id, object_id: lift.object_id,
        source_position: lift.source_position.slice(), lift_path: path,
        installation_target: instCenter, expected_component_bbox: instBBox,
        installation_tolerance_mm: lift.installation_tolerance_mm,
        support_check: supportCheck,
        /* 渲染别名：路径点 = 构件中心位置（不是底面标高） */
        from: lift.source_position.slice(), via: lift.lift_via.slice(), to: instCenter.slice(),
        frames: [lift.start_frame, lift.end_frame],
        start_frame: lift.start_frame, end_frame: lift.end_frame, note: lift.note
      });
    }
    const crane = constr.temp_facilities.find(f => f.kind === 'tower_crane');
    if (crane) kinematics.push({
      id: 'KIN-CRANE-JIB', kind: 'rotate', axis: 'z', pivot: [crane.x, crane.y, datum + crane.mast_h],
      from_deg: 0, to_deg: 90, frames: [84, 140], object: crane.id, note: '塔吊臂回转（临时设施运动）'
    });

    /* 街区地块在 P0 已划定 */
    for (const c of comps) if (c.type === 'urban_block') { c.attrs.phase = 0; construction.componentPhase[c.id] = 0; }
    /* 场地永久要素（红线/控制线/台地/坡道/道路/出入口/广场/绿地）在 P0 已存在 */
    for (const c of comps) {
      if (c.attrs.phase === undefined && c.group === 'site') {
        c.attrs.phase = 0;
        construction.componentPhase[c.id] = 0;
      }
    }

    /* =============== FIX-03：P3 内部逐层施工时间轴 ===============
     * 从构件真实 (building, storey, 结构类型) 依赖生成步骤，不硬编码层数。
     * 顺序：每栋每层 = 柱 → 主梁 → 次梁 → 板；跨楼层按 storey 递增。
     * 每构件带 install_step / install_frame_start / install_frame_end，供按帧回放。
     */
    const p3Window = constr.phase_frames[3]; // [84,170]
    const structureTypes = { column: 1, beam_main: 2, beam_second: 3, slab: 4 };
    const rankOf = c => {
      if (c.type === 'column') return 1;
      if (c.type === 'beam') return c.attrs.beam_class === 'main' ? 2 : 3;
      if (c.type === 'slab') return 4;
      return 0;
    };
    const structComps = comps.filter(c => c.group === 'structure' && c.attrs.storey != null);
    const floors = Array.from(new Set(structComps.map(c => c.attrs.storey))).sort((a, b) => a - b);
    const buildingsOrdered = buildingSpecs.map(b => b.key);
    const p3Steps = [];
    const span = p3Window[1] - p3Window[0];
    const groups = []; // {storey, building, rank, members}
    for (const st of floors) {
      for (const bk of buildingsOrdered) {
        for (const rank of [1, 2, 3, 4]) {
          const members = structComps.filter(c => c.attrs.storey === st && c.attrs.building === bk && rankOf(c) === rank);
          if (members.length) groups.push({ storey: st, building: bk, rank, members });
        }
      }
    }
    const stepName = { 1: '柱安装', 2: '主梁安装', 3: '次梁安装', 4: '楼板安装' };
    groups.forEach((g, i) => {
      const t0 = p3Window[0] + Math.round(span * i / groups.length);
      const t1 = p3Window[0] + Math.round(span * (i + 1) / groups.length);
      const stepId = 'P3-' + String(i + 1).padStart(2, '0');
      const depends = [];
      /* 前置：同楼同层上一 rank；否则同楼下一层最后一步 */
      const prevSame = groups.find(x => x.storey === g.storey && x.building === g.building && x.rank === g.rank - 1);
      if (prevSame) depends.push('P3-' + String(groups.indexOf(prevSame) + 1).padStart(2, '0'));
      else {
        const prevFloor = groups.filter(x => x.building === g.building && x.storey === g.storey - 1).pop();
        if (prevFloor) depends.push('P3-' + String(groups.indexOf(prevFloor) + 1).padStart(2, '0'));
      }
      p3Steps.push({ id: stepId, phase: 3, storey: g.storey, building: g.building, rank: g.rank,
        type: ['column', 'beam_main', 'beam_second', 'slab'][g.rank - 1],
        label: `P3-${String(i + 1).padStart(2, '0')} ${g.building} F${g.storey} ${stepName[g.rank]}`,
        depends_on: depends, component_ids: g.members.map(c => c.id),
        frame_start: t0, frame_end: t1 });
      for (const c of g.members) {
        c.attrs.install_step = stepId;
        c.attrs.install_frame_start = t0;
        c.attrs.install_frame_end = t1;
      }
    });
    construction.p3_steps = p3Steps;
    /* 构件安装步骤映射（可按帧确定重建） */
    construction.componentInstallStep = {};
    for (const c of comps) if (c.attrs.install_step) construction.componentInstallStep[c.id] = c.attrs.install_step;

    /* =============== 派生数据 =============== */
    const byId = new Map(comps.map(c => [c.id, c]));
    const known = new Set(comps.map(c => c.id));
    const cleanRelations = relations.filter(r => r.from === '__MISSING__' || (known.has(r.from) && known.has(r.to)));
    const counts = {};
    for (const c of comps) counts[c.type] = (counts[c.type] || 0) + 1;
    const relationsByKind = {};
    for (const r of cleanRelations) relationsByKind[r.kind] = (relationsByKind[r.kind] || 0) + 1;
    const bbox = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    for (const c of comps) for (let i = 0; i < 3; i++) {
      bbox.min[i] = Math.min(bbox.min[i], c.bbox.min[i]);
      bbox.max[i] = Math.max(bbox.max[i], c.bbox.max[i]);
    }
    /* FIX-08：geometry hash 只绑定构件身份与几何；full hash 由单一真值函数生成。 */
    const model = {
      meta: P.meta, params: P, params04: { site, buildings: bldCfg, urban: urbanCfg, construction: constr, timeline: P.timeline, cameras: P.cameras },
      layoutKey, distribKey, layout, buildingSpecs,
      grid: { width_mm: boundary.x1 - boundary.x0, depth_mm: boundary.y1 - boundary.y0, datum_level_mm: datum },
      components: comps, byId, relations: cleanRelations, counts, relationsByKind,
      bbox, spaces, construction, kinematics,
      controls: { control_line: ctl, boundary, layoutKey, distribKey },
      componentsByType(t) { return comps.filter(c => c.type === t); },
      relationsOf(kind) { return cleanRelations.filter(r => r.kind === kind); },
      phaseOf(id) { return construction.componentPhase[id] == null ? null : construction.componentPhase[id]; }
    };
    model.hash = hashGeometryOf(model);
    model.hash_full = hashFullOf(model);
    return model;
  }

  const api = { build, mk, TOL, hashFullOf, hashGeometryOf, fullHashPayload };
  ARCHKB.model04 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
