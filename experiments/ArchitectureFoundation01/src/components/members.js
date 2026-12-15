/* ArchitectureFoundation01 / parametric members (A03).
 *
 * Each builder is a pure function: (params, grid, ...) -> [component].
 * A component is a box in model space plus the metadata the rest of the pipeline needs:
 *   id / type / role / group / level / story / axis / bay / center / size / z_range / explode_dir
 *
 * Roles: 'structural' (foundation, column, beam, slab) vs 'non_structural' (envelope wall).
 * This is a *composition* model, not a structural analysis model — no loads, no
 * reinforcement, no design-code numbers. See A03 knowledge doc.
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});

  const ROLE_STRUCTURAL = 'structural';
  const ROLE_NON_STRUCTURAL = 'non_structural';

  function boxComponent(spec) {
    const c = {
      id: spec.id,
      type: spec.type,
      role: spec.role,
      group: spec.group,
      level: spec.level || null,
      story: spec.story === undefined ? null : spec.story,
      axis: spec.axis || null,
      bay: spec.bay || null,
      center: spec.center.map(v => Math.round(v * 1000) / 1000),
      size: spec.size.map(v => Math.round(v * 1000) / 1000),
      z_range: spec.z_range ? spec.z_range.slice() : null,
      explode_dir: spec.explode_dir || [0, 0, 1],
      explode_index: spec.explode_index || 0,
      note: spec.note || null
    };
    const [sx, sy, sz] = c.size;
    const [cx, cy, cz] = c.center;
    c.bbox = {
      min: [cx - sx / 2, cy - sy / 2, cz - sz / 2],
      max: [cx + sx / 2, cy + sy / 2, cz + sz / 2]
    };
    c.volume_mm3 = sx * sy * sz;
    return c;
  }

  /* ---- foundations: one spread pad under every column, below grade ---------- */
  function foundations(p, g) {
    const f = p.structure.foundation;
    const out = [];
    const top = p.foundation_top_mm;
    for (let j = 0; j < g.n_axes_y; j++) {
      for (let i = 0; i < g.n_axes_x; i++) {
        const x = g.x.positions[i], y = g.y.positions[j];
        out.push(boxComponent({
          id: `FND-${g.x.labels[i]}-${g.y.labels[j]}`,
          type: 'foundation', role: ROLE_STRUCTURAL, group: 'foundation',
          level: p.levels[0].name, story: 0,
          axis: { x: g.x.labels[i], y: g.y.labels[j] },
          center: [x, y, top - f.thickness_mm / 2],
          size: [f.pad_width_mm, f.pad_depth_mm, f.thickness_mm],
          z_range: [top - f.thickness_mm, top],
          explode_dir: [0, 0, -1],
          note: 'spread_pad: 独立基础，顶面支承首层柱'
        }));
      }
    }
    return out;
  }

  /* ---- columns: one segment per storey, column face = axis +/- size/2 -------- */
  function columns(p, g) {
    const col = p.structure.column;
    const out = [];
    for (const s of p.storeys) {
      for (let j = 0; j < g.n_axes_y; j++) {
        for (let i = 0; i < g.n_axes_x; i++) {
          const x = g.x.positions[i], y = g.y.positions[j];
          const h = s.z_top_mm - s.z_bottom_mm;
          out.push(boxComponent({
            id: `COL-${s.name}-${g.x.labels[i]}${g.y.labels[j]}`,
            type: 'column', role: ROLE_STRUCTURAL, group: 'frame_columns',
            level: s.top_level_name, story: s.index,
            axis: { x: g.x.labels[i], y: g.y.labels[j] },
            center: [x, y, (s.z_bottom_mm + s.z_top_mm) / 2],
            size: [col.width_mm, col.depth_mm, h],
            z_range: [s.z_bottom_mm, s.z_top_mm],
            explode_dir: [0, 0, 1],
            note: `柱分层建模：柱顶=${s.z_top_mm} mm（板底），柱底=${s.z_bottom_mm} mm`
          }));
        }
      }
    }
    return out;
  }

  function levelWithSlab(p, levelName) {
    return p.levels.find(l => l.name === levelName && l.has_slab) || null;
  }

  /* ---- beams: per axis-line segment, clear span between column faces --------- */
  function beams(p, g) {
    const beam = p.structure.beam;
    const col = p.structure.column;
    const slabT = p.structure.slab.thickness_mm;
    const out = [];
    for (const level of p.levels) {
      if (!level.has_slab) continue;
      const top = level.elevation_mm - slabT; // beam top = slab soffit
      const story = p.storeys.find(s => s.top_level_name === level.name);
      const zc = top - beam.depth_mm / 2;

      // X-direction beams (span between axes i and i+1, along row j)
      for (let j = 0; j < g.n_axes_y; j++) {
        for (let i = 1; i <= g.nx; i++) {
          const x0 = g.x.positions[i - 1] + col.width_mm / 2;
          const x1 = g.x.positions[i] - col.width_mm / 2;
          out.push(boxComponent({
            id: `BMX-${level.name}-${g.y.labels[j]}-${i}`,
            type: 'beam_x', role: ROLE_STRUCTURAL, group: 'frame_beams',
            level: level.name, story: story ? story.index : null,
            axis: { y: g.y.labels[j], from: g.x.labels[i - 1], to: g.x.labels[i] },
            center: [(x0 + x1) / 2, g.y.positions[j], zc],
            size: [x1 - x0, beam.width_mm, beam.depth_mm],
            z_range: [top - beam.depth_mm, top],
            explode_dir: [0, 0, 1],
            explode_index: level.index,
            note: 'X 向梁：梁端止于柱面（净跨），梁顶=板底'
          }));
        }
      }

      // Y-direction beams (span between axes j and j+1, along column line i)
      for (let i = 0; i < g.n_axes_x; i++) {
        for (let j = 1; j <= g.ny; j++) {
          const y0 = g.y.positions[j - 1] + col.depth_mm / 2;
          const y1 = g.y.positions[j] - col.depth_mm / 2;
          out.push(boxComponent({
            id: `BMY-${level.name}-${g.x.labels[i]}-${j}`,
            type: 'beam_y', role: ROLE_STRUCTURAL, group: 'frame_beams',
            level: level.name, story: story ? story.index : null,
            axis: { x: g.x.labels[i], from: g.y.labels[j - 1], to: g.y.labels[j] },
            center: [g.x.positions[i], (y0 + y1) / 2, zc],
            size: [beam.width_mm, y1 - y0, beam.depth_mm],
            z_range: [top - beam.depth_mm, top],
            explode_dir: [0, 0, 1],
            explode_index: level.index,
            note: 'Y 向梁：梁端止于柱面（净跨），梁顶=板底'
          }));
        }
      }
    }
    return out;
  }

  /* ---- slabs: one panel per bay per supported level (no openings yet) -------- */
  function slabs(p, g) {
    const t = p.structure.slab.thickness_mm;
    const out = [];
    for (const level of p.levels) {
      if (!level.has_slab) continue;
      for (const bay of g.bays) {
        out.push(boxComponent({
          id: `SLB-${level.name}-${bay.id}`,
          type: 'slab', role: ROLE_STRUCTURAL, group: 'slabs',
          level: level.name, story: level.index,
          bay: bay.id,
          center: [bay.center_mm[0], bay.center_mm[1], level.elevation_mm - t / 2],
          size: [bay.width_mm, bay.depth_mm, t],
          z_range: [level.elevation_mm - t, level.elevation_mm],
          explode_dir: [0, 0, 1],
          explode_index: level.index,
          note: '按分格建模的楼板（板顶=楼层标高）；未开洞，见 GAP-101'
        }));
      }
    }
    return out;
  }

  /* ---- envelope: four continuous wall bands OUTSIDE the column line ---------- */
  function walls(p, g) {
    const t = p.envelope.exterior_wall_thickness_mm;
    const col = p.structure.column;
    const ox = col.width_mm / 2;   // column half-size along X
    const oy = col.depth_mm / 2;   // column half-size along Y
    const X = g.width_mm, Y = g.depth_mm;
    const out = [];

    for (const s of p.storeys) {
      const base = p.levels.find(l => l.id === s.base_level_id).elevation_mm;
      const topLevel = p.levels.find(l => l.id === s.top_level_id);
      const top = topLevel.elevation_mm; // 外墙带到本层楼面，遮住板边（无女儿墙）
      const zc = (base + top) / 2;
      const h = top - base;

      // South band: y in [-(oy+t), -oy], x from -(ox+t) to X+(ox+t)
      out.push(boxComponent({
        id: `WAL-${s.name}-S`, type: 'wall', role: ROLE_NON_STRUCTURAL, group: 'envelope_walls',
        level: s.base_level_name, story: s.index, axis: { side: 'S' },
        center: [(X) / 2, -(oy + t / 2), zc],
        size: [X + 2 * (ox + t), t, h],
        z_range: [base, top],
        explode_dir: [0, -1, 0],
        explode_index: s.index - 1,
        note: '非结构外墙带：内表面与柱外表面齐平，位于柱外侧'
      }));
      out.push(boxComponent({
        id: `WAL-${s.name}-N`, type: 'wall', role: ROLE_NON_STRUCTURAL, group: 'envelope_walls',
        level: s.base_level_name, story: s.index, axis: { side: 'N' },
        center: [X / 2, Y + oy + t / 2, zc],
        size: [X + 2 * (ox + t), t, h],
        z_range: [base, top],
        explode_dir: [0, 1, 0],
        explode_index: s.index - 1,
        note: '非结构外墙带：内表面与柱外表面齐平，位于柱外侧'
      }));
      // West / East: trimmed in Y so corner volumes never overlap
      out.push(boxComponent({
        id: `WAL-${s.name}-W`, type: 'wall', role: ROLE_NON_STRUCTURAL, group: 'envelope_walls',
        level: s.base_level_name, story: s.index, axis: { side: 'W' },
        center: [-(ox + t / 2), Y / 2, zc],
        size: [t, Y + 2 * oy, h],
        z_range: [base, top],
        explode_dir: [-1, 0, 0],
        explode_index: s.index - 1,
        note: '非结构外墙带：转角由 S/N 带包角，W/E 带在 Y 向裁短'
      }));
      out.push(boxComponent({
        id: `WAL-${s.name}-E`, type: 'wall', role: ROLE_NON_STRUCTURAL, group: 'envelope_walls',
        level: s.base_level_name, story: s.index, axis: { side: 'E' },
        center: [X + ox + t / 2, Y / 2, zc],
        size: [t, Y + 2 * oy, h],
        z_range: [base, top],
        explode_dir: [1, 0, 0],
        explode_index: s.index - 1,
        note: '非结构外墙带：转角由 S/N 带包角，W/E 带在 Y 向裁短'
      }));
    }
    return out;
  }

  const members = { foundations, columns, beams, slabs, walls, boxComponent, ROLE_STRUCTURAL, ROLE_NON_STRUCTURAL };
  ARCHKB.members = members;
  if (typeof module !== 'undefined' && module.exports) module.exports = members;
})(typeof globalThis !== 'undefined' ? globalThis : this);