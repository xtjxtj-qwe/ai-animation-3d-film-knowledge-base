#!/usr/bin/env node
// FIX-07: fail-closed production gate for the independent section measurement.
// Pure function only: takes the in-memory result of measureSections() and
// decides whether the process may exit 0. Does NOT re-measure, does NOT touch
// the formal GLB, and never rewrites a true status (NOT_TESTED stays
// NOT_TESTED; it is never promoted to FAIL or PASS).
//
// A success exit is allowed ONLY when the measurement is complete:
//   status === PASS, exactly three checks G5/G6/G8 all OBSERVED,
//   finite observed values, finite in-tolerance errors, consistent counts,
//   finite G5/G6/G8 measurements and no accumulated failure reasons.

export const REQUIRED_IDS = Object.freeze(['G5', 'G6', 'G8']);

/**
 * @param {object|null|undefined} measured  result object from measureSections()
 * @param {object} [options]
 * @param {object} [options.spec]  target values (default {G5:70,G6:48,G8:50})
 * @param {object} [options.tol]   tolerances (default {G5:0.5,G6:0.5,G8:0.5})
 * @returns {{production_gate_pass:boolean, production_gate_reasons:string[],
 *            exit_status:'PASS'|'FAIL'|'NOT_TESTED', exit_code:number,
 *            checked_ids:string[]}}
 */
export function evaluateIndependentMeasureGate(measured, options = {}) {
  const reasons = [];
  const spec = options.spec ?? { G5: 70, G6: 48, G8: 50 };
  const tol = options.tol ?? { G5: 0.5, G6: 0.5, G8: 0.5 };

  const finish = (status) => {
    const pass = status === 'PASS' && reasons.length === 0;
    return {
      production_gate_pass: pass,
      production_gate_reasons: reasons.slice(),
      // Preserve the true status verbatim. A NOT_TESTED measurement is never
      // relabelled; it simply cannot unlock a zero exit code.
      exit_status: status,
      exit_code: pass ? 0 : 1,
      checked_ids: [...REQUIRED_IDS],
    };
  };

  if (!measured || typeof measured !== 'object') {
    reasons.push('result_object_missing');
    return finish('NOT_TESTED');
  }

  const trueStatus = ['PASS', 'FAIL', 'NOT_TESTED'].includes(measured.status)
    ? measured.status
    : 'NOT_TESTED';
  if (measured.status !== trueStatus) reasons.push('unknown_status:' + String(measured.status));

  // Accumulated reasons from measureSections() (no finite triangles,
  // insufficient accepted slices, non-finite aggregate, no support, ...).
  if (Array.isArray(measured.reasons) && measured.reasons.length) {
    for (const rr of measured.reasons) reasons.push('measure_reason:' + String(rr));
  }

  // All three required checks must be present, OBSERVED, finite and in tolerance.
  const checks = Array.isArray(measured.checks) ? measured.checks : [];
  const byId = new Map();
  for (const c of checks) if (c && typeof c.id === 'string' && !byId.has(c.id)) byId.set(c.id, c);
  if (checks.length !== REQUIRED_IDS.length) reasons.push('check_count_mismatch:' + checks.length);
  for (const id of REQUIRED_IDS) {
    const c = byId.get(id);
    if (!c) { reasons.push('missing_check:' + id); continue; }
    if (c.status !== 'OBSERVED') reasons.push('check_not_observed:' + id + ':' + String(c.status));
    if (!Number.isFinite(c.observed)) reasons.push('check_observed_non_finite:' + id);
    if (!Number.isFinite(c.error)) reasons.push('check_error_non_finite:' + id);
    else if (Math.abs(c.error) > tol[id]) reasons.push('check_out_of_tolerance:' + id);
    if (Number.isFinite(c.observed) && spec[id] !== undefined) {
      // observed - expected must agree with reported error (consistency).
      const recomputed = +(c.observed - spec[id]).toFixed(4);
      if (Number.isFinite(c.error) && recomputed !== c.error) {
        reasons.push('check_error_inconsistent:' + id);
      }
    }
  }

  // Counts must be internally consistent with three OBSERVED and nothing else.
  const counts = measured.counts && typeof measured.counts === 'object' ? measured.counts : {};
  if (counts.OBSERVED !== 3) reasons.push('counts_observed_not_3:' + String(counts.OBSERVED));
  if (counts.FAIL !== 0) reasons.push('counts_fail_not_0:' + String(counts.FAIL));
  if (counts.NOT_TESTED !== 0) reasons.push('counts_not_tested_not_0:' + String(counts.NOT_TESTED));

  // The measurement payload itself must carry three finite values.
  const m = measured.measurements && typeof measured.measurements === 'object' ? measured.measurements : null;
  if (!m) reasons.push('measurements_object_missing');
  else for (const id of REQUIRED_IDS) {
    if (!Number.isFinite(m[id])) reasons.push('measurement_non_finite:' + id);
  }

  // A PASS status with zero accepted slices is impossible; guard anyway.
  if (Array.isArray(measured.accepted_slices) && measured.accepted_slices.length === 0) {
    reasons.push('no_accepted_slices');
  }

  return finish(trueStatus);
}

export default evaluateIndependentMeasureGate;
