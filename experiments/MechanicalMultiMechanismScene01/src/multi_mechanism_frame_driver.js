/* Multi-mechanism frame driver (Stage 13).
 *
 * One absolute master frame in, N mechanisms + the payload out. This is the multi-instance
 * counterpart of the Stage-12 UniversalFrameDriver; it is not a second implementation of
 * that driver's job but a wrapper around the parts worth reusing:
 *
 *   re-used verbatim : SceneObjectRegistry.validate()  (role + numeric + rest-pose checks)
 *                      CoordinateAdapter.partToTRS()    (unit / basis / axis-angle)
 *   new here         : namespaced ids, N-instance all-or-nothing validation, a single
 *                      scene.updateMatrixWorld() per frame, payload pose, scene camera
 *
 * All-or-nothing (requirement 9/10): every instance is validated BEFORE any Object3D is
 * written. One missing part in one mechanism rejects the whole frame with
 * code='SCENE_FRAME_INTEGRITY', so no mechanism can quietly keep the previous frame's
 * transform while its neighbour advances.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MultiMechanismFrameDriver = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var root = globalThis;

  function r12(v) { return Math.round(v * 1e12) / 1e12; }

  function SceneFrameIntegrityError(report, frameIndex) {
    var codes = (report.violations || []).map(function (v) {
      return v.instance_id + '/' + v.code + '@' + v.part_id;
    });
    var err = new Error('master frame ' + frameIndex + ' rejected: ' + codes.join(', '));
    err.name = 'SceneFrameIntegrityError';
    err.code = 'SCENE_FRAME_INTEGRITY';
    err.report = report;
    err.frame_index = frameIndex;
    return err;
  }

  function create(opts) {
    opts = opts || {};
    if (!opts.scene) throw new Error('driver requires scene');
    if (!opts.instances) throw new Error('driver requires an instance registry');
    var CA = opts.CoordinateAdapter || root.CoordinateAdapter;
    if (!CA) throw new Error('CoordinateAdapter not loaded');
    var CC = opts.CameraController || root.CameraController;

    var instances = opts.instances;
    var NS = opts.namespace;
    var payload = opts.payload || null;          // { id, object }
    var camera = opts.camera || null;
    var scene = opts.scene;
    var stats = { applied_frames: 0, rejected_frames: 0, applied_objects: 0,
                  last_violations: 0, world_updates: 0 };

    function validateAll(masterState, frameOpts) {
      var violations = [];
      var perInstance = [];
      instances.list().forEach(function (inst) {
        var entry = masterState.instances[inst.id];
        if (!entry) {
          violations.push({ instance_id: inst.id, code: 'MISSING_INSTANCE_FRAME', part_id: null,
                            detail: 'master frame has no data for instance ' + inst.id });
          return;
        }
        var nsFrame = NS.namespaceFrameState(inst, entry.frame_state);
        var rep = inst.registry.validate(nsFrame, frameOpts);
        perInstance.push({ instance_id: inst.id, ok: rep.ok, driven: rep.driven.slice(),
                           static_checked: rep.static_checked,
                           optional_absent: rep.optional_absent,
                           violations: rep.violations.length });
        rep.violations.forEach(function (v) {
          violations.push({ instance_id: inst.id, code: v.code, part_id: v.part_id,
                            detail: v.detail, alias: v.alias,
                            global_id: v.part_id });
        });
      });
      if (payload) {
        var pose = masterState.payload;
        if (!pose || !pose.position || pose.position.length !== 3 ||
            pose.position.some(function (v) { return typeof v !== 'number' || !isFinite(v); }) ||
            typeof pose.angle_rad !== 'number' || !isFinite(pose.angle_rad)) {
          violations.push({ instance_id: 'SCENE', code: 'INVALID_PAYLOAD_POSE', part_id: payload.id,
                            detail: 'payload pose must be 3 finite position numbers + finite angle' });
        }
      }
      return { ok: violations.length === 0, violations: violations, per_instance: perInstance };
    }

    /**
     * @param {object} masterState MasterTimeline.evaluate(f) (+ .payload + .camera)
     * @param {object} [frameOpts] { unit, checkRest, throwOnInvalid }
     */
    function applyFrame(masterState, frameOpts) {
      frameOpts = frameOpts || {};
      var report = validateAll(masterState, frameOpts);
      if (!report.ok) {
        stats.rejected_frames++;
        stats.last_violations = report.violations.length;
        if (frameOpts.throwOnInvalid === false) return report;
        throw SceneFrameIntegrityError(report, masterState && masterState.master_frame_index);
      }

      var applied = 0;
      instances.list().forEach(function (inst) {
        var entry = masterState.instances[inst.id];
        var nsFrame = NS.namespaceFrameState(inst, entry.frame_state);
        var parts = nsFrame.mechanism.parts;
        // Only the ids the Stage-12 registry classified as driven are written. Static
        // parts keep the pose their geometry authored - exactly like the Stage-12 driver,
        // and the reason STATIC_PART_MOVED can still mean something.
        var driven = null;
        for (var k = 0; k < report.per_instance.length; k++) {
          if (report.per_instance[k].instance_id === inst.id) {
            driven = report.per_instance[k].driven; break;
          }
        }
        (driven || []).forEach(function (gid) {
          var e = inst.registry.entries[gid];
          if (!e || e.role === 'CAMERA') return;
          var part = parts[gid];
          if (!part) return;                     // OPTIONAL absent from this frame
          var trs = CA.partToTRS(part, {
            from: inst.registry.unit,
            to: frameOpts.unit || inst.registry.unit,
            basis: inst.registry.basis
          });
          var obj = e.object;
          obj.position.set(trs.position[0], trs.position[1], trs.position[2]);
          obj.quaternion.set(trs.quaternion[0], trs.quaternion[1],
                             trs.quaternion[2], trs.quaternion[3]);
          obj.scale.set(trs.scale[0], trs.scale[1], trs.scale[2]);
          obj.updateMatrix();
          applied++;
        });
      });

      if (payload && payload.object && masterState.payload) {
        var p = masterState.payload;
        payload.object.position.set(p.position[0], p.position[1], p.position[2]);
        // payload rotates about its own Z (the wheel axis) by the slot angle
        payload.object.quaternion.set(0, 0, Math.sin(p.angle_rad / 2), Math.cos(p.angle_rad / 2));
        payload.object.updateMatrix();
        applied++;
      }

      scene.updateMatrixWorld(true);
      stats.world_updates++;
      stats.applied_frames++;
      stats.applied_objects = applied;
      stats.last_violations = 0;
      report.applied = applied;
      return report;
    }

    /** Scene camera only. No mechanism object is read or written here. */
    function applyCamera(masterState, camOpts) {
      camOpts = camOpts || {};
      if (!camera) return false;
      if (camOpts.enabled === false) return false;
      var views = camOpts.views || {};
      var view = camOpts.view && views[camOpts.view] ? views[camOpts.view] : null;
      if (view) {
        camera.position.set(view.position[0], view.position[1], view.position[2]);
        camera.up.set(view.up[0], view.up[1], view.up[2]);
        camera.lookAt(view.look_at[0], view.look_at[1], view.look_at[2]);
        if (view.fov_deg) { camera.fov = view.fov_deg; camera.updateProjectionMatrix(); }
      } else if (camOpts.orbit && CC) {
        var pose = CC.create({}).orbitPose(
          masterState ? masterState.master_frame_index : 0,
          camOpts.total_frames || 144, camOpts.orbit);
        camera.position.set(pose.position_m[0], pose.position_m[1], pose.position_m[2]);
        camera.up.set(0, 0, 1);
        camera.lookAt(pose.look_at_m[0], pose.look_at_m[1], pose.look_at_m[2]);
        camera.fov = pose.fov_deg;
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld(true);
      return true;
    }

    function snapshot() {
      var out = { parts: {}, camera: null, payload: null };
      instances.list().forEach(function (inst) {
        inst.registry.order.forEach(function (gid) {
          var e = inst.registry.entries[gid];
          if (e.role === 'CAMERA' || !e.object) return;
          var o = e.object;
          out.parts[gid] = {
            position: [r12(o.position.x), r12(o.position.y), r12(o.position.z)],
            quaternion: [r12(o.quaternion.x), r12(o.quaternion.y),
                         r12(o.quaternion.z), r12(o.quaternion.w)],
            scale: [r12(o.scale.x), r12(o.scale.y), r12(o.scale.z)],
            matrixWorld: Array.prototype.map.call(o.matrixWorld.elements, r12)
          };
        });
      });
      if (payload && payload.object) {
        var p = payload.object;
        out.payload = {
          position: [r12(p.position.x), r12(p.position.y), r12(p.position.z)],
          quaternion: [r12(p.quaternion.x), r12(p.quaternion.y),
                       r12(p.quaternion.z), r12(p.quaternion.w)],
          matrixWorld: Array.prototype.map.call(p.matrixWorld.elements, r12)
        };
      }
      if (camera) {
        out.camera = {
          position: [r12(camera.position.x), r12(camera.position.y), r12(camera.position.z)],
          quaternion: [r12(camera.quaternion.x), r12(camera.quaternion.y),
                       r12(camera.quaternion.z), r12(camera.quaternion.w)],
          up: [r12(camera.up.x), r12(camera.up.y), r12(camera.up.z)]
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
      scene: scene,
      camera: camera,
      renderer: opts.renderer || null,
      instances: instances,
      payload: payload,
      stats: stats,
      applyFrame: applyFrame,
      applyCamera: applyCamera,
      validateAll: validateAll,
      snapshot: snapshot,
      hash: hash,
      render: render,
      SceneFrameIntegrityError: SceneFrameIntegrityError
    };
  }

  return { create: create, SceneFrameIntegrityError: SceneFrameIntegrityError };
});
