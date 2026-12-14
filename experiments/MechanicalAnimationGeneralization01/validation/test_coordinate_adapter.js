/* Coordinate adapter test suite (Stage 12).
 *
 * Verifies the generalizations added over Stage 11: proper-rotation basis matrices,
 * mechanism-plane mapping, axis-angle mapping, unit conversion, and backward
 * equivalence with the Stage 11 identity/Euler path for the Geneva mechanism.
 *
 * Run:  node validation/test_coordinate_adapter.js
 * Out:  validation/coordinate_adapter_test_results.json
 */
'use strict';

const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const CA = require(path.join(ROOT, 'template', 'coordinate_adapter.js'));

const checks = [];
function check(name, ok, detail) {
  checks.push({ name, verdict: ok ? 'PASS' : 'FAIL', detail: detail || '' });
}
const close = (a, b, t) => a.every((v, i) => Math.abs(v - b[i]) < (t === undefined ? 1e-12 : t));

/* 1-3. basis validity */
check('basis_identity_is_proper_rotation',
  CA.isProperRotation(CA.BASIS.identity) && Math.abs(CA.basisDeterminant(CA.BASIS.identity) - 1) < 1e-15,
  'det=' + CA.basisDeterminant(CA.BASIS.identity));

check('basis_geneva_is_proper_rotation',
  CA.isProperRotation(CA.BASIS.mech_xy_axis_z),
  'det=' + CA.basisDeterminant(CA.BASIS.mech_xy_axis_z));

check('basis_slider_crank_is_proper_rotation',
  CA.isProperRotation(CA.BASIS.mech_xz_axis_neg_y) &&
  Math.abs(CA.basisDeterminant(CA.BASIS.mech_xz_axis_neg_y) - 1) < 1e-15,
  'det=' + CA.basisDeterminant(CA.BASIS.mech_xz_axis_neg_y) + ' (a mirror would be -1)');

/* naive axis swap must be rejected as a reflection */
check('basis_reflection_rejected',
  !CA.isProperRotation([[1, 0, 0], [0, 0, 1], [0, 1, 0]]),
  'det=' + CA.basisDeterminant([[1, 0, 0], [0, 0, 1], [0, 1, 0]]));

/* 4. slider-crank plane mapping */
const sk = CA.BASIS.mech_xz_axis_neg_y;
check('slider_plane_maps_x_unchanged', close(CA.applyBasis(sk, [0.12, 0, 0]), [0.12, 0, 0]));
check('slider_plane_maps_inplane_z_to_minus_y', close(CA.applyBasis(sk, [0, 0, 0.043]), [0, -0.043, 0]));
check('slider_plane_maps_thickness_to_z', close(CA.applyBasis(sk, [0, 0.015, 0]), [0, 0, 0.015]));
check('slider_axis_neg_y_maps_to_neg_z', close(CA.applyBasis(sk, [0, -1, 0]), [0, 0, -1]));

/* 5. rotation direction consistency: rotating the crank body must move a point on the
 *    crank body to exactly the exported pin position. This is the check that catches a
 *    mirrored basis (the classic "rod goes the wrong way" bug). */
(function () {
  const r = 0.05, t = 0.03;
  let worst = 0;
  for (let deg = 0; deg < 360; deg += 15) {
    const th = deg * Math.PI / 180;
    const axisThree = CA.applyBasis(sk, CA.normalizeAxis([0, -1, 0]));
    const q = CA.axisAngleToQuaternion(axisThree, th);
    // a point rigidly attached to the crank, at radius r along local +X, thickness plane
    const local = CA.applyBasis(sk, [r, 0, 0]);              // in-plane radial arm in three
    const pivot = CA.applyBasis(sk, [0, t / 2, 0]);           // pivot carries only the thickness
    const rotated = CA.localToWorld(local, pivot, q);
    const mechPin = [r * Math.cos(th), t / 2, r * Math.sin(th)];
    const want = CA.applyBasis(sk, mechPin);
    worst = Math.max(worst, Math.max.apply(null, rotated.map((v, i) => Math.abs(v - want[i]))));
  }
  check('crank_rotation_reproduces_pin_position', worst < 1e-12, 'max deviation ' + worst.toExponential(3) + ' m');
})();

/* 6. backward equivalence with the Stage 11 identity + Euler path (Geneva) */
(function () {
  let worst = 0;
  const angles = [-4.71238898, -3.14159265, -1.57079633, -0.5, 0, 0.7, 1.57079633, 3.14159265];
  angles.forEach((th) => {
    const part = { role: 'moving', position_m: [0.22, 0, 0], rotation_axis: [0, 0, 1], angle_rad: th };
    const v2 = CA.partToTRS(part, { basis: 'mech_xy_axis_z', from: 'm', to: 'm' });
    const v1 = CA.partToTRS({ role: 'moving', position_m: [0.22, 0, 0], rotation_rad: [0, 0, th] },
                           { basis: 'identity', from: 'm', to: 'm' });
    worst = Math.max(worst,
      Math.max.apply(null, v2.position.map((v, i) => Math.abs(v - v1.position[i]))),
      Math.max.apply(null, v2.quaternion.map((v, i) => Math.abs(v - v1.quaternion[i]))));
  });
  check('geneva_v2_axis_angle_equals_stage11_euler', worst < 1e-15,
    'max deviation ' + worst.toExponential(3));
})();

/* 7. units */
check('unit_m_to_mm', CA.unitScale('m', 'mm') === 1000, '');
check('unit_mm_to_m', close(CA.mechToThree([100, 0, 0], { from: 'mm', to: 'm' }), [0.1, 0, 0]));
check('unit_unsupported_throws', (function () {
  try { CA.unitScale('inch', 'm'); return false; } catch (e) { return true; }
})(), 'inch rejected');

/* 8. invalid inputs */
check('zero_axis_rejected', (function () {
  try { CA.axisAngleToQuaternion([0, 0, 0], 1); return false; } catch (e) { return true; }
})());
check('zero_quaternion_rejected', CA.normalizeQuaternion([0, 0, 0, 0]) === null);
check('nan_quaternion_rejected', CA.normalizeQuaternion([NaN, 0, 0, 1]) === null);
check('quaternion_normalized', (function () {
  const q = CA.normalizeQuaternion([0, 0, 3, 4]);
  return q && Math.abs(CA.quatNorm(q) - 1) < 1e-15;
})());

/* 9. matrix composition matches localToWorld for a translated+rotated frame */
(function () {
  const pos = [0.1, -0.02, 0.33], q = CA.axisAngleToQuaternion([0, 0, 1], 0.7), s = [1, 1, 1];
  const m = CA.composeMatrix4(pos, q, s);
  const local = [0.04, 0.01, 0];
  const byMat = [
    m[0] * local[0] + m[4] * local[1] + m[8] * local[2] + m[12],
    m[1] * local[0] + m[5] * local[1] + m[9] * local[2] + m[13],
    m[2] * local[0] + m[6] * local[1] + m[10] * local[2] + m[14]
  ];
  const byFn = CA.localToWorld(local, pos, q, s);
  check('compose_matrix_matches_local_to_world', close(byMat, byFn, 1e-12),
    JSON.stringify(byMat.map((v) => +v.toFixed(12))));
})();

const failed = checks.filter((c) => c.verdict === 'FAIL');
const payload = {
  suite: 'stage12_coordinate_adapter',
  total: checks.length,
  pass: checks.length - failed.length,
  fail: failed.length,
  checks
};
fs.mkdirSync(path.join(ROOT, 'validation'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'validation', 'coordinate_adapter_test_results.json'),
                 JSON.stringify(payload, null, 2));
checks.forEach((c) => console.log((c.verdict === 'PASS' ? 'PASS  ' : 'FAIL  ') + c.name +
  (c.detail ? ' | ' + c.detail : '')));
console.log(`\nTOTAL ${payload.total}  PASS ${payload.pass}  FAIL ${payload.fail}`);
process.exit(failed.length ? 1 : 0);
