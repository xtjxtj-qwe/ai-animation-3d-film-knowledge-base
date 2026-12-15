/* FeederKinematicBridge (Stage 14, work packages D/E).
 *
 * ONE-WAY bridge from the frozen Stage 13 crank-slider export to a Rapier kinematic body.
 * It does NOT re-solve slider kinematics: it reads `scene/feeder_data.js` (produced by the
 * Stage 5 solve() and re-sampled at 150 deg/s in Stage 13) and applies the Stage 13 mount
 * transform from `config/scene_config.js`.
 *
 *   master f  ->  feeder data index = f * speed + offset   (IDX 1/0, FEED 1/29)
 *   local slider position -> world via feeder mount Rz(180) + translation
 *
 * The bridge never mutates the data and never writes physics results back into it.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../physics/constants.js'));
  } else root.PHYS_FEEDER_BRIDGE = factory(root.PHYS_CONST);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C) {
  'use strict';

  function FeederKinematicBridge(opts) {
    opts = opts || {};
    if (!opts.data || !opts.data.frames) throw new Error('MISSING_FEEDER_DATA');
    this.data = opts.data;
    this.frameCount = this.data.frames.length;
    this.speed = opts.speed === undefined ? 1 : opts.speed;
    this.offset = opts.offset === undefined ? 29 : opts.offset;
    this.bodyId = opts.bodyId || 'pusher';
    this.partName = opts.partName || 'slider';

    var mount = opts.mount || {};
    this.mountTranslation = mount.position || [0.495, 0, 0.022];
    this.mountRotZDeg = mount.rotation_z_deg === undefined ? 180 : mount.rotation_z_deg;
    this.mountRotZ = C.degToRad(this.mountRotZDeg);
    // Cuboid half extents of the slider/pusher proxy (Stage 13 config/geometry):
    // slider_len 0.055 (stroke axis x), depth 0.042 (y), height 0.040 (z).
    this.halfExtents = opts.halfExtents || [0.0275, 0.021, 0.020];
  }

  /** Continuous feeder data-frame index for a (possibly fractional) master frame. */
  FeederKinematicBridge.prototype.dataIndexAt = function (masterFrame) {
    return masterFrame * this.speed + this.offset;
  };

  FeederKinematicBridge.prototype._sliderLocalAtDataIndex = function (idxFloat) {
    var n = this.frameCount;
    var i0 = Math.floor(idxFloat);
    var alpha = idxFloat - i0;
    var i1 = i0 + 1;
    if (i0 < 0 || i0 > n - 1) {
      throw new Error('FEEDER_INDEX_OUT_OF_RANGE: ' + idxFloat + ' (data 0..' + (n - 1) + ')');
    }
    if (i1 > n - 1) { i1 = n - 1; alpha = 0; }
    var p0 = this.data.frames[i0].mechanism.parts[this.partName].position_m;
    var p1 = this.data.frames[i1].mechanism.parts[this.partName].position_m;
    return [
      p0[0] + (p1[0] - p0[0]) * alpha,
      p0[1] + (p1[1] - p0[1]) * alpha,
      p0[2] + (p1[2] - p0[2]) * alpha
    ];
  };

  /**
   * World pose of the slider/pusher body at a continuous master frame.
   * @returns {{translation:number[], rotation:number[], dataIndex:number, sliderX:number}}
   */
  FeederKinematicBridge.prototype.poseAt = function (masterFrame) {
    var idx = this.dataIndexAt(masterFrame);
    var local = this._sliderLocalAtDataIndex(idx);
    var world = C.localToWorldZ(local, this.mountTranslation, this.mountRotZ);
    return {
      translation: world,
      // Rz(180) about Z; cuboid is symmetric so this equals identity for collision shape,
      // but the true mount orientation is reported for rendering.
      rotation: C.quatFromAxisAngleZ(this.mountRotZ),
      dataIndex: idx,
      sliderXLocal: local[0]
    };
  };

  /** World X of the pusher's leading (-X/station-facing) face. */
  FeederKinematicBridge.prototype.leadingFaceX = function (masterFrame) {
    return this.poseAt(masterFrame).translation[0] - this.halfExtents[0];
  };

  /** Provider callback consumed by PhysicsFrameDriver: frameFloat -> {pusher: target}. */
  FeederKinematicBridge.prototype.provider = function () {
    var self = this;
    return function (continuousFrame) {
      var pose = self.poseAt(continuousFrame);
      var out = {};
      out[self.bodyId] = { translation: pose.translation, rotation: pose.rotation };
      return out;
    };
  };

  return { FeederKinematicBridge: FeederKinematicBridge };
});
