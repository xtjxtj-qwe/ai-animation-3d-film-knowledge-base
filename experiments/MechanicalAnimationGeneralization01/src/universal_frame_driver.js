/* Universal deterministic frame driver (Stage 12).
 *
 * One implementation, many mechanisms. It knows nothing about Geneva slots or
 * slider-crank rods - it only knows:
 *   registry  : role-labelled Object3D map (see scene_object_registry.js)
 *   frameState: { frame_index, time_s, mechanism:{ parts, ... }, camera }
 *   adapter   : template/coordinate_adapter.js (unit + basis + axis-angle)
 *
 * Guarantees
 *   1. every driven transform is an ABSOLUTE assignment from this frame only;
 *   2. no delta time, no accumulated angle, no reading of the previous Object3D state;
 *   3. a frame that violates the registry contract is rejected BEFORE any mutation,
 *      so a failure cannot leave a half-applied or stale-but-silent scene;
 *   4. the camera is never touched by applyFrame().
 *
 * UMD: browser -> window.UniversalFrameDriver, Node -> module.exports.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.UniversalFrameDriver = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var root = globalThis;

  function r12(v) { return Math.round(v * 1e12) / 1e12; }

  function FrameIntegrityError(report, frameIndex) {
    var codes = (report.violations || []).map(function (v) { return v.code + '@' + v.part_id; });
    var err = new Error('frame ' + frameIndex + ' rejected: ' + codes.join(', '));
    err.name = 'FrameIntegrityError';
    err.code = 'FRAME_INTEGRITY';
    err.report = report;
    err.frame_index = frameIndex;
    return err;
  }

  /**
   * @param {object} opts { scene, camera, registry, unit, renderer }
   */
  function create(opts) {
    if (!opts || !opts.scene) throw new Error('driver requires scene');
    if (!opts.registry) throw new Error('driver requires a scene object registry');
    var CA = root.CoordinateAdapter;
    if (!CA) throw new Error('CoordinateAdapter not loaded');

    var registry = opts.registry;
    var stats = { applied_frames: 0, rejected_frames: 0, last_violations: 0 };

    if (!registry.describe().rest_captured) registry.captureRest();

    function applyFrame(frameState, frameOpts) {
      frameOpts = frameOpts || {};
      var report = registry.validate(frameState, frameOpts);
      if (!report.ok) {
        stats.rejected_frames++;
        stats.last_violations = report.violations.length;
        if (frameOpts.throwOnInvalid === false) return report;
        throw FrameIntegrityError(report, frameState && frameState.frame_index);
      }

      var parts = frameState.mechanism.parts;
      report.driven.forEach(function (id) {
        var entry = registry.entries[id];
        var trs = CA.partToTRS(parts[id], {
          from: registry.unit, to: frameOpts.unit || registry.unit, basis: registry.basis
        });
        var obj = entry.object;
        obj.position.set(trs.position[0], trs.position[1], trs.position[2]);
        obj.quaternion.set(trs.quaternion[0], trs.quaternion[1], trs.quaternion[2], trs.quaternion[3]);
        obj.scale.set(trs.scale[0], trs.scale[1], trs.scale[2]);
        obj.updateMatrix();
      });
      opts.scene.updateMatrixWorld(true);
      stats.applied_frames++;
      stats.last_violations = 0;
      return report;
    }

    /** Camera only. Mechanical parts are neither read nor written here. */
    function applyCamera(frameState, cameraOpts) {
      cameraOpts = cameraOpts || {};
      if (cameraOpts.enabled === false) return false;
      var camera = opts.camera;
      if (!camera) return false;
      var cam = (frameState && frameState.camera) || null;
      var lookAt = null;

      if (cam && cam.enabled) {
        camera.position.set(cam.position_m[0], cam.position_m[1], cam.position_m[2]);
        camera.up.set(0, 0, 1);
        lookAt = cam.look_at_m;
      } else if (cameraOpts.view && cameraOpts.views) {
        var v = cameraOpts.views[cameraOpts.view] || cameraOpts.views.iso;
        camera.position.set(v.position[0], v.position[1], v.position[2]);
        camera.up.set(v.up[0], v.up[1], v.up[2]);
        lookAt = v.look_at;
        if (v.fov_deg) {
          camera.fov = v.fov_deg;
          camera.updateProjectionMatrix();
        }
      } else if (cam) {
        camera.position.set(cam.position_m[0], cam.position_m[1], cam.position_m[2]);
        camera.up.set(0, 0, 1);
        lookAt = cam.look_at_m;
      }
      if (lookAt) camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);
      var fov = (cam && cam.fov_deg) || (cameraOpts.fov_deg);
      if (fov && camera.fov !== fov) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld(true);
      return true;
    }

    function snapshot(partIds) {
      var ids = partIds || registry.order.filter(function (id) { return registry.entries[id].role !== 'CAMERA'; });
      var out = { parts: {}, camera: null };
      ids.forEach(function (id) {
        var o = registry.entries[id].object;
        if (!o) return;
        out.parts[id] = {
          position: [r12(o.position.x), r12(o.position.y), r12(o.position.z)],
          quaternion: [r12(o.quaternion.x), r12(o.quaternion.y), r12(o.quaternion.z), r12(o.quaternion.w)],
          scale: [r12(o.scale.x), r12(o.scale.y), r12(o.scale.z)],
          matrixWorld: Array.prototype.map.call(o.matrixWorld.elements, r12)
        };
      });
      if (opts.camera) {
        var c = opts.camera;
        out.camera = {
          position: [r12(c.position.x), r12(c.position.y), r12(c.position.z)],
          quaternion: [r12(c.quaternion.x), r12(c.quaternion.y), r12(c.quaternion.z), r12(c.quaternion.w)],
          up: [r12(c.up.x), r12(c.up.y), r12(c.up.z)]
        };
      }
      return out;
    }

    function hash(obj) {
      var s = JSON.stringify(obj);
      var h = 0x811c9dc5;
      for (var i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
      }
      return h.toString(16).padStart(8, '0');
    }

    function render() {
      if (opts.renderer) opts.renderer.render(opts.scene, opts.camera);
    }

    return {
      scene: opts.scene,
      camera: opts.camera,
      renderer: opts.renderer,
      registry: registry,
      stats: stats,
      applyFrame: applyFrame,
      applyCamera: applyCamera,
      snapshot: snapshot,
      hash: hash,
      render: render,
      FrameIntegrityError: FrameIntegrityError
    };
  }

  return { create: create, FrameIntegrityError: FrameIntegrityError };
});
