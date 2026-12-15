/* contact_geometry.js (Stage 14).
 *
 * Engine-independent geometric contact helpers.
 *
 * Why this exists alongside Rapier collision events:
 *   In @dimforge/rapier3d-compat 0.21 on Node 22 we observed that raw collision START/STOP
 *   events track broad-phase/narrow-phase PAIR lifetime and can be emitted while the shapes
 *   are still separated by a positive predictive distance (observed up to ~20 mm for the D1
 *   sizes at 120 Hz), with STOP delayed until the pair leaves the prediction margin. They are
 *   therefore not a precise touch/separation clock. Contact FORCE events additionally did not
 *   fire in this build even at threshold 0 (see GAPS).
 *
 *   For the feeder-push experiment we therefore derive the observable contact window from
 *   body transforms and known box dimensions (signed X gap / overlap), and cross-check it with
 *   velocity transfer. This is a geometric estimate, NOT a solved contact manifold or force
 *   measurement; it is accurate enough for the teaching scene's ~0.1 mm penetration reporting
 *   and must not be presented as engineering contact analysis.
 *
 * Pure functions only -> easy unit testing and reuse in the browser adapter.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PHYS_CONTACT_GEO = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /** Projected half extent on world X for a box yawed about Z (radians). */
  function projectedHalfX(halfExtents, yawRad) {
    var hx = halfExtents[0], hy = halfExtents[1];
    var c = Math.abs(Math.cos(yawRad || 0));
    var s = Math.abs(Math.sin(yawRad || 0));
    return hx * c + hy * s;
  }

  function yawFromQuatZ(q) {
    if (!q) return 0;
    // For a Z-only rotation: yaw = 2*atan2(z, w).
    return 2 * Math.atan2(q[2] || 0, q[3] === undefined ? 1 : q[3]);
  }

  /**
   * Signed separation along +X between two X-axis push faces.
   * Negative => overlap depth (penetration); positive => gap.
   * `centerA/B` are world x; `halfXA/B` are (possibly yaw-projected) X half extents.
   *
   * For a pusher on the +X side pushing a workpiece toward -X, the relevant gap is:
   *   gap = (pusherCenterX - halfXPusher) - (workpieceCenterX + halfXWorkpiece)
   * i.e. pusher leading (min-X) face minus workpiece trailing (max-X) face.
   */
  function signedXGap(pusherCenterX, halfXPusher, workpieceCenterX, halfXWorkpiece) {
    return (pusherCenterX - halfXPusher) - (workpieceCenterX + halfXWorkpiece);
  }

  /** True when |gap| <= skin (near-touch) or overlapping (gap <= 0). */
  function isNearContact(signedGapM, skinM) {
    var skin = skinM === undefined ? 0.001 : skinM; // 1 mm default contact skin
    return signedGapM <= skin;
  }

  /**
   * Derive contiguous contact intervals from per-step samples.
   * @param {Array<{step:number, contacting:boolean}>} samples ordered by step
   * @returns {Array<{startStep:number,endStep:number|null,startFrame:?,endFrame:?}>}
   */
  function intervalsFromSamples(samples, stepsPerFrame) {
    var out = [];
    var cur = null;
    (samples || []).forEach(function (s) {
      if (s.contacting && cur === null) {
        cur = { startStep: s.step, endStep: null };
      } else if (!s.contacting && cur !== null) {
        cur.endStep = s.step;
        out.push(cur);
        cur = null;
      }
    });
    if (cur !== null) out.push(cur);
    if (stepsPerFrame) {
      out.forEach(function (iv) {
        iv.startFrame = +(iv.startStep / stepsPerFrame).toFixed(3);
        iv.endFrame = iv.endStep === null ? null : +(iv.endStep / stepsPerFrame).toFixed(3);
      });
    }
    return out;
  }

  /** Maximum overlap depth (m) across samples, 0 when always separated. */
  function maxPenetration(signedGaps) {
    var max = 0;
    (signedGaps || []).forEach(function (g) {
      if (g !== null && g !== undefined && -g > max) max = -g;
    });
    return max;
  }

  return {
    projectedHalfX: projectedHalfX,
    yawFromQuatZ: yawFromQuatZ,
    signedXGap: signedXGap,
    isNearContact: isNearContact,
    intervalsFromSamples: intervalsFromSamples,
    maxPenetration: maxPenetration
  };
});
