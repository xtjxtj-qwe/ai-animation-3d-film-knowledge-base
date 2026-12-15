/* Physics shared constants and unit / coordinate helpers (Stage 14).
 *
 * Conventions (must match the Stage 12/13 knowledge base):
 *   * SI units: metres, kilograms, seconds, radians.
 *   * Right-handed coordinates with **+Z up** (the Three.js scenes in this repo are built
 *     z-up; the camera looks down +Z). Rapier itself has no enforced up axis, so gravity is
 *     explicitly (0, 0, -g) rather than the engine-default -Y.
 *   * Angles exported by the kinematic data are degrees; convert at the bridge boundary
 *     only - physics and Three.js both use radians internally.
 *
 * This module is pure (no engine dependency) so Node tests and the browser share it.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PHYS_CONST = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var MM_PER_M = 1000;
  var DEG2RAD = Math.PI / 180;
  var RAD2DEG = 180 / Math.PI;

  /** Body roles. The mapping to engine body types lives in PhysicsWorldManager. */
  var BODY_ROLE = Object.freeze({
    STATIC: 'STATIC',                         // fixed collider, never moved by forces
    DYNAMIC: 'DYNAMIC',                       // fully simulated rigid body
    KINEMATIC_POSITION: 'KINEMATIC_POSITION', // driven by target poses (mechanisms)
    KINEMATIC_VELOCITY: 'KINEMATIC_VELOCITY'  // driven by target velocity
  });

  var JOINT_TYPE = Object.freeze({
    REVOLUTE: 'REVOLUTE',
    PRISMATIC: 'PRISMATIC',
    FIXED: 'FIXED',
    SPHERICAL: 'SPHERICAL'
  });

  /**
   * Output/physics timing. The master timeline is 24 fps (Stage 13). Contacts at ~0.2 m/s
   * are stable at 120 Hz, so each output frame is advanced with 5 fixed substeps. The step
   * never reads wall-clock time (see FIXED_TIMESTEP_SIMULATION.md).
   */
  var TIMING = Object.freeze({
    OUTPUT_FPS: 24,
    OUTPUT_DT_S: 1 / 24,
    PHYSICS_HZ: 120,
    PHYSICS_DT_S: 1 / 120,
    SUBSTEPS_PER_FRAME: 5
  });

  function mmToM(mm) { return Number(mm) / MM_PER_M; }
  function mToMm(m) { return Number(m) * MM_PER_M; }
  function degToRad(d) { return Number(d) * DEG2RAD; }
  function radToDeg(r) { return Number(r) * RAD2DEG; }

  function isFiniteVec3(v) {
    return Array.isArray(v) && v.length === 3 &&
      v.every(function (x) { return typeof x === 'number' && isFinite(x); });
  }

  function vec3(x, y, z) {
    if (Array.isArray(x)) return { x: x[0], y: x[1], z: x[2] };
    if (x && typeof x === 'object') return { x: x.x, y: x.y, z: x.z };
    return { x: x, y: y, z: z };
  }

  /** Accept [x,y,z,w] or {x,y,z,w}; always return a plain engine quaternion object. */
  function quat(x, y, z, w) {
    if (Array.isArray(x)) return { x: x[0], y: x[1], z: x[2], w: x[3] };
    if (x && typeof x === 'object') return { x: x.x, y: x.y, z: x.z, w: x.w };
    return { x: x, y: y, z: z, w: w };
  }

  /** Rotate a local point by a rotation-about-Z matrix (mounts in this repo are z rotations). */
  function rotateZ(p, rad) {
    var c = Math.cos(rad), s = Math.sin(rad);
    return [c * p[0] - s * p[1], s * p[0] + c * p[1], p[2]];
  }

  /** Local point -> world: p_world = Rz(rotZ) * p_local + translation. */
  function localToWorldZ(pLocal, translation, rotZRad) {
    var r = rotateZ(pLocal, rotZRad || 0);
    var t = translation || [0, 0, 0];
    return [r[0] + t[0], r[1] + t[1], r[2] + t[2]];
  }

  /** Quaternion for a rotation about +Z (Three.js / Rapier use the same xyzw convention). */
  function quatFromAxisAngleZ(rad) {
    return { x: 0, y: 0, z: Math.sin(rad / 2), w: Math.cos(rad / 2) };
  }

  function clonePose(p) {
    return {
      translation: [p.translation[0], p.translation[1], p.translation[2]],
      rotation: [p.rotation[0], p.rotation[1], p.rotation[2], p.rotation[3]]
    };
  }

  /** Maximum component-wise absolute difference of two [x,y,z] arrays. */
  function maxAbsDiff3(a, b) {
    return Math.max(
      Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])
    );
  }

  return {
    MM_PER_M: MM_PER_M,
    DEG2RAD: DEG2RAD,
    RAD2DEG: RAD2DEG,
    BODY_ROLE: BODY_ROLE,
    JOINT_TYPE: JOINT_TYPE,
    TIMING: TIMING,
    mmToM: mmToM,
    mToMm: mToMm,
    degToRad: degToRad,
    radToDeg: radToDeg,
    isFiniteVec3: isFiniteVec3,
    vec3: vec3,
    quat: quat,
    rotateZ: rotateZ,
    localToWorldZ: localToWorldZ,
    quatFromAxisAngleZ: quatFromAxisAngleZ,
    clonePose: clonePose,
    maxAbsDiff3: maxAbsDiff3
  };
});
