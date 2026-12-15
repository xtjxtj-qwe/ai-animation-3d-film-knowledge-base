/* GenevaKinematicBridge (Stage 15) - frozen Geneva kinematics -> Rapier kinematic body.
 *
 * Reuse, no re-implementation: the wheel angle comes from the frozen Stage 11 data
 * (`experiments/MechanicalAnimationGeneralization01/scene/geneva_data.js`, 144 frames) placed by
 * the frozen Stage 13 indexer mount (`config/scene_config.js`). Nothing here re-solves the Geneva
 * geometry or the 90-degree index law.
 *
 * Two angles must be kept apart:
 *   dataAngleAt(f)      what the master timeline asks for
 *   appliedAngleAt(f)   what the machine is allowed to do  = dataAngleAt(clockAt(f))
 *
 * `clockAt` is owned by MechanismScheduler. Stage 15 originally used a `delayFrames` counter that
 * grew by one frame per refused frame; that only ever *slowed* the wheel down (the argument
 * f - delay stops advancing only when the delay grows as fast as f, and it does not), so a wheel
 * could keep creeping during a refused window. A held CLOCK stops at a pose and resumes from that
 * same pose: position continuous, no teleport, and nothing to resynchronise afterwards.
 * In the nominal run clockAt is the identity and this file is behaviourally unchanged.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.STAGE15_GENEVA_BRIDGE = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function GenevaKinematicBridge(opts) {
    opts = opts || {};
    if (!opts.data || !opts.data.frames || !opts.data.geometry) throw new Error('MISSING_GENEVA_DATA');
    this.data = opts.data;
    this.geometry = this.data.geometry;
    this.frameCount = this.data.frames.length;
    this.bodyId = opts.bodyId || 'geneva_wheel';
    this.mount = opts.mount || { position: [0, 0, 0], rotation_z_deg: 0 };
    this.zCenter = opts.zCenter === undefined ? 0.011 : opts.zCenter;
    /* Identity clock until MechanismScheduler installs its series. */
    this.clockAt = function (frameFloat) { return frameFloat; };

    var rotZ = this.mount.rotation_z_deg * Math.PI / 180;
    var localCenter = this.geometry.wheel_center_m;
    var c = Math.cos(rotZ), s = Math.sin(rotZ);
    this.center = [
      c * localCenter[0] - s * localCenter[1] + this.mount.position[0],
      s * localCenter[0] + c * localCenter[1] + this.mount.position[1],
      this.zCenter
    ];
    this.radius = this.geometry.wheel_radius_m;
    this.thickness = this.geometry.thickness_m;
    this._mountRotZ = rotZ;
  }

  GenevaKinematicBridge.prototype._partAngle = function (frameIndex) {
    return this.data.frames[frameIndex].mechanism.parts.geneva_wheel.angle_rad;
  };

  /** Commanded wheel angle (rad) at a continuous master frame, linearly interpolated. */
  GenevaKinematicBridge.prototype.dataAngleAt = function (frameFloat) {
    var n = this.frameCount - 1;
    var f = Math.max(0, Math.min(n, frameFloat));
    var i0 = Math.floor(f), i1 = Math.min(n, i0 + 1), a = f - i0;
    var a0 = this._partAngle(i0), a1 = this._partAngle(i1);
    return a0 + (a1 - a0) * a;
  };

  /** Angle actually applied to the kinematic body (master frame remapped through the clock). */
  GenevaKinematicBridge.prototype.appliedAngleAt = function (frameFloat) {
    return this.dataAngleAt(this.clockAt(frameFloat));
  };

  GenevaKinematicBridge.prototype.crankAngleAt = function (frameFloat) {
    var n = this.frameCount - 1;
    var f = Math.max(0, Math.min(n, this.clockAt(frameFloat)));
    var i0 = Math.floor(f), i1 = Math.min(n, i0 + 1), a = f - i0;
    var p0 = this.data.frames[i0].mechanism.parts.drive_crank.angle_rad;
    var p1 = this.data.frames[i1].mechanism.parts.drive_crank.angle_rad;
    return p0 + (p1 - p0) * a;
  };

  GenevaKinematicBridge.prototype.pinPositionAt = function (frameFloat) {
    var n = this.frameCount - 1;
    var f = Math.max(0, Math.min(n, this.clockAt(frameFloat)));
    var i0 = Math.floor(f), i1 = Math.min(n, i0 + 1), a = f - i0;
    var p0 = this.data.frames[i0].mechanism.parts.drive_pin.position_m;
    var p1 = this.data.frames[i1].mechanism.parts.drive_pin.position_m;
    // pin position is stored in indexer-local coordinates; convert with the mount transform
    var lx = p0[0] + (p1[0] - p0[0]) * a;
    var ly = p0[1] + (p1[1] - p0[1]) * a;
    var c = Math.cos(this._mountRotZ), s = Math.sin(this._mountRotZ);
    return [c * lx - s * ly + this.mount.position[0], s * lx + c * ly + this.mount.position[1], p0[2]];
  };

  GenevaKinematicBridge.prototype.poseAt = function (frameFloat) {
    var ang = this.appliedAngleAt(frameFloat);
    return {
      translation: [this.center[0], this.center[1], this.center[2]],
      rotation: { x: 0, y: 0, z: Math.sin(ang / 2), w: Math.cos(ang / 2) },
      angle: ang
    };
  };

  /** PhysicsFrameDriver kinematicProvider: called once per fixed substep. */
  GenevaKinematicBridge.prototype.provider = function () {
    var self = this;
    return function (continuousFrame) {
      var pose = self.poseAt(continuousFrame);
      var out = {};
      out[self.bodyId] = { translation: pose.translation, rotation: pose.rotation };
      return out;
    };
  };

  return { GenevaKinematicBridge: GenevaKinematicBridge };
});