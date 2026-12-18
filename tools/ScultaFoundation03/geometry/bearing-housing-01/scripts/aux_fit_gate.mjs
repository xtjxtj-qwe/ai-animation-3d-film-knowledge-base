#!/usr/bin/env node
// FIX-04 gate helpers. Pure functions only: no GLB, no Sculta, no side effects.
// Re-derives benchmark integrity from mesh rows; a JSON `pass: true` field is
// never sufficient evidence.

export const ALGORITHM_PRECISION_LIMIT_MM = 0.10;
export const EXPECTED_MESH_CASE_COUNT = 18;
export const EXPECTED_TOTAL_PASS_COUNT = 47;
export const REQUIRED_TRUE_CENTRES_MM = [48.00, 48.10, 48.20, 48.35, 48.60, 47.80];
export const EXPECTED_MESH_CASE_IDS = [
  'M1.smooth.48.00', 'M2.smooth.48.10', 'M3.smooth.48.20', 'M4.smooth.48.35',
  'M5.smooth.48.60', 'M6.smooth.47.80', 'M7.flat.24', 'M8.flat.48',
  'M9.flat.96', 'M10.flat.phase', 'M10b.smooth.phase', 'M11.nonuniform',
  'M12.noise.jitter.xy', 'M12b.noise.flat', 'M13.interference',
  'M14a.xy', 'M14b.xy', 'M14c.xy',
];

const CENTRE_EPS = 1e-9;
const DISTINCT_EPS_MM = 1e-3;

export function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

// Single mesh row status. Every condition must hold; no row is silently
// dropped when measurement or error is null/NaN/Infinity.
export function evaluateMeshRow(row, limit = ALGORITHM_PRECISION_LIMIT_MM) {
  const fit_present = !!row && typeof row === 'object';
  const true_centre_finite = fit_present &&
    isFiniteNumber(row.true_x_mm) && isFiniteNumber(row.true_y_mm);
  const measured_finite = fit_present &&
    isFiniteNumber(row.measured_x_mm) && isFiniteNumber(row.measured_y_mm);
  const error_finite = fit_present && isFiniteNumber(row.error_mm);
  const error_non_negative = error_finite && row.error_mm >= 0;
  const error_within_limit = error_finite && row.error_mm >= 0 && row.error_mm <= limit;
  const geometry_source_pass = fit_present && row.geometry_source_pass === true;
  const status = (fit_present && true_centre_finite && measured_finite &&
    error_finite && error_non_negative && error_within_limit &&
    geometry_source_pass) ? 'PASS' : 'FAIL';
  const reasons = [];
  if (!fit_present) reasons.push('row_missing');
  else {
    if (!true_centre_finite) reasons.push('true_centre_not_finite');
    if (!measured_finite) reasons.push('measured_centre_not_finite');
    if (!error_finite) reasons.push('error_not_finite');
    else if (!error_non_negative) reasons.push('error_negative');
    else if (!error_within_limit) reasons.push('error_over_limit');
    if (!geometry_source_pass) reasons.push('geometry_source_assertion_failed');
  }
  return {
    status, fit_present, true_centre_finite, measured_finite, error_finite,
    error_non_negative, error_within_limit, geometry_source_pass, reasons,
  };
}

function centreEntries(rows, evals) {
  return REQUIRED_TRUE_CENTRES_MM.map((expected) => {
    const candidates = rows
      .map((row, index) => ({ row, ev: evals[index] }))
      .filter(({ row, ev }) =>
        isFiniteNumber(row?.true_y_mm) &&
        Math.abs(row.true_y_mm - expected) <= CENTRE_EPS &&
        ev.status === 'PASS');
    const chosen = candidates[0] || null;
    return {
      expected_y_mm: expected,
      row_id: chosen?.row.id ?? null,
      measured_y_mm: isFiniteNumber(chosen?.row.measured_y_mm) ? chosen.row.measured_y_mm : null,
      error_mm: isFiniteNumber(chosen?.row.error_mm) ? chosen.row.error_mm : null,
    };
  });
}

// Full benchmark gate. `benchmark.pass` is recomputed from row-level evidence.
export function evaluateFitBenchmark(benchmark, options = {}) {
  const limit = options.limit_mm ?? ALGORITHM_PRECISION_LIMIT_MM;
  const expectedCount = options.expected_mesh_case_count ?? EXPECTED_MESH_CASE_COUNT;
  const expectedIds = options.expected_ids ?? EXPECTED_MESH_CASE_IDS;
  const expectedPassCount = options.expected_total_pass_count ?? EXPECTED_TOTAL_PASS_COUNT;
  const rows = Array.isArray(benchmark?.rows) ? benchmark.rows : [];
  const evals = rows.map((row) => evaluateMeshRow(row, limit));
  const mesh_case_count = rows.length;
  const mesh_pass_count = evals.filter((e) => e.status === 'PASS').length;
  const mesh_fail_count = mesh_case_count - mesh_pass_count;
  const ids = rows.map((row) => row?.id);
  const idSet = new Set(ids);

  const mesh_case_count_ok = mesh_case_count === expectedCount;
  const expected_ids_present = expectedIds.every((id) => idSet.has(id));
  const mesh_ids_unique = idSet.size === mesh_case_count;
  const all_rows_complete = rows.length > 0 && rows.every((row, i) =>
    evals[i].fit_present && evals[i].true_centre_finite &&
    evals[i].measured_finite && evals[i].error_finite);
  const all_rows_status_consistent = rows.length > 0 &&
    rows.every((row, i) => row.status === evals[i].status);
  const all_errors_finite = rows.length > 0 &&
    rows.every((row) => isFiniteNumber(row?.error_mm));
  const all_errors_within_limit = all_errors_finite &&
    rows.every((row) => row.error_mm >= 0 && row.error_mm <= limit);

  const centreMap = centreEntries(rows, evals);
  const required_centres_covered = centreMap.every((entry) => entry.row_id !== null);
  const measuredCentres = centreMap.map((entry) => entry.measured_y_mm);
  const required_centres_distinct = required_centres_covered &&
    measuredCentres.every(isFiniteNumber) &&
    measuredCentres.every((a, i) => measuredCentres.slice(i + 1).every((b) =>
      Math.abs(a - b) > DISTINCT_EPS_MM));
  const required_centres_not_quantised = required_centres_covered &&
    centreMap.every((entry) => isFiniteNumber(entry.measured_y_mm) &&
      (Number.isInteger(entry.expected_y_mm) ||
        Math.abs(entry.measured_y_mm - Math.round(entry.measured_y_mm)) > CENTRE_EPS));

  const max_center_error_mm = all_errors_finite
    ? +Math.max(...rows.map((row) => row.error_mm)).toFixed(6)
    : null;
  const declared_max_error_mm = isFiniteNumber(benchmark?.max_center_error_mm)
    ? benchmark.max_center_error_mm
    : null;
  const max_error_consistent = isFiniteNumber(declared_max_error_mm) &&
    max_center_error_mm !== null &&
    Math.abs(declared_max_error_mm - max_center_error_mm) <= 1e-6;
  const limit_consistent = benchmark?.limit_mm === limit;
  const declared_pass_true = benchmark?.pass === true;
  const fail_count_ok = benchmark?.fail_count === 0;
  const total_test_count_ok = benchmark?.pass_count === expectedPassCount && fail_count_ok;
  const all_mesh_cases_valid = mesh_case_count_ok && expected_ids_present &&
    mesh_ids_unique && mesh_pass_count === expectedCount && mesh_fail_count === 0 &&
    all_rows_complete && all_rows_status_consistent && all_errors_finite &&
    all_errors_within_limit;

  const reasons = [];
  if (!declared_pass_true) reasons.push('declared_pass_not_true');
  if (!fail_count_ok) reasons.push('fail_count_not_zero');
  if (!total_test_count_ok) reasons.push('total_test_count_mismatch');
  if (!mesh_case_count_ok) reasons.push('mesh_case_count_mismatch');
  if (!expected_ids_present) reasons.push('expected_mesh_ids_missing');
  if (!mesh_ids_unique) reasons.push('mesh_ids_not_unique');
  if (!all_mesh_cases_valid) reasons.push('mesh_cases_not_all_valid');
  if (!all_rows_status_consistent) reasons.push('row_status_inconsistent');
  if (!all_errors_finite) reasons.push('errors_not_all_finite');
  if (!all_errors_within_limit) reasons.push('errors_not_all_within_limit');
  if (!required_centres_covered) reasons.push('required_centres_not_covered');
  if (!required_centres_distinct) reasons.push('required_centres_not_distinct');
  if (!required_centres_not_quantised) reasons.push('required_centres_quantised_to_integer');
  if (!max_error_consistent) reasons.push('declared_max_error_mismatch');
  if (!limit_consistent) reasons.push('limit_mismatch');

  return {
    pass: reasons.length === 0,
    limit_mm: limit,
    declared_pass: benchmark?.pass ?? null,
    declared_pass_true,
    pass_count: benchmark?.pass_count ?? null,
    fail_count: benchmark?.fail_count ?? null,
    fail_count_ok,
    total_test_count_ok,
    mesh_case_count,
    mesh_case_count_ok,
    mesh_pass_count,
    mesh_fail_count,
    expected_mesh_ids_present: expected_ids_present,
    mesh_ids_unique,
    all_mesh_cases_valid,
    all_rows_complete,
    all_rows_status_consistent,
    all_errors_finite,
    all_errors_within_limit,
    required_centres_covered,
    required_centres_distinct,
    required_centres_not_quantised,
    required_centre_map: centreMap,
    max_center_error_mm,
    declared_max_error_mm,
    max_error_consistent,
    limit_consistent,
    reasons,
  };
}
