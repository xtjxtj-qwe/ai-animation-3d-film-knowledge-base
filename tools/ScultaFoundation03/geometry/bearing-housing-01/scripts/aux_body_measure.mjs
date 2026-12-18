#!/usr/bin/env node
// STAGE-B-01 FIX-03 auxiliary measurement. Not a Stage A frozen validator.
// Measures G5/G6/G8 (body OD / centre height / width) left NOT_TESTED by the
// frozen check_geometry.mjs (its heuristic needs an exposed downward outer
// wall normal, impossible after fusion into the pedestal).
//
// FIX-01: G5/G6/G8 measured ONLY from formal GLB via target-independent fit.
// FIX-02: continuous centre by LS of radial normals (1 mm vote only locates).
// FIX-03:
//   - LS covariance from A^T A (sigma^2 (A^T A)^-1), SE_x/SE_y reported.
//   - Two DISTINCT concepts are now separated:
//       (A) measurement ALGORITHM PRECISION: from synthetic benchmarks with
//           KNOWN true centres (evidence/aux_fit_tests.json), gate <=0.10 mm.
//       (B) MODEL GEOMETRIC DEVIATION: formal GLB measured value vs design
//           target 48 mm, judged by Stage A acceptance tolerance +/-0.5 mm.
//     The GLB's 47.962 mm is an actual measurement, NOT an algorithm failure.
//   - Independent Kasa circle fit on wall vertex coordinates cross-checks
//     the normal-line LS centre without reusing its result.
// FIX-04: added an independent completeness gate over aux_fit_tests.json.
// Every mesh row is re-evaluated; b.pass=true alone cannot unlock G6.
// FIX-05: fail-closed production gate. Any gate failure or incomplete result
// writes NOT_TESTED/failure evidence and exits non-zero. G6 status and
// modelGeometricDeviation.primary are finalized from the same decision.
// No frozen file is modified. Output: evidence/aux_body_measure.json.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fitBodyCylinder, independentCircleFit } from './aux_cylinder_fit.mjs';
import { evaluateFitBenchmark, ALGORITHM_PRECISION_LIMIT_MM } from './aux_fit_gate.mjs';
import { finalizeProductionResult } from './aux_production_gate.mjs';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GLB = path.join(TASK, 'evidence/raw/sculta/bearing_housing.glb');
const OUT = path.join(TASK, 'evidence/aux_body_measure.json');
const BENCH = path.join(TASK, 'evidence/aux_fit_tests.json');

// Frozen targets are used ONLY to compute deviation/status AFTER measurement;
// they never enter the fit (see aux_cylinder_fit.mjs).
const SPEC = { body_od: 70, body_center_y: 48, body_width: 50 };
const TOL = { body_od: 0.5, body_center_y: 0.5, body_width: 0.5 };
const ALGORITHM_PRECISION_LIMIT = ALGORITHM_PRECISION_LIMIT_MM; // mm, benchmark-based only
const CROSS_CHECK_LIMIT = 0.10;         // mm, agreement between two estimators

const checks = [];
const add = (id, name, observed, expected, tol, method, extra = {}) => {
  const status = observed == null ? 'NOT_TESTED'
    : (Math.abs(observed - expected) <= tol ? 'OBSERVED' : 'FAIL');
  const error = observed == null ? null : +(observed - expected).toFixed(3);
  checks.push({
    id, name, observed: observed == null ? null : +observed.toFixed(3),
    expected, tolerance: tol, error, status, method, ...extra,
  });
};

// ---- Read formal GLB, build point cloud, fit exterior cylinder wall ----
const buf = fs.readFileSync(GLB);
const jl = buf.readUInt32LE(12);
const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jl));
const bin = 20 + jl + 8;
const prim = gltf.meshes[0].primitives[0];
function vec3(index, scale) {
  const a = gltf.accessors[index];
  const bv = gltf.bufferViews[a.bufferView];
  const off = bin + (bv.byteOffset || 0) + (a.byteOffset || 0);
  const stride = bv.byteStride || (a.componentType === 5126 ? 12 : 0);
  const out = [];
  for (let k = 0; k < a.count; k++) {
    const o = off + k * stride;
    out.push([buf.readFloatLE(o) * scale, buf.readFloatLE(o + 4) * scale, buf.readFloatLE(o + 8) * scale]);
  }
  return out;
}
const P = vec3(prim.attributes.POSITION, 1000);            // metres -> mm
const Nv = vec3(prim.attributes.NORMAL, 1);                 // unit normal
const cloud = P.map((p, i) => ({ x: p[0], y: p[1], z: p[2], nx: Nv[i][0], ny: Nv[i][1], nz: Nv[i][2] }));
const fit = fitBodyCylinder(cloud);
const cross = independentCircleFit(cloud);

const fitEvidence = fit ? {
  cx_mm: fit.cx, cy_mm: fit.cy, fitted_radius_mm: fit.radius,
  axial_z_min_mm: fit.zMin, axial_z_max_mm: fit.zMax,
  wall_point_count: fit.wallPoints, radius_rms_mm: fit.rms,
  radius_min_mm: fit.rMin, radius_max_mm: fit.rMax,
  centre_vote: fit.vote, radial_candidates: fit.candidates,
  radius_peak_mm: fit.rPeak, refine_perp_mm: fit.refinePerp,
  centre_refinement: fit.centre,
  method: fit.method,
} : null;

// Independent cross-check: coordinate-only Kasa circle fit vs normal-line LS.
const crossEvidence = (fit && cross) ? {
  normal_ls_centre_mm: { x: fit.cx, y: fit.cy, supporting_normals: fit.centre.supporting_normals, ls_rms_mm: fit.centre.ls_rms_mm },
  coordinate_circle_centre_mm: { x: cross.cx, y: cross.cy, samples: cross.samples, rms_mm: cross.rms },
  delta_x_mm: +(cross.cx - fit.cx).toFixed(5),
  delta_y_mm: +(cross.cy - fit.cy).toFixed(5),
  delta_euclidean_mm: +Math.hypot(cross.cx - fit.cx, cross.cy - fit.cy).toFixed(5),
  agreement_limit_mm: CROSS_CHECK_LIMIT,
  agreement_pass: Math.hypot(cross.cx - fit.cx, cross.cy - fit.cy) <= CROSS_CHECK_LIMIT,
  cross_region_centroid: cross.region_centroid,
  note: 'Kasa fit uses wall vertex (x,y) only; wall region located by data-derived normal-intersection centroid. NOT a re-computation of the LS result. Mutual method corroboration, not a certified manufacturing dimension.',
} : null;

// G5 = 2 * fitted radius; G6 = fitted centre Y; G8 = fitted axial span.
add('G5', 'body outer diameter (formal GLB, target-independent fit)',
  fit ? +(fit.radius * 2).toFixed(3) : null, SPEC.body_od, TOL.body_od,
  '2 x mean radius of GLB exterior-wall points selected by normal-through-centre criterion',
  { fitted_radius_mm: fit?.radius ?? null, wall_point_count: fit?.wallPoints ?? null, radius_rms_mm: fit?.rms ?? null });
add('G6', 'body centre height (formal GLB, continuous LS fit; geometric deviation vs design target)',
  fit ? fit.cy : null, SPEC.body_center_y, TOL.body_center_y,
  'continuous Y from A^T A least-squares of radial normals; deviation judged by Stage A +/-0.5 mm (FIX-03: NOT an algorithm-precision gate)',
  {
    axis_x_mm: fit?.cx ?? null,
    centre_vote_cell: fit?.vote?.cell ?? null,
    centre_vote_count: fit?.vote?.count ?? null, centre_second_vote: fit?.vote?.second ?? null,
    centre_ls_rms_mm: fit?.centre?.ls_rms_mm ?? null,
    se_x_mm: fit?.centre?.se_x_mm ?? null, se_y_mm: fit?.centre?.se_y_mm ?? null,
    covariance_mm2: fit?.centre?.covariance_mm2 ?? null,
    cond_ata: fit?.centre?.cond_ata ?? null,
    effective_dof: fit?.centre?.effective_dof ?? null,
    supporting_normals: fit?.centre?.supporting_normals ?? null,
    rejected_outliers: fit?.centre?.rejected_outliers ?? null,
  });
add('G8', 'body axial width (formal GLB, target-independent fit)',
  fit ? fit.width : null, SPEC.body_width, TOL.body_width,
  'glTF Z span of the same exterior-wall points',
  { z_min_mm: fit?.zMin ?? null, z_max_mm: fit?.zMax ?? null, wall_point_count: fit?.wallPoints ?? null });

// ---- (A) measurement ALGORITHM PRECISION: known-centre synthetic benchmark ----
// FIX-04 second gate: re-derive completeness from mesh rows. b.pass === true is
// necessary but never sufficient; no frozen file or measurement value is used
// to force a pass.
let benchmark = null;
let benchmarkGate = null;
try {
  const b = JSON.parse(fs.readFileSync(BENCH, 'utf8'));
  benchmarkGate = evaluateFitBenchmark(b, { limit_mm: ALGORITHM_PRECISION_LIMIT });
  benchmark = {
    source: 'evidence/aux_fit_tests.json',
    revision: 'FIX-04 independent completeness gate',
    declared_pass: b.pass ?? null,
    pass: benchmarkGate.pass,
    limit_mm: ALGORITHM_PRECISION_LIMIT,
    max_center_error_mm: benchmarkGate.max_center_error_mm,
    declared_max_error_mm: benchmarkGate.declared_max_error_mm,
    fail_count: benchmarkGate.fail_count,
    mesh_cases: benchmarkGate.mesh_case_count,
    mesh_case_count: benchmarkGate.mesh_case_count,
    mesh_pass_count: benchmarkGate.mesh_pass_count,
    mesh_fail_count: benchmarkGate.mesh_fail_count,
    all_mesh_cases_valid: benchmarkGate.all_mesh_cases_valid,
    all_rows_status_consistent: benchmarkGate.all_rows_status_consistent,
    all_errors_finite: benchmarkGate.all_errors_finite,
    all_errors_within_limit: benchmarkGate.all_errors_within_limit,
    required_centres_covered: benchmarkGate.required_centres_covered,
    required_centres_distinct: benchmarkGate.required_centres_distinct,
    required_centres_not_quantised: benchmarkGate.required_centres_not_quantised,
    gate_reasons: benchmarkGate.reasons,
    required_true_centres: b.required_true_centres ?? null,
    test_result: 'pass=' + b.pass_count + ' fail=' + b.fail_count,
    note: 'algorithm precision only: known true centres, real triangle-mesh normals, no design target used in fit/filter; FIX-04 recomputes every gate condition from rows',
  };
} catch (e) {
  benchmarkGate = null;
  benchmark = {
    source: 'evidence/aux_fit_tests.json',
    revision: 'FIX-04 independent completeness gate',
    pass: false,
    gate_reasons: ['benchmark_missing_or_unreadable: ' + e.message],
    note: 'benchmark missing/unreadable; G6 must not be claimed as measured',
  };
}
const fitStability = fit ? {
  cond_ata: fit.centre.cond_ata, cond_limit: 100,
  ls_rms_mm: fit.centre.ls_rms_mm, rms_limit: 0.20,
  effective_dof: fit.centre.effective_dof, dof_min: 10,
  se_max_mm: fit.centre.uncertainty_mm, se_limit: ALGORITHM_PRECISION_LIMIT,
  pass: fit.centre.cond_ata <= 100 && fit.centre.ls_rms_mm <= 0.20 &&
        fit.centre.effective_dof >= 10 && fit.centre.uncertainty_mm <= ALGORITHM_PRECISION_LIMIT,
  caveat: 'formal LS SE assumes independent vertices; triangulated GLB vertices are correlated -> stability indicator only',
} : { pass: false, note: 'fit returned null (unreliable / degenerate)' };
const algorithmPrecision = {
  concept: 'A. measurement algorithm precision (repeatability on known-centre benchmarks)',
  benchmark, fit_stability: fitStability,
  overall_pass: benchmark.pass && fitStability.pass,
  note: 'NOT derived from GLB-vs-design difference. Cross-check agreement is reported separately.',
};

// ---- (B) MODEL GEOMETRIC DEVIATION vs design target (Stage A tolerance) ----
// Initial values are raw fit diagnostics. FIX-05 finalizes G6 status and this
// report together only after the production gate is evaluated.
const g6 = checks.find((c) => c.id === 'G6');
const modelGeometricDeviationInput = {
  concept: 'B. formal model geometry vs frozen design target (Stage A acceptance, +-0.5 mm)',
  primary: {
    source: 'normal-line LS on formal GLB',
    measured_y_mm: g6?.observed ?? null, design_target_y_mm: SPEC.body_center_y,
    deviation_mm: g6?.error ?? null, stage_a_tolerance_mm: TOL.body_center_y,
    status: g6?.status ?? 'NOT_TESTED',
  },
  cross_check: crossEvidence ? {
    source: 'independent coordinate-only Kasa circle fit',
    measured_y_mm: cross.cy, design_target_y_mm: SPEC.body_center_y,
    deviation_mm: +(cross.cy - SPEC.body_center_y).toFixed(5),
    agreement_with_primary_mm: crossEvidence.delta_euclidean_mm,
    agreement_pass: crossEvidence.agreement_pass,
  } : { status: 'NOT_TESTED', note: 'one or both estimators returned null' },
  note: 'G6 value comes from normal-line LS on the formal GLB; validity is decided by the production gate below. If the gate fails, retained values are diagnostic only.',
};

const finalized = finalizeProductionResult({
  checks,
  modelGeometricDeviation: modelGeometricDeviationInput,
  benchmarkGatePass: benchmark.pass === true,
  algorithmPrecisionPass: algorithmPrecision.overall_pass === true,
  fitStabilityPass: fitStability.pass === true,
});
const finalChecks = finalized.checks;
const modelGeometricDeviation = finalized.modelGeometricDeviation;
const counts = finalized.counts;
const overall = finalized.overall;
const productionGate = finalized.productionGate;

// ---- Legacy sections: preserved verbatim, NOT used as G5/G6/G8 results ----
const legacy = {
  reason: 'Pre-FIX-01 results retained for audit. G5a/G8a used expected centre (0,48) and radius 35 as selection criteria (circular). G6b used stdout intermediate part parts.body bbox, not the final GLB.',
  file: 'evidence/aux_body_measure.json @ pre-FIX-01 (Stage B baseline 1e30d007)',
  checks: [
    { id: 'G5a', observed: 70, expected: 70, status: 'OBSERVED', method: 'vertices r in (34.7,35.3) around (X=0,Y=48); |N.z|<0.25; n=182 — SELECTION USED TARGET (deprecated)' },
    { id: 'G8a', observed: 50, expected: 50, status: 'OBSERVED', method: 'glTF Z span of same radial-band vertices — SELECTION USED TARGET (deprecated)' },
    { id: 'G5b', observed: 70, expected: 70, status: 'OBSERVED', method: 'parts.body bbox X span from stdout observation (intermediate part, reference only)' },
    { id: 'G8b', observed: 50, expected: 50, status: 'OBSERVED', method: 'parts.body bbox Y span (intermediate part, reference only)' },
    { id: 'G6b', observed: 48, expected: 48, status: 'OBSERVED', method: 'parts.body bbox Z midpoint (intermediate part, NOT final GLB — deprecated as G6)' },
  ],
};
const legacy_fix01 = {
  reason: 'FIX-01 results retained for audit. FIX-01 centre came from a 1 mm vote cell (integer only). FIX-02 refines it continuously via least squares.',
  file: 'evidence/aux_body_measure.json @ FIX-01 (commit 783ddf9bdfa9aeb95efb3fdb4424de229ebd9853)',
  measurements: { G5: 70.000, G6: 48.000, G8: 50.000, centre: [0, 48], centre_method: '1 mm integer vote cell', G6_abs_error_mm: 0 },
  algorithm_tests: '11/11 PASS (test_aux_cylinder_fit.mjs @ FIX-01)',
};
const legacy_fix02 = {
  reason: 'FIX-02 results retained for audit. FIX-02 used LS centre with RMS/sqrt(n) mislabelled as 2D centre standard error (0.00694 mm) and a G6 gate comparing GLB to the 48 mm design target. FIX-03 replaces both with A^T A covariance and benchmark-based algorithm precision.',
  file: 'evidence/aux_body_measure.json @ FIX-02 (commit 8180c59d61c9b4d5e28d77b55ff49b0736de74e3)',
  measurements: { G5: 70.017, G6: 47.9623, G8: 50.000, centre: [0, 47.9623], centre_method: 'continuous LS of radial normals' },
  deprecated_stats: { rms_over_sqrt_n_mm: 0.00694, reason: 'not a valid 2D centre standard error; see FIX-03 covariance_mm2' },
  algorithm_tests: '28/28 PASS (test_aux_cylinder_fit.mjs @ FIX-02)',
};
const legacy_fix03 = {
  reason: 'FIX-03 measurement values retained for audit. FIX-04 only repairs the automatic benchmark gate; it does not remeasure the GLB or change the fit algorithm.',
  file: 'evidence/aux_body_measure.json @ FIX-03 (commit bb28dfadffe0996a80053e089e7b196aaad70537)',
  bytes: 10112,
  sha256: 'f268beb2cb07564d63fcfaab0a8ffca84efe01fcc1640222d0d39cb9fb83fef6',
  measurements: { G5: 70.017, G6: 47.962, G8: 50.000 },
  algorithm_precision: { max_center_error_mm: 0.0323, limit_mm: 0.10, declared_pass: true, mesh_cases: 18, pass_count: 47, fail_count: 0 },
  independent_cross_validation_delta_mm: 0.0377,
  defect: 'production script trusted b.pass and max error only; benchmark row status did not include geometry-source assertion and null errors were filtered out of precision aggregation.',
};

const result = {
  task: 'TASK-SCULTA-03-GEOMETRY-02-STAGE-B-01-FIX-05',
  tool: 'aux_body_measure.mjs',
  revision: 'FIX-05',
  role: 'auxiliary: independently measures frozen-checker G5/G6/G8 from the final GLB only; does NOT replace evidence/geometry_check.json',
  sources: {
    glb: 'evidence/raw/sculta/bearing_housing.glb',
    fit_module: 'scripts/aux_cylinder_fit.mjs',
    mesh_benchmark: 'scripts/mesh_cylinder_bench.mjs',
    algorithm_tests: 'scripts/test_aux_cylinder_fit.mjs',
  },
  spec_targets: SPEC, tolerances: TOL,
  precision_and_deviation: { algorithm: algorithmPrecision, model_geometric_deviation: modelGeometricDeviation },
  fit_evidence: fitEvidence,
  independent_cross_validation: crossEvidence,
  checks: finalChecks, counts,
  overall,
  production_gate_pass: productionGate.pass,
  production_gate_reasons: productionGate.reasons,
  exit_status: productionGate.exit_status,
  exit_code: productionGate.exit_code,
  frozen_status_unchanged: {
    geometry_check_json: 'NOT_TESTED (evidence/geometry_check.json untouched)',
    validate_evidence: 'FAIL (evidence/evidence_manifest.json untouched)',
    note: 'Aux results are NOT injected into the frozen manifest; no threshold lowered.',
  },
  legacy_fix03, legacy_fix02, legacy_fix01, legacy_pre_fix01: legacy,
  note: 'FIX-05: production fails closed. Only overall=OBSERVED with benchmark gate, algorithm precision and fit stability all passing may exit 0. G6 status and modelGeometricDeviation.primary are finalized together; failed-gate fit values remain diagnostic only. FIX-04 benchmark gate, A^T A covariance, tolerance and G5/G6/G8 values are unchanged.',
};
fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
console.log(JSON.stringify({
  overall: result.overall, counts,
  algorithm_precision_pass: algorithmPrecision.overall_pass,
  benchmark_max_error_mm: benchmark.max_center_error_mm,
  benchmark_gate_pass: benchmark.pass,
  benchmark_gate_reasons: benchmark.gate_reasons ?? [],
  production_gate_pass: productionGate.pass,
  production_gate_reasons: productionGate.reasons,
  exit_status: productionGate.exit_status,
  exit_code: productionGate.exit_code,
  cross_delta_mm: crossEvidence?.delta_euclidean_mm ?? null,
  cross_agreement_pass: crossEvidence?.agreement_pass ?? null,
  checks: finalChecks.map((c) => `${c.id}:${c.status}:${c.observed}`),
}, null, 2));
process.exit(productionGate.exit_code);
