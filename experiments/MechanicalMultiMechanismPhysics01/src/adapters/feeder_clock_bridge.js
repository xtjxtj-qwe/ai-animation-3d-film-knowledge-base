/* FeederClockBridge (Stage 15 FIX) - a schedulable clock in front of the frozen Stage 14 bridge.
 *
 * Reuse, no re-implementation: the crank-slider positions still come from
 * `experiments/MechanicalMultiMechanismScene01/scene/feeder_data.js` through
 * `experiments/MechanicalPhysicsInteraction01/src/adapters/feeder_kinematic_bridge.js` - the archived
 * Stage 14 module is NOT modified and NOT duplicated. This file only replaces the *time base*:
 *
 *     bridge.poseAt(masterFrame)      frozen Stage 14 (masterFrame -> data index = f*speed + offset)
 *     clockBridge.poseAt(masterFrame) same pose, but masterFrame = clock(masterFrame)
 *
 * With a 1:1 clock the two are numerically identical (the clock function returns its argument
 * unchanged), which is what keeps the nominal trajectory bit-identical to the pre-fix baseline.
 *
 * Two extra queries are needed by the coordination layer and are deliberately expressed on the
 * COMMANDED pose (the export), not on measured physics state:
 *   faceAtClock(c)            commanded pusher leading face at clock c
 *   wouldAdvanceAtClock(c)    does the export extend the pusher during (c, c+1] ?
 * The second one is what makes the interlock predictive instead of reactive: a stroke that is about
 * to start is refused before it starts, so the pusher is never stopped in the middle of a stroke.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.STAGE15_FEEDER_CLOCK = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var ADVANCE_EPS_M = 1e-6;

  function FeederClockBridge(opts) {
    opts = opts || {};
    if (!opts.bridge) throw new Error('MISSING_FEEDER_BRIDGE');
    this.bridge = opts.bridge;
    this.bodyId = this.bridge.bodyId;
    this.halfX = this.bridge.halfExtents[0];
    /* Largest clock value whose look-ahead still has a data frame behind it. */
    this.maxClock = (this.bridge.frameCount - 1 - this.bridge.offset) / this.bridge.speed;
    this.clockAt = function (frameFloat) { return frameFloat; };   // replaced by the scheduler series
  }

  /** Pose at a clock value (not a master frame - the clock is applied here). */
  FeederClockBridge.prototype.poseAtClock = function (clock) {
    return this.bridge.poseAt(clock);
  };

  FeederClockBridge.prototype.poseAt = function (frameFloat) {
    return this.poseAtClock(this.clockAt(frameFloat));
  };

  /** Commanded leading (-X) face of the pusher at a clock value. */
  FeederClockBridge.prototype.faceAtClock = function (clock) {
    return this.bridge.leadingFaceX(clock);
  };

  /** True when the export would push the face further into the lane during (clock, clock+1]. */
  FeederClockBridge.prototype.wouldAdvanceAtClock = function (clock) {
    var c = Math.min(clock, this.maxClock - 1);
    if (!(c >= 0)) c = 0;
    return (this.faceAtClock(c + 1) - this.faceAtClock(c)) < -ADVANCE_EPS_M;
  };

  /** PhysicsFrameDriver kinematicProvider: frameFloat -> {pusher: target}. */
  FeederClockBridge.prototype.provider = function () {
    var self = this;
    return function (continuousFrame) {
      var pose = self.poseAt(continuousFrame);
      var out = {};
      out[self.bodyId] = { translation: pose.translation, rotation: pose.rotation };
      return out;
    };
  };

  return { FeederClockBridge: FeederClockBridge, ADVANCE_EPS_M: ADVANCE_EPS_M };
});