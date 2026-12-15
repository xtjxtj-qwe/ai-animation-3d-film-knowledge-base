/* ArchitectureFoundation02 / 六层教学建筑参数化模型（ARCH-06 / ARCH-08 主线）。
 *
 * 复用约定（不回写 Stage 16）：
 *   - 单位、容差、哈希      -> experiments/ArchitectureFoundation01/src/core/units.js
 *   - 轴网 / 分格            -> experiments/ArchitectureFoundation01/src/core/grid.js
 *   - 板四边支承校验         -> experiments/ArchitectureFoundation01/src/validation/slab_support.js
 * 本文件只新增 Stage 17 需要的东西：主次梁、剪力墙、核心筒、楼梯、电梯、竖向连续性关系。
 *
 * 建模口径（全部为教学假设，不是规范值）：
 *   - 楼层标高 = 楼板顶；梁顶 = 板底；柱顶 = 板底；柱顶 + 板厚 = 上层柱底（分段建模）。
 *   - 柱、墙按层分段，段与段之间用“穿越楼板”的连接关系显式记录，不当作无关构件。
 *   - F1 为地面层，不设楼板；楼板层为 F2..Fn + 屋面 RF。
 *   - 墙下基础、地下结构不在本阶段范围（GAP-110）。
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || require('../../../ArchitectureFoundation01/src/core/units.js');
  const gridMod = ARCHKB.grid || require('../../../ArchitectureFoundation01/src/core/grid.js');
  const demoParams = ARCHKB.demoParams || require('../../config/demo.js');

  const DEFAULTS = demoParams;
  /* 段间拼接板的有效覆盖下限（mm）：单侧跨接长度低于此值即视为"接缝未得到有效连接"。
     这是判定阈值，不是构造做法——真实节点由计算与详图决定。 */
  const MIN_SPLICE_COVER_MM = 60;

  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function merge(base, over) {
    const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    if (!over) return out;
    for (const k of Object.keys(over)) {
      if (isObj(base[k]) && isObj(over[k]) && !Array.isArray(over[k])) out[k] = merge(base[k], over[k]);
      else out[k] = over[k];
    }
    return out;
  }

  /* ---------------- 参数校验与派生 ---------------- */
  function validate(raw) {
    const errors = [];
    const warnings = [];
    const p = merge(DEFAULTS, raw || {});
    const h = p.storey_height_mm;
    const n = p.storeys;

    if (!(Number.isInteger(n) && n >= 2 && n <= 12)) errors.push({ code: 'E_STOREYS', message: `storeys 必须是 2..12 的整数（当前 ${n}）` });
    if (!(h > 2000 && h < 6000)) errors.push({ code: 'E_HEIGHT', message: `层高异常 ${h}` });

    const risers = h / p.stair.riser;
    if (!Number.isInteger(risers) || risers % 2 !== 0) {
      errors.push({ code: 'E_RISERS', message: `层高 ${h} / 踢面 ${p.stair.riser} = ${risers}，必须为偶数整数（双跑各半）` });
    }
    if (p.stair.tread <= 0 || p.stair.flight_width <= 0) errors.push({ code: 'E_STAIR', message: '踏步/梯段宽必须为正' });
    const st = p.stair;
    if (!(st.tread_thickness > 0 && st.tread_thickness < st.riser)) errors.push({ code: 'E_STAIR_TT', message: `踏面厚度 ${st.tread_thickness} 必须在 (0, 踢面 ${st.riser}) 之间` });
    if (!(st.riser_thickness > 0 && st.riser_thickness < st.tread)) errors.push({ code: 'E_STAIR_RT', message: `踢面板厚 ${st.riser_thickness} 必须在 (0, 踏步 ${st.tread}) 之间` });
    const sg = st.stringer || {};
    if (!(sg.width > 0 && sg.width * 2 < st.flight_width)) errors.push({ code: 'E_STAIR_STR_W', message: `梯梁宽 ${sg.width} 必须为正且两侧之和小于梯段宽 ${st.flight_width}` });
    if (!(sg.depth > st.riser)) errors.push({ code: 'E_STAIR_STR_D', message: `梯梁高 ${sg.depth} 必须大于踢面高 ${st.riser}（否则相邻梁段在接缝处不重叠、支承链断开）` });
    const sp = sg.splice || {};
    if (!sp || !(sp.thickness >= 6 && sp.thickness <= 40)) errors.push({ code: 'E_STAIR_SPL_T', message: `段间拼接板厚 ${sp && sp.thickness} 必须在 6..40 之间` });
    if (!(sp.length > 0 && sp.length < st.tread * 2)) errors.push({ code: 'E_STAIR_SPL_L', message: `拼接板长 ${sp.length} 必须为正且小于两个踏步深（${st.tread * 2}），否则会跨到下一个接缝` });
    else if (!(sp.length / 2 >= MIN_SPLICE_COVER_MM)) errors.push({ code: 'E_STAIR_SPL_C', message: `拼接板单侧跨接长度 ${sp.length / 2} 小于有效覆盖 ${MIN_SPLICE_COVER_MM}，接缝得不到有效连接` });
    if (!(Math.abs(st.landing_thickness - st.riser) <= 0.5)) errors.push({ code: 'E_STAIR_LT', message: `平台板厚 ${st.landing_thickness} 必须等于踢面高 ${st.riser}（平台边缘构成第 13 级踢面）` });
    // 两跑必须正好覆盖 12 个踏面深（0.5 mm 容差），否则中间平台/到达平台接不上
    const flightSpan = (h / st.riser / 2 - 1) * st.tread;
    if (!(Math.abs(p.stair.flights.x1 - p.stair.flights.x0 - flightSpan) <= 0.5)) {
      errors.push({ code: 'E_STAIR_SPAN', message: `梯段 x 跨度 ${p.stair.flights.x1 - p.stair.flights.x0} ≠ ${flightSpan}（踏面数 × 踏步深）` });
    }
    if (p.stair.well.y1 - p.stair.well.y0 < 2 * p.stair.flight_width + p.stair.gap) {
      errors.push({ code: 'E_STAIR_WELL_DEPTH', message: '楼梯井进深不足以容纳两跑 + 梯井' });
    }

    const g = gridMod.build(p.grid);
    if (g.n_axes_x < 2 || g.n_axes_y < 2) errors.push({ code: 'E_GRID', message: '轴网至少 2×2' });

    // 核心筒必须在某个分格内且留出筒壁
    const coreBay = g.bays.find(b => b.id === p.core.bay);
    if (!coreBay) errors.push({ code: 'E_CORE_BAY', message: `核心筒分格 ${p.core.bay} 不存在` });
    else {
      if (p.core.x0 < coreBay.x0 || p.core.x1 > coreBay.x1 || p.core.y0 < coreBay.y0 || p.core.y1 > coreBay.y1) {
        errors.push({ code: 'E_CORE_RANGE', message: `核心筒 ${p.core.x0}..${p.core.x1} / ${p.core.y0}..${p.core.y1} 超出分格 ${coreBay.id}` });
      }
    }

    // 楼梯井必须在核心筒内部
    const well = p.stair.well;
    if (well.x0 < p.core.x0 || well.x1 > p.core.x1 || well.y0 < p.core.y0 || well.y1 > p.core.y1) {
      errors.push({ code: 'E_STAIR_WELL', message: '楼梯井超出核心筒范围' });
    }
    // 电梯井必须在核心筒内部且与楼梯井不重叠
    const lv = p.lift.void;
    if (lv.x0 < p.core.x0 || lv.x1 > p.core.x1 || lv.y0 < p.core.y0 || lv.y1 > p.core.y1) {
      errors.push({ code: 'E_LIFT_RANGE', message: '电梯井超出核心筒范围' });
    }
    if (lv.y0 < well.y1) warnings.push({ code: 'W_LIFT_OVERLAP', message: '电梯井与楼梯井在 y 方向重叠，需人工确认' });

    /* 核心筒走道楼面：由筒壁、楼梯井、电梯井推导（不写死 9200/9700 这类坐标）。
       分界 = 电梯井东壁外皮；伸入深度 = core.walk.embed，用于形成真实 z 向接触。 */
    const embed = (p.core.walk && p.core.walk.embed) || 0;
    const splitX = lv.x1 + p.lift.wall;
    if (!(embed > 0 && embed < Math.min(p.core.wall, p.lift.wall))) {
      errors.push({ code: 'E_CORE_WALK_EMBED', message: `core.walk.embed=${embed} 必须为正且小于筒壁/井壁厚度` });
    }
    const coreWalk = {
      split_x: splitX,
      embed,
      N: { x0: splitX, x1: p.core.x1 - embed, y0: well.y1, y1: p.core.y1 - embed },
      S: { x0: p.core.x0 + p.core.wall, x1: splitX, y0: well.y1, y1: lv.y0 - p.lift.wall + embed }
    };
    for (const k of ['N', 'S']) {
      const r = coreWalk[k];
      if (!(r.x1 - r.x0 > 0 && r.y1 - r.y0 > 0)) {
        errors.push({ code: `E_CORE_WALK_${k}`, message: `核心筒走道楼面 ${k} 尺寸非正（${r.x0}..${r.x1} / ${r.y0}..${r.y1}）：核心筒/楼梯井/电梯井布局不支持该组合` });
      }
    }

    // 层与标高
    const levels = [];
    levels.push({ name: 'F1', index: 1, z: 0, has_slab: false, kind: 'ground' });
    for (let i = 2; i <= n; i++) levels.push({ name: `F${i}`, index: i, z: (i - 1) * h, has_slab: true, kind: 'floor' });
    levels.push({ name: 'RF', index: n + 1, z: n * h, has_slab: true, kind: 'roof' });

    const storeys = [];
    for (let s = 1; s <= n; s++) {
      storeys.push({
        index: s, name: `S${s}`,
        z0: (s - 1) * h, z1: s * h,
        level_below: s === 1 ? 'F1' : `F${s}`,
        level_above: s === n ? 'RF' : `F${s + 1}`,
        clear_height: h - p.slab_mm
      });
    }

    const params = Object.assign({}, p, {
      gridInfo: g,
      levels,
      storeys,
      derived: {
        height_total_mm: n * h,
        risers_per_storey: risers,
        risers_per_flight: risers / 2,
        treads_per_flight: risers / 2 - 1,
        mid_landing_z_mm: (risers / 2) * p.stair.riser,
        core_walk: coreWalk,
        slab_levels: levels.filter(l => l.has_slab).map(l => l.name)
      }
    });

    return { ok: errors.length === 0, params, errors, warnings };
  }

  /* ---------------- 构件工厂 ---------------- */
  function mk(id, type, group, level, system, role, x0, x1, y0, y1, z0, z1, extra) {
    const min = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)];
    const max = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)];
    const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    const c = {
      id, type, group, level, system, role,
      center: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2],
      size,
      bbox: { min, max },
      z_range: [min[2], max[2]],
      volume_mm3: size[0] * size[1] * size[2]
    };
    if (extra) Object.assign(c, extra);
    return c;
  }

  const SYSTEM = {
    FRAME: 'frame', SHEAR: 'shear_wall', CORE: 'core', ENVELOPE: 'envelope',
    PARTITION: 'partition', CIRCULATION: 'circulation', FOUNDATION: 'foundation'
  };

  /* ---------------- 主体生成 ---------------- */
  function buildComponents(p) {
    const g = p.gridInfo;
    const h = p.storey_height_mm;
    const slab = p.slab_mm;
    const col = p.column;
    const bp = p.beam_primary;
    const bs = p.beam_secondary;
    const comps = [];

    /* 1. 柱下独立基础（沿用 Stage 16 口径：基础顶 = 柱底 = 地面 0） */
    const fHalf = p.foundation.size / 2;
    for (let j = 0; j < g.n_axes_y; j++) {
      for (let i = 0; i < g.n_axes_x; i++) {
        const xl = g.x.labels[i], yl = g.y.labels[j];
        const x = g.x.positions[i], y = g.y.positions[j];
        comps.push(mk(`FND-${xl}${yl}`, 'foundation', 'foundation', 'F1', SYSTEM.FOUNDATION, 'structural',
          x - fHalf, x + fHalf, y - fHalf, y + fHalf, -p.foundation.depth, 0,
          { note: '柱下独立基础，教学尺寸', axes: `${xl}${yl}` }));
      }
    }

    /* 2. 柱：按层分段（S1..Sn），段顶 = 板底 */
    for (const s of p.storeys) {
      for (let j = 0; j < g.n_axes_y; j++) {
        for (let i = 0; i < g.n_axes_x; i++) {
          const xl = g.x.labels[i], yl = g.y.labels[j];
          const x = g.x.positions[i], y = g.y.positions[j];
          comps.push(mk(`COL-S${s.index}-${xl}${yl}`, 'column', 'frame', s.level_above === 'RF' ? 'RF' : s.level_above,
            SYSTEM.FRAME, 'structural',
            x - col.x / 2, x + col.x / 2, y - col.y / 2, y + col.y / 2,
            s.z0, s.z1 - slab,
            { storey: s.index, axes: `${xl}${yl}`, segment: true, note: '柱按层分段，段间以穿越楼板的关系相连' }));
        }
      }
    }

    /* 3. 主梁 + 次梁（每个有板层） */
    for (const lv of p.levels) {
      if (!lv.has_slab) continue;
      const zTop = lv.z - slab;
      const zBot = zTop - bp.height;
      for (let j = 0; j < g.n_axes_y; j++) {
        for (let i = 1; i <= g.nx; i++) {
          const yl = g.y.labels[j];
          const y = g.y.positions[j];
          comps.push(mk(`BMX-${lv.name}-${yl}-${i}`, 'beam_x', 'frame', lv.name, SYSTEM.FRAME, 'structural',
            g.x.positions[i - 1] + col.x / 2, g.x.positions[i] - col.x / 2,
            y - bp.width / 2, y + bp.width / 2, zBot, zTop,
            { axis_line: 'y', axis_label: yl, span: i, primary: true }));
        }
      }
      for (let i = 0; i < g.n_axes_x; i++) {
        for (let j = 1; j <= g.ny; j++) {
          const xl = g.x.labels[i];
          const x = g.x.positions[i];
          comps.push(mk(`BMY-${lv.name}-${xl}-${j}`, 'beam_y', 'frame', lv.name, SYSTEM.FRAME, 'structural',
            x - bp.width / 2, x + bp.width / 2,
            g.y.positions[j - 1] + col.y / 2, g.y.positions[j] - col.y / 2, zBot, zTop,
            { axis_line: 'x', axis_label: xl, span: j, primary: true }));
        }
      }
      const zTopS = zTop;
      for (const bayId of p.bays.secondary) {
        const bay = g.bay(bayId);
        if (!bay) continue;
        comps.push(mk(`BMS-${lv.name}-${bayId}`, 'beam_secondary', 'frame', lv.name, SYSTEM.FRAME, 'structural',
          bay.x0 + bp.width / 2, bay.x1 - bp.width / 2,
          bay.center_mm[1] - bs.width / 2, bay.center_mm[1] + bs.width / 2,
          zTopS - bs.height, zTopS,
          { bay: bayId, primary: false, note: '次梁：两端支承在主梁上，梁顶与主梁同高' }));
      }
    }

    /* 4. 楼板：除核心筒分格外的每个分格（核心筒分格在屋面才铺板） */
    for (const lv of p.levels) {
      if (!lv.has_slab) continue;
      for (const bay of g.bays) {
        const isCore = bay.id === p.core.bay;
        if (isCore && lv.kind !== 'roof') continue;
        comps.push(mk(`SLB-${lv.name}-${bay.id}`, 'slab', 'slab', lv.name, SYSTEM.FRAME, 'structural',
          bay.x0, bay.x1, bay.y0, bay.y1, lv.z - slab, lv.z,
          { bay: bay.id, note: '板底与梁顶接触，四边由主梁支承' }));
      }
    }

    /* 5. 核心筒楼面（筒内除楼梯井、电梯井之外的部分）
     *    范围由 p.derived.core_walk 推导：分界=电梯井东壁外皮，边缘伸入墙体 embed 形成真实接触 */
    const cw = p.derived.core_walk;
    for (const lv of p.levels) {
      if (!lv.has_slab || lv.kind === 'roof') continue;
      comps.push(mk(`CORE-FLOOR-${lv.name}-N`, 'core_floor', 'core', lv.name, SYSTEM.CORE, 'structural',
        cw.N.x0, cw.N.x1, cw.N.y0, cw.N.y1, lv.z - slab, lv.z,
        { note: '核心筒内走道楼面（电梯井以东），东边缘伸入筒壁形成 z 向支承' }));
      comps.push(mk(`CORE-FLOOR-${lv.name}-S`, 'core_floor', 'core', lv.name, SYSTEM.CORE, 'structural',
        cw.S.x0, cw.S.x1, cw.S.y0, cw.S.y1, lv.z - slab, lv.z,
        { note: '核心筒内走道楼面（楼梯与电梯之间），南边缘伸入井道壁形成 z 向支承' }));
    }

    /* 6. 外围护墙（非结构） */
    for (const s of p.storeys) {
      const z0 = s.z0, z1 = s.z1 - slab;
      const t = p.envelope.thickness;
      const ox = p.envelope.offset;
      const W = g.width_mm, D = g.depth_mm;
      comps.push(mk(`WAL-ENV-S${s.index}-S`, 'wall_envelope', 'wall', s.level_above, SYSTEM.ENVELOPE, 'non_structural',
        -ox, W + ox, -ox - t, -ox, z0, z1, { side: 'S' }));
      comps.push(mk(`WAL-ENV-S${s.index}-N`, 'wall_envelope', 'wall', s.level_above, SYSTEM.ENVELOPE, 'non_structural',
        -ox, W + ox, D + ox, D + ox + t, z0, z1, { side: 'N' }));
      comps.push(mk(`WAL-ENV-S${s.index}-W`, 'wall_envelope', 'wall', s.level_above, SYSTEM.ENVELOPE, 'non_structural',
        -ox - t, -ox, -ox, D + ox, z0, z1, { side: 'W' }));
      comps.push(mk(`WAL-ENV-S${s.index}-E`, 'wall_envelope', 'wall', s.level_above, SYSTEM.ENVELOPE, 'non_structural',
        W + ox, W + ox + t, -ox, D + ox, z0, z1, { side: 'E' }));
    }

    /* 7. 非承重隔墙（到次梁梁底，避免与梁体积互相穿插） */
    const partTopOffset = slab + bs.height;
    const p1 = g.bay('A2'), p2 = g.bay('C2');
    for (const s of p.storeys) {
      const z0 = s.z0, z1 = s.z1 - partTopOffset;
      if (p1) {
        comps.push(mk(`WAL-PART-S${s.index}-1`, 'wall_partition', 'wall', s.level_above, SYSTEM.PARTITION, 'non_structural',
          p1.x0 + col.x / 2, p1.x1 - col.x / 2,
          p1.center_mm[1] - p.partition.thickness / 2, p1.center_mm[1] + p.partition.thickness / 2,
          z0, z1, { note: '非承重隔墙，顶到次梁梁底' }));
      }
      if (p2) {
        comps.push(mk(`WAL-PART-S${s.index}-2`, 'wall_partition', 'wall', s.level_above, SYSTEM.PARTITION, 'non_structural',
          p2.center_mm[0] - p.partition.thickness / 2, p2.center_mm[0] + p.partition.thickness / 2,
          p2.y0 + col.y / 2, p2.y1 - col.y / 2,
          z0, z1, { note: '非承重隔墙，顶到次梁梁底' }));
      }
    }

    /* 8. 剪力墙墙肢（结构，按层分段） */
    for (const s of p.storeys) {
      p.shear_walls.forEach((sw, k) => {
        comps.push(mk(`SW-S${s.index}-${k + 1}`, 'wall_shear', 'shear', s.level_above, SYSTEM.SHEAR, 'structural',
          sw.x0, sw.x1, sw.y0, sw.y1, s.z0, s.z1 - slab,
          { wall_tag: sw.id, storey: s.index, note: '剪力墙墙肢，贯通各层（分段建模）' }));
      });
    }

    /* 9. 核心筒筒壁（含楼梯门洞、电梯门洞与过梁） */
    const c = p.core;
    const t = c.wall;
    const doorTop = c.door_stair.height;
    for (const s of p.storeys) {
      const z0 = s.z0, z1 = s.z1 - slab;
      const sid = `S${s.index}`;
      comps.push(mk(`CORE-W-${sid}-W`, 'wall_core', 'core', s.level_above, SYSTEM.CORE, 'structural',
        c.x0, c.x0 + t, c.y0, c.y1, z0, z1, { side: 'W', note: '核心筒西侧筒壁' }));
      comps.push(mk(`CORE-W-${sid}-N`, 'wall_core', 'core', s.level_above, SYSTEM.CORE, 'structural',
        c.x0 + t, c.x1 - t, c.y1 - t, c.y1, z0, z1, { side: 'N', note: '核心筒北侧筒壁' }));
      // 南侧：楼梯门洞
      comps.push(mk(`CORE-W-${sid}-S-1`, 'wall_core', 'core', s.level_above, SYSTEM.CORE, 'structural',
        c.x0 + t, c.door_stair.from, c.y0, c.y0 + t, z0, z1, { side: 'S' }));
      comps.push(mk(`CORE-W-${sid}-S-2`, 'wall_core', 'core', s.level_above, SYSTEM.CORE, 'structural',
        c.door_stair.to, c.x1 - t, c.y0, c.y0 + t, z0, z1, { side: 'S' }));
      if (z1 > z0 + doorTop) {
        comps.push(mk(`CORE-W-${sid}-S-L`, 'wall_core', 'core', s.level_above, SYSTEM.CORE, 'structural',
          c.door_stair.from, c.door_stair.to, c.y0, c.y0 + t, z0 + doorTop, z1, { side: 'S', lintel: true }));
      }
      // 东侧：电梯门洞
      comps.push(mk(`CORE-W-${sid}-E-1`, 'wall_core', 'core', s.level_above, SYSTEM.CORE, 'structural',
        c.x1 - t, c.x1, c.y0, c.door_lift.from, z0, z1, { side: 'E' }));
      comps.push(mk(`CORE-W-${sid}-E-2`, 'wall_core', 'core', s.level_above, SYSTEM.CORE, 'structural',
        c.x1 - t, c.x1, c.door_lift.to, c.y1, z0, z1, { side: 'E' }));
      if (z1 > z0 + doorTop) {
        comps.push(mk(`CORE-W-${sid}-E-L`, 'wall_core', 'core', s.level_above, SYSTEM.CORE, 'structural',
          c.x1 - t, c.x1, c.door_lift.from, c.door_lift.to, z0 + doorTop, z1, { side: 'E', lintel: true }));
      }
      // 东西筒壁在 y 方向覆盖角部（避免与南/北壁重叠）
    }

    /* 10. 楼梯：双跑、梁式构造（锯齿形梯梁 + 踏步板）
     *
     * 构造（STAGE17-FIX2）：
     *   STAIR-s-A-k        踏面板 tread × 梯段宽 × tread_thickness，顶面 = 该级标高
     *   STAIR-s-A-k-R      踢面板 riser_thickness 宽 × 净宽 × (riser − 踏面厚)，顶面顶住踏面底，
     *                      夹在两根梯梁之间（净宽 = 梯段宽 − 2×梁宽）
     *   STAIR-s-A-STR-1|2-k 梯梁段：每跑每侧一根锯齿形梯梁，逐级一段。段顶 = 该级踏面底，
     *                      梁高 stringer.depth > 踢面高，因此相邻段在竖直接缝处重叠 ≥ depth − riser，
     *                      12 段首尾相接成一条从下平台通到上平台的连续支承链（E7 检查）。
     *   A 跑起步段从平台外皮（fx0 + riser_thickness）起，梁端抵在平台竖向侧面上；
     *   B 跑同理抵在中间平台西侧面上。上端经末级踏步与到达平台相接。
     *   平台板厚 = 踢面高，平台边缘自身构成本跑第 13 级踢面。
     */
    const riser = p.stair.riser, tread = p.stair.tread;
    const tt = p.stair.tread_thickness, rt = p.stair.riser_thickness;
    const lt = p.stair.landing_thickness;
    const sw = p.stair.stringer.width, sd = p.stair.stringer.depth;
    const sl = p.stair.stringer.splice.length, st = p.stair.stringer.splice.thickness;
    const fw = p.stair.flight_width;
    const well = p.stair.well;
    const fx0 = p.stair.flights.x0, fx1 = p.stair.flights.x1;
    const nTreads = p.derived.treads_per_flight;
    const midZ = p.derived.mid_landing_z_mm;
    for (const s of p.storeys) {
      const z0 = s.z0;
      // 楼层平台：顶 = 本层楼面，厚 = 踢面高（平台边缘即本跑第 13 级踢面）
      comps.push(mk(`STAIR-${s.index}-LOW`, 'stair_landing', 'circulation', s.level_below, SYSTEM.CIRCULATION, 'circulation',
        well.x0, fx0 + rt, well.y0, well.y1, z0 - lt, z0,
        { kind: 'lower_landing', thickness_mm: lt, note: '楼层平台：边缘构成第 13 级踢面，向东伸出托住 A 跑起步踢面与梯梁端' }));
      // 中间平台：顶 = +1950，厚 = 踢面高；西边缘托住 B 跑起步
      comps.push(mk(`STAIR-${s.index}-MID`, 'stair_landing', 'circulation', s.level_below, SYSTEM.CIRCULATION, 'circulation',
        fx1 - rt, c.x1 - t, well.y0, well.y1, z0 + midZ - lt, z0 + midZ,
        { kind: 'mid_landing', thickness_mm: lt, note: '中间平台：边缘构成 A 跑第 13 级踢面，西边缘托住 B 跑起步梯梁端' }));

      const flights = [
        { f: 'A', y0: well.y0, dir: 1 },              // +x 上行
        { f: 'B', y0: well.y1 - fw, dir: -1 }         // −x 上行
      ];
      for (const fl of flights) {
        const ay0 = fl.y0, ay1 = fl.y0 + fw;
        const ry0 = ay0 + sw, ry1 = ay1 - sw;         // 两梁之间净宽（踢面板只占净宽）
        const sides = [
          { n: 1, y0: ay0, y1: ay0 + sw },
          { n: 2, y0: ay1 - sw, y1: ay1 }
        ];
        for (let k = 1; k <= nTreads; k++) {
          const xf = fl.dir > 0 ? fx0 + (k - 1) * tread : fx1 - k * tread;   // 该级踏面西边
          const zt = fl.dir > 0 ? z0 + k * riser : z0 + midZ + k * riser;    // 该级踏面顶
          const xr0 = fl.dir > 0 ? xf : xf + tread - rt;                     // 踢面板位于前缘
          comps.push(mk(`STAIR-${s.index}-${fl.f}-${k}`, 'stair_step', 'circulation', s.level_below, SYSTEM.CIRCULATION, 'circulation',
            xf, xf + tread, ay0, ay1, zt - tt, zt,
            { flight: fl.f, step: k, tread_mm: tread, thickness_mm: tt, top_z: zt,
              note: '踏面板（顶面=该级标高，两端搁在两根梯梁上）' }));
          comps.push(mk(`STAIR-${s.index}-${fl.f}-${k}-R`, 'stair_riser', 'circulation', s.level_below, SYSTEM.CIRCULATION, 'circulation',
            xr0, xr0 + rt, ry0, ry1, zt - riser, zt - tt,
            { flight: fl.f, step: k, width_mm: rt, height_mm: riser - tt, clear_width_mm: ry1 - ry0, rises_to: zt,
              note: '踢面板（夹在两梁之间，高=踢面高−踏面厚，上方由踏面边缘补齐 150）' }));
          // 梯梁段：顶 = 踏面底；A 跑首段从平台外皮起，B 跑首段止于中间平台西面
          const sx0 = fl.dir > 0 ? (k === 1 ? fx0 + rt : xf) : xf;
          const sx1 = fl.dir > 0 ? xf + tread : (k === 1 ? fx1 - rt : xf + tread);
          for (const side of sides) {
            comps.push(mk(`STAIR-${s.index}-${fl.f}-STR-${side.n}-${k}`, 'stair_stringer', 'circulation',
              s.level_below, SYSTEM.CIRCULATION, 'circulation',
              sx0, sx1, side.y0, side.y1, zt - tt - sd, zt - tt,
              { flight: fl.f, side: side.n, step: k, width_mm: sw, depth_mm: sd,
                top_z: zt - tt, note: '锯齿形梯梁段（梁顶托该级踏面底，段间竖直接缝重叠成连续支承链）' }));
          }
        }
        /* 段间连接构造：内侧拼接板（方案 B）
         *   第 k 块跨接第 k 段与第 k+1 段的接缝，沿 x 各伸 length/2，
         *   竖向覆盖两段在接缝处的重叠高度（sd − riser），
         *   贴在内侧腹板面（side1 的 y = ay0+sw，side2 的 y = ay1−sw）——
         *   与两侧梁段都是零体积的面接触，不靠体积穿插冒充连接。 */
        for (let k = 1; k < nTreads; k++) {
          const xj = fl.dir > 0 ? fx0 + k * tread : fx1 - k * tread;      // 接缝所在的 x
          const ztK = (fl.dir > 0 ? z0 + k * riser : z0 + midZ + k * riser) - tt;  // 第 k 段梁顶
          const z0s = ztK + riser - sd, z1s = ztK;                        // 两段重叠区
          for (const side of sides) {
            const py = side.n === 1 ? side.y1 : side.y0 - st;             // side1 贴内侧面东侧，side2 贴西侧
            comps.push(mk(`STAIR-${s.index}-${fl.f}-SPL-${side.n}-${k}`, 'stair_stringer_splice', 'circulation',
              s.level_below, SYSTEM.CIRCULATION, 'circulation',
              xj - sl / 2, xj + sl / 2, py, py + st, z0s, z1s,
              { flight: fl.f, side: side.n, joint: k, joint_x: xj, thickness_mm: st, length_mm: sl,
                coverage_mm: sl / 2, overlap_height_mm: sd - riser,
                note: '内侧拼接板（跨接第 k / k+1 段接缝，教学级连接表达，非工程节点详图）' }));
          }
        }
      }
    }

    /* 11. 电梯：井道壁（东壁开门洞）、层门、轿厢 */
    const lvv = p.lift.void;
    const lw = p.lift.wall;
    const door = p.lift.door;
    for (const s of p.storeys) {
      const z0 = s.z0, z1 = s.z1 - slab;
      const sid = `S${s.index}`;
      comps.push(mk(`LIFT-W-${sid}-S`, 'lift_shaft_wall', 'core', s.level_above, SYSTEM.CIRCULATION, 'circulation',
        lvv.x0 - lw, lvv.x1 + lw, lvv.y0 - lw, lvv.y0, z0, z1, { side: 'S' }));
      comps.push(mk(`LIFT-W-${sid}-N`, 'lift_shaft_wall', 'core', s.level_above, SYSTEM.CIRCULATION, 'circulation',
        lvv.x0 - lw, lvv.x1 + lw, lvv.y1, lvv.y1 + lw, z0, z1, { side: 'N' }));
      comps.push(mk(`LIFT-W-${sid}-W`, 'lift_shaft_wall', 'core', s.level_above, SYSTEM.CIRCULATION, 'circulation',
        lvv.x0 - lw, lvv.x0, lvv.y0, lvv.y1, z0, z1, { side: 'W' }));
      comps.push(mk(`LIFT-W-${sid}-E-1`, 'lift_shaft_wall', 'core', s.level_above, SYSTEM.CIRCULATION, 'circulation',
        lvv.x1, lvv.x1 + lw, lvv.y0, door.from, z0, z1, { side: 'E' }));
      comps.push(mk(`LIFT-W-${sid}-E-2`, 'lift_shaft_wall', 'core', s.level_above, SYSTEM.CIRCULATION, 'circulation',
        lvv.x1, lvv.x1 + lw, door.to, lvv.y1, z0, z1, { side: 'E' }));
      if (z1 > z0 + door.height) {
        comps.push(mk(`LIFT-W-${sid}-E-L`, 'lift_shaft_wall', 'core', s.level_above, SYSTEM.CIRCULATION, 'circulation',
          lvv.x1, lvv.x1 + lw, door.from, door.to, z0 + door.height, z1, { side: 'E', lintel: true }));
      }
    }
    // 层门（每层两扇）
    for (const s of p.storeys) {
      const z0 = s.z0;
      const midY = (door.from + door.to) / 2;
      for (let k = 1; k <= 2; k++) {
        const y0 = k === 1 ? door.from : midY;
        const y1 = k === 1 ? midY : door.to;
        comps.push(mk(`LIFT-DOOR-S${s.index}-${k}`, 'lift_door', 'core', s.level_below, SYSTEM.CIRCULATION, 'circulation',
          lvv.x1 + lw / 2 - 30, lvv.x1 + lw / 2 + 30, y0 + 20, y1 - 20, z0, z0 + door.height,
          { leaf: k, note: '层门（简化两扇），位于井道东壁门洞内' }));
      }
    }
    // 轿厢
    const car = p.lift.car;
    const carLevel = p.levels.find(l => l.name === car.level) || p.levels[2];
    const carZ0 = carLevel.z + 50;
    comps.push(mk('LIFT-CAR', 'lift_car', 'circulation', car.level, SYSTEM.CIRCULATION, 'circulation',
      lvv.x0 + (lvv.x1 - lvv.x0 - car.x) / 2, lvv.x0 + (lvv.x1 - lvv.x0 + car.x) / 2,
      lvv.y0 + (lvv.y1 - lvv.y0 - car.y) / 2, lvv.y0 + (lvv.y1 - lvv.y0 + car.y) / 2,
      carZ0, carZ0 + car.h, { note: '简化轿厢，不做运行控制' }));

    return comps;
  }

  /* ---------------- 关系生成 ---------------- */
  function buildRelations(p, byId) {
    const g = p.gridInfo;
    const rel = [];
    const push = (r) => {
      if (!byId.has(r.from) || !byId.has(r.to)) return; // 不允许悬空关系
      rel.push(r);
    };
    const col = p.column;
    const slab = p.slab_mm;

    // 1. 基础 -> 一层柱
    for (let j = 0; j < g.n_axes_y; j++) {
      for (let i = 0; i < g.n_axes_x; i++) {
        const xl = g.x.labels[i], yl = g.y.labels[j];
        push({
          id: `REL-FND-${xl}${yl}`, kind: 'foundation_supports_column',
          from: `FND-${xl}${yl}`, to: `COL-S1-${xl}${yl}`, plane: 'z', tolerance_mm: units.TOL_MM,
          note: '基础顶面与首层柱底接触'
        });
      }
    }

    // 2. 柱段连续性（穿越楼板连接，不是两条无关的柱）
    for (let s = 1; s < p.storeys.length; s++) {
      for (let j = 0; j < g.n_axes_y; j++) {
        for (let i = 0; i < g.n_axes_x; i++) {
          const xl = g.x.labels[i], yl = g.y.labels[j];
          push({
            id: `REL-COL-CONT-S${s}-${xl}${yl}`, kind: 'column_continues_through_slab',
            from: `COL-S${s}-${xl}${yl}`, to: `COL-S${s + 1}-${xl}${yl}`, plane: 'z', tolerance_mm: units.TOL_MM,
            level: `F${s + 1}`, note: '上下柱段经楼板节点连续：下段柱顶 + 板厚 = 上段柱底'
          });
        }
      }
    }

    // 3. 梁端支承：主梁 -> 柱（每个有板层）
    for (const lv of p.levels) {
      if (!lv.has_slab) continue;
      const sIdx = lv.kind === 'roof' ? p.storeys.length : lv.index - 1;
      for (let j = 0; j < g.n_axes_y; j++) {
        const yl = g.y.labels[j];
        for (let i = 1; i <= g.nx; i++) {
          push({
            id: `REL-BMX-${lv.name}-${yl}-${i}-L`, kind: 'beam_end_on_column',
            from: `BMX-${lv.name}-${yl}-${i}`, to: `COL-S${sIdx}-${g.x.labels[i - 1]}${yl}`,
            plane: 'x', tolerance_mm: units.TOL_MM, note: '主梁左端支承在柱侧面'
          });
          push({
            id: `REL-BMX-${lv.name}-${yl}-${i}-R`, kind: 'beam_end_on_column',
            from: `BMX-${lv.name}-${yl}-${i}`, to: `COL-S${sIdx}-${g.x.labels[i]}${yl}`,
            plane: 'x', tolerance_mm: units.TOL_MM, note: '主梁右端支承在柱侧面'
          });
        }
      }
      for (let i = 0; i < g.n_axes_x; i++) {
        const xl = g.x.labels[i];
        for (let j = 1; j <= g.ny; j++) {
          push({
            id: `REL-BMY-${lv.name}-${xl}-${j}-F`, kind: 'beam_end_on_column',
            from: `BMY-${lv.name}-${xl}-${j}`, to: `COL-S${sIdx}-${xl}${g.y.labels[j - 1]}`,
            plane: 'y', tolerance_mm: units.TOL_MM, note: '主梁前端支承在柱侧面'
          });
          push({
            id: `REL-BMY-${lv.name}-${xl}-${j}-B`, kind: 'beam_end_on_column',
            from: `BMY-${lv.name}-${xl}-${j}`, to: `COL-S${sIdx}-${xl}${g.y.labels[j]}`,
            plane: 'y', tolerance_mm: units.TOL_MM, note: '主梁后端支承在柱侧面'
          });
        }
      }
      // 次梁 -> 主梁（两端）
      for (const bayId of p.bays.secondary) {
        const bay = g.bay(bayId);
        if (!bay) continue;
        push({
          id: `REL-BMS-${lv.name}-${bayId}-L`, kind: 'beam_end_on_beam',
          from: `BMS-${lv.name}-${bayId}`, to: `BMY-${lv.name}-${bay.x_from}-${bay.j + 1}`,
          plane: 'x', tolerance_mm: units.TOL_MM, note: '次梁左端搭在主梁侧面'
        });
        push({
          id: `REL-BMS-${lv.name}-${bayId}-R`, kind: 'beam_end_on_beam',
          from: `BMS-${lv.name}-${bayId}`, to: `BMY-${lv.name}-${bay.x_to}-${bay.j + 1}`,
          plane: 'x', tolerance_mm: units.TOL_MM, note: '次梁右端搭在主梁侧面'
        });
      }
    }

    // 4. 板四边支承（复用 Stage 16 的边界语义与校验器）
    for (const lv of p.levels) {
      if (!lv.has_slab) continue;
      for (const bay of g.bays) {
        const isCore = bay.id === p.core.bay;
        if (isCore && lv.kind !== 'roof') continue;
        const edges = [
          { edge: 'Y_MIN', to: `BMX-${lv.name}-${bay.y_from}-${bay.i}`, at: bay.y0 },
          { edge: 'Y_MAX', to: `BMX-${lv.name}-${bay.y_to}-${bay.i}`, at: bay.y1 },
          { edge: 'X_MIN', to: `BMY-${lv.name}-${bay.x_from}-${bay.j + 1}`, at: bay.x0 },
          { edge: 'X_MAX', to: `BMY-${lv.name}-${bay.x_to}-${bay.j + 1}`, at: bay.x1 }
        ];
        for (const e of edges) {
          push({
            id: `REL-SLB-${lv.name}-${bay.id}-${e.edge}`, kind: 'slab_on_beam',
            from: `SLB-${lv.name}-${bay.id}`, to: e.to,
            plane: 'z', tolerance_mm: units.TOL_MM, edge: e.edge, edge_at_mm: e.at,
            note: `板底与梁顶接触（${e.edge} 边由主梁承担）`
          });
        }
        // 次梁与板：板在中部还压在次梁上（单向/双向板判定未做，见 GAP-107）
        if (p.bays.secondary.indexOf(bay.id) >= 0) {
          push({
            id: `REL-SLB-SEC-${lv.name}-${bay.id}`, kind: 'slab_on_secondary',
            from: `SLB-${lv.name}-${bay.id}`, to: `BMS-${lv.name}-${bay.id}`,
            plane: 'z', tolerance_mm: units.TOL_MM, note: '板底与次梁顶接触（板中部支承）'
          });
        }
      }
    }

    // 5. 核心筒楼面 -> 筒壁/井道壁
    for (const lv of p.levels) {
      if (!lv.has_slab || lv.kind === 'roof') continue;
      const sIdx = lv.index - 1;
      push({
        id: `REL-COREFLOOR-${lv.name}-N`, kind: 'core_floor_on_wall',
        from: `CORE-FLOOR-${lv.name}-N`, to: `CORE-W-S${sIdx}-E-1`, plane: 'z', tolerance_mm: units.TOL_MM,
        note: '核心筒走道楼面东边缘搭在筒壁上'
      });
      push({
        id: `REL-COREFLOOR-${lv.name}-S`, kind: 'core_floor_on_wall',
        from: `CORE-FLOOR-${lv.name}-S`, to: `LIFT-W-S${sIdx}-S`, plane: 'z', tolerance_mm: units.TOL_MM,
        note: '核心筒走道楼面南边缘搭在井道壁上'
      });
    }

    // 6. 墙的竖向关系：剪力墙/核心筒按层分段，段间连续
    for (let s = 1; s < p.storeys.length; s++) {
      p.shear_walls.forEach((sw, k) => {
        push({
          id: `REL-SW-CONT-S${s}-${k + 1}`, kind: 'wall_continues_through_slab',
          from: `SW-S${s}-${k + 1}`, to: `SW-S${s + 1}-${k + 1}`, plane: 'z', tolerance_mm: units.TOL_MM,
          level: `F${s + 1}`, wall_tag: sw.id, note: '剪力墙上下层墙肢连续'
        });
      });
      for (const side of ['W', 'N']) {
        push({
          id: `REL-CORE-CONT-S${s}-${side}`, kind: 'wall_continues_through_slab',
          from: `CORE-W-S${s}-${side}`, to: `CORE-W-S${s + 1}-${side}`, plane: 'z', tolerance_mm: units.TOL_MM,
          level: `F${s + 1}`, note: '核心筒筒壁上下层连续'
        });
      }
      for (const side of ['E-1', 'E-2', 'S-2']) {
        push({
          id: `REL-CORE-CONT-S${s}-${side}`, kind: 'wall_continues_through_slab',
          from: `CORE-W-S${s}-${side}`, to: `CORE-W-S${s + 1}-${side}`, plane: 'z', tolerance_mm: units.TOL_MM,
          level: `F${s + 1}`, note: '核心筒筒壁（门洞两侧）上下层连续'
        });
      }
    }

    // 7. 外围护墙、隔墙的定位关系（非结构：只记录附着，不当作支承）
    for (const s of p.storeys) {
      for (const side of ['S', 'N', 'W', 'E']) {
        const to = side === 'S' || side === 'N'
          ? `COL-S${s.index}-${g.x.labels[0]}${side === 'S' ? g.y.labels[0] : g.y.labels[g.n_axes_y - 1]}`
          : `COL-S${s.index}-${side === 'W' ? g.x.labels[0] : g.x.labels[g.n_axes_x - 1]}${g.y.labels[0]}`;
        push({
          id: `REL-ENV-S${s.index}-${side}`, kind: 'envelope_attached_to_column',
          from: `WAL-ENV-S${s.index}-${side}`, to, plane: side === 'S' || side === 'N' ? 'y' : 'x',
          tolerance_mm: units.TOL_MM, note: '外围护墙为非结构构件，仅与柱定位贴合'
        });
      }
      // 隔墙 -> 上方次梁（顶到梁底）
      const lvName = s.level_above;
      const sIdx = s.index;
      if (byId.has(`BMS-${lvName}-A2`)) {
        push({
          id: `REL-PART-S${sIdx}-1`, kind: 'partition_under_beam',
          from: `WAL-PART-S${sIdx}-1`, to: `BMS-${lvName}-A2`, plane: 'z', tolerance_mm: units.TOL_MM,
          note: '非承重隔墙顶到次梁梁底（不承担竖向荷载）'
        });
      }
      if (byId.has(`BMS-${lvName}-C2`)) {
        push({
          id: `REL-PART-S${sIdx}-2`, kind: 'partition_under_beam',
          from: `WAL-PART-S${sIdx}-2`, to: `BMS-${lvName}-C2`, plane: 'z', tolerance_mm: units.TOL_MM,
          note: '非承重隔墙顶到次梁梁底（不承担竖向荷载）'
        });
      }
    }

    // 8. 楼梯：楼层平台、梯段、中间平台的支承与衔接
    const t = p.core.wall;
    for (const s of p.storeys) {
      const nT = p.derived.treads_per_flight;
      push({
        id: `REL-STAIR-${s.index}-LOW-WALL`, kind: 'stair_landing_on_wall',
        from: `STAIR-${s.index}-LOW`, to: `CORE-W-S${s.index}-W`, plane: 'x', tolerance_mm: units.TOL_MM,
        note: '楼层平台西边缘与核心筒西壁相接'
      });
      if (s.index > 1) {
        push({
          id: `REL-STAIR-${s.index}-LOW-FLOOR`, kind: 'stair_landing_on_floor',
          from: `STAIR-${s.index}-LOW`, to: `CORE-FLOOR-${s.level_below}-S`, plane: 'y', tolerance_mm: units.TOL_MM,
          note: '楼层平台与核心筒楼面相邻，同标高连续'
        });
      }
      push({
        id: `REL-STAIR-${s.index}-MID-WALL`, kind: 'stair_landing_on_wall',
        from: `STAIR-${s.index}-MID`, to: `CORE-W-S${s.index}-E-1`, plane: 'x', tolerance_mm: units.TOL_MM,
        note: '中间平台东边缘搭在核心筒东壁（门洞以南段）'
      });
      /* 梯段支承：两侧锯齿形梯梁
         - 梁段 k 与 k+1 在竖直接缝处面接触（梁高 > 踢面高，重叠 ≥ depth − riser）
         - 梁段 1 的端面抵在平台竖向侧面上（A 跑→楼层平台东面，B 跑→中间平台西面）
         - 每级踏面两端各搁在一根梁上（z 向面接触，接触宽度 = 梁宽）
         - 上端经末级踏面与到达平台相接（stair_flight_top） */
      for (const f of ['A', 'B']) {
        const startLanding = f === 'A' ? `STAIR-${s.index}-LOW` : `STAIR-${s.index}-MID`;
        for (const side of [1, 2]) {
          push({
            id: `REL-STAIR-${s.index}-${f}-STR${side}-BASE`, kind: 'stair_flight_base',
            from: `STAIR-${s.index}-${f}-STR-${side}-1`, to: startLanding, plane: 'x', tolerance_mm: units.TOL_MM,
            note: '梯梁下端面抵在平台竖向侧面上（梁端搭接，不是贴边）'
          });
          for (let k = 1; k < nT; k++) {
            push({
              id: `REL-STAIR-${s.index}-${f}-STR${side}-LINK-${k}`, kind: 'stair_stringer_segment_link',
              from: `STAIR-${s.index}-${f}-STR-${side}-${k}`, to: `STAIR-${s.index}-${f}-STR-${side}-${k + 1}`,
              plane: 'x', tolerance_mm: units.TOL_MM,
              note: '锯齿形梯梁第 k 段与第 k+1 段竖直接缝面接触（连续支承链）'
            });
            /* 拼接板：一条关系指向前一段、一条指向后一段，plane 'y'（内侧腹板面） */
            for (const [suf, seg] of [['A', k], ['B', k + 1]]) {
              push({
                id: `REL-STAIR-${s.index}-${f}-SPL${side}-${k}-${suf}`, kind: 'stair_splice_on_stringer',
                from: `STAIR-${s.index}-${f}-SPL-${side}-${k}`, to: `STAIR-${s.index}-${f}-STR-${side}-${seg}`,
                plane: 'y', tolerance_mm: units.TOL_MM,
                note: '拼接板贴在第 k/k+1 段内侧腹板面上（零体积面接触，教学级连接表达）'
              });
            }
          }
        }
        for (let k = 1; k <= nT; k++) {
          for (const side of [1, 2]) {
            push({
              id: `REL-STAIR-${s.index}-${f}-T${k}-STR${side}`, kind: 'stair_tread_on_stringer',
              from: `STAIR-${s.index}-${f}-${k}`, to: `STAIR-${s.index}-${f}-STR-${side}-${k}`,
              plane: 'z', tolerance_mm: units.TOL_MM,
              note: '踏面一端搁在梯梁顶面上（每级两级支承）'
            });
          }
        }
      }
      push({
        id: `REL-STAIR-${s.index}-A-BASE`, kind: 'stair_flight_base',
        from: `STAIR-${s.index}-A-1-R`, to: `STAIR-${s.index}-LOW`, plane: 'z', tolerance_mm: units.TOL_MM,
        note: '第一跑起步踢面板立在楼层平台上（平台向东伸出 30 mm 形成面接触）'
      });
      push({
        id: `REL-STAIR-${s.index}-B-BASE`, kind: 'stair_flight_base',
        from: `STAIR-${s.index}-B-1-R`, to: `STAIR-${s.index}-MID`, plane: 'z', tolerance_mm: units.TOL_MM,
        note: '第二跑起步踢面板立在中间平台上（平台向西伸出 30 mm 形成面接触）'
      });
      push({
        id: `REL-STAIR-${s.index}-A-TOP`, kind: 'stair_flight_top',
        from: `STAIR-${s.index}-A-${nT}`, to: `STAIR-${s.index}-MID`, plane: 'z', tolerance_mm: units.TOL_MM,
        note: '第一跑末级踏面板顶面与中间平台板底接触（平台边缘即第 13 级踢面）'
      });
      if (s.index < p.storeys.length) {
        push({
          id: `REL-STAIR-${s.index}-TOP`, kind: 'stair_flight_top',
          from: `STAIR-${s.index}-B-${nT}`, to: `STAIR-${s.index + 1}-LOW`, plane: 'z', tolerance_mm: units.TOL_MM,
          note: '第二跑末级踏步升到上一层楼层平台'
        });
      } else {
        push({
          id: `REL-STAIR-${s.index}-TOP`, kind: 'stair_flight_top',
          from: `STAIR-${s.index}-B-${nT}`, to: `SLB-RF-${p.core.bay}`, plane: 'z', tolerance_mm: units.TOL_MM,
          note: '顶层第二跑末级踏步升到屋面'
        });
      }
    }

    // 9. 电梯：井道壁竖向连续、层门在门洞内、轿厢在井道内
    for (let s = 1; s < p.storeys.length; s++) {
      for (const side of ['S', 'N', 'W', 'E-1', 'E-2']) {
        push({
          id: `REL-LIFT-CONT-S${s}-${side}`, kind: 'shaft_wall_continues',
          from: `LIFT-W-S${s}-${side}`, to: `LIFT-W-S${s + 1}-${side}`, plane: 'z', tolerance_mm: units.TOL_MM,
          level: `F${s + 1}`, note: '电梯井道壁上下层连续'
        });
      }
    }
    for (const s of p.storeys) {
      for (let k = 1; k <= 2; k++) {
        push({
          id: `REL-LIFT-DOOR-S${s.index}-${k}`, kind: 'lift_door_in_opening',
          from: `LIFT-DOOR-S${s.index}-${k}`, to: `LIFT-W-S${s.index}-E-1`, plane: 'x', tolerance_mm: units.TOL_MM,
          note: '层门位于井道东壁门洞内（简化两扇）'
        });
      }
    }
    push({
      id: 'REL-LIFT-CAR', kind: 'lift_car_in_shaft',
      from: 'LIFT-CAR', to: `LIFT-W-S${(p.lift.car.level === 'RF' ? p.storeys.length : parseInt(p.lift.car.level.slice(1)))}-W`,
      plane: 'none', tolerance_mm: units.TOL_MM, note: '轿厢位于井道净空内（含 100 mm 侧向净距）'
    });

    return rel;
  }

  /* ---------------- 组装 ---------------- */
  function build(raw, options) {
    options = options || {};
    const v = validate(raw);
    if (!v.ok) {
      const err = new Error('INVALID_PARAMS: ' + v.errors.map(e => `${e.code} ${e.message}`).join(' | '));
      err.errors = v.errors;
      throw err;
    }
    const p = v.params;
    const components = buildComponents(p);
    const byId = new Map();
    for (const c of components) {
      if (byId.has(c.id)) throw new Error('DUPLICATE_COMPONENT_ID: ' + c.id);
      byId.set(c.id, c);
    }
    const relations = buildRelations(p, byId);

    const counts = {};
    const systemCounts = {};
    let vol = 0;
    for (const c of components) {
      counts[c.type] = (counts[c.type] || 0) + 1;
      systemCounts[c.system] = (systemCounts[c.system] || 0) + 1;
      if (c.role === 'structural') vol += c.volume_mm3;
    }

    const bbox = (() => {
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (const c of components) for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k], c.bbox.min[k]);
        max[k] = Math.max(max[k], c.bbox.max[k]);
      }
      return { min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] };
    })();

    const relationsByKind = {};
    for (const r of relations) relationsByKind[r.kind] = (relationsByKind[r.kind] || 0) + 1;

    const model = {
      meta: {
        name: p.meta.name, revision: p.meta.revision, units: p.meta.units, purpose: p.meta.purpose,
        builder: 'ArchitectureFoundation02/src/core/model.js',
        reused: ['ArchitectureFoundation01/src/core/units.js', 'ArchitectureFoundation01/src/core/grid.js',
          'ArchitectureFoundation01/src/validation/slab_support.js', 'ArchitectureFoundation01/src/validation/geometry.js']
      },
      params: p,
      grid: p.gridInfo,
      levels: p.levels,
      storeys: p.storeys,
      components,
      byId,
      relations,
      relationsByKind,
      counts,
      systemCounts,
      bbox,
      totals: {
        components: components.length,
        relations: relations.length,
        structural_volume_m3: vol / 1e9,
        storeys: p.storeys.length,
        slab_levels: p.derived.slab_levels.length,
        height_mm: p.derived.height_total_mm
      },
      componentById(id) { return byId.get(id) || null; },
      componentsByType(type) { return components.filter(c => c.type === type); },
      componentsByGroup(group) { return components.filter(c => c.group === group); },
      componentsBySystem(sys) { return components.filter(c => c.system === sys); }
    };

    model.hash = units.hashOf({
      meta: { name: model.meta.name, revision: model.meta.revision },
      grid: { x: model.grid.x.positions, y: model.grid.y.positions },
      storeys: model.storeys.map(s => [s.index, s.z0, s.z1]),
      components: components.map(c => ({ id: c.id, t: c.type, c: c.center, s: c.size })),
      relations: relations.map(r => ({ id: r.id, k: r.kind, f: r.from, t: r.to, e: r.edge || null }))
    });

    return model;
  }

  const api = { build, validate, DEFAULTS, SYSTEM };
  ARCHKB.model02 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);