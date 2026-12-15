/* 2.5D oriented-box geometry used by the Stage 15 validators (pure, no engine dependency).
 *
 * Every mechanical part in this station rotates about Z only, so an exact 2D separating-axis test
 * plus a vertical interval test is sufficient and cheaper than a full 3D GJK/EPA. The same helpers
 * are used for:
 *   * collision classification (which pair is actually overlapping, and by how much)
 *   * penetration / clearance reporting (never "close enough because the visual looks fine")
 *   * the Geneva wheel keep-out test (exact point-to-OBB distance vs rim radius)
 *
 * Convention: pose = { translation:[x,y,z], rotation:[x,y,z,w] } (Rapier order).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.STAGE15_OBB = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function yawFromQuatZ(q) {
    if (!q) return null;
    var z = Array.isArray(q) ? q[2] : q.z;
    var w = Array.isArray(q) ? q[3] : q.w;
    var y = Array.isArray(q) ? q[1] : q.y;
    var x = Array.isArray(q) ? q[0] : q.x;
    if (![x, y, z, w].every(function (v) { return typeof v === 'number' && isFinite(v); })) return null;
    // Pure-Z rotation: yaw = 2*atan2(z, w). Non-Z tilt is reported as NaN by tiltRad().
    return 2 * Math.atan2(z, w);
  }

  /** Magnitude of the non-Z rotation component (0 for a pure yaw). */
  function tiltRad(q) {
    if (!q) return null;
    var x = Array.isArray(q) ? q[0] : q.x;
    var y = Array.isArray(q) ? q[1] : q.y;
    if (![x, y].every(function (v) { return typeof v === 'number' && isFinite(v); })) return null;
    return 2 * Math.asin(Math.min(1, Math.hypot(x, y)));
  }

  /**
   * Build a 2D oriented box from a body pose and half extents.
   * Returns null when the pose is missing / non-finite - callers MUST turn that into UNKNOWN,
   * never into "no overlap".
   */
  function obb2d(pose, half) {
    if (!pose || !pose.translation || !pose.rotation) return null;
    var t = pose.translation;
    if (!t.every(function (v) { return typeof v === 'number' && isFinite(v); })) return null;
    var yaw = yawFromQuatZ(pose.rotation);
    if (yaw === null || !isFinite(yaw)) return null;
    if (!half || half.length < 3) return null;
    return {
      cx: t[0], cy: t[1],
      z0: t[2] - half[2], z1: t[2] + half[2],
      hx: half[0], hy: half[1],
      c: Math.cos(yaw), s: Math.sin(yaw),
      yaw: yaw
    };
  }

  function axes(a) {
    // local x and y axes in world 2D
    return [[a.c, a.s], [-a.s, a.c]];
  }

  function project(obb, u) {
    var ax = axes(obb);
    var ra = obb.hx * Math.abs(ax[0][0] * u[0] + ax[0][1] * u[1]) +
             obb.hy * Math.abs(ax[1][0] * u[0] + ax[1][1] * u[1]);
    return { c: obb.cx * u[0] + obb.cy * u[1], r: ra };
  }

  /**
   * Exact 2D SAT overlap.
   * @returns {{separated:boolean, depth_m:number, axis:number[]|null}}
   *   depth_m > 0 means the two OBBs interpenetrate by that much on the minimum axis.
   *   depth_m <= 0 means a gap of -depth_m on the minimum axis.
   */
  function sat2d(a, b) {
    if (!a || !b) return { separated: true, depth_m: NaN, axis: null, unknown: true };
    var u = axes(a).concat(axes(b));
    var minOverlap = Infinity;
    var bestAxis = null;
    for (var i = 0; i < u.length; i++) {
      var pa = project(a, u[i]);
      var pb = project(b, u[i]);
      var overlap = (pa.r + pb.r) - Math.abs(pa.c - pb.c);
      if (overlap < minOverlap) { minOverlap = overlap; bestAxis = u[i]; }
      if (overlap <= 0) return { separated: true, depth_m: overlap, axis: u[i] };
    }
    return { separated: false, depth_m: minOverlap, axis: bestAxis };
  }

  /** Vertical interval overlap (positive = overlap, negative = gap). */
  function zOverlap(a, b) {
    if (!a || !b) return NaN;
    return Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0);
  }

  /** Exact distance from a world XY point to an OBB boundary (>0 outside, <0 inside). */
  function pointDistanceToObb2d(px, py, obb) {
    if (!obb) return NaN;
    var dx = px - obb.cx, dy = py - obb.cy;
    // inverse (R(-yaw)) of the pure-yaw rotation
    var lx = dx * obb.c + dy * obb.s;
    var ly = -dx * obb.s + dy * obb.c;
    var qx = Math.max(-obb.hx, Math.min(obb.hx, lx));
    var qy = Math.max(-obb.hy, Math.min(obb.hy, ly));
    var ox = lx - qx, oy = ly - qy;
    var outside = Math.hypot(ox, oy);
    if (outside > 0) return outside;                       // outside: positive gap
    return -Math.min(obb.hx - Math.abs(lx), obb.hy - Math.abs(ly)); // inside: negative depth
  }

  /**
   * Combined 2.5D overlap of two boxes.
   * depth_m > 0 => real 3D interpenetration by that many metres.
   */
  function overlap(a, b) {
    var s = sat2d(a, b);
    if (s.unknown) return { status: 'UNKNOWN', depth_m: null, gap_m: null };
    if (s.separated) return { status: 'SEPARATED', depth_m: null, gap_m: -s.depth_m };
    var dz = zOverlap(a, b);
    if (!(dz > 0)) return { status: 'SEPARATED', depth_m: null, gap_m: -Math.abs(dz) };
    return { status: 'OVERLAP', depth_m: Math.min(s.depth_m, dz), gap_m: null };
  }

  return {
    yawFromQuatZ: yawFromQuatZ,
    tiltRad: tiltRad,
    obb2d: obb2d,
    sat2d: sat2d,
    zOverlap: zOverlap,
    pointDistanceToObb2d: pointDistanceToObb2d,
    overlap: overlap
  };
});