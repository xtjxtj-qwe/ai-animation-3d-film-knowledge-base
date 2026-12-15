/* Contact classification (Stage 15).
 *
 * The engine reports pair lifecycle events, not "this was the intended contact". This module adds
 * the missing layer: it classifies every monitored pair from measured geometry, so a hit on the
 * Geneva wheel can never be recorded as a design contact, and missing geometry can never be
 * recorded as "separated".
 *
 * Pair kinds
 *   design      the pusher -> workpiece push (expected only while the pusher advances)
 *   support     part resting on the table (expected, reported as SUPPORT not as a collision)
 *   guard       guide rails / end stop (allowed contact, always logged)
 *   unexpected  anything the process does not want to touch (the Geneva wheel)
 *
 * Statuses
 *   SEPARATED | DESIGN_CONTACT | RE_CONTACT | GUARD_CONTACT | SUPPORT_CONTACT |
 *   UNEXPECTED_COLLISION | UNKNOWN
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../validation/obb.js'));
  else root.STAGE15_CONTACT = factory(root.STAGE15_OBB);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (OBB) {
  'use strict';

  /**
   * @param {object} spec
   *   name, kind ('design'|'support'|'guard'|'unexpected'), phase ('push'|'return'|'idle'),
   *   a:{id,pose,half}, b:{id,pose,half}, skin_m
   */
  function classify(spec) {
    var skin = spec.skin_m === undefined ? 0.0015 : spec.skin_m;
    var A = OBB.obb2d(spec.a.pose, spec.a.half);
    var B = OBB.obb2d(spec.b.pose, spec.b.half);
    if (!A || !B) {
      return {
        name: spec.name, kind: spec.kind, status: 'UNKNOWN',
        depth_m: null, gap_m: null,
        reason: (!A ? 'UNKNOWN_POSE_' + spec.a.id : 'UNKNOWN_POSE_' + spec.b.id)
      };
    }
    var ov = OBB.overlap(A, B);
    if (ov.status === 'UNKNOWN') {
      return { name: spec.name, kind: spec.kind, status: 'UNKNOWN', depth_m: null, gap_m: null, reason: 'GEOMETRY_UNKNOWN' };
    }
    if (ov.status === 'SEPARATED') {
      return {
        name: spec.name, kind: spec.kind, status: 'SEPARATED',
        depth_m: 0, gap_m: ov.gap_m,
        reason: ov.gap_m <= skin ? 'NEAR_CONTACT' : 'CLEAR'
      };
    }
    var depth = ov.depth_m;
    var base = { name: spec.name, kind: spec.kind, depth_m: depth, gap_m: 0 };
    if (spec.kind === 'design') {
      if (spec.phase === 'push') return assign(base, 'DESIGN_CONTACT', 'PUSH_PHASE');
      return assign(base, 'RE_CONTACT', 'CONTACT_OUTSIDE_PUSH_PHASE');
    }
    if (spec.kind === 'support') return assign(base, 'SUPPORT_CONTACT', 'RESTING_ON_SUPPORT');
    if (spec.kind === 'guard') return assign(base, 'GUARD_CONTACT', 'GUIDE_OR_STOP');
    return assign(base, 'UNEXPECTED_COLLISION', 'NON_DESIGN_PAIR');
  }

  function assign(base, status, reason) {
    base.status = status;
    base.reason = reason;
    return base;
  }

  /** Circle (Geneva wheel proxy) vs OBB workpiece, exact in XY and interval in Z. */
  function classifyCircle(spec) {
    var ob = OBB.obb2d(spec.b.pose, spec.b.half);
    if (!ob || !spec.circle) {
      return { name: spec.name, kind: spec.kind, status: 'UNKNOWN', depth_m: null, gap_m: null, reason: 'GEOMETRY_UNKNOWN' };
    }
    var d = OBB.pointDistanceToObb2d(spec.circle.center[0], spec.circle.center[1], ob);
    var dz = (ob.z0 < spec.circle.z1 && ob.z1 > spec.circle.z0);
    var clearance = d - spec.circle.radius;
    if (!dz) {
      return { name: spec.name, kind: spec.kind, status: 'SEPARATED', depth_m: 0, gap_m: clearance, reason: 'Z_SEPARATED' };
    }
    if (clearance <= (spec.skin_m === undefined ? 0.0015 : spec.skin_m)) {
      if (clearance <= 0) {
        return { name: spec.name, kind: 'unexpected', status: 'UNEXPECTED_COLLISION', depth_m: -clearance, gap_m: 0, reason: 'WHEEL_INTRUSION' };
      }
      return { name: spec.name, kind: spec.kind, status: 'SEPARATED', depth_m: 0, gap_m: clearance, reason: 'NEAR_CONTACT' };
    }
    return { name: spec.name, kind: spec.kind, status: 'SEPARATED', depth_m: 0, gap_m: clearance, reason: 'CLEAR' };
  }

  return { classify: classify, classifyCircle: classifyCircle };
});