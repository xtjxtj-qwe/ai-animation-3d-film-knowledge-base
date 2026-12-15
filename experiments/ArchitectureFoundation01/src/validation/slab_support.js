/* ArchitectureFoundation01 / slab edge-support integrity (STAGE16-FIX, Task A+B).
 *
 * Why this module exists
 * ----------------------
 * The first architecture pass emitted only two `slab_on_beam` relations per panel
 * (the y_from X-beam and the x_from Y-beam) while the docs claimed the panel is
 * carried on all four edges. A count assertion alone would not have caught it and,
 * worse, a count-only fix could be "passed" by inventing relations. So this module
 * answers a geometric question instead of a counting one:
 *
 *   for every slab panel, is each of its four boundary axes actually carried by a
 *   beam that exists, sits on that axis line, tops out at the slab soffit, touches
 *   the slab with a positive contact area, and is oriented the right way?
 *
 * The edge of a relation is derived from GEOMETRY (which boundary the beam centre
 * line lies on), never from the relation's own `edge` label, so a mislabelled or
 * invented relation fails rather than passing on its own claim.
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const geo = ARCHKB.geometry || require('./geometry.js');
  const units = ARCHKB.units || require('../core/units.js');

  const EDGES = ['Y_MIN', 'Y_MAX', 'X_MIN', 'X_MAX'];

  function expectedBeamId(levelName, bay, edge) {
    if (edge === 'Y_MIN') return `BMX-${levelName}-${bay.y_from}-${bay.i}`;
    if (edge === 'Y_MAX') return `BMX-${levelName}-${bay.y_to}-${bay.i}`;
    if (edge === 'X_MIN') return `BMY-${levelName}-${bay.x_from}-${bay.j + 1}`;
    return `BMY-${levelName}-${bay.x_to}-${bay.j + 1}`;
  }

  /* Derive which slab boundary a beam sits on — from coordinates, not from labels. */
  function edgeOfBeam(slab, beam, bay, tol) {
    if (!beam) return { edge: null, reason: '目标构件不存在' };
    if (beam.level !== slab.level) return { edge: null, reason: `梁层 ${beam.level} ≠ 板层 ${slab.level}` };
    if (beam.type === 'beam_x') {
      if (units.isClose(beam.center[1], bay.y0, tol)) return { edge: 'Y_MIN' };
      if (units.isClose(beam.center[1], bay.y1, tol)) return { edge: 'Y_MAX' };
      return { edge: null, reason: `X 向梁 y=${beam.center[1]} 不在板边界 ${bay.y0}/${bay.y1} 上` };
    }
    if (beam.type === 'beam_y') {
      if (units.isClose(beam.center[0], bay.x0, tol)) return { edge: 'X_MIN' };
      if (units.isClose(beam.center[0], bay.x1, tol)) return { edge: 'X_MAX' };
      return { edge: null, reason: `Y 向梁 x=${beam.center[0]} 不在板边界 ${bay.x0}/${bay.x1} 上` };
    }
    return { edge: null, reason: `目标类型 ${beam.type} 不是梁` };
  }

  function analyze(model) {
    const tol = units.TOL_MM;
    const slabs = [];
    const problems = [];
    let edgesFound = 0;

    for (const slab of model.componentsByType('slab')) {
      const bay = model.grid.bay(slab.bay);
      if (!bay) { problems.push(`${slab.id}: 无法定位分格 ${slab.bay}`); continue; }

      const rels = model.relations.filter(r => r.kind === 'slab_on_beam' && r.from === slab.id);
      const byEdge = new Map();
      const rows = [];

      for (const r of rels) {
        const beam = model.byId.get(r.to) || null;
        const e = edgeOfBeam(slab, beam, bay, tol);
        if (!e.edge) { problems.push(`${r.id}: ${e.reason}`); continue; }

        // the relation must point at the beam that geometrically carries that edge
        const wantId = expectedBeamId(slab.level, bay, e.edge);
        if (beam.id !== wantId) problems.push(`${r.id}: 指向 ${beam.id}，该边界应为 ${wantId}`);

        // declared plane must be the soffit plane, and the two faces must really touch
        if (r.plane !== 'z') problems.push(`${r.id}: 平面 ${r.plane} ≠ z`);
        const c = geo.contact(slab, beam, tol);
        if (!c) problems.push(`${r.id}: 无面接触`);
        else {
          if (c.axis !== 'z') problems.push(`${r.id}: 接触轴 ${c.axis} ≠ z`);
          if (Math.abs(c.gap_mm) > tol) problems.push(`${r.id}: 间隙 ${c.gap_mm.toFixed(3)} mm`);
          if (!(c.area_mm2 > 0)) problems.push(`${r.id}: 接触面积 0`);
        }
        const beamTop = beam.z_range ? beam.z_range[1] : NaN;
        const slabBottom = slab.z_range[0];
        if (!units.isClose(beamTop, slabBottom, tol)) {
          problems.push(`${r.id}: 梁顶 ${beamTop} ≠ 板底 ${slabBottom}`);
        }
        // the beam must run along the edge it supports, i.e. overlap the panel in the
        // in-plane direction rather than only touching a corner
        const along = e.edge === 'Y_MIN' || e.edge === 'Y_MAX'
          ? geo.spanOverlap(slab.bbox.min[0], slab.bbox.max[0], beam.bbox.min[0], beam.bbox.max[0])
          : geo.spanOverlap(slab.bbox.min[1], slab.bbox.max[1], beam.bbox.min[1], beam.bbox.max[1]);
        if (!(along > tol)) problems.push(`${r.id}: 沿边方向无搭接长度`);

        if (byEdge.has(e.edge)) problems.push(`${slab.id}: 边界 ${e.edge} 重复（${byEdge.get(e.edge).id} 与 ${r.id}）`);
        else byEdge.set(e.edge, { id: r.id, beam: beam.id, edge: e.edge, area_mm2: c ? c.area_mm2 : 0 });
        rows.push({ id: r.id, edge: e.edge, beam: beam.id });
      }

      for (const edge of EDGES) {
        if (!byEdge.has(edge)) problems.push(`${slab.id}: 缺少 ${edge} 边界支承`);
      }
      if (rels.length !== 4) problems.push(`${slab.id}: 边梁关系 ${rels.length} 条（应为 4）`);

      edgesFound += byEdge.size;
      slabs.push({
        id: slab.id, level: slab.level, bay: slab.bay,
        relations: rows.length,
        edges: EDGES.map(edge => ({ edge, ok: byEdge.has(edge), beam: byEdge.has(edge) ? byEdge.get(edge).beam : null })),
        complete: EDGES.every(edge => byEdge.has(edge))
      });
    }

    return {
      ok: problems.length === 0,
      slabs,
      problems,
      summary: {
        slabs: slabs.length,
        edges_expected: slabs.length * EDGES.length,
        edges_found: edgesFound,
        complete_slabs: slabs.filter(s => s.complete).length,
        problems: problems.length
      }
    };
  }

  /* Check-adapter used by src/validation/checks.js (C7) and by the mutation tests. */
  function validate(model, label) {
    const a = analyze(model);
    const s = a.summary;
    return {
      pass: a.ok && s.edges_found === s.edges_expected && s.complete_slabs === s.slabs,
      detail: a.ok
        ? `${label || ''}${s.slabs} 块板 × 4 边 = ${s.edges_expected} 条边梁支承，四边全覆盖（${s.complete_slabs}/${s.slabs} 板完整），接触面积>0、梁顶=板底`
        : `${label || ''}${s.edges_found}/${s.edges_expected} 边，完整板 ${s.complete_slabs}/${s.slabs}；问题 ${a.problems.slice(0, 4).join('; ')}${a.problems.length > 4 ? ` …共 ${a.problems.length} 条` : ''}`,
      analysis: a
    };
  }

  const slabSupport = { EDGES, analyze, validate, expectedBeamId };
  ARCHKB.slabSupport = slabSupport;
  if (typeof module !== 'undefined' && module.exports) module.exports = slabSupport;
})(typeof globalThis !== 'undefined' ? globalThis : this);