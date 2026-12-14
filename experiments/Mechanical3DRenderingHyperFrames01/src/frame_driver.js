/* Absolute frame-state driver (Stage 11).
 *
 * applyFrameState() writes EVERY driven part from the current frame_state only.
 * It never reads a previous Object3D transform, never uses delta time, and never
 * touches the camera. applyCameraState() is independent and optional.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameDriver = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var root = globalThis;

  function r12(v) { return Math.round(v * 1e12) / 1e12; }

  /** Assign absolute TRS to every part present in frame_state. Returns driven ids. */
  function applyFrameState(frameState, ctx) {
    var CA = root.CoordinateAdapter;
    var parts = frameState.mechanism.parts;
    var driven = [];
    Object.keys(parts).forEach(function (id) {
      var obj = ctx.objects[id];
      if (!obj) throw new Error('no Object3D registered for part ' + id);
      var trs = CA.partToTRS(parts[id], { from: 'm', to: ctx.unit || 'm', order: 'XYZ' });
      obj.position.set(trs.position[0], trs.position[1], trs.position[2]);
      obj.quaternion.set(trs.quaternion[0], trs.quaternion[1],
                         trs.quaternion[2], trs.quaternion[3]);
      obj.scale.set(trs.scale[0], trs.scale[1], trs.scale[2]);
      obj.updateMatrix();
      driven.push(id);
    });
    ctx.scene.updateMatrixWorld(true);
    return driven;
  }

  /** Camera is controlled separately; mechanical parts are never read or written here. */
  function applyCameraState(frameState, ctx, opts) {
    opts = opts || {};
    if (opts.enabled === false) return false;
    var cam = frameState.camera;
    var camera = ctx.camera;
    if (cam.enabled) {
      camera.position.set(cam.position_m[0], cam.position_m[1], cam.position_m[2]);
      camera.up.set(0, 0, 1);
    } else if (opts.view) {
      var v = root.SceneBuilder.VIEWS[opts.view] || root.SceneBuilder.VIEWS.iso;
      camera.position.set(v.position[0], v.position[1], v.position[2]);
      camera.up.set(v.up[0], v.up[1], v.up[2]);
      cam = { look_at_m: v.look_at, fov_deg: 42 };
    }
    camera.lookAt(cam.look_at_m[0], cam.look_at_m[1], cam.look_at_m[2]);
    if (cam.fov_deg && camera.fov !== cam.fov_deg) {
      camera.fov = cam.fov_deg;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld(true);
    return true;
  }

  /** Snapshot of all relevant Object3D transforms, rounded for cross-process equality. */
  function snapshot(ctx, partIds) {
    var ids = partIds || Object.keys(ctx.objects);
    var out = { parts: {}, camera: null };
    ids.forEach(function (id) {
      var o = ctx.objects[id];
      var m = o.matrixWorld.elements;
      out.parts[id] = {
        position: [r12(o.position.x), r12(o.position.y), r12(o.position.z)],
        quaternion: [r12(o.quaternion.x), r12(o.quaternion.y),
                     r12(o.quaternion.z), r12(o.quaternion.w)],
        matrixWorld: Array.prototype.map.call(m, r12)
      };
    });
    var c = ctx.camera;
    out.camera = {
      position: [r12(c.position.x), r12(c.position.y), r12(c.position.z)],
      quaternion: [r12(c.quaternion.x), r12(c.quaternion.y), r12(c.quaternion.z), r12(c.quaternion.w)],
      up: [r12(c.up.x), r12(c.up.y), r12(c.up.z)]
    };
    return out;
  }

  /** FNV-1a over stable JSON. Only used for equality comparison, not rendering. */
  function hash(obj) {
    var s = JSON.stringify(obj);
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  }

  function render(ctx) { ctx.renderer.render(ctx.scene, ctx.camera); }

  return {
    applyFrameState: applyFrameState,
    applyCameraState: applyCameraState,
    snapshot: snapshot,
    hash: hash,
    render: render
  };
});
