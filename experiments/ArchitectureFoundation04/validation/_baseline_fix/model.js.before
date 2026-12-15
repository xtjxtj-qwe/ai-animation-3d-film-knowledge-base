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
    push(mk('SITE-RAMP', 'ramp', 'site', 'SITE', 'access',
      ramp.x0, ramp.x1, ramp.y0, ramp.y1, datum, datum + ramp.rise,
      { kind: 'accessible_ramp', rise_mm: ramp.rise, run_mm: ramp.y1 - ramp.y0,
        slope_ratio: (ramp.y1 - ramp.y0) / ramp.rise, note: ramp.note }));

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
      const cx = loc.x0 + W / 2, cy = loc.y0 + D / 2;
      const tz = terraceZ(cy);
      const z0 = tz.z;
      const rot = loc.rot || 0;
      const meta = { building: key, rot_deg: rot, base_x: loc.x0, base_y: loc.y0, base_z: z0,
        bays_x: xs.length - 1, bays_y: ys.length - 1, storeys: spec.storeys };
      buildingSpecs.push(Object.assign({ key }, meta, { x0: loc.x0, x1: loc.x0 + W, y0: loc.y0, y1: loc.y0 + D, z: z0 }));
      /* 建筑轮廓（旋转 90° 时交换占位） */
      const ox0 = rot === 90 ? loc.x0 : loc.x0, oy0 = loc.y0;
      const ow = rot === 90 ? D : W, od = rot === 90 ? W : D;
      spaces.push({ id: key + '-FOOTPRINT', kind: 'footprint', x0: ox0, x1: ox0 + ow, y0: oy0, y1: oy0 + od, z: z0 });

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
          const x = loc.x0 + xs[ix], y = loc.y0 + ys[iy];
          const id = key + '-FND-' + axisX(ix) + axisY(iy);
          add(id, 'foundation', 'structure', 'structural',
            x - 450, x + 450, y - 450, y + 450, z0 - 900, z0,
            { axis: axisX(ix) + axisY(iy), note: '独立基础（教学假设 900×900×900）' });
        }
      }
      /* 逐层：柱 → 梁 → 板 → 围护 → 屋面/隔墙/吊顶 */
      for (let lv = 1; lv <= spec.storeys; lv++) {
        const fl = z0 + (lv - 1) * spec.storey_mm;
        const top = fl + spec.storey_mm;
        /* 柱 */
        for (let iy = 0; iy < ys.length; iy++) {
          for (let ix = 0; ix < xs.length; ix++) {
            const x = loc.x0 + xs[ix], y = loc.y0 + ys[iy];
            const id = key + `-F${lv}-COL-${axisX(ix)}${axisY(iy)}`;
            add(id, 'column', 'structure', 'structural',
              x - spec.col.w / 2, x + spec.col.w / 2, y - spec.col.d / 2, y + spec.col.d / 2, fl, top - spec.slab_mm,
              { axis: axisX(ix) + axisY(iy), storey: lv, note: '框架柱（教学截面）' });
            if (lv === 1) {
              const fnd = key + '-FND-' + axisX(ix) + axisY(iy);
              rel(`REL-${id}-FND`, 'column_on_foundation', fnd, id, '柱落于独立基础', { plane: 'z', contact_z: z0 });
            }
          }
        }
        /* 主梁（x 向）+ 次梁（y 向） */
        for (let iy = 0; iy < ys.length; iy++) {
          for (let ix = 0; ix < xs.length - 1; ix++) {
            const xa = loc.x0 + xs[ix], xb = loc.x0 + xs[ix + 1], y = loc.y0 + ys[iy];
            const id = key + `-F${lv}-BM-${axisX(ix)}${axisY(iy)}-${axisX(ix + 1)}${axisY(iy)}`;
            add(id, 'beam', 'structure', 'structural',
              xa, xb, y - spec.beam_main.w / 2, y + spec.beam_main.w / 2,
              top - spec.slab_mm - spec.beam_main.h, top - spec.slab_mm,
              { axis: `${axisX(ix)}${axisY(iy)}-${axisX(ix + 1)}${axisY(iy)}`, storey: lv, beam_class: 'main' });
            rel(`REL-${id}-L`, 'beam_end_on_column', key + `-F${lv}-COL-${axisX(ix)}${axisY(iy)}`, id,
              '梁端搭左柱', { plane: 'x' });
            rel(`REL-${id}-R`, 'beam_end_on_column', key + `-F${lv}-COL-${axisX(ix + 1)}${axisY(iy)}`, id,
              '梁端搭右柱', { plane: 'x' });
          }
        }
        for (let ix = 0; ix < xs.length; ix++) {
          for (let iy = 0; iy < ys.length - 1; iy++) {
            const ya = loc.y0 + ys[iy], yb = loc.y0 + ys[iy + 1], x = loc.x0 + xs[ix];
            const id = key + `-F${lv}-BM2-${axisX(ix)}${axisY(iy)}-${axisX(ix)}${axisY(iy + 1)}`;
            add(id, 'beam', 'structure', 'structural',
              x - spec.beam_second.w / 2, x + spec.beam_second.w / 2, ya, yb,
              top - spec.slab_mm - spec.beam_second.h, top - spec.slab_mm,
              { axis: `${axisX(ix)}${axisY(iy)}-${axisX(ix)}${axisY(iy + 1)}`, storey: lv, beam_class: 'second' });
          }
        }
        /* 板：每跨一块 */
        for (let iy = 0; iy < ys.length - 1; iy++) {
          for (let ix = 0; ix < xs.length - 1; ix++) {
            const id = key + `-F${lv}-SLB-${axisX(ix)}${axisY(iy)}`;
            add(id, 'slab', 'structure', 'structural',
              loc.x0 + xs[ix], loc.x0 + xs[ix + 1], loc.y0 + ys[iy], loc.y0 + ys[iy + 1],
              top - spec.slab_mm, top, { bay: `${axisX(ix)}${axisY(iy)}`, storey: lv });
            rel(`REL-${id}-SUP`, 'slab_on_beam', key + `-F${lv}-BM-${axisX(ix)}${axisY(iy)}-${axisX(ix + 1)}${axisY(iy)}`, id,
              '板支承于主梁', { plane: 'z', contact_z: top - spec.slab_mm });
          }
        }
        /* 围护：四面墙段（教学简化，洞口留到 P4 的窗/门占位） */
        const wt = spec.envelope.thickness;
        const walls = [
          { id: 'S', box: [ox0, ox0 + ow, oy0 - wt, oy0] },
          { id: 'N', box: [ox0, ox0 + ow, oy0 + od, oy0 + od + wt] },
          { id: 'W', box: [ox0 - wt, ox0, oy0, oy0 + od] },
          { id: 'E', box: [ox0 + ow, ox0 + ow + wt, oy0, oy0 + od] }
        ];
        for (const w of walls) {
          const id = key + `-F${lv}-ENV-${w.id}`;
          add(id, 'envelope', 'envelope', 'non_structural', w.box[0], w.box[1], w.box[2], w.box[3], fl, top - spec.slab_mm,
            { side: w.id, storey: lv, note: '外围护墙段（教学简化；洞口与幕墙细节见 ARCH-10）' });
        }
      }
      /* 屋面 P5 */
      const roofZ = z0 + spec.storeys * spec.storey_mm;
      add(key + '-ROOF', 'roof', 'envelope', 'non_structural', ox0, ox0 + ow, oy0, oy0 + od,
        roofZ - spec.slab_mm, roofZ, { note: '屋面（不含出屋面构造，GAP-115 延续）' });

      /* 室内 P5：隔墙、吊顶、面层（每栋一套样板） */
      const partitionX = ox0 + ow * 0.55;
      add(key + '-PART', 'partition', 'interior', 'non_structural',
        partitionX - 60, partitionX + 60, oy0 + 1000, oy0 + od - 1000, z0, z0 + 2700,
        { storey: 1, note: '室内隔墙样板' });
      add(key + '-CEIL', 'ceiling', 'interior', 'non_structural',
        ox0 + 200, ox0 + ow - 200, oy0 + 200, oy0 + od - 200,
        roofZ - spec.storey_mm + 2600, roofZ - spec.storey_mm + 2620,
        { storey: spec.storeys, note: '吊顶样板' });
      add(key + '-FINISH', 'finishes', 'interior', 'non_structural',
        ox0 + 200, ox0 + ow - 200, oy0 + 200, oy0 + od - 200,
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

    /* =============== 运动学：吊装（真实平移路径）+ 塔吊回转 =============== */
    for (const lift of constr.lifts) {
      kinematics.push({
        id: 'KIN-' + lift.id, kind: 'lift', axis: 'xyz',
        object: lift.object, from: lift.from, via: lift.via, to: lift.to,
        frames: lift.frames, note: lift.note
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
    const geometryPayload = comps.map(c => ({ i: c.id, t: c.type, b: c.bbox, s: c.size }));
    const hash = units.hashOf(geometryPayload);
    const hash_full = units.hashOf({
      geometry: geometryPayload, layout: layoutKey, distribution: distribKey,
      construction: { phases: constr.phases, sequence: constr.sequence, tempIds: construction.tempIds },
      kinematics
    });

    return {
      meta: P.meta, params: P, params04: { site, buildings: bldCfg, urban: urbanCfg, construction: constr, timeline: P.timeline, cameras: P.cameras },
      layoutKey, distribKey, layout, buildingSpecs,
      grid: { width_mm: boundary.x1 - boundary.x0, depth_mm: boundary.y1 - boundary.y0, datum_level_mm: datum },
      components: comps, byId, relations: cleanRelations, counts, relationsByKind,
      bbox, hash, hash_full, spaces, construction, kinematics,
      controls: { control_line: ctl, boundary, layoutKey, distribKey },
      componentsByType(t) { return comps.filter(c => c.type === t); },
      relationsOf(kind) { return cleanRelations.filter(r => r.kind === kind); },
      phaseOf(id) { return construction.componentPhase[id] == null ? null : construction.componentPhase[id]; }
    };
  }

  const api = { build, mk, TOL };
  ARCHKB.model04 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
