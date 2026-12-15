/* ArchitectureFoundation01 / parameter schema.
 *
 * `normalize()` fills defaults and derives levels/storeys/clear heights.
 * `validate()` returns machine-readable error codes — the scene refuses to build on
 * any error, so an invalid parameter set can never be silently "visualised".
 *
 * Design values are deliberately NOT encoded: bounds below are teaching-grade sanity
 * limits for animation, not building-code checks. See GAP-099 / GAP-102.
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || require('./units.js');
  const gridMod = ARCHKB.grid || require('./grid.js');

  const LIMITS = {
    bay_min_mm: 2400,
    bay_max_mm: 20000,
    storeys_max: 8,
    storey_min_mm: 2400,
    storey_max_mm: 6000,
    slab_min_mm: 80,
    slab_max_mm: 300,
    beam_min_depth_mm: 300,
    beam_max_depth_mm: 1200,
    column_min_mm: 300,
    column_max_mm: 1200,
    wall_min_mm: 100,
    wall_max_mm: 400,
    clear_height_min_mm: 2200,
    pad_edge_min_mm: 150,
    total_height_max_mm: 60000
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function normalize(raw) {
    const p = clone(raw);
    p.meta = Object.assign({ name: 'unnamed', revision: 'R0', units: 'mm', purpose: '' }, p.meta || {});
    p.grid = Object.assign({ x_spans_mm: [], y_spans_mm: [], x_labels: null, y_labels: null }, p.grid || {});
    p.stories = Object.assign({
      heights_mm: [], names: [], roof_name: 'ROOF', slabs_at: null
    }, p.stories || {});
    p.structure = Object.assign({
      system: 'frame',
      column: { width_mm: 500, depth_mm: 500 },
      beam: { width_mm: 300, depth_mm: 600 },
      slab: { thickness_mm: 120 },
      foundation: { type: 'spread_pad', pad_width_mm: 1800, pad_depth_mm: 1800, thickness_mm: 450, top_below_grade_mm: 900 }
    }, p.structure || {});
    p.structure.column = Object.assign({ width_mm: 500, depth_mm: 500 }, p.structure.column || {});
    p.structure.beam = Object.assign({ width_mm: 300, depth_mm: 600 }, p.structure.beam || {});
    p.structure.slab = Object.assign({ thickness_mm: 120 }, p.structure.slab || {});
    p.structure.foundation = Object.assign(
      { type: 'spread_pad', pad_width_mm: 1800, pad_depth_mm: 1800, thickness_mm: 450, top_below_grade_mm: 900 },
      p.structure.foundation || {}
    );
    p.envelope = Object.assign({ exterior_wall_thickness_mm: 200, has_parapet: false, has_openings: false }, p.envelope || {});
    p.program = p.program || [];
    p.animation = Object.assign({
      fps: 24, total_frames: 120,
      explode_vectors_mm: { foundation: [0, 0, 2400], frame_columns: [0, 0, 0], frame_beams: [0, 0, 0], slabs: [0, 0, 0], envelope_walls: [2600, 2600, 0] },
      phases: []
    }, p.animation || {});
    p.animation.level_steps_mm = Object.assign({
      foundation: [0, 0, 0], frame_columns: [0, 0, 0], frame_beams: [0, 0, 1000],
      slabs: [0, 0, 1500], envelope_walls: [0, 0, 300]
    }, p.animation.level_steps_mm || {});
    p.drawings = Object.assign({ plan_cut_above_floor_mm: 1200, section_axis: 'B', elevation_side: 'south' }, p.drawings || {});

    // storey names default
    if (!p.stories.names || p.stories.names.length !== p.stories.heights_mm.length) {
      p.stories.names = p.stories.heights_mm.map((_, i) => `F${i + 1}`);
    }
    if (!p.stories.slabs_at) {
      p.stories.slabs_at = p.stories.heights_mm.map((_, i) => p.stories.names[i]).slice(1).concat([p.stories.roof_name]);
    }

    // levels: grade + one per storey height + roof
    const levels = [];
    let elev = 0;
    levels.push({
      id: 'L1', index: 0, name: p.stories.names[0], elevation_mm: 0,
      is_grade: true, has_slab: p.stories.slabs_at.includes(p.stories.names[0])
    });
    for (let i = 0; i < p.stories.heights_mm.length; i++) {
      elev += p.stories.heights_mm[i];
      const isRoof = i === p.stories.heights_mm.length - 1;
      levels.push({
        id: `L${i + 2}`, index: i + 1,
        name: isRoof ? p.stories.roof_name : p.stories.names[i + 1],
        elevation_mm: elev,
        is_grade: false,
        has_slab: p.stories.slabs_at.includes(isRoof ? p.stories.roof_name : p.stories.names[i + 1])
      });
    }
    p.levels = levels;
    p.total_height_mm = elev;
    p.foundation_top_mm = -p.structure.foundation.top_below_grade_mm;
    p.foundation_bottom_mm = p.foundation_top_mm - p.structure.foundation.thickness_mm;

    // storeys (structural storey = between two consecutive levels)
    const st = [];
    for (let s = 0; s < p.stories.heights_mm.length; s++) {
      const base = levels[s], top = levels[s + 1];
      const slabT = p.structure.slab.thickness_mm;
      const zBottom = s === 0 ? p.foundation_top_mm : base.elevation_mm;
      const zTop = top.has_slab ? top.elevation_mm - slabT : top.elevation_mm;
      st.push({
        index: s + 1,
        name: `S${s + 1}`,
        base_level_id: base.id, top_level_id: top.id,
        base_level_name: base.name, top_level_name: top.name,
        height_mm: p.stories.heights_mm[s],
        z_bottom_mm: zBottom,
        z_top_mm: zTop,
        clear_height_mm: base.elevation_mm + p.stories.heights_mm[s] - slabT - p.structure.beam.depth_mm - base.elevation_mm
      });
    }
    p.storeys = st;

    p.gridInfo = gridMod.build(p.grid);
    p.footprint_mm2 = p.gridInfo.footprint_mm2;
    return p;
  }

  function validate(raw) {
    const errors = [];
    const warnings = [];
    const E = (code, msg) => errors.push({ code, message: msg });
    const W = (code, msg) => warnings.push({ code, message: msg });

    let p;
    try { p = normalize(raw); } catch (e) { return { ok: false, errors: [{ code: 'E_NORMALIZE', message: String(e && e.message || e) }], warnings: [], params: null }; }

    if (p.meta.units !== 'mm') E('E_UNITS', `meta.units 必须为 "mm"（当前 ${p.meta.units}）；米制参数会与图纸/场景单位冲突`);

    const g = p.gridInfo;
    if (!g.nx || !g.ny) E('E_GRID_EMPTY', '轴网必须至少各有 1 个开间与 1 个进深');

    [...g.x.spans, ...g.y.spans].forEach((s, k) => {
      if (!(s >= LIMITS.bay_min_mm)) E('E_BAY_TOO_SMALL', `第 ${k + 1} 个跨度 ${s} mm < ${LIMITS.bay_min_mm} mm`);
      if (s > LIMITS.bay_max_mm) E('E_BAY_TOO_LARGE', `第 ${k + 1} 个跨度 ${s} mm > ${LIMITS.bay_max_mm} mm`);
    });

    const heights = p.stories.heights_mm;
    if (!heights.length) E('E_NO_STOREY', '至少需要 1 个层高');
    if (heights.length > LIMITS.storeys_max) E('E_TOO_MANY_STOREYS', `层数 ${heights.length} > ${LIMITS.storeys_max}（教学模型上限）`);
    heights.forEach((h, i) => {
      if (h < LIMITS.storey_min_mm) E('E_STOREY_TOO_LOW', `第 ${i + 1} 层层高 ${h} mm < ${LIMITS.storey_min_mm} mm`);
      if (h > LIMITS.storey_max_mm) E('E_STOREY_TOO_HIGH', `第 ${i + 1} 层层高 ${h} mm > ${LIMITS.storey_max_mm} mm`);
    });

    if (p.structure.system !== 'frame') {
      E('E_SYSTEM_NOT_IMPLEMENTED', `结构体系 "${p.structure.system}" 未实现；A01-A04 仅实现 frame（框架），不得用框架几何冒充剪力墙/核心筒`);
    }
    if (p.structure.foundation.type !== 'spread_pad') {
      E('E_FOUNDATION_NOT_IMPLEMENTED', `基础类型 "${p.structure.foundation.type}" 未实现；仅 spread_pad（独立基础）`);
    }
    if (p.envelope.has_openings) E('E_OPENINGS_NOT_IMPLEMENTED', '门窗洞口未建模，has_openings 必须为 false，否则立面会给出错误信息');
    if (p.envelope.has_parapet) E('E_PARAPET_NOT_IMPLEMENTED', '女儿墙未建模，has_parapet 必须为 false');

    const col = p.structure.column, beam = p.structure.beam, slab = p.structure.slab, fnd = p.structure.foundation;
    [['column.width_mm', col.width_mm], ['column.depth_mm', col.depth_mm]].forEach(([k, v]) => {
      if (v < LIMITS.column_min_mm || v > LIMITS.column_max_mm) E('E_COLUMN_SIZE', `${k}=${v} 超出 ${LIMITS.column_min_mm}~${LIMITS.column_max_mm} mm`);
    });
    if (slab.thickness_mm < LIMITS.slab_min_mm || slab.thickness_mm > LIMITS.slab_max_mm) {
      E('E_SLAB_THICKNESS', `板厚 ${slab.thickness_mm} mm 超出 ${LIMITS.slab_min_mm}~${LIMITS.slab_max_mm} mm`);
    }
    if (beam.depth_mm < LIMITS.beam_min_depth_mm || beam.depth_mm > LIMITS.beam_max_depth_mm) {
      E('E_BEAM_DEPTH', `梁高 ${beam.depth_mm} mm 超出 ${LIMITS.beam_min_depth_mm}~${LIMITS.beam_max_depth_mm} mm`);
    }
    if (beam.width_mm > col.width_mm || beam.width_mm > col.depth_mm) {
      E('E_BEAM_WIDER_THAN_COLUMN', `梁宽 ${beam.width_mm} mm 大于柱截面（${col.width_mm}×${col.depth_mm}），梁端无法在柱面支承`);
    }
    const wallT = p.envelope.exterior_wall_thickness_mm;
    if (wallT < LIMITS.wall_min_mm || wallT > LIMITS.wall_max_mm) {
      E('E_WALL_THICKNESS', `外墙厚 ${wallT} mm 超出 ${LIMITS.wall_min_mm}~${LIMITS.wall_max_mm} mm`);
    }

    // every storey must have a usable clear height (height - slab - beam)
    heights.forEach((h, i) => {
      const clear = h - slab.thickness_mm - beam.depth_mm;
      if (clear < LIMITS.clear_height_min_mm) {
        E('E_CLEAR_HEIGHT', `第 ${i + 1} 层净高 ${clear} mm = 层高 ${h} - 板 ${slab.thickness_mm} - 梁 ${beam.depth_mm} < ${LIMITS.clear_height_min_mm} mm`);
      }
    });

    // foundation: pad must project beyond the column on every side
    const padEdgeX = (fnd.pad_width_mm - col.width_mm) / 2;
    const padEdgeY = (fnd.pad_depth_mm - col.depth_mm) / 2;
    if (padEdgeX < LIMITS.pad_edge_min_mm || padEdgeY < LIMITS.pad_edge_min_mm) {
      E('E_PAD_TOO_SMALL', `独立基础每边外挑 ${padEdgeX}/${padEdgeY} mm < ${LIMITS.pad_edge_min_mm} mm`);
    }
    if (!(fnd.top_below_grade_mm > 0)) E('E_FOUNDATION_TOP', '基础顶标高必须低于 ±0.000');
    if (fnd.top_below_grade_mm + fnd.thickness_mm > 6000) E('E_FOUNDATION_TOO_DEEP', '基础埋深 > 6000 mm 超出教学模型范围');

    // foundation pads must not collide with each other under the smallest bay
    const minBay = Math.min(...g.x.spans, ...g.y.spans);
    if (fnd.pad_width_mm > minBay - 300 || fnd.pad_depth_mm > minBay - 300) {
      W('W_PAD_NEAR_NEIGHBOUR', `基础尺寸 ${fnd.pad_width_mm}×${fnd.pad_depth_mm} 接近最小柱网 ${minBay}，相邻基础几乎相接`);
    }

    if (p.total_height_mm > LIMITS.total_height_max_mm) E('E_TOTAL_HEIGHT', `总高 ${p.total_height_mm} mm 超出教学模型范围`);

    // programme: unique ids, known bays, exact tiling per storey
    const bayIds = new Set(g.bays.map(b => b.id));
    const seenIds = new Set();
    const storeyNames = p.stories.names;
    const byLevel = new Map();
    for (const z of p.program) {
      if (!z.id || seenIds.has(z.id)) E('E_ZONE_ID', `分区 id 缺失或重复：${z.id}`);
      seenIds.add(z.id);
      if (!storeyNames.includes(z.level)) E('E_ZONE_LEVEL', `分区 ${z.id} 的楼层 "${z.level}" 不存在`);
      if (!z.function) E('E_ZONE_FUNCTION', `分区 ${z.id} 缺少 function`);
      if (!Array.isArray(z.bays) || !z.bays.length) E('E_ZONE_EMPTY', `分区 ${z.id} 没有 bay`);
      const list = byLevel.get(z.level) || [];
      for (const b of (z.bays || [])) {
        if (!bayIds.has(b)) E('E_ZONE_UNKNOWN_BAY', `分区 ${z.id} 引用了不存在的 bay "${b}"`);
        if (list.includes(b)) E('E_ZONE_DUPLICATE_BAY', `楼层 ${z.level} 的 bay "${b}" 被多个分区重复占用`);
        list.push(b);
      }
      byLevel.set(z.level, list);
    }
    for (const level of storeyNames) {
      const covered = byLevel.get(level) || [];
      if (covered.length !== g.bays.length) {
        E('E_PROGRAM_COVERAGE', `楼层 ${level} 的分区覆盖 ${covered.length}/${g.bays.length} 个 bay，功能分区必须完整且不重叠`);
      }
    }

    const ok = errors.length === 0;
    return { ok, errors, warnings, params: ok ? p : p, grid: g };
  }

  const params = { validate, normalize, LIMITS, clone };
  ARCHKB.params = params;
  if (typeof module !== 'undefined' && module.exports) module.exports = params;
})(typeof globalThis !== 'undefined' ? globalThis : this);