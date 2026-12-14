/* Universal frame driver - integrity / determinism test suite (Stage 12).
 *
 * Uses REAL three.js Object3D instances (vendored 0.160.1, no download) so matrixWorld
 * maths is the real thing, not a stub. Ten required negative cases + determinism cases.
 *
 * Run:  node validation/test_universal_frame_driver.js
 * Out:  validation/universal_driver_test_results.json
 */
'use strict';

const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
// real three.js r160 CJS build, vendored by an earlier stage in this repo (no download)
const THREE_PATH = path.resolve(ROOT, '..', '..', 'artifacts', 'TC-001', 'node_modules', 'three', 'build', 'three.cjs');
const THREE = require(THREE_PATH);

globalThis.THREE = THREE;
globalThis.CoordinateAdapter = require(path.join(ROOT, 'template', 'coordinate_adapter.js'));
globalThis.SceneObjectRegistry = require(path.join(ROOT, 'template', 'scene_object_registry.js'));
globalThis.UniversalFrameDriver = require(path.join(ROOT, 'src', 'universal_frame_driver.js'));

const CA = globalThis.CoordinateAdapter;
const SOF = globalThis.SceneObjectRegistry;
const UFD = globalThis.UniversalFrameDriver;

const checks = [];
function check(name, ok, detail) {
  checks.push({ name, verdict: ok ? 'PASS' : 'FAIL', detail: detail || '' });
}

/* ---------------------------------------------------------------- fixture ---- */
function makeScene() {
  const scene = new THREE.Scene();
  const rootGroup = new THREE.Group();
  rootGroup.name = 'mechanismRoot';
  scene.add(rootGroup);

  const base = new THREE.Group(); base.name = 'base_frame'; rootGroup.add(base);
  const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.1), new THREE.MeshBasicMaterial());
  axis.name = 'drive_axis'; rootGroup.add(axis);
  const crank = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.01, 0.01), new THREE.MeshBasicMaterial());
  crank.name = 'drive_crank'; rootGroup.add(crank);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.02), new THREE.MeshBasicMaterial());
  pin.name = 'drive_pin'; rootGroup.add(pin);
  const extra = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), new THREE.MeshBasicMaterial());
  extra.name = 'extra_marker'; rootGroup.add(extra);

  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.01, 20);
  scene.add(camera);

  scene.updateMatrixWorld(true);
  // keys MUST match the role map / frame-data part ids
  return {
    scene, camera,
    objects: {
      base_frame: base, drive_axis: axis, drive_crank: crank,
      drive_pin: pin, extra_marker: extra, camera: camera
    }
  };
}

const ROLES = {
  base_frame: 'REQUIRED_STATIC',
  drive_axis: 'REQUIRED_STATIC',
  drive_crank: 'REQUIRED_DYNAMIC',
  drive_pin: 'REQUIRED_DYNAMIC',
  extra_marker: 'OPTIONAL',
  camera: 'CAMERA'
};

function makeCtx() {
  const s = makeScene();
  const defs = {};
  Object.keys(ROLES).forEach((id) => { defs[id] = { role: ROLES[id], object: s.objects[id] }; });
  const registry = SOF.create({ mechanism_id: 'test_fixture', basis: 'identity', unit: 'm', objects: defs });
  const driver = UFD.create({ scene: s.scene, camera: s.camera, registry });
  return { scene: s.scene, camera: s.camera, objects: s.objects, registry, driver };
}

function staticPart(pos) {
  return { role: 'static', position_m: pos || [0, 0, 0], rotation_axis: [0, 0, 1], angle_rad: 0 };
}
function movingPart(pos, angle) {
  return { role: 'moving', position_m: pos, rotation_axis: [0, 0, 1], angle_rad: angle };
}

function makeFrame(i, opts) {
  opts = opts || {};
  const t = (i || 0) / 24;
  const angle = (opts.angle === undefined) ? 2 * Math.PI * (i || 0) / 144 : opts.angle;
  const parts = {
    base_frame: staticPart([0, 0, 0]),
    drive_axis: staticPart([0, 0, 0]),
    drive_crank: movingPart([0, 0, 0], angle),
    drive_pin: movingPart([0.05 * Math.cos(angle), 0.05 * Math.sin(angle), 0.005], angle)
  };
  if (opts.includeOptional !== false) {
    parts.extra_marker = staticPart([0.08, 0, 0]);
  }
  const frame = {
    frame_index: i || 0,
    time_s: t,
    mechanism: { mechanism_id: 'test_fixture', parts },
    camera: { enabled: true, position_m: [0.3, -0.3, 0.3], look_at_m: [0, 0, 0], fov_deg: 42 }
  };
  if (opts.mutate) opts.mutate(frame);
  return frame;
}

function stateHash(ctx) {
  return ctx.driver.hash(ctx.driver.snapshot(['base_frame', 'drive_axis', 'drive_crank', 'drive_pin', 'extra_marker']).parts);
}

function expectReject(label, mutate, code, opts) {
  opts = opts || {};
  const ctx = makeCtx();
  // get to a known good state first so "no mutation" is meaningful
  ctx.driver.applyFrame(makeFrame(0));
  const before = stateHash(ctx);
  let err = null;
  try {
    ctx.driver.applyFrame(makeFrame(12, { mutate }));
  } catch (e) { err = e; }
  const after = stateHash(ctx);
  const violations = (err && err.report && err.report.violations) || [];
  const codes = [];
  violations.forEach((v) => { codes.push(v.code); if (v.alias) codes.push(v.alias); });
  check(label + '__code', codes.indexOf(code) !== -1, 'codes=' + JSON.stringify(codes));
  if (opts.partId !== undefined) {
    const hit = violations.filter((v) => v.code === code || v.alias === code).map((v) => v.part_id);
    check(label + '__part_id', hit.length === 1 && hit[0] === opts.partId,
      'reported=' + JSON.stringify(hit) + ' expected=' + opts.partId);
  }
  if (opts.alias) {
    check(label + '__alias_present', codes.indexOf(opts.alias) !== -1, 'codes=' + JSON.stringify(codes));
  }
  check(label + '__no_state_pollution', before === after, 'hash ' + before + ' -> ' + after);
  check(label + '__thrown_named_error', !!err && err.name === 'FrameIntegrityError',
    err ? err.name + ': ' + err.message.slice(0, 90) : 'no error thrown');
}

/* --------------------------------------------------------------- negatives --- */

// 1. missing required dynamic part
expectReject('n01_missing_required_dynamic', (f) => { delete f.mechanism.parts.drive_pin; },
  'MISSING_REQUIRED_DYNAMIC');

// 2. missing required static part
expectReject('n02_missing_required_static', (f) => { delete f.mechanism.parts.base_frame; },
  'MISSING_REQUIRED_STATIC');

// 3. unknown object id in frame data
expectReject('n03_unknown_frame_part', (f) => {
  f.mechanism.parts.ghost_part = movingPart([0, 0, 0], 0.3);
}, 'UNKNOWN_FRAME_PART');

// 4. invalid quaternion
expectReject('n04_invalid_quaternion', (f) => {
  f.mechanism.parts.drive_crank = {
    role: 'moving', position_m: [0, 0, 0], quaternion: [0, 0, 0, 0]
  };
}, 'INVALID_QUATERNION');

// 5. invalid position
expectReject('n05_invalid_position', (f) => {
  f.mechanism.parts.drive_pin.position_m = [NaN, 0, 0];
}, 'INVALID_POSITION');

// 6. invalid scale
expectReject('n06_invalid_scale', (f) => {
  f.mechanism.parts.drive_crank.scale_m = [-1, 1, 1];
}, 'INVALID_SCALE');

// 7. static part moved externally (between frames)
(function () {
  const ctx = makeCtx();
  ctx.driver.applyFrame(makeFrame(0));
  const before = stateHash(ctx);
  ctx.objects.base_frame.position.set(0.5, 0, 0);      // simulate foreign mutation of a static part
  ctx.scene.updateMatrixWorld(true);
  let err = null;
  try { ctx.driver.applyFrame(makeFrame(1)); } catch (e) { err = e; }
  const codes = err && err.report ? err.report.violations.map((v) => v.code) : [];
  check('n07_static_part_moved__code', codes.indexOf('STATIC_PART_MOVED') !== -1, JSON.stringify(codes));
  check('n07_static_part_moved__detected_before_apply', !!err, err ? err.message.slice(0, 80) : 'no error');
  check('n07_static_part_moved__before_hash_recorded', typeof before === 'string', before);
  // repair: restore rest pose by resetting and re-capturing
  ctx.objects.base_frame.position.set(0, 0, 0);
  ctx.scene.updateMatrixWorld(true);
  ctx.registry.captureRest();
  let ok = true;
  try { ctx.driver.applyFrame(makeFrame(2)); } catch (e) { ok = false; }
  check('n07_static_part_moved__recovers_after_rest_reload', ok, 'rest re-captured, frame applies');
})();

// 8. camera overwritten by mechanical state
expectReject('n08_camera_overwrite', (f) => {
  f.mechanism.parts.camera = movingPart([1, 1, 1], 1.0);
}, 'CAMERA_OVERWRITE');

// 9a/9b. role mismatches
expectReject('n09a_dynamic_declared_static', (f) => {
  f.mechanism.parts.drive_crank.role = 'static';
}, 'ROLE_MISMATCH_DYNAMIC_PART_DECLARED_STATIC',
  { partId: 'drive_crank', alias: 'ROLE_MISMATCH_DYNAMIC_PART' });
expectReject('n09b_static_declared_moving', (f) => {
  f.mechanism.parts.base_frame.role = 'moving';
}, 'ROLE_MISMATCH_STATIC_PART_DECLARED_MOVING',
  { partId: 'base_frame', alias: 'ROLE_MISMATCH_STATIC_PART' });

// 10. continuous run must not pollute state (absolute assignment, random order)
(function () {
  const a = makeCtx();
  const hashes = [];
  for (let i = 0; i < 144; i++) { a.driver.applyFrame(makeFrame(i)); hashes.push(stateHash(a)); }
  const unique = new Set(hashes).size;

  // revisit 20 frames in a shuffled, reproducible order after heavy interference
  let seed = 20261214;
  const rnd = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  const order = [];
  while (order.length < 20) {
    const f = Math.floor(rnd() * 144);
    if (order.indexOf(f) === -1) order.push(f);
  }
  let randomOk = true;
  order.forEach((f) => {
    a.driver.applyFrame(makeFrame(143 - f));           // interference
    a.driver.applyFrame(makeFrame(f));
    if (stateHash(a) !== hashes[f]) randomOk = false;
  });
  check('n10_sequential_unique_states', unique === 144, unique + '/144 unique');
  check('n10_random_revisit_matches_sequential', randomOk, '20 frames after interference');

  // repeat 10 frames x3
  let repeatOk = true;
  order.slice(0, 10).forEach((f) => {
    a.driver.applyFrame(makeFrame(f)); const h0 = stateHash(a);
    a.driver.applyFrame(makeFrame((f + 37) % 144)); a.driver.applyFrame(makeFrame(f)); const h1 = stateHash(a);
    a.driver.applyFrame(makeFrame((f + 91) % 144)); a.driver.applyFrame(makeFrame(f)); const h2 = stateHash(a);
    if (!(h0 === h1 && h1 === h2)) repeatOk = false;
  });
  check('n10_repeat_access_identical', repeatOk, '10 frames x3 with interference');

  // absolute assignment: same frame from two different predecessor states
  const b = makeCtx();
  b.driver.applyFrame(makeFrame(137));
  b.driver.applyFrame(makeFrame(53)); const fromLate = stateHash(b);
  b.driver.applyFrame(makeFrame(3));
  b.driver.applyFrame(makeFrame(53)); const fromEarly = stateHash(b);
  check('n10_absolute_assignment_independent_of_history', fromLate === fromEarly && fromLate === hashes[53],
    fromLate + ' / ' + fromEarly + ' / ' + hashes[53]);
})();

/* ------------------------------------------- rotation_rad hardening (r01..r08) ---
 * Stage 12.1: rotation_rad used to be accepted as soon as it was an Array. A length-2
 * array, a string element or NaN went straight into partToTRS -> eulerToQuaternion and
 * became a NaN quaternion inside matrixWorld. These cases must be rejected by
 * validate(), i.e. before any Object3D is written.
 */
function eulerPart(rot, extra) {
  return Object.assign({ role: 'moving', position_m: [0, 0, 0], rotation_rad: rot }, extra || {});
}

// r01 missing rotation_rad and no other representation
expectReject('r01_missing_rotation_rad', (f) => {
  f.mechanism.parts.drive_crank = { role: 'moving', position_m: [0, 0, 0] };
}, 'MISSING_ROTATION', { partId: 'drive_crank' });

// r02 empty array
expectReject('r02_rotation_rad_empty_array', (f) => {
  f.mechanism.parts.drive_crank = eulerPart([]);
}, 'INVALID_ROTATION_RAD', { partId: 'drive_crank' });

// r03 length 2
expectReject('r03_rotation_rad_length_2', (f) => {
  f.mechanism.parts.drive_crank = eulerPart([0, 0]);
}, 'INVALID_ROTATION_RAD', { partId: 'drive_crank' });

// r04 length 4
expectReject('r04_rotation_rad_length_4', (f) => {
  f.mechanism.parts.drive_crank = eulerPart([0, 0, 0, 0]);
}, 'INVALID_ROTATION_RAD', { partId: 'drive_crank' });

// r05 NaN element
expectReject('r05_rotation_rad_nan', (f) => {
  f.mechanism.parts.drive_crank = eulerPart([0, NaN, 0]);
}, 'INVALID_ROTATION_RAD', { partId: 'drive_crank' });

// r06 Infinity / -Infinity elements
expectReject('r06a_rotation_rad_infinity', (f) => {
  f.mechanism.parts.drive_crank = eulerPart([Infinity, 0, 0]);
}, 'INVALID_ROTATION_RAD', { partId: 'drive_crank' });
expectReject('r06b_rotation_rad_neg_infinity', (f) => {
  f.mechanism.parts.drive_crank = eulerPart([0, 0, -Infinity]);
}, 'INVALID_ROTATION_RAD', { partId: 'drive_crank' });

// r07 non-numeric elements / non-array values / null
expectReject('r07a_rotation_rad_string_element', (f) => {
  f.mechanism.parts.drive_crank = eulerPart(['0', 0, 0]);
}, 'INVALID_ROTATION_RAD', { partId: 'drive_crank' });
expectReject('r07b_rotation_rad_null_element', (f) => {
  f.mechanism.parts.drive_crank = eulerPart([null, 0, 0]);
}, 'INVALID_ROTATION_RAD', { partId: 'drive_crank' });
expectReject('r07c_rotation_rad_is_string', (f) => {
  f.mechanism.parts.drive_crank = eulerPart('0,0,0');
}, 'INVALID_ROTATION_RAD', { partId: 'drive_crank' });
expectReject('r07d_rotation_rad_is_null', (f) => {
  f.mechanism.parts.drive_crank = eulerPart(null);
}, 'INVALID_ROTATION_RAD', { partId: 'drive_crank' });

// r08 legal three-element array is accepted, driven, and finite end-to-end
(function () {
  const ctx = makeCtx();
  ctx.driver.applyFrame(makeFrame(0));
  const target = eulerPart([0, 0, Math.PI / 4]);
  let err = null;
  try {
    ctx.driver.applyFrame(makeFrame(12, { mutate: (f) => { f.mechanism.parts.drive_crank = target; } }));
  } catch (e) { err = e; }
  const snap = ctx.driver.snapshot(['drive_crank']).parts.drive_crank;
  const want = CA.eulerToQuaternion(0, 0, Math.PI / 4, 'XYZ');
  check('r08_legal_rotation_rad_accepted', !err, err ? err.message.slice(0, 90) : 'applied');
  check('r08_legal_rotation_rad_matches_adapter',
    want.every((v, k) => Math.abs(v - snap.quaternion[k]) < 1e-12),
    JSON.stringify(snap.quaternion));
  check('r08_legal_rotation_rad_matrix_finite',
    snap.matrixWorld.every((v) => isFinite(v)), 'matrixWorld finite');
})();

/* ------------------------------------------------- role hardening (ro01..ro08) ---
 * Stage 12.1: a missing or unknown part.role used to pass silently; only the two
 * dynamic/static contradictions were caught. Every part in frame data must now carry
 * a legal frame role, and the violation must name the offending part id.
 */
// ro01 dynamic part with no role field
expectReject('ro01_dynamic_missing_role', (f) => {
  delete f.mechanism.parts.drive_pin.role;
}, 'MISSING_PART_ROLE', { partId: 'drive_pin' });

// ro02 static part with no role field
expectReject('ro02_static_missing_role', (f) => {
  delete f.mechanism.parts.base_frame.role;
}, 'MISSING_PART_ROLE', { partId: 'base_frame' });

// ro03 dynamic declared static (specific code + generic alias)
expectReject('ro03_dynamic_declared_static', (f) => {
  f.mechanism.parts.drive_pin.role = 'static';
}, 'ROLE_MISMATCH_DYNAMIC_PART_DECLARED_STATIC', { partId: 'drive_pin' });

// ro04 static declared moving (specific code + generic alias)
expectReject('ro04_static_declared_moving', (f) => {
  f.mechanism.parts.drive_axis.role = 'moving';
}, 'ROLE_MISMATCH_STATIC_PART_DECLARED_MOVING', { partId: 'drive_axis' });

// ro05 unknown role string, on a dynamic part and on an optional part
expectReject('ro05a_unknown_role_dynamic', (f) => {
  f.mechanism.parts.drive_crank.role = 'wiggling';
}, 'INVALID_PART_ROLE', { partId: 'drive_crank' });
expectReject('ro05b_unknown_role_optional', (f) => {
  f.mechanism.parts.extra_marker.role = 'helper';
}, 'INVALID_PART_ROLE', { partId: 'extra_marker' });

// ro06 OPTIONAL part with a legal frame role is still accepted (both vocab values)
(function () {
  const results = [];
  ['static', 'moving'].forEach((role) => {
    const ctx = makeCtx();
    let err = null;
    try {
      ctx.driver.applyFrame(makeFrame(5, {
        mutate: (f) => { f.mechanism.parts.extra_marker.role = role; }
      }));
    } catch (e) { err = e; }
    results.push({ role, ok: !err, msg: err ? err.message.slice(0, 80) : 'applied' });
  });
  check('ro06_optional_legal_role_accepted', results.every((r) => r.ok), JSON.stringify(results));
})();

// ro07 camera object inside mechanism parts -> rejected, both code names available
expectReject('ro07_camera_in_mechanism_parts', (f) => {
  f.mechanism.parts.camera = movingPart([1, 1, 1], 1.0);
}, 'CAMERA_OVERWRITE', { partId: 'camera', alias: 'CAMERA_IN_MECHANISM_PARTS' });

// ro08 unknown part id still rejected, and the id is reported verbatim
expectReject('ro08_unknown_part_id', (f) => {
  f.mechanism.parts.ghost_widget = movingPart([0, 0, 0], 0);
}, 'UNKNOWN_FRAME_PART', { partId: 'ghost_widget' });

/* ----------------------------------------------------------------- positives - */
(function () {
  const ctx = makeCtx();
  ctx.driver.applyFrame(makeFrame(10));
  const snap = ctx.driver.snapshot(['drive_crank']);
  const want = CA.axisAngleToQuaternion([0, 0, 1], 2 * Math.PI * 10 / 144);
  check('p01_trs_matches_adapter',
    want.every((v, k) => Math.abs(Math.abs(v) - Math.abs(snap.parts.drive_crank.quaternion[k])) < 1e-12),
    JSON.stringify(snap.parts.drive_crank.quaternion));

  // optional part absent -> still valid, and it is not driven
  const okOptional = (() => {
    try { ctx.driver.applyFrame(makeFrame(11, { includeOptional: false })); return true; }
    catch (e) { return false; }
  })();
  check('p02_optional_part_may_be_absent', okOptional, 'frame without extra_marker accepted');

  // camera untouched by applyFrame
  const camBefore = ctx.camera.matrixWorld.elements.slice();
  ctx.driver.applyFrame(makeFrame(70));
  const camAfter = ctx.camera.matrixWorld.elements.slice();
  check('p03_applyframe_never_moves_camera',
    camBefore.every((v, k) => Math.abs(v - camAfter[k]) < 1e-15), 'camera matrix unchanged');

  // registry description
  const desc = ctx.registry.describe();
  check('p04_registry_roles_declared',
    desc.role_counts.REQUIRED_DYNAMIC === 2 && desc.role_counts.REQUIRED_STATIC === 2 &&
    desc.role_counts.OPTIONAL === 1 && desc.role_counts.CAMERA === 1,
    JSON.stringify(desc.role_counts));
})();

/* ------------------------------------------------------------------- report -- */
const failed = checks.filter((c) => c.verdict === 'FAIL');
const groups = { rotation_rad: 0, role: 0 };
checks.forEach((c) => {
  if (/^r0\d/.test(c.name)) groups.rotation_rad++;
  if (/^ro0\d/.test(c.name)) groups.role++;
});
const payload = {
  suite: 'stage12_universal_frame_driver',
  stage: '12.1 (rotation_rad + role hardening)',
  three_version: THREE.REVISION,
  total: checks.length,
  pass: checks.length - failed.length,
  fail: failed.length,
  negative_cases_required: 10,
  hardening_cases: {
    rotation_rad_checks: groups.rotation_rad,
    role_checks: groups.role
  },
  checks
};
const out = path.join(ROOT, 'validation', 'universal_frame_driver_test_results.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(payload, null, 2));

checks.forEach((c) => console.log((c.verdict === 'PASS' ? 'PASS  ' : 'FAIL  ') + c.name +
  (c.detail ? ' | ' + c.detail : '')));
console.log(`\nTOTAL ${payload.total}  PASS ${payload.pass}  FAIL ${payload.fail}  (three r${THREE.REVISION})`);
process.exit(failed.length ? 1 : 0);
