/* Camera controller (Stage 12 template).
 *
 * Two responsibilities, both independent of any mechanism:
 *   1. hold named view presets (data only);
 *   2. generate a deterministic orbit camera pose from an ABSOLUTE frame index.
 *
 * The Object3D camera is written by exactly one place - UniversalFrameDriver.applyCamera().
 * This module never touches mechanical objects, so "camera motion faked as mechanism
 * motion" is structurally impossible.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CameraController = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function create(opts) {
    opts = opts || {};
    var views = opts.views || {
      iso: { position: [0.5, -0.58, 0.44], up: [0, 0, 1], look_at: [0.11, 0, 0] },
      front: { position: [0.11, 0, 0.62], up: [0, 1, 0], look_at: [0.11, 0, 0] },
      side: { position: [0.11, -0.72, 0.2], up: [0, 0, 1], look_at: [0.11, 0, 0] }
    };

    /** Pure: absolute frame index -> camera pose. No previous-frame input. */
    function orbitPose(frameIndex, totalFrames, orbit) {
      var o = orbit || {};
      var turns = o.orbit_turns === undefined ? 0.25 : o.orbit_turns;
      var radius = o.orbit_radius_m === undefined ? 0.92 : o.orbit_radius_m;
      var height = o.orbit_height_m === undefined ? 0.52 : o.orbit_height_m;
      var lookAt = o.look_at_m || [0, 0, 0];
      var a = 2 * Math.PI * turns * (frameIndex / Math.max(1, totalFrames));
      return {
        enabled: true,
        position_m: [radius * Math.cos(a), radius * Math.sin(a), height],
        look_at_m: lookAt,
        fov_deg: o.fov_deg === undefined ? 42 : o.fov_deg,
        mode: 'orbit_independent'
      };
    }

    function viewNames() { return Object.keys(views); }

    function getView(name) { return views[name] || views.iso; }

    return { views: views, viewNames: viewNames, getView: getView, orbitPose: orbitPose };
  }

  return { create: create };
});
