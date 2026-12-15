/* ArchitectureFoundation01 / 2D drawings derived FROM the 3D model (A02).
 *
 * There is no separately authored drawing: plan / elevation / section are projections
 * of `model.components` at a declared cut or viewing direction. Each entity keeps the
 * component id it came from, so every line on the sheet is traceable back to a member.
 *
 * Drawing space: model mm, x right, y (=z for elevations/sections) up.
 * SVG serializer flips y; nothing else in the pipeline does.
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || require('../core/units.js');

  const STYLE = {
    axis: 'axis',
    cutStructural: 'cut-structural',
    cutConcrete: 'cut-concrete',
    cutNonStructural: 'cut-nonstructural',
    outline: 'outline',
    hidden: 'hidden',
    ground: 'ground',
    soil: 'soil',
    text: 'text',
    dim: 'dim'
  };

  const PAD = { bubble: 1800, dim1: 2600, dim2: 3400, extent: 4300 };

  function line(x1, y1, x2, y2, style, meta) {
    return Object.assign({ kind: 'line', x1, y1, x2, y2, style }, meta || {});
  }
  function rect(x, y, w, h, style, meta) {
    return Object.assign({ kind: 'rect', x, y, w, h, style }, meta || {});
  }
  function text(x, y, content, style, meta) {
    return Object.assign({ kind: 'text', x, y, text: content, style: style || 'text' }, meta || {});
  }
  function circle(cx, cy, r, content, meta) {
    return Object.assign({ kind: 'circle', cx, cy, r, text: content, style: 'bubble' }, meta || {});
  }
  function dim(x1, y1, x2, y2, label, orientation, meta) {
    return Object.assign({ kind: 'dim', x1, y1, x2, y2, text: label, orientation, style: 'dim' }, meta || {});
  }

  function bbox2d(entities) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const grow = (x, y) => {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    };
    for (const e of entities) {
      if (e.kind === 'line' || e.kind === 'dim') { grow(e.x1, e.y1); grow(e.x2, e.y2); }
      else if (e.kind === 'rect') { grow(e.x, e.y); grow(e.x + e.w, e.y + e.h); }
      else if (e.kind === 'circle') { grow(e.cx - e.r, e.cy - e.r); grow(e.cx + e.r, e.cy + e.r); }
      else if (e.kind === 'polyline') { for (const pt of e.points) grow(pt[0], pt[1]); }
      else if (e.kind === 'text') {
        const s = e.size || 320;
        const w = String(e.text || '').length * s * 0.62;
        grow(e.x, e.y - s);
        grow(e.x + w, e.y + s * 0.4);
      }
      else if (e.kind === 'hatch') { grow(e.x, e.y); grow(e.x + e.w, e.y + e.h); }
    }
    return { min: [minX, minY], max: [maxX, maxY], size: [maxX - minX, maxY - minY] };
  }

  /* --------------------------------- PLAN ---------------------------------- */
  function plan(model, levelName) {
    const p = model.params, g = model.grid;
    const level = p.levels.find(l => l.name === levelName) || p.levels[0];
    const cut = level.elevation_mm + p.drawings.plan_cut_above_floor_mm;
    const ents = [];
    const prov = new Set();

    // axis grid + bubbles
    g.x.positions.forEach((x, i) => {
      ents.push(line(x, -PAD.bubble + 350, x, g.depth_mm + PAD.bubble - 350, STYLE.axis));
      ents.push(circle(x, -PAD.bubble, 380, g.x.labels[i]));
      ents.push(circle(x, g.depth_mm + PAD.bubble, 380, g.x.labels[i]));
    });
    g.y.positions.forEach((y, i) => {
      ents.push(line(-PAD.bubble + 350, y, g.width_mm + PAD.bubble - 350, y, STYLE.axis));
      ents.push(circle(-PAD.bubble, y, 380, g.y.labels[i]));
      ents.push(circle(g.width_mm + PAD.bubble, y, 380, g.y.labels[i]));
    });

    // cut members at the plan cut height
    const cutMembers = model.components.filter(c =>
      (c.type === 'column' || c.type === 'wall') && c.z_range[0] <= cut && c.z_range[1] >= cut);
    for (const c of cutMembers) {
      const style = c.role === 'structural' ? STYLE.cutStructural : STYLE.cutNonStructural;
      ents.push(rect(c.bbox.min[0], c.bbox.min[1], c.size[0], c.size[1], style, { component_id: c.id, component_type: c.type }));
      prov.add(c.id);
    }

    // foundations below the cut: dashed projections, drawn on the grade plan only
    if (level.index === 0) {
      for (const f of model.componentsByType('foundation')) {
        ents.push(rect(f.bbox.min[0], f.bbox.min[1], f.size[0], f.size[1], STYLE.hidden, { component_id: f.id }));
        prov.add(f.id);
      }
    }

    // dimension chains
    for (let i = 1; i < g.x.positions.length; i++) {
      ents.push(dim(g.x.positions[i - 1], -PAD.dim1, g.x.positions[i], -PAD.dim1, String(g.x.spans[i - 1]), 'h'));
    }
    ents.push(dim(0, -PAD.dim2, g.width_mm, -PAD.dim2, String(g.width_mm), 'h'));
    for (let j = 1; j < g.y.positions.length; j++) {
      ents.push(dim(-PAD.dim1, g.y.positions[j - 1], -PAD.dim1, g.y.positions[j], String(g.y.spans[j - 1]), 'v'));
    }
    ents.push(dim(-PAD.dim2, 0, -PAD.dim2, g.depth_mm, String(g.depth_mm), 'v'));

    ents.push(text(-PAD.extent, g.depth_mm + PAD.bubble + 900, `${level.name} 平面图  剖切 +${p.drawings.plan_cut_above_floor_mm} mm`, 'title', { size: 520 }));
    ents.push(text(-PAD.extent, g.depth_mm + PAD.bubble + 350,
      `±0.000 对应 ${level.name}=${level.elevation_mm} mm；柱 ${p.structure.column.width_mm}×${p.structure.column.depth_mm}；墙厚 ${p.envelope.exterior_wall_thickness_mm}；单位 mm`,
      'note', { size: 300 }));
    ents.push(text(g.width_mm + PAD.bubble + 700, g.depth_mm + PAD.bubble, 'N↑', 'note', { size: 420 }));

    return {
      view: 'plan', level: level.name, level_elevation_mm: level.elevation_mm, cut_z_mm: cut,
      title: `${level.name} PLAN`, scale_note: '模型毫米；未注比例（SVG 等比）',
      entities: ents, provenance: Array.from(prov).sort(),
      counts: { cut_columns: cutMembers.filter(c => c.type === 'column').length, cut_walls: cutMembers.filter(c => c.type === 'wall').length },
      extents: bbox2d(ents)
    };
  }

  /* ------------------------------- ELEVATION -------------------------------- */
  function elevation(model, side) {
    const p = model.params, g = model.grid;
    side = side || p.drawings.elevation_side;
    const ents = [];
    const prov = new Set();
    const top = p.total_height_mm;
    const ox = p.structure.column.width_mm / 2, oy = p.structure.column.depth_mm / 2;
    const t = p.envelope.exterior_wall_thickness_mm;
    const x0 = -(ox + t), x1 = g.width_mm + ox + t;

    // ground line
    ents.push(line(x0 - 1500, 0, x1 + 1500, 0, STYLE.ground));

    // foundation pads (below grade, dashed projection)
    for (const f of model.componentsByType('foundation')) {
      const inView = side === 'south' || side === 'north';
      const cx = inView ? f.center[0] : f.center[1];
      const w = inView ? f.size[0] : f.size[1];
      ents.push(rect(cx - w / 2, p.foundation_bottom_mm, w, p.structure.foundation.thickness_mm, STYLE.hidden, { component_id: f.id }));
      prov.add(f.id);
    }

    // facade: south wall bands of every storey
    for (const s of model.storeys) {
      const w = model.byId.get(`WAL-${s.name}-S`);
      if (!w) continue;
      ents.push(rect(w.bbox.min[0], w.z_range[0], w.size[0], w.z_range[1] - w.z_range[0], STYLE.cutNonStructural, { component_id: w.id }));
      prov.add(w.id);
      // slab soffit as hidden line (slab edge is inside the wall band)
      const lvl = p.levels.find(l => l.name === s.top_level_name);
      if (lvl && lvl.has_slab) {
        ents.push(line(0, lvl.elevation_mm - p.structure.slab.thickness_mm, g.width_mm, lvl.elevation_mm - p.structure.slab.thickness_mm, STYLE.hidden));
      }
    }

    // level joint lines + level labels
    for (const l of p.levels) {
      ents.push(line(x0 - 700, l.elevation_mm, x1 + 700, l.elevation_mm, STYLE.outline));
      ents.push(text(x1 + 900, l.elevation_mm + 120, `${l.name} ${l.elevation_mm >= 0 ? '+' : ''}${l.elevation_mm}`, 'note', { size: 300 }));
    }

    // dimension chains: storey heights + total
    p.storeys.forEach(s => {
      const z0 = p.levels.find(l => l.id === s.base_level_id).elevation_mm;
      const z1 = p.levels.find(l => l.id === s.top_level_id).elevation_mm;
      ents.push(dim(x0 - 1500, z0, x0 - 1500, z1, String(z1 - z0), 'v'));
    });
    ents.push(dim(x0 - 2300, 0, x0 - 2300, top, String(top), 'v'));
    ents.push(dim(x0, -1200, x1, -1200, String(x1 - x0), 'h'));
    ents.push(dim(x0 - 2300, p.foundation_bottom_mm, x0 - 2300, 0, String(-p.foundation_bottom_mm), 'v'));

    ents.push(text(x0 - 2300, top + 900, `${side === 'south' ? '南' : '北'}立面图`, 'title', { size: 520 }));
    ents.push(text(x0 - 2300, top + 400, `檐口 +${top}；外墙带厚 ${t}；板边被外墙带遮挡（未做女儿墙/窗洞）；单位 mm`, 'note', { size: 300 }));

    return {
      view: 'elevation', side, title: `${side.toUpperCase()} ELEVATION`,
      entities: ents, provenance: Array.from(prov).sort(),
      counts: { storey_bands: model.storeys.length, level_lines: p.levels.length },
      extents: bbox2d(ents)
    };
  }

  /* -------------------------------- SECTION -------------------------------- */
  function section(model, axisLabel) {
    const p = model.params, g = model.grid;
    axisLabel = axisLabel || p.drawings.section_axis;
    const j = g.axisY(axisLabel);
    const yCut = j >= 0 ? g.y.positions[j] : g.y.positions[0];
    const ents = [];
    const prov = new Set();
    const top = p.total_height_mm;
    const t = p.envelope.exterior_wall_thickness_mm;
    const ox = p.structure.column.width_mm / 2;

    // soil + ground line
    ents.push(rect(-1200, p.foundation_bottom_mm - 600, g.width_mm + 2400, -(p.foundation_bottom_mm - 600), STYLE.soil));
    ents.push(line(-1200, 0, g.width_mm + 1200, 0, STYLE.ground));

    // foundations cut (pads on this axis line)
    for (const f of model.componentsByType('foundation')) {
      if (f.axis.y !== axisLabel) continue;
      ents.push(rect(f.bbox.min[0], f.z_range[0], f.size[0], f.z_range[1] - f.z_range[0], STYLE.cutStructural, { component_id: f.id }));
      prov.add(f.id);
    }

    // columns cut on this axis
    for (const c of model.componentsByType('column')) {
      if (c.axis.y !== axisLabel) continue;
      ents.push(rect(c.center[0] - c.size[0] / 2, c.z_range[0], c.size[0], c.z_range[1] - c.z_range[0], STYLE.cutStructural, { component_id: c.id }));
      prov.add(c.id);
    }

    // X beams cut lengthwise along this axis row
    for (const b of model.componentsByType('beam_x')) {
      if (b.axis.y !== axisLabel) continue;
      ents.push(rect(b.center[0] - b.size[0] / 2, b.z_range[0], b.size[0], b.z_range[1] - b.z_range[0], STYLE.cutConcrete, { component_id: b.id }));
      prov.add(b.id);
    }

    // slabs cut along the row
    for (const s of model.componentsByType('slab')) {
      const bay = g.bay(s.bay);
      if (!bay || bay.y_from !== axisLabel) continue;
      ents.push(rect(s.center[0] - s.size[0] / 2, s.z_range[0], s.size[0], s.z_range[1] - s.z_range[0], STYLE.cutConcrete, { component_id: s.id }));
      prov.add(s.id);
    }

    // W/E wall bands cut
    for (const st of model.storeys) {
      for (const side of ['W', 'E']) {
        const w = model.byId.get(`WAL-${st.name}-${side}`);
        if (!w) continue;
        ents.push(rect(w.center[0] - w.size[0] / 2, w.z_range[0], w.size[0], w.z_range[1] - w.z_range[0], STYLE.cutNonStructural, { component_id: w.id }));
        prov.add(w.id);
      }
    }

    // Y-direction beams behind the cut plane, projected as hidden lines
    for (const b of model.componentsByType('beam_y')) {
      if (b.axis.from !== axisLabel) continue;
      ents.push(rect(b.center[0] - b.size[0] / 2, b.z_range[0], b.size[0], b.z_range[1] - b.z_range[0], STYLE.hidden, { component_id: b.id }));
      prov.add(b.id);
    }

    // levels + dimensions
    for (const l of p.levels) {
      ents.push(line(-1200, l.elevation_mm, g.width_mm + 1200, l.elevation_mm, STYLE.outline));
    }
    p.storeys.forEach(s => {
      const z0 = p.levels.find(l => l.id === s.base_level_id).elevation_mm;
      const z1 = p.levels.find(l => l.id === s.top_level_id).elevation_mm;
      ents.push(dim(-1700, z0, -1700, z1, String(z1 - z0), 'v'));
    });
    ents.push(dim(-2500, 0, -2500, top, String(top), 'v'));
    ents.push(dim(-2500, p.foundation_bottom_mm, -2500, 0, String(-p.foundation_bottom_mm), 'v'));
    ents.push(dim(-1200, top + 800, g.width_mm + 1200, top + 800, String(g.width_mm), 'h'));

    // slab + beam callouts
    const anySlab = model.componentsByType('slab')[0];
    const anyBeam = model.componentsByType('beam_x')[0];
    if (anySlab) ents.push(text(g.width_mm + 1100, anySlab.z_range[0] + p.structure.slab.thickness_mm / 2, `板 h=${p.structure.slab.thickness_mm}`, 'note', { size: 290 }));
    if (anyBeam) ents.push(text(g.width_mm + 1100, anyBeam.z_range[0] + p.structure.beam.depth_mm / 2, `梁 h=${p.structure.beam.depth_mm}`, 'note', { size: 290 }));

    ents.push(text(-2500, top + 1100, `剖面图 ${axisLabel} 轴（剖切于 y=${yCut} mm，向北看）`, 'title', { size: 520 }));
    ents.push(text(-2500, top + 550, `基础埋深 ${-p.foundation_bottom_mm}；柱 ${p.structure.column.width_mm}×${p.structure.column.depth_mm}；墙厚 ${t}；未画钢筋/构造柱；单位 mm`, 'note', { size: 300 }));

    const cutCols = model.componentsByType('column').filter(c => c.axis.y === axisLabel).length;
    return {
      view: 'section', axis: axisLabel, cut_y_mm: yCut, title: `SECTION ${axisLabel}`,
      entities: ents, provenance: Array.from(prov).sort(),
      counts: { cut_columns: cutCols, cut_foundations: model.componentsByType('foundation').filter(f => f.axis.y === axisLabel).length },
      extents: bbox2d(ents)
    };
  }

  const builders = { plan, elevation, section, STYLE, PAD, bbox2d };
  ARCHKB.drawings = Object.assign(ARCHKB.drawings || {}, builders);
  if (typeof module !== 'undefined' && module.exports) module.exports = builders;
})(typeof globalThis !== 'undefined' ? globalThis : this);