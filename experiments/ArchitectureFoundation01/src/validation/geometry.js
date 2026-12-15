/* ArchitectureFoundation01 / axis-aligned geometry predicates.
 *
 * A01-A04 models are box compositions, so an exact AABB test is sufficient and
 * auditable. It is NOT a mesh-level interference test (no rotation, no CSG, no
 * tolerances from manufacturing) — recorded as GAP-100.
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || require('../core/units.js');

  const AXES = ['x', 'y', 'z'];

  function spanOverlap(a0, a1, b0, b1) {
    return Math.min(a1, b1) - Math.max(a0, b0); // >0 overlap, <0 gap
  }

  function pair(a, b) {
    const o = {};
    for (let k = 0; k < 3; k++) o[AXES[k]] = spanOverlap(a.bbox.min[k], a.bbox.max[k], b.bbox.min[k], b.bbox.max[k]);
    const vol = Math.max(0, o.x) * Math.max(0, o.y) * Math.max(0, o.z);
    const isOverlap = o.x > units.TOL_MM && o.y > units.TOL_MM && o.z > units.TOL_MM;
    return { deltas: o, overlap_volume_mm3: isOverlap ? vol : 0, overlaps: isOverlap };
  }

  /* Face contact (touching within tolerance) on the largest available face pair. */
  function contact(a, b, tol = units.TOL_MM) {
    const d = pair(a, b).deltas;
    let best = null;
    for (const axis of AXES) {
      const others = AXES.filter(k => k !== axis);
      if (Math.abs(d[axis]) > tol) continue;
      if (d[others[0]] <= 0 || d[others[1]] <= 0) continue;
      const area = d[others[0]] * d[others[1]];
      if (!best || area > best.area_mm2) {
        const ai = AXES.indexOf(axis);
        best = {
          axis,
          contact_coord_mm: (a.bbox.min[ai] + a.bbox.max[ai] + b.bbox.min[ai] + b.bbox.max[ai]) / 4,
          gap_mm: d[axis],
          area_mm2: area
        };
      }
    }
    return best;
  }

  function containedIn(inner, outer, tol = units.TOL_MM) {
    for (let k = 0; k < 3; k++) {
      if (inner.bbox.min[k] < outer.min[k] - tol || inner.bbox.max[k] > outer.max[k] + tol) return false;
    }
    return true;
  }

  const geometry = { AXES, spanOverlap, pair, contact, containedIn };
  ARCHKB.geometry = geometry;
  if (typeof module !== 'undefined' && module.exports) module.exports = geometry;
})(typeof globalThis !== 'undefined' ? globalThis : this);