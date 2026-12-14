/* Coordinate / transform adapter - generalized for multiple mechanisms (Stage 12).
 *
 * Derivation: Stage 11 coordinate_adapter.js (identity axis map, metres) is the
 * identity-basis special case of this module. Stage 11's file is frozen and is NOT
 * modified; this file is the new canonical adapter for the shared template.
 *
 * Contract (no kinematics here - only unit / basis / rotation conversion):
 *   input  : part pose in the MECHANISM frame used by the Python kinematics module
 *            position_m [3], rotation_axis [3] (unit, mechanism frame), angle_rad
 *   output : Object3D position / quaternion in THREE scene units
 *
 * Why a basis matrix instead of "axes are identity":
 *   Stage 10/11 Geneva works in the mechanism XY plane with rotation axis Z, so the
 *   identity map is correct there. Stage 5 slider-crank works in the mechanism XZ
 *   plane with rotation axis -Y. Copying the identity map would silently mirror the
 *   slider-crank (a left-handed permutation), so every mechanism declares the images
 *   of its own +X/+Y/+Z axes in Three space. Determinant must be +1 (proper rotation);
 *   the test suite rejects a reflection.
 *
 * UMD: browser -> window.CoordinateAdapter, Node -> module.exports.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CoordinateAdapter = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var UNIT_TO_METRE = { m: 1, mm: 1e-3, cm: 1e-2, um: 1e-6 };

  /* basis = images of mechanism +X, +Y, +Z expressed in Three scene space. */
  var BASIS = {
    identity: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    // mechanism XY plane, rotation axis +Z  (Geneva, stage 10/11 convention)
    mech_xy_axis_z: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    // mechanism XZ plane, rotation axis -Y  (slider-crank, stage 5 convention)
    //   mech +X -> three +X, mech +Y (thickness) -> three +Z, mech +Z -> three -Y
    mech_xz_axis_neg_y: [[1, 0, 0], [0, 0, 1], [0, -1, 0]]
  };

  function unitScale(from, to) {
    from = from || 'm';
    to = to || 'm';
    if (!(from in UNIT_TO_METRE) || !(to in UNIT_TO_METRE)) {
      throw new Error('unsupported unit: ' + from + ' -> ' + to);
    }
    return UNIT_TO_METRE[from] / UNIT_TO_METRE[to];
  }

  function resolveBasis(basis) {
    if (basis === undefined || basis === null) return BASIS.identity;
    if (typeof basis === 'string') {
      if (!(basis in BASIS)) throw new Error('unknown basis name: ' + basis);
      return BASIS[basis];
    }
    if (!Array.isArray(basis) || basis.length !== 3) throw new Error('basis must be 3 basis vectors');
    basis.forEach(function (v) {
      if (!Array.isArray(v) || v.length !== 3 || v.some(function (n) { return !isFinite(n); })) {
        throw new Error('basis vectors must be 3 finite numbers');
      }
    });
    return basis;
  }

  /** v_three = v[0]*b0 + v[1]*b1 + v[2]*b2 */
  function applyBasis(basis, v) {
    var b = resolveBasis(basis);
    return [v[0] * b[0][0] + v[1] * b[1][0] + v[2] * b[2][0],
            v[0] * b[0][1] + v[1] * b[1][1] + v[2] * b[2][1],
            v[0] * b[0][2] + v[1] * b[1][2] + v[2] * b[2][2]];
  }

  /** det of the matrix whose COLUMNS are the three basis images. */
  function basisDeterminant(basis) {
    var b = resolveBasis(basis);
    var a = b[0], c = b[1], d = b[2];
    return a[0] * (c[1] * d[2] - c[2] * d[1])
         - c[0] * (a[1] * d[2] - a[2] * d[1])
         + d[0] * (a[1] * c[2] - a[2] * c[1]);
  }

  function isProperRotation(basis, tol) {
    var det = basisDeterminant(basis);
    var t = tol === undefined ? 1e-9 : tol;
    if (Math.abs(Math.abs(det) - 1) > t) return false;
    if (det < 0) return false;
    var b = resolveBasis(basis);
    for (var i = 0; i < 3; i++) {
      for (var j = 0; j < 3; j++) {
        var dot = b[i][0] * b[j][0] + b[i][1] * b[j][1] + b[i][2] * b[j][2];
        var expect = i === j ? 1 : 0;
        if (Math.abs(dot - expect) > 1e-9) return false;
      }
    }
    return true;
  }

  function mechToThree(position, opts) {
    opts = opts || {};
    var s = unitScale(opts.from || 'm', opts.to || 'm');
    var scaled = [position[0] * s, position[1] * s, position[2] * s];
    return applyBasis(opts.basis, scaled);
  }

  function normalizeAxis(axis) {
    var n = Math.sqrt(axis[0] * axis[0] + axis[1] * axis[1] + axis[2] * axis[2]);
    if (!isFinite(n) || n < 1e-15) throw new Error('zero-length rotation axis');
    return [axis[0] / n, axis[1] / n, axis[2] / n];
  }

  /** axis must be a unit vector; returns [x,y,z,w]. */
  function axisAngleToQuaternion(axis, angle) {
    var a = normalizeAxis(axis);
    var s = Math.sin(angle / 2);
    return [a[0] * s, a[1] * s, a[2] * s, Math.cos(angle / 2)];
  }

  function eulerToQuaternion(x, y, z, order) {
    order = order || 'XYZ';
    var c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2);
    var s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
    if (order === 'XYZ') {
      return [s1 * c2 * c3 + c1 * s2 * s3,
              c1 * s2 * c3 - s1 * c2 * s3,
              c1 * c2 * s3 + s1 * s2 * c3,
              c1 * c2 * c3 - s1 * s2 * s3];
    }
    if (order === 'ZYX') {
      return [s1 * c2 * c3 - c1 * c2 * s3,
              c1 * s2 * c3 + s1 * c2 * s3,
              c1 * c2 * s3 - s1 * s2 * c3,
              c1 * c2 * c3 + s1 * s2 * s3];
    }
    throw new Error('unsupported Euler order: ' + order);
  }

  function quatNorm(q) {
    return Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
  }

  /** Normalize; returns null when the quaternion cannot represent a rotation. */
  function normalizeQuaternion(q) {
    if (!Array.isArray(q) || q.length !== 4) return null;
    if (q.some(function (v) { return typeof v !== 'number' || !isFinite(v); })) return null;
    var n = quatNorm(q);
    if (n < 1e-8) return null;
    return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
  }

  function quatMultiply(a, b) {
    return [
      a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
    ];
  }

  function rotateVectorByQuaternion(v, q) {
    var t = [2 * (q[1] * v[2] - q[2] * v[1]),
             2 * (q[2] * v[0] - q[0] * v[2]),
             2 * (q[0] * v[1] - q[1] * v[0])];
    return [v[0] + q[3] * t[0] + q[1] * t[2] - q[2] * t[1],
            v[1] + q[3] * t[1] + q[2] * t[0] - q[0] * t[2],
            v[2] + q[3] * t[2] + q[0] * t[1] - q[1] * t[0]];
  }

  function localToWorld(local, position, quaternion, scale) {
    scale = scale || [1, 1, 1];
    var r = rotateVectorByQuaternion(local, quaternion);
    return [position[0] + r[0] * scale[0],
            position[1] + r[1] * scale[1],
            position[2] + r[2] * scale[2]];
  }

  function composeMatrix4(position, quaternion, scale) {
    scale = scale || [1, 1, 1];
    var x = quaternion[0], y = quaternion[1], z = quaternion[2], w = quaternion[3];
    var x2 = x + x, y2 = y + y, z2 = z + z;
    var xx = x * x2, xy = x * y2, xz = x * z2;
    var yy = y * y2, yz = y * z2, zz = z * z2;
    var wx = w * x2, wy = w * y2, wz = w * z2;
    var sx = scale[0], sy = scale[1], sz = scale[2];
    return [
      (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
      (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
      (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
      position[0], position[1], position[2], 1
    ];
  }

  /**
   * Unified part pose -> absolute Object3D TRS.
   * Accepts:
   *   part.position_m + part.rotation_axis + part.angle_rad     (preferred, v2)
   *   part.position_m + part.rotation_rad [x,y,z]               (Euler Z-only fallback,
   *                                                              identical to stage 11)
   * NO parent rotation is applied: driven parts are children of an unrotated root.
   */
  function partToTRS(part, opts) {
    opts = opts || {};
    var basis = opts.basis;
    var position = mechToThree(part.position_m, {
      from: opts.from || 'm', to: opts.to || 'm', basis: basis
    });
    var quaternion;
    if (Array.isArray(part.rotation_axis) && typeof part.angle_rad === 'number') {
      var axisThree = applyBasis(basis, normalizeAxis(part.rotation_axis));
      quaternion = axisAngleToQuaternion(axisThree, part.angle_rad);
    } else if (Array.isArray(part.rotation_rad)) {
      var r = part.rotation_rad;
      quaternion = eulerToQuaternion(r[0], r[1], r[2], opts.order || 'XYZ');
    } else {
      quaternion = [0, 0, 0, 1];
    }
    var scale = Array.isArray(part.scale_m) ? part.scale_m.slice(0, 3) : [1, 1, 1];
    return { position: position, quaternion: quaternion, scale: scale, role: part.role };
  }

  function matrixDelta(a, b) {
    var maxAbs = 0, sum = 0;
    for (var i = 0; i < 16; i++) {
      var d = Math.abs(a[i] - b[i]);
      if (d > maxAbs) maxAbs = d;
      sum += d * d;
    }
    return { max_abs: maxAbs, frobenius: Math.sqrt(sum) };
  }

  return {
    UNIT_TO_METRE: UNIT_TO_METRE,
    BASIS: BASIS,
    unitScale: unitScale,
    resolveBasis: resolveBasis,
    applyBasis: applyBasis,
    basisDeterminant: basisDeterminant,
    isProperRotation: isProperRotation,
    mechToThree: mechToThree,
    normalizeAxis: normalizeAxis,
    axisAngleToQuaternion: axisAngleToQuaternion,
    eulerToQuaternion: eulerToQuaternion,
    normalizeQuaternion: normalizeQuaternion,
    quatNorm: quatNorm,
    quatMultiply: quatMultiply,
    rotateVectorByQuaternion: rotateVectorByQuaternion,
    localToWorld: localToWorld,
    composeMatrix4: composeMatrix4,
    partToTRS: partToTRS,
    matrixDelta: matrixDelta
  };
});
