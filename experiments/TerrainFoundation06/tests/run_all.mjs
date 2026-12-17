import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGrid, deriveGrid, getSampleAreaWeights } from '../src/grid31.js';
import { relaxRepose } from '../src/relaxation.js';
import { diffuseSlope } from '../src/diffusion.js';
import { fsGrid } from '../src/infinite_slope.js';
import { kinematicSlide, validateSlideLedger } from '../src/slide_deposit.js';
import { buildPayload, checkPayload } from '../src/visualization_export.js';
import { runRelaxationTests } from './test_relaxation.mjs';
import { runDiffusionTests } from './test_diffusion.mjs';
import { runFSTests } from './test_fs.mjs';
import { runSlideTests } from './test_slide.mjs';
import { runReviewFixTests } from './test_review_fix.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const write = (rel, data) => {
  const p = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n', 'utf8');
};

const groups = [
  ['A_repose', runRelaxationTests()],
  ['B_diffusion', runDiffusionTests()],
  ['C_infinite_slope', runFSTests()],
  ['D_slide_deposit', runSlideTests()],
  ['G_review_fix', runReviewFixTests()]
];

// Integrated reproducible scenario (synthetic, analytic-friendly).
const baseGrid = createGrid({
  id: 'stage31-synthetic-slope',
  name: 'Stage31 synthetic slope for ERO-03 benchmarks',
  width: 6,
  height: 5,
  dx_m: 10,
  dy_m: 20,
  elevation: [
    0, 1, 2, 3, 4, 0,
    1, 3, 6, 5, 3, 1,
    2, 5, 16, 8, 4, 2,
    1, 3, 6, 5, 3, 1,
    0, 1, 2, 3, 4, 0
  ],
  processScope: 'Stage31 synthetic teaching benchmark; not field data'
});
const relaxed = relaxRepose(baseGrid, { reposeAngleDeg: 34, alpha: 0.5, maxIterations: 40, boundary: 'closed' });
const relaxedGrid = deriveGrid(baseGrid, relaxed.elevation, 'repose-relaxed');
const diffusion = diffuseSlope(relaxedGrid, { model: 'nonlinear', D_m2_s: 2, dt_s: 0.25, steps: 5, Sc: 1.2, clampRatio: 0.9, boundary: 'closed' });
const fsResult = fsGrid(relaxedGrid, { c_kPa: 4, phi_deg: 33, gamma_kN_m3: 19, depth_m: 2, u_kPa: 2 });
const slide = kinematicSlide(relaxedGrid, {
  sourceIndices: [14],
  initialThickness_m: 3,
  pathIndices: [14, 20, 21],
  depositIndices: [22],
  transferFraction: 0.5,
  steps: 12,
  sourceRetentionFraction: 0.2,
  outflowAtLastPathNode: false
});
const slideCheck = validateSlideLedger(slide.ledger);

const profile = (fixedJ) => Array.from({ length: baseGrid.width }, (_, i) => {
  const k = fixedJ * baseGrid.width + i;
  return {
    index: k,
    x_m: baseGrid.xOrigin_m + i * baseGrid.dx_m,
    elevation_before_m: baseGrid.elevation[k],
    elevation_after_m: relaxed.elevation[k],
    fs: fsResult.fs[k],
    depositVolume_m3: slide.depositVolume[k]
  };
});
const columnProfile = (fixedI) => Array.from({ length: baseGrid.height }, (_, j) => {
  const k = j * baseGrid.width + fixedI;
  return {
    index: k,
    y_m: baseGrid.yOrigin_m + j * baseGrid.dy_m,
    elevation_before_m: baseGrid.elevation[k],
    elevation_after_m: relaxed.elevation[k],
    fs: fsResult.fs[k],
    depositVolume_m3: slide.depositVolume[k]
  };
});
const profiles = [profile(2), columnProfile(2)];
const payload = buildPayload({
  baseGrid,
  relaxedElevation: relaxed.elevation,
  relaxationLedger: relaxed.ledger,
  fsResult,
  slideResult: slide,
  profiles
});
const payloadCheck = checkPayload(payload);
groups.push(['E_cross_engine_static', payloadCheck.checks.map((c) => ({
  name: c.id,
  passed: c.ok,
  detail: c.ok ? 'ok' : 'failed'
}))]);
groups.push(['F_scenario_ledgers', [
  { name: 'F-01 relaxation conservation', passed: Math.abs(relaxed.ledger.conservationError_m3) < 1e-6, detail: relaxed.ledger.conservationError_m3 },
  { name: 'F-02 diffusion conservation', passed: Math.abs(diffusion.ledger.conservationError_m3) < 1e-6, detail: diffusion.ledger.conservationError_m3 },
  { name: 'F-03 slide ledger', passed: slideCheck.ok, detail: slideCheck.problems },
  { name: 'F-04 payload static check', passed: payloadCheck.ok, detail: payloadCheck.checks.filter((c) => !c.ok).map((c) => c.id) }
]]);

const all = groups.flatMap(([group, tests]) => tests.map((t) => ({ group, ...t })));
const summary = {
  stage: 'Stage31 / ERO-03',
  generated_at_utc: new Date().toISOString(),
  environment: { node: process.version, third_party_packages: 0, blender: 'unavailable', threejs: 'not executed (static payload check only)' },
  total: all.length,
  passed: all.filter((t) => t.passed).length,
  failed: all.filter((t) => !t.passed).length,
  groups: groups.map(([name, tests]) => ({ name, total: tests.length, passed: tests.filter((t) => t.passed).length })),
  tests: all
};

write('validation/stage31_test_summary.json', summary);
write('validation/stage31_relaxation_ledger.json', { baseGridId: baseGrid.id, ...relaxed.ledger, truthfulness: relaxed.truthfulness });
write('validation/stage31_diffusion_ledger.json', { gridId: relaxedGrid.id, ...diffusion.ledger, truthfulness: diffusion.truthfulness });
write('validation/stage31_fs_summary.json', { gridId: relaxedGrid.id, ...fsResult, params: { c_kPa: 4, phi_deg: 33, gamma_kN_m3: 19, depth_m: 2, u_kPa: 2 } });
write('validation/stage31_slide_ledger.json', { gridId: relaxedGrid.id, ...slide.ledger, validator: slideCheck, truthfulness: slide.truthfulness });
write('validation/stage31_cross_engine_report.json', {
  mode: 'static-data-consistency-only',
  blender_executed: false,
  threejs_executed: false,
  reason: 'Blender unavailable; no npm/third-party install without explicit approval',
  checks: payloadCheck.checks,
  ok: payloadCheck.ok
});
write('data/stage31_visualization_payload.json', payload);

for (const t of all) {
  console.log(`${t.passed ? 'PASS' : 'FAIL'} [${t.group}] ${t.name}${t.passed ? '' : ' :: ' + (t.error || JSON.stringify(t.detail))}`);
}
console.log(`SUMMARY ${summary.passed}/${summary.total} PASS, ${summary.failed} FAIL`);
process.exitCode = summary.failed === 0 ? 0 : 1;
