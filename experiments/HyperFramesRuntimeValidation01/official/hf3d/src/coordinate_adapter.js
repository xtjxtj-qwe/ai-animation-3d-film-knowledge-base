/* Coordinate / transform adapter (Stage 11).
 *
 * Contract
 *   Mechanical (Python stage 10): right-handed, mechanism plane XY, rotation axis Z, metres.
 *   Three.js scene:               right-handed, mechanism plane XY, rotation axis Z, scene units.
 *   Therefore axis mapping is identity; only a unit scale is applied. This is an explicit,
 *   testable decision - not an accident of Three.js default Y-up. Camera.up is set to +Z.
 *
 *   Density: this module contains NO kinematics. It only converts frame_state numbers into
 *   Object3D TRS / matrix values, and provides pure math used by the automated tests.
 *
 *   Loads as UMD: browser -> window.CoordinateAdapter, Node -> module.exports.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CoordinateAdapter = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var UNIT_TO_METRE = { m: 1, mm: 1e-3, cm: 1e-2, um: 1e-6 };

  function unitScale(from, to) {
    from = from || 'm';
    to = to || 'm';
    if (!(from in UNIT_TO_METRE) || !(to in UNIT_TO_METRE)) {
      throw new Error('unsupported unit: ' + from + ' -> ' + to);
    }
    return UNIT_TO_METRE[from] / UNIT_TO_METRE[to];
  }

  /** Mechanical position -> Three.js scene position. Axes are identity by design. */
  function mechToThree(position, opts) {
    opts = opts || {};
    var s = unitScale(opts.from || 'm', opts.to || 'm');
    return [position[0] * s, position[1] * s, position[2] * s];
  }

  /** Euler (radians) -> quaternion [x,y,z,w]. Supports XYZ (default) and ZYX. */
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

  /** Rotation of `angle` around arbitrary unit-or-not axis. Returns [x,y,z,w]. */
  function axisAngleToQuaternion(axis, angle) {
    var n = Math.sqrt(axis[0] * axis[0] + axis[1] * axis[1] + axis[2] * axis[2]);
    if (n < 1e-15) throw new Error('zero-length rotation axis');
    var s = Math.sin(angle / 2) / n;
    return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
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

  /** Local point -> parent/world point: p' = t + scale * (q * p * q^-1). */
  function localToWorld(local, position, quaternion, scale) {
    scale = scale || [1, 1, 1];
    var r = rotateVectorByQuaternion(local, quaternion);
    return [position[0] + r[0] * scale[0],
            position[1] + r[1] * scale[1],
            position[2] + r[2] * scale[2]];
  }

  /** Column-major 4x4 (Three.js Matrix4.elements order) from TRS. */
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
   * Convert one stage-10 frame_state part into an absolute Object3D TRS.
   * NO parent rotation is applied here: every driven part is a direct child of an
   * unrotated mechanism root, so a child can never receive the crank angle twice.
   * The pin position is already Cartesian in the frame_state and is used verbatim.
   */
  function partToTRS(part, opts) {
    opts = opts || {};
    var from = opts.from || 'm', to = opts.to || 'm';
    return {
      position: mechToThree(part.position_m, { from: from, to: to }),
      quaternion: eulerToQuaternion(part.rotation_rad[0], part.rotation_rad[1],
                                    part.rotation_rad[2], opts.order || 'XYZ'),
      scale: [1, 1, 1],
      role: part.role
    };
  }

  /** Difference report between two column-major matrices. */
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
    unitScale: unitScale,
    mechToThree: mechToThree,
    eulerToQuaternion: eulerToQuaternion,
    axisAngleToQuaternion: axisAngleToQuaternion,
    quatMultiply: quatMultiply,
    rotateVectorByQuaternion: rotateVectorByQuaternion,
    localToWorld: localToWorld,
    composeMatrix4: composeMatrix4,
    partToTRS: partToTRS,
    matrixDelta: matrixDelta
  };
});
