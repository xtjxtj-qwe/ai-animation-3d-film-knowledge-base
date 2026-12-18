#!/usr/bin/env node
// FIX-03 auxiliary algorithm tests. Proves fitBodyCylinder derives geometry
// from points with SUB-MILLIMETRE centre precision, not from any target value.
// FIX-02: 28 analytic/ideal tests (kept verbatim below).
// FIX-03: added REAL polygonal-cylinder triangle-mesh tests whose normals are
// derived from mesh geometry (face cross products / averaged vertex normals),
// covering flat vs smooth shading, subdivision, rotation phase, non-uniform
// sampling, normal noise + position jitter, wrong normals + interference, and
// X/Y sub-millimetre centre offsets. All six true centres 48.00/48.10/48.20/
// 48.35/48.60/47.80 are covered. Synthetic geometry only; formal GLB untouched.
// FIX-04: narrow gate repair only. Row status, precision aggregation and the
// overall benchmark PASS are now derived by aux_fit_gate.mjs from every row;
// failed/unmeasured cases are never filtered out. Algorithms unchanged.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fitBodyCylinder } from './aux_cylinder_fit.mjs';
import { meshCylinder, pedestalNoise, wrongNormals, rng } from './mesh_cylinder_bench.mjs';
import {
  evaluateMeshRow, evaluateFitBenchmark, ALGORITHM_PRECISION_LIMIT_MM,
  EXPECTED_MESH_CASE_COUNT, EXPECTED_TOTAL_PASS_COUNT, REQUIRED_TRUE_CENTRES_MM,
} from './aux_fit_gate.mjs';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEST_JSON = path.join(TASK, 'evidence/aux_fit_tests.json');

let pass = 0, fail = 0;
const rows = [];
function check(id, cond, detail, row) {
  if (cond) { pass++; console.log('PASS ' + id + ' ' + (detail || '')); }
  else { fail++; console.log('FAIL ' + id + ' ' + (detail || '')); }
  if (row) rows.push(row);
}
function near(a, b, tol) { return a != null && Math.abs(a - b) <= tol; }

function cylinder(cx, cy, R, zMin, zMax, segs = 64, rings = 8) {
  const pts = [];
  for (let r = 0; r < rings; r++) {
    const z = zMin + (zMax - zMin) * r / (rings - 1);
    for (let s = 0; s < segs; s++) {
      const a = 2 * Math.PI * s / segs;
      const nx = Math.cos(a), ny = Math.sin(a);
      pts.push({ x: cx + R * nx, y: cy + R * ny, z, nx, ny, nz: 0 });
    }
  }
  return pts;
}
function noise(cx, cy) {
  const pts = [];
  for (let i = 0; i < 120; i++) {
    const x = -60 + 120 * (i % 20) / 19, y = (i % 3) * 4;
    pts.push({ x, y, z: -25 + (i % 7) * 8, nx: 0, ny: -1, nz: 0 });
  }
  for (let i = 0; i < 60; i++) {
    const y = cy + 10 + (i % 10), x = (i % 2 ? 1 : -1) * (20 + (i % 8));
    pts.push({ x, y, z: -20 + (i % 6) * 8, nx: (i % 2 ? 1 : -1), ny: 0, nz: 0 });
  }
  return pts;
}

// ===================== FIX-02 original 28 tests (kept) =====================
{
  const f = fitBodyCylinder(cylinder(0, 48, 35, -25, 25));
  check('T1.cx', near(f?.cx, 0, 0.02), 'cx=' + f?.cx);
  check('T1.cy', near(f?.cy, 48, 0.02), 'cy=' + f?.cy);
  check('T1.radius', near(f?.radius, 35, 0.5), 'R=' + f?.radius);
  check('T1.width', near(f?.width, 50, 0.5), 'w=' + f?.width);
}
{
  const f = fitBodyCylinder(cylinder(0, 53, 35, -25, 25));
  check('T2.cy-shift', near(f?.cy, 53, 0.02) && !near(f?.cy, 48, 0.5), 'cy=' + f?.cy);
}
{
  const f = fitBodyCylinder(cylinder(0, 48, 40, -25, 25));
  check('T3.radius-change', near(f?.radius, 40, 0.5) && !near(f?.radius, 35, 0.5), 'R=' + f?.radius);
}
{
  const f = fitBodyCylinder(cylinder(0, 48, 35, -31, 31));
  check('T4.width-change', near(f?.width, 62, 0.5) && !near(f?.width, 50, 0.5), 'w=' + f?.width);
}
{
  const f = fitBodyCylinder(cylinder(0, 48, 35, -25, 25).concat(noise(0, 48)));
  check('T5.cy', near(f?.cy, 48, 0.02), 'cy=' + f?.cy);
  check('T5.radius', near(f?.radius, 35, 0.5), 'R=' + f?.radius);
}
{
  const f = fitBodyCylinder(noise(0, 48));
  check('T6.degenerate-null', f === null, 'f=' + (f ? 'not-null' : 'null'));
}
for (const cy of [48.00, 48.10, 48.20, 48.35, 48.60, 47.80]) {
  const f = fitBodyCylinder(cylinder(0, cy, 35, -25, 25));
  check('S.cy=' + cy.toFixed(2), near(f?.cy, cy, 0.10), 'refined=' + f?.cy + ' err=' + (f ? (f.cy - cy).toFixed(4) : '-'));
}
for (const [x, y] of [[0.25, 48], [-0.35, 48], [0, 48.25]]) {
  const f = fitBodyCylinder(cylinder(x, y, 35, -25, 25));
  check('XY(' + x + ',' + y + ')', near(f?.cx, x, 0.10) && near(f?.cy, y, 0.10),
    'refined=(' + f?.cx + ',' + f?.cy + ')');
}
{
  const rnd = rng(1234);
  const pts = cylinder(0, 48.15, 35, -25, 25).map((p) => {
    const ang = Math.atan2(p.ny, p.nx) + rnd() * 0.009;
    return { ...p, nx: Math.cos(ang), ny: Math.sin(ang) };
  });
  const f = fitBodyCylinder(pts);
  check('N.noise-cy', near(f?.cy, 48.15, 0.10), 'cy=' + f?.cy);
  check('N.noise-radius', near(f?.radius, 35, 0.5), 'R=' + f?.radius);
}
{
  const pts = cylinder(0, 48, 35, -25, 25).concat(noise(0, 48));
  for (let k = 0; k < 8; k++) {
    const a = 2 * Math.PI * k / 8;
    pts.push({ x: 35 * Math.cos(a), y: 48 + 35 * Math.sin(a), z: 0, nx: -Math.cos(a), ny: -Math.sin(a), nz: 0 });
  }
  const f = fitBodyCylinder(pts);
  check('O.cy', near(f?.cy, 48, 0.10), 'cy=' + f?.cy);
  check('O.radius', near(f?.radius, 35, 0.5), 'R=' + f?.radius);
}
{
  const pts = cylinder(0, 30, 35, -25, 25, 48, 6).concat(cylinder(0, 70, 35, -25, 25, 48, 6));
  const f = fitBodyCylinder(pts);
  check('O.conflict-null-or-unstable', f === null || (f?.centre?.uncertainty_mm ?? 9) > 0.10,
    'f=' + (f ? 'cy=' + f.cy + ' u=' + f.centre?.uncertainty_mm : 'null'));
}
check('D.too-few', fitBodyCylinder(cylinder(0, 48, 35, 0, 1, 3, 1)) === null, 'low-count');
{
  const pts = [];
  for (let i = 0; i < 40; i++) pts.push({ x: i, y: 0, z: 0, nx: 0, ny: 1, nz: 0 });
  check('D.parallel', fitBodyCylinder(pts) === null, 'parallel-normals');
}
{
  const pts = [];
  for (let i = 0; i < 40; i++) pts.push({ x: i, y: i % 5, z: 0, nx: 0, ny: 0, nz: 1 });
  check('D.no-radial', fitBodyCylinder(pts) === null, 'axial-only');
}
{
  const pts = [];
  for (let i = 0; i < 30; i++) pts.push({ x: 1 + i * 0.001, y: 2 + i * 0.001, z: 0, nx: 0.707, ny: 0.707, nz: 0 });
  check('D.coincident', fitBodyCylinder(pts) === null, 'coincident');
}

// ============ FIX-03 real triangle-mesh normal tests (new) ============
// Record: id, true centre, measured centre, error, samples, status.
function meshCase(id, cxT, cyT, opts, extra = []) {
  const mc = meshCylinder(cxT, cyT, 35, -25, 25, opts);
  const pts = mc.points.concat(extra);
  const f = fitBodyCylinder(pts);
  const measuredFinite = !!f && Number.isFinite(f.cx) && Number.isFinite(f.cy);
  const err = measuredFinite ? Math.hypot(f.cx - cxT, f.cy - cyT) : null;
  // Prove normals/positions come from real mesh geometry:
  //  - flat: quad centroid radius = R*cos(pi/segs) < R (polygon inradius).
  //  - smooth: averaged face normals have radialDot < 1 somewhere.
  const geomDerived = opts.shading === 'flat'
    ? mc.meta.analyticDeviation > 0.001
    : mc.meta.analyticDeviation > 0.0001;
  const row = {
    id, true_x_mm: cxT, true_y_mm: cyT,
    measured_x_mm: measuredFinite ? f.cx : null,
    measured_y_mm: measuredFinite ? f.cy : null,
    error_mm: err,
    supporting_normals: f?.centre?.supporting_normals ?? null,
    ls_rms_mm: f?.centre?.ls_rms_mm ?? null,
    uncertainty_mm: f?.centre?.uncertainty_mm ?? null,
    shading: opts.shading, segs: opts.segs ?? 48, phase: opts.phase ?? 0,
    triangles: mc.meta.triangles, radialDotMin: mc.meta.radialDotMin,
    analytic_deviation: mc.meta.analyticDeviation,
    geometry_source_pass: geomDerived,
    status: 'FAIL',
  };
  // FIX-04: console assertion and JSON row status come from the same gate.
  const evaluated = evaluateMeshRow(row, ALGORITHM_PRECISION_LIMIT_MM);
  row.status = evaluated.status;
  check(id, evaluated.status === 'PASS',
    'true=(' + cxT + ',' + cyT + ') fit=' + (measuredFinite ? '(' + f.cx + ',' + f.cy + ')' : 'null') +
    ' err=' + (err !== null ? err.toFixed(4) : '-') +
    ' n=' + (f ? f.centre.supporting_normals : '-') +
    ' shading=' + opts.shading + ' segs=' + (opts.segs || 48) +
    ' gate=' + evaluated.status,
    row);
}

// M1-M6: all six required true centres, smooth mesh normals (averaged face normals)
meshCase('M1.smooth.48.00', 0, 48.00, { shading: 'smooth', segs: 48, seed: 11 });
meshCase('M2.smooth.48.10', 0, 48.10, { shading: 'smooth', segs: 48, seed: 12 });
meshCase('M3.smooth.48.20', 0, 48.20, { shading: 'smooth', segs: 48, seed: 13 });
meshCase('M4.smooth.48.35', 0, 48.35, { shading: 'smooth', segs: 36, seed: 14 });
meshCase('M5.smooth.48.60', 0, 48.60, { shading: 'smooth', segs: 64, seed: 15 });
meshCase('M6.smooth.47.80', 0, 47.80, { shading: 'smooth', segs: 40, seed: 16 });

// M7-M9: flat mesh normals (face cross product), different circumferential subdivisions
for (const [id, segs] of [['M7.flat.24', 24], ['M8.flat.48', 48], ['M9.flat.96', 96]]) {
  meshCase(id, 0, 48.20, { shading: 'flat', segs, seed: 17 });
}

// M10: rotation phase differs from the analytic 0/2pi grid
meshCase('M10.flat.phase', 0, 48.60, { shading: 'flat', segs: 64, phase: 0.07, seed: 18 });
meshCase('M10b.smooth.phase', 0, 48.35, { shading: 'smooth', segs: 36, phase: 0.13, seed: 19 });

// M11: non-uniform angular + axial sampling (dense enough to stay stable)
meshCase('M11.nonuniform', 0, 47.80, { shading: 'smooth', segs: 64, angularBias: true, axialBias: true, seed: 20 });

// M12: normal noise + vertex position perturbation combined, X/Y sub-mm offset
meshCase('M12.noise.jitter.xy', 0.25, 48.35,
  { shading: 'smooth', segs: 56, posJitter: 0.02, normalNoise: 0.002, seed: 21 });
meshCase('M12b.noise.flat', -0.35, 48.20,
  { shading: 'flat', segs: 64, posJitter: 0.02, normalNoise: 0.002, seed: 22 });

// M13: local wrong normals + non-cylinder pedestal/rib interference
{
  const mc = meshCylinder(0, 48, 35, -25, 25, { shading: 'smooth', segs: 48, seed: 23 });
  meshCase('M13.interference', 0, 48, { shading: 'smooth', segs: 48, seed: 23 },
    pedestalNoise(0, 48).concat(wrongNormals(0, 48, 35, 8)));
  void mc; // meta already checked inside meshCase
}

// M14: X/Y sub-millimetre offsets on real mesh normals (not just Y)
for (const [x, y, id] of [[0.25, 48, 'M14a'], [-0.35, 48, 'M14b'], [0.10, 48.25, 'M14c']]) {
  meshCase(id + '.xy', x, y, { shading: 'smooth', segs: 64, seed: 24 });
}

// M15: unstable / insufficient mesh must return null (NOT_TESTED), never forced OBSERVED
check('M15.sparse-mesh-null',
  fitBodyCylinder(meshCylinder(0, 48, 35, -25, 25, { shading: 'smooth', segs: 5, rings: 2, seed: 25 }).points) === null,
  'segs=5 rings=2 -> null');

console.log('--- MESH TEST ROWS (true / measured / error mm / samples / geometry / status) ---');
for (const r of rows) {
  console.log([r.id, '(' + r.true_x_mm + ',' + r.true_y_mm + ')',
    (r.measured_x_mm ?? 'null') + ',' + (r.measured_y_mm ?? 'null'),
    (Number.isFinite(r.error_mm) ? r.error_mm.toFixed(4) : String(r.error_mm)),
    r.supporting_normals ?? '-', r.geometry_source_pass, r.status].join(' | '));
}
// FIX-04: no .filter(error != null). Every mesh row participates in the gate.
const rawErrors = rows.map((r) => r.error_mm);
const rawMax = rawErrors.length > 0 && rawErrors.every(Number.isFinite)
  ? +Math.max(...rawErrors).toFixed(6)
  : null;
const gateInput = {
  task: 'TASK-SCULTA-03-GEOMETRY-02-STAGE-B-01-FIX-04',
  purpose: 'independent benchmark with KNOWN true centres -> algorithm precision (NOT model geometric deviation)',
  max_center_error_mm: rawMax,
  limit_mm: ALGORITHM_PRECISION_LIMIT_MM,
  pass: fail === 0,
  mesh_cases: rows.length,
  required_true_centres: REQUIRED_TRUE_CENTRES_MM,
  rows,
  pass_count: pass, fail_count: fail,
  note: 'normals derived from real triangle-mesh geometry; synthetic data only, formal GLB untouched',
};
const gate = evaluateFitBenchmark(gateInput, {
  expected_mesh_case_count: EXPECTED_MESH_CASE_COUNT,
  expected_total_pass_count: EXPECTED_TOTAL_PASS_COUNT,
});
gateInput.pass = gate.pass;
const benchmark = {
  ...gateInput,
  mesh_case_count: gate.mesh_case_count,
  mesh_pass_count: gate.mesh_pass_count,
  mesh_fail_count: gate.mesh_fail_count,
  all_mesh_cases_valid: gate.all_mesh_cases_valid,
  required_centres_covered: gate.required_centres_covered,
  required_centres_distinct: gate.required_centres_distinct,
  required_centres_not_quantised: gate.required_centres_not_quantised,
  all_errors_finite: gate.all_errors_finite,
  all_errors_within_limit: gate.all_errors_within_limit,
  row_status_consistent: gate.all_rows_status_consistent,
  gate: {
    pass: gate.pass,
    reasons: gate.reasons,
    expected_mesh_case_count: EXPECTED_MESH_CASE_COUNT,
    required_centre_map: gate.required_centre_map,
  },
  legacy_fix03: {
    reason: 'FIX-03 benchmark result retained for audit; FIX-04 repairs gate completeness only, not the measurement algorithm.',
    file: 'evidence/aux_fit_tests.json @ FIX-03 (commit bb28dfadffe0996a80053e089e7b196aaad70537)',
    task: 'TASK-SCULTA-03-GEOMETRY-02-STAGE-B-01-FIX-03',
    bytes: 8240,
    sha256: 'e84db147fef2d95e6b0fc512c387877858b7d3c1d3991b0b81cda4e2c14fd38f',
    max_center_error_mm: 0.0323,
    limit_mm: 0.10,
    pass: true,
    mesh_cases: 18,
    pass_count: 47,
    fail_count: 0,
    defect: 'JSON row status used error only; precision aggregation filtered null errors; overall pass did not require fail_count=0.',
  },
};
fs.writeFileSync(TEST_JSON, JSON.stringify(benchmark, null, 2));
console.log('BENCHMARK max_error_mm=' + gate.max_center_error_mm +
  ' pass=' + gate.pass + ' cases=' + gate.mesh_case_count +
  ' mesh_pass=' + gate.mesh_pass_count + ' mesh_fail=' + gate.mesh_fail_count +
  ' reasons=' + (gate.reasons.length ? gate.reasons.join(',') : 'none'));
console.log('RESULT pass=' + pass + ' fail=' + fail + ' gate_pass=' + gate.pass);
process.exit((fail || !gate.pass) ? 1 : 0);
