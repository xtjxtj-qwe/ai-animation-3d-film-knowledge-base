#!/usr/bin/env node
// FIX-05 production fail-closed gate. Pure functions only: no GLB access, no
// file I/O, no side effects. Used by aux_body_measure.mjs and its tests.

export const REQUIRED_PRODUCTION_CHECK_IDS = ['G5', 'G6', 'G8'];

export function evaluateProductionGate(input = {}) {
  const checks = Array.isArray(input.checks) ? input.checks : [];
  const byId = new Map(checks.filter((c) => c && typeof c === 'object').map((c) => [c.id, c]));
  const benchmarkGatePass = input.benchmarkGatePass === true;
  const algorithmPrecisionPass = input.algorithmPrecisionPass === true;
  const fitStabilityPass = input.fitStabilityPass === true;
  const requiredChecksObserved = REQUIRED_PRODUCTION_CHECK_IDS.every(
    (id) => byId.get(id)?.status === 'OBSERVED');
  const g6Status = byId.get('G6')?.status ?? null;
  const overall = input.overall ?? null;

  const reasons = [];
  if (overall !== 'OBSERVED') reasons.push('overall_not_observed');
  if (!benchmarkGatePass) reasons.push('benchmark_gate_failed');
  if (!algorithmPrecisionPass) reasons.push('algorithm_precision_failed');
  if (!fitStabilityPass) reasons.push('fit_stability_failed');
  if (!requiredChecksObserved) reasons.push('required_checks_not_all_observed');
  if (g6Status !== 'OBSERVED') reasons.push('g6_not_observed');

  const pass = reasons.length === 0;
  return {
    pass,
    reasons,
    overall,
    benchmark_gate_pass: benchmarkGatePass,
    algorithm_precision_pass: algorithmPrecisionPass,
    fit_stability_pass: fitStabilityPass,
    required_checks_observed: requiredChecksObserved,
    g6_status: g6Status,
    exit_status: pass ? 'PASS' : 'FAIL',
    exit_code: pass ? 0 : 1,
  };
}

export function syncG6DeviationStatus(deviation, g6Status, reason = '') {
  if (!deviation || typeof deviation !== 'object' || !deviation.primary) return deviation ?? null;
  const validated = g6Status === 'OBSERVED';
  const detail = String(reason || '').trim();
  return {
    ...deviation,
    primary: {
      ...deviation.primary,
      status: validated ? 'OBSERVED' : 'NOT_TESTED',
      measurement_role: validated ? 'validated_measurement' : 'diagnostic_only',
      validation_note: validated
        ? 'G6 passed the production gate; value is a validated geometry measurement within the Stage A +/-0.5 mm tolerance.'
        : ('G6 did not pass the production gate; retained fit values are diagnostic only, not a confirmed geometry measurement.'
          + (detail ? ' Reasons: ' + detail + '.' : '')),
    },
  };
}

export function finalizeProductionResult(input = {}) {
  const checks = Array.isArray(input.checks) ? input.checks.map((c) => ({ ...c })) : [];
  const benchmarkGatePass = input.benchmarkGatePass === true;
  const algorithmPrecisionPass = input.algorithmPrecisionPass === true;
  const fitStabilityPass = input.fitStabilityPass === true;
  const gatesPass = benchmarkGatePass && algorithmPrecisionPass && fitStabilityPass;

  const gateFailureReasons = [];
  if (!benchmarkGatePass) gateFailureReasons.push('benchmark_gate_failed');
  if (!algorithmPrecisionPass) gateFailureReasons.push('algorithm_precision_failed');
  if (!fitStabilityPass) gateFailureReasons.push('fit_stability_failed');

  const finalChecks = checks.map((c) => {
    if (c?.id !== 'G6') return c;
    if (gatesPass) return c;
    return {
      ...c,
      status: 'NOT_TESTED',
      precision_note: 'production gate failed: ' + gateFailureReasons.join(', ') +
        '; G6 measurement is withheld',
    };
  });

  const modelGeometricDeviation = syncG6DeviationStatus(
    input.modelGeometricDeviation,
    gatesPass ? (finalChecks.find((c) => c?.id === 'G6')?.status ?? 'NOT_TESTED') : 'NOT_TESTED',
    gateFailureReasons.join(', '),
  );

  const counts = { OBSERVED: 0, FAIL: 0, NOT_TESTED: 0 };
  for (const c of finalChecks) {
    if (counts[c.status] === undefined) counts[c.status] = 0;
    counts[c.status]++;
  }
  const overall = counts.FAIL ? 'FAIL' : (counts.NOT_TESTED ? 'NOT_TESTED' : 'OBSERVED');
  const productionGate = evaluateProductionGate({
    overall,
    checks: finalChecks,
    benchmarkGatePass,
    algorithmPrecisionPass,
    fitStabilityPass,
  });

  return {
    checks: finalChecks,
    modelGeometricDeviation,
    counts,
    overall,
    productionGate,
  };
}
