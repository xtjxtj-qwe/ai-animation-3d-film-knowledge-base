/* Scene object registry + per-frame integrity validation (Stage 12 template).
 *
 * Purpose: one mechanism-agnostic place that answers "which Three.js Object3D is
 * allowed to receive which kind of frame data?". The universal frame driver refuses
 * to apply a frame that violates this contract, so a missing / mislabelled / corrupt
 * part can never silently keep the previous frame's transform.
 *
 * Roles
 *   REQUIRED_DYNAMIC : must exist in the scene AND appear as role=moving in every frame
 *   REQUIRED_STATIC  : must exist in the scene AND appear as role=static in every frame,
 *                      and its world matrix must stay at the captured rest pose
 *   OPTIONAL         : may be absent from a frame; when present its role must still be a
 *                      legal frame role (moving|static) and it is validated + driven
 *   CAMERA           : independent; must never appear in mechanical frame data
 *
 * Frame-role vocabulary (per part, inside frame data)
 *   'moving' | 'static'    anything else, or a missing role, is rejected.
 *
 * Stable violation codes (code@part_id, machine readable)
 *   MALFORMED_FRAME / UNKNOWN_FRAME_PART
 *   MISSING_PART_ROLE / INVALID_PART_ROLE
 *   ROLE_MISMATCH_DYNAMIC_PART_DECLARED_STATIC   (alias ROLE_MISMATCH_DYNAMIC_PART)
 *   ROLE_MISMATCH_STATIC_PART_DECLARED_MOVING    (alias ROLE_MISMATCH_STATIC_PART)
 *   CAMERA_OVERWRITE                             (alias CAMERA_IN_MECHANISM_PARTS)
 *   MISSING_REQUIRED_DYNAMIC / MISSING_REQUIRED_STATIC
 *   INVALID_POSITION / INVALID_QUATERNION / INVALID_ROTATION_RAD / INVALID_SCALE
 *   MISSING_ROTATION
 *   STATIC_PART_MOVED
 *
 * Every numeric/rotation/role problem is found by validate(), i.e. BEFORE the driver
 * touches a single Object3D. Nothing is allowed to surface later inside three.js as a
 * NaN in a matrix that silently renders nothing.
 *
 * No kinematics. Only bookkeeping + validation.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SceneObjectRegistry = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var root = globalThis;

  var ROLES = ['REQUIRED_DYNAMIC', 'REQUIRED_STATIC', 'OPTIONAL', 'CAMERA'];
  // roles a part may declare INSIDE frame data (not to be confused with registry roles)
  var FRAME_ROLES = ['moving', 'static'];

  function r(v, d) { return Math.round(v * d) / d; }

  function isFiniteNumber(v) { return typeof v === 'number' && isFinite(v); }

  /** JSON.stringify that never throws and never lies about NaN/Infinity. */
  function safeJson(v) {
    try {
      return JSON.stringify(v, function (k, val) {
        if (typeof val === 'number' && !isFinite(val)) return String(val);
        return val;
      });
    } catch (e) { return String(v); }
  }

  /**
   * Why a rotation_rad value is unusable, or null when it is a valid [x,y,z].
   * Rejects: non-array, wrong length, non-number element (string/null/boolean/object),
   * NaN, +Infinity, -Infinity.
   */
  function rotationRadProblem(v) {
    if (v === null) return 'value is null';
    if (!Array.isArray(v)) return 'not an array (typeof ' + typeof v + ')';
    if (v.length !== 3) return 'length ' + v.length + ', expected 3';
    for (var i = 0; i < 3; i++) {
      var e = v[i];
      if (typeof e !== 'number') return 'element ' + i + ' is ' + (e === null ? 'null' : typeof e);
      if (!isFinite(e)) return 'element ' + i + ' is ' + (isNaN(e) ? 'NaN' : (e > 0 ? 'Infinity' : '-Infinity'));
    }
    return null;
  }

  /**
   * @param {object} def
   *   { mechanism_id, basis, unit, objects: { id: { role, object } } }
   */
  function create(def) {
    if (!def || !def.objects) throw new Error('registry requires objects');
    if (!def.mechanism_id) throw new Error('registry requires mechanism_id');

    var entries = {};
    var order = [];
    Object.keys(def.objects).forEach(function (id) {
      var e = def.objects[id];
      if (!e || ROLES.indexOf(e.role) === -1) {
        throw new Error('object ' + id + ' has invalid role: ' + (e && e.role));
      }
      if (e.role !== 'OPTIONAL' && !e.object) {
        throw new Error('object ' + id + ' is ' + e.role + ' but no Object3D supplied');
      }
      entries[id] = { id: id, role: e.role, object: e.object, rest: null };
      order.push(id);
    });

    var restCaptured = false;

    function captureRest() {
      Object.keys(entries).forEach(function (id) {
        var e = entries[id];
        if (!e.object) return;
        e.object.updateMatrixWorld(true);
        e.rest = Array.prototype.slice.call(e.object.matrixWorld.elements);
      });
      restCaptured = true;
      return Object.keys(entries).length;
    }

    function listByRole(role) {
      return order.filter(function (id) { return entries[id].role === role; });
    }

    function describe() {
      return {
        mechanism_id: def.mechanism_id,
        role_counts: ROLES.reduce(function (acc, role) {
          acc[role] = listByRole(role).length; return acc;
        }, {}),
        ids: order.slice(),
        rest_captured: restCaptured
      };
    }

    /** Validation only - never mutates Object3D transforms. */
    function validate(frameState, opts) {
      opts = opts || {};
      var CA = root.CoordinateAdapter;
      var violations = [];
      var driven = [];
      var staticChecked = 0;
      var optionalAbsent = [];

      function bad(code, partId, detail, alias) {
        var v = { code: code, part_id: partId, detail: detail };
        if (alias) v.alias = alias;
        violations.push(v);
      }

      var mech = frameState && frameState.mechanism;
      if (!mech || !mech.parts || typeof mech.parts !== 'object') {
        bad('MALFORMED_FRAME', null, 'frame_state.mechanism.parts missing');
        return { ok: false, violations: violations, driven: driven, static_checked: 0, optional_absent: [] };
      }
      var parts = mech.parts;

      // 1. unknown ids from the frame (includes a mechanical part trying to overwrite the camera)
      Object.keys(parts).forEach(function (id) {
        if (!entries[id]) {
          bad('UNKNOWN_FRAME_PART', id, 'frame declares part with no registry entry');
          return;
        }
        if (entries[id].role === 'CAMERA') {
          bad('CAMERA_OVERWRITE', id,
              'camera object supplied inside mechanism parts; mechanism data must never drive the camera',
              'CAMERA_IN_MECHANISM_PARTS');
        }
      });

      // 2/3. required parts must be present in the frame
      listByRole('REQUIRED_DYNAMIC').forEach(function (id) {
        if (!parts[id]) bad('MISSING_REQUIRED_DYNAMIC', id, 'required moving part absent from frame data');
      });
      listByRole('REQUIRED_STATIC').forEach(function (id) {
        if (!parts[id]) bad('MISSING_REQUIRED_STATIC', id, 'required static part absent from frame data');
      });
      listByRole('OPTIONAL').forEach(function (id) {
        if (!parts[id]) optionalAbsent.push(id);
      });

      // 4-9. per-part semantics and numeric validity
      Object.keys(parts).forEach(function (id) {
        var entry = entries[id];
        if (!entry || entry.role === 'CAMERA') return;
        var part = parts[id] || {};

        // 4. frame role: required, and one of the frame-role vocabulary (moving|static)
        var declared = part.role;
        if (declared === undefined || declared === null || declared === '') {
          bad('MISSING_PART_ROLE', id, 'frame part declares no role (expected moving|static)');
        } else if (FRAME_ROLES.indexOf(declared) === -1) {
          bad('INVALID_PART_ROLE', id,
              'unknown frame role ' + safeJson(declared) + ' (expected moving|static)');
        } else if (entry.role === 'REQUIRED_STATIC' && declared !== 'static') {
          bad('ROLE_MISMATCH_STATIC_PART_DECLARED_MOVING', id,
              'registry marks this part static but the frame drives it as moving',
              'ROLE_MISMATCH_STATIC_PART');
        } else if (entry.role === 'REQUIRED_DYNAMIC' && declared !== 'moving') {
          bad('ROLE_MISMATCH_DYNAMIC_PART_DECLARED_STATIC', id,
              'registry marks this part dynamic but the frame declares it static',
              'ROLE_MISMATCH_DYNAMIC_PART');
        }

        // 5. position
        if (!Array.isArray(part.position_m) || part.position_m.length !== 3 ||
            part.position_m.some(function (v) { return !isFiniteNumber(v); })) {
          bad('INVALID_POSITION', id, 'position_m must be 3 finite numbers: ' + safeJson(part.position_m));
        }

        // 6. rotation: validate EVERY representation that is present, then require at least one
        var hasQuaternion = part.quaternion !== undefined && part.quaternion !== null;
        var hasAxisAngle = part.rotation_axis !== undefined || part.angle_rad !== undefined;
        var hasEuler = part.rotation_rad !== undefined;

        if (hasQuaternion) {
          var q = CA.normalizeQuaternion(part.quaternion);
          if (!q) bad('INVALID_QUATERNION', id, 'quaternion not normalizable: ' + safeJson(part.quaternion));
        }

        if (hasAxisAngle) {
          var axisOk = Array.isArray(part.rotation_axis) && part.rotation_axis.length === 3 &&
                       part.rotation_axis.every(function (v) { return isFiniteNumber(v); });
          var len = axisOk ? Math.sqrt(part.rotation_axis[0] * part.rotation_axis[0] +
                                       part.rotation_axis[1] * part.rotation_axis[1] +
                                       part.rotation_axis[2] * part.rotation_axis[2]) : 0;
          if (!axisOk || len < 1e-12 || !isFiniteNumber(part.angle_rad)) {
            bad('INVALID_QUATERNION', id, 'rotation_axis/angle_rad invalid: ' +
                safeJson({ axis: part.rotation_axis, angle: part.angle_rad }));
          }
        }

        if (hasEuler) {
          var rrProblem = rotationRadProblem(part.rotation_rad);
          if (rrProblem) {
            bad('INVALID_ROTATION_RAD', id,
                'rotation_rad invalid: ' + rrProblem + ' (value ' + safeJson(part.rotation_rad) + ')');
          }
        }

        if (!hasQuaternion && !hasAxisAngle && !hasEuler) {
          bad('MISSING_ROTATION', id,
              'part declares no rotation (expected rotation_rad / rotation_axis+angle_rad / quaternion)');
        }

        // 7. scale
        if (part.scale_m !== undefined) {
          if (!Array.isArray(part.scale_m) || part.scale_m.length !== 3 ||
              part.scale_m.some(function (v) { return !isFiniteNumber(v) || v <= 0; })) {
            bad('INVALID_SCALE', id, 'scale_m must be 3 finite positive numbers: ' + safeJson(part.scale_m));
          }
        }
      });

      // 10. static parts must still sit at their captured rest pose
      if (opts.checkRest !== false) {
        listByRole('REQUIRED_STATIC').forEach(function (id) {
          var e = entries[id];
          if (!e.object || !e.rest) return;
          staticChecked++;
          e.object.updateMatrixWorld(true);
          var cur = e.object.matrixWorld.elements;
          var delta = CA.matrixDelta(cur, e.rest);
          if (delta.max_abs > (opts.restTolerance || 1e-9)) {
            bad('STATIC_PART_MOVED', id, 'world matrix drifted from rest pose, max_abs=' +
                delta.max_abs.toExponential(3));
          }
        });
      }

      listByRole('REQUIRED_DYNAMIC').forEach(function (id) { if (parts[id]) driven.push(id); });
      listByRole('OPTIONAL').forEach(function (id) { if (parts[id]) driven.push(id); });

      return {
        ok: violations.length === 0,
        violations: violations,
        driven: driven,
        static_checked: staticChecked,
        optional_absent: optionalAbsent
      };
    }

    return {
      mechanism_id: def.mechanism_id,
      basis: def.basis,
      unit: def.unit || 'm',
      entries: entries,
      order: order,
      listByRole: listByRole,
      captureRest: captureRest,
      describe: describe,
      validate: validate
    };
  }

  return { create: create, ROLES: ROLES };
});
