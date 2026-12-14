/* Coordinate adapter unit tests. Run: node validation/test_coordinate_adapter.js */
'use strict';

const CA = require('../src/coordinate_adapter.js');
const fs = require('fs');
const path = require('path');

const results = [];
function check(name, ok, detail) {
  results.push({ name, verdict: ok ? 'PASS' : 'FAIL', detail: detail || '' });
}
function close(a, b, tol) { return Math.abs(a - b) <= (tol === undefined ? 1e-9 : tol); }
function vclose(a, b, tol) { return a.every((v, i) => close(v, b[i], tol)); }

// 1. single-axis rotation about Z (mechanism rotation axis)
{
  const q = CA.eulerToQuaternion(0, 0, Math.PI / 2, 'XYZ');
  const p = CA.rotateVectorByQuaternion([1, 0, 0], q);
  check('single_axis_rotation_z', vclose(p, [0, 1, 0]), JSON.stringify(p));
}
// 2. arbitrary axis rotation: (1,1,0)/sqrt2 by pi maps X -> Y
{
  const q = CA.axisAngleToQuaternion([1, 1, 0], Math.PI);
  const p = CA.rotateVectorByQuaternion([1, 0, 0], q);
  check('arbitrary_axis_rotation', vclose(p, [0, 1, 0]), JSON.stringify(p));
}
// 3. local -> world (pure translation)
{
  const w = CA.localToWorld([0.1, 0.2, 0.3], [1, 2, 3], [0, 0, 0, 1], [1, 1, 1]);
  check('local_to_world_translation', vclose(w, [1.1, 2.2, 3.3]), JSON.stringify(w));
}
// 4. parent + child transforms: child local point must include parent rotation once
{
  const qParent = CA.eulerToQuaternion(0, 0, Math.PI / 2, 'XYZ');
  const parentPos = [0.22, 0, 0];
  const qChild = CA.eulerToQuaternion(0, 0, Math.PI / 2, 'XYZ');
  const childLocal = [0.05, 0, 0];
  const childInParent = CA.localToWorld(childLocal, [0, 0, 0], qChild, [1, 1, 1]);
  const world = CA.localToWorld(childInParent, parentPos, qParent, [1, 1, 1]);
  // child rotates local X->+Y; parent then rotates +Y->-X; plus parent offset 0.22
  check('parent_child_transform', vclose(world, [0.17, 0, 0], 1e-9), JSON.stringify(world));
}
// 5. unit conversion metre -> millimetre
{
  const s = CA.unitScale('m', 'mm');
  const p = CA.mechToThree([0.22, 0, 0.011], { from: 'm', to: 'mm' });
  check('unit_conversion_m_to_mm', close(s, 1000) && vclose(p, [220, 0, 11]),
        JSON.stringify({ scale: s, position: p }));
}
// 6. matrix round-trip: compose -> transform point must match quaternion rotation
{
  const q = CA.eulerToQuaternion(0, 0, 0.7, 'XYZ');
  const pos = [0.22, -0.01, 0.011];
  const m = CA.composeMatrix4(pos, q, [1, 1, 1]);
  const v = [0.03, 0, 0];
  const viaMatrix = [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12],
                     m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13],
                     m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]];
  const viaQuat = CA.localToWorld(v, pos, q, [1, 1, 1]);
  check('matrix_world_roundtrip', vclose(viaMatrix, viaQuat, 1e-12),
        JSON.stringify({ matrix: viaMatrix, quaternion: viaQuat }));
}
// 7. part TRS must not consume camera fields (isolation)
{
  const part = { role: 'moving', position_m: [0.01, 0.02, 0.03], rotation_rad: [0, 0, 1.2] };
  const trs = CA.partToTRS(part);
  const ok = trs.position.length === 3 && trs.quaternion.length === 4 &&
             !('camera' in trs) && close(trs.quaternion[3], Math.cos(0.6));
  check('camera_mechanism_isolation', ok, JSON.stringify(trs));
}
// 8. absolute TRS is independent of any prior call (history-free)
{
  const part = { role: 'moving', position_m: [0.1, 0.2, 0.3], rotation_rad: [0, 0, 2.0] };
  const a = CA.partToTRS(part);
  CA.partToTRS({ role: 'moving', position_m: [9, 9, 9], rotation_rad: [1, 1, 1] });
  const b = CA.partToTRS(part);
  check('absolute_trs_history_free', JSON.stringify(a) === JSON.stringify(b),
        JSON.stringify({ a, b }));
}
// 9. identity matrix sanity (matrixDelta)
{
  const i = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const d = CA.matrixDelta(i, CA.composeMatrix4([0, 0, 0], [0, 0, 0, 1], [1, 1, 1]));
  check('matrix_delta_identity', d.max_abs === 0 && d.frobenius === 0, JSON.stringify(d));
}
// 10. scale handling
{
  const m = CA.composeMatrix4([0, 0, 0], [0, 0, 0, 1], [2, 3, 4]);
  check('nonuniform_scale_columns', close(m[0], 2) && close(m[5], 3) && close(m[10], 4),
        JSON.stringify([m[0], m[5], m[10]]));
}

const pass = results.filter(r => r.verdict === 'PASS').length;
const fail = results.length - pass;
const report = { test: 'coordinate_adapter', total: results.length, pass, fail, results };
const out = path.join(__dirname, 'coordinate_adapter_results.json');
fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n', 'utf-8');
console.log(JSON.stringify({ total: results.length, pass, fail, out: path.basename(out) }));
if (fail) process.exit(1);
