/* ArchitectureFoundation01 / building model assembly.
 *
 * model = validate(params) -> grid -> members (foundation/column/beam/slab/wall)
 *         -> bearing & attachment relations -> totals
 *
 * The model is the single source of truth for BOTH the 3D scene and the 2D drawings.
 * Drawings are derived from `model.components`, never authored separately (A02).
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || require('./units.js');
  const paramsMod = ARCHKB.params || require('./params.js');
  const members = ARCHKB.members || require('../components/members.js');

  function bboxOf(components) {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const c of components) {
      for (let k = 0; k < 3; k++) {
        if (c.bbox.min[k] < min[k]) min[k] = c.bbox.min[k];
        if (c.bbox.max[k] > max[k]) max[k] = c.bbox.max[k];
      }
    }
    return { min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]], center: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2] };
  }

  function buildRelations(p, g, byId) {
    const rel = [];
    const push = (r) => rel.push(r);

    // 1. foundation -> first-storey column
    for (let j = 0; j < g.n_axes_y; j++) {
      for (let i = 0; i < g.n_axes_x; i++) {
        const xl = g.x.labels[i], yl = g.y.labels[j];
        push({
          id: `REL-FND-${xl}-${yl}`,
          kind: 'foundation_supports_column',
          from: `FND-${xl}-${yl}`, to: `COL-S1-${xl}${yl}`,
          plane: 'z', tolerance_mm: units.TOL_MM,
          note: '基础顶面与柱底接触，柱荷载通过柱脚传给独立基础'
        });
      }
    }

    // 2. beam ends bearing on columns
    for (const level of p.levels) {
      if (!level.has_slab) continue;
      const story = p.storeys.find(s => s.top_level_name === level.name);
      const sName = story ? `S${story.index}` : null;
      if (!sName) continue;
      for (let j = 0; j < g.n_axes_y; j++) {
        for (let i = 1; i <= g.nx; i++) {
          const yl = g.y.labels[j];
          push({
            id: `REL-BMX-${level.name}-${yl}-${i}-L`,
            kind: 'beam_end_on_column', from: `BMX-${level.name}-${yl}-${i}`,
            to: `COL-${sName}-${g.x.labels[i - 1]}${yl}`, plane: 'x', tolerance_mm: units.TOL_MM,
            note: '梁端支承在柱侧面（梁顶与柱顶同高）'
          });
          push({
            id: `REL-BMX-${level.name}-${yl}-${i}-R`,
            kind: 'beam_end_on_column', from: `BMX-${level.name}-${yl}-${i}`,
            to: `COL-${sName}-${g.x.labels[i]}${yl}`, plane: 'x', tolerance_mm: units.TOL_MM,
            note: '梁端支承在柱侧面（梁顶与柱顶同高）'
          });
        }
      }
      for (let i = 0; i < g.n_axes_x; i++) {
        for (let j = 1; j <= g.ny; j++) {
          const xl = g.x.labels[i];
          push({
            id: `REL-BMY-${level.name}-${xl}-${j}-F`,
            kind: 'beam_end_on_column', from: `BMY-${level.name}-${xl}-${j}`,
            to: `COL-${sName}-${xl}${g.y.labels[j - 1]}`, plane: 'y', tolerance_mm: units.TOL_MM,
            note: '梁端支承在柱侧面（梁顶与柱顶同高）'
          });
          push({
            id: `REL-BMY-${level.name}-${xl}-${j}-B`,
            kind: 'beam_end_on_column', from: `BMY-${level.name}-${xl}-${j}`,
            to: `COL-${sName}-${xl}${g.y.labels[j]}`, plane: 'y', tolerance_mm: units.TOL_MM,
            note: '梁端支承在柱侧面（梁顶与柱顶同高）'
          });
        }
      }
    }

    // 3. slab panel rests on ALL FOUR perimeter beams (四边支承).
    //    A bay sits between axes (x_from..x_to) x (y_from..y_to), so its four edges are
    //    carried by BMX on axis line y_from, BMX on y_to, BMY on x_from, BMY on x_to.
    //    The STAGE16-FIX corridor: the first version only linked the y_from / x_from
    //    beams (72 of 144), while the docs claimed four-sided support.
    for (const level of p.levels) {
      if (!level.has_slab) continue;
      for (const bay of g.bays) {
        const edges = [
          { edge: 'Y_MIN', kind: 'x_beam', to: `BMX-${level.name}-${bay.y_from}-${bay.i}`, at_mm: bay.y0 },
          { edge: 'Y_MAX', kind: 'x_beam', to: `BMX-${level.name}-${bay.y_to}-${bay.i}`, at_mm: bay.y1 },
          { edge: 'X_MIN', kind: 'y_beam', to: `BMY-${level.name}-${bay.x_from}-${bay.j + 1}`, at_mm: bay.x0 },
          { edge: 'X_MAX', kind: 'y_beam', to: `BMY-${level.name}-${bay.x_to}-${bay.j + 1}`, at_mm: bay.x1 }
        ];
        for (const e of edges) {
          push({
            id: `REL-SLB-${level.name}-${bay.id}-${e.edge}`, kind: 'slab_on_beam',
            from: `SLB-${level.name}-${bay.id}`, to: e.to,
            plane: 'z', tolerance_mm: units.TOL_MM, edge: e.edge, edge_at_mm: e.at_mm,
            note: `板底与梁顶接触（板四边支承：${e.edge} 边由 ${e.kind} 承担）`
          });
        }
      }
    }

    // 4. envelope wall attached to the column line
    for (const s of p.storeys) {
      for (let i = 0; i < g.n_axes_x; i++) {
        const xl = g.x.labels[i];
        push({
          id: `REL-WAL-${s.name}-S-${xl}`, kind: 'wall_attached_to_column',
          from: `WAL-${s.name}-S`, to: `COL-${s.name}-${xl}${g.y.labels[0]}`,
          plane: 'y', tolerance_mm: units.TOL_MM, note: '外墙带内表面与柱外表面齐平（非结构构件，仅定位关系）'
        });
        push({
          id: `REL-WAL-${s.name}-N-${xl}`, kind: 'wall_attached_to_column',
          from: `WAL-${s.name}-N`, to: `COL-${s.name}-${xl}${g.y.labels[g.n_axes_y - 1]}`,
          plane: 'y', tolerance_mm: units.TOL_MM, note: '外墙带内表面与柱外表面齐平（非结构构件，仅定位关系）'
        });
      }
      for (let j = 0; j < g.n_axes_y; j++) {
        const yl = g.y.labels[j];
        push({
          id: `REL-WAL-${s.name}-W-${yl}`, kind: 'wall_attached_to_column',
          from: `WAL-${s.name}-W`, to: `COL-${s.name}-${g.x.labels[0]}${yl}`,
          plane: 'x', tolerance_mm: units.TOL_MM, note: '外墙带内表面与柱外表面齐平（非结构构件，仅定位关系）'
        });
        push({
          id: `REL-WAL-${s.name}-E-${yl}`, kind: 'wall_attached_to_column',
          from: `WAL-${s.name}-E`, to: `COL-${s.name}-${g.x.labels[g.n_axes_x - 1]}${yl}`,
          plane: 'x', tolerance_mm: units.TOL_MM, note: '外墙带内表面与柱外表面齐平（非结构构件，仅定位关系）'
        });
      }
    }

    // drop dangling relations instead of silently keeping broken references
    const valid = rel.filter(r => byId.has(r.from) && byId.has(r.to));
    return { relations: valid, dropped: rel.length - valid.length };
  }

  function build(rawParams, options) {
    options = options || {};
    const v = paramsMod.validate(rawParams);
    if (!v.ok) {
      const err = new Error('INVALID_PARAMS: ' + v.errors.map(e => `${e.code} ${e.message}`).join(' | '));
      err.errors = v.errors;
      err.warnings = v.warnings;
      throw err;
    }
    const p = v.params;
    const g = p.gridInfo;

    const components = []
      .concat(members.foundations(p, g))
      .concat(members.columns(p, g))
      .concat(members.beams(p, g))
      .concat(members.slabs(p, g))
      .concat(members.walls(p, g));

    const byId = new Map(components.map(c => [c.id, c]));
    if (byId.size !== components.length) throw new Error('DUPLICATE_COMPONENT_ID');

    const relResult = buildRelations(p, g, byId);

    const counts = {};
    const groupCounts = {};
    let structuralVolume = 0;
    for (const c of components) {
      counts[c.type] = (counts[c.type] || 0) + 1;
      groupCounts[c.group] = (groupCounts[c.group] || 0) + 1;
      if (c.role === members.ROLE_STRUCTURAL && c.type !== 'foundation') structuralVolume += c.volume_mm3;
    }

    const bbox = bboxOf(components);
    const zones = p.program.map(z => {
      const bays = z.bays.map(id => g.bay(id)).filter(Boolean);
      return {
        id: z.id, level: z.level, function: z.function, bays: z.bays.slice(),
        area_mm2: bays.reduce((a, b) => a + b.area_mm2, 0),
        bbox_mm: bays.length ? {
          min: [Math.min(...bays.map(b => b.x0)), Math.min(...bays.map(b => b.y0))],
          max: [Math.max(...bays.map(b => b.x1)), Math.max(...bays.map(b => b.y1))]
        } : null
      };
    });

    const model = {
      meta: {
        name: p.meta.name, revision: p.meta.revision, units: p.meta.units,
        purpose: p.meta.purpose,
        builder: 'ArchitectureFoundation01/src/core/model.js',
        options: { withWalls: options.withWalls !== false }
      },
      params: p,
      grid: g,
      levels: p.levels,
      storeys: p.storeys,
      components,
      byId,
      relations: relResult.relations,
      relationsDropped: relResult.dropped,
      zones,
      bbox,
      counts,
      groupCounts,
      totals: {
        components: components.length,
        structural_volume_mm3: structuralVolume,
        structural_volume_m3: structuralVolume / 1e9,
        grid_footprint_mm2: g.footprint_mm2,
        gross_floor_area_mm2: g.footprint_mm2 * p.levels.filter(l => l.has_slab).length,
        slab_panel_area_mm2: g.bays.reduce((a, b) => a + b.area_mm2, 0) * p.levels.filter(l => l.has_slab).length
      },
      componentById(id) { return byId.get(id) || null; },
      componentsByType(type) { return components.filter(c => c.type === type); },
      componentsByGroup(group) { return components.filter(c => c.group === group); }
    };

    model.hash = units.hashOf({
      meta: model.meta,
      grid: { x: g.x.positions, y: g.y.positions },
      components: components.map(c => ({ id: c.id, c: c.center, s: c.size })),
      // relations participate in identity: a model whose support graph changed is a
      // different model, even when every component sits at the same coordinates.
      relations: model.relations.map(r => ({ id: r.id, from: r.from, to: r.to, edge: r.edge || null }))
    });

    return model;
  }

  const model = { build, bboxOf };
  ARCHKB.model = model;
  if (typeof module !== 'undefined' && module.exports) module.exports = model;
})(typeof globalThis !== 'undefined' ? globalThis : this);