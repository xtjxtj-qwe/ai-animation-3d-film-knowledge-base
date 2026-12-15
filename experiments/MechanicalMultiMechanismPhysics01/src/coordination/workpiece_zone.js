/* Workpiece process-state detection (Stage 15).
 *
 * Turns a raw Rapier body state into the only three facts the process layer is allowed to use:
 *   in_zone / in_allowed_region  - where the part actually is (geometry, not frame numbers)
 *   at_rest                      - speed below the configured threshold
 *   status                       - SAFE / UNSAFE / UNKNOWN
 *
 * Hard rule: a missing, non-finite or partially known state yields `known:false` and status
 * UNKNOWN. It is never rounded up to "inside" or "safe". Downstream permit logic must treat
 * UNKNOWN as a refusal.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../validation/obb.js'));
  else root.STAGE15_ZONE = factory(root.STAGE15_OBB);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (OBB) {
  'use strict';

  function inRange(v, range) { return v >= range[0] && v <= range[1]; }

  function detect(bodyState, cfg) {
    var ZONE = cfg.ZONE;
    if (!bodyState || !bodyState.translation || !bodyState.rotation) {
      return unknown('NO_BODY_STATE');
    }
    var t = bodyState.translation;
    if (!t.every(function (v) { return typeof v === 'number' && isFinite(v); })) return unknown('NON_FINITE_TRANSLATION');
    var yaw = OBB.yawFromQuatZ(bodyState.rotation);
    if (yaw === null) return unknown('INVALID_ROTATION');
    var v = bodyState.linearVelocity || [0, 0, 0];
    if (!v.every(function (x) { return typeof x === 'number' && isFinite(x); })) return unknown('NON_FINITE_VELOCITY');
    var speed = Math.hypot(v[0], v[1], v[2]);
    var yawDeg = yaw * 180 / Math.PI;
    var inZone = inRange(t[0], ZONE.x_m) && inRange(t[1], ZONE.y_m) &&
                 inRange(t[2], ZONE.z_m) && Math.abs(yawDeg) <= ZONE.yaw_limit_deg;
    var regions = cfg.ALLOWED_REGIONS || [];
    var allowedRegion = null;
    for (var i = 0; i < regions.length; i++) {
      if (inRange(t[0], regions[i].x_m) && inRange(t[1], regions[i].y_m)) { allowedRegion = regions[i].id; break; }
    }
    var inAllowed = allowedRegion !== null;
    var atRest = speed <= ZONE.rest_speed_m_s;
    return {
      known: true,
      x: t[0], y: t[1], z: t[2], yaw_deg: yawDeg, speed: speed,
      in_zone: inZone,
      in_allowed_region: inAllowed,
      at_rest: atRest,
      in_lane: inRange(t[0], cfg.PROCESS.lane_x_m) && Math.abs(t[1]) <= cfg.PROCESS.lane_half_y_m,
      status: inAllowed ? 'SAFE' : 'UNSAFE',
      reason: inAllowed ? 'IN_ALLOWED_REGION' : 'OUT_OF_ALLOWED_REGION',
      allowed_region: allowedRegion
    };
  }

  function unknown(reason) {
    return {
      known: false, x: null, y: null, z: null, yaw_deg: null, speed: null,
      in_zone: null, in_allowed_region: null, at_rest: null, in_lane: null,
      status: 'UNKNOWN', reason: reason
    };
  }

  /** Wheel keep-out: exact 2D distance from the part OBB to the wheel centre minus rim radius. */
  function wheelClearance(bodyState, half, wheel, cfg) {
    var obb = OBB.obb2d(bodyState, half);
    if (!obb || !wheel) return NaN;
    var d = OBB.pointDistanceToObb2d(wheel.center[0], wheel.center[1], obb);
    return d - wheel.radius - (cfg.PROCESS.wheel_keepout_pad_m || 0);
  }

  return { detect: detect, wheelClearance: wheelClearance, unknown: unknown };
});