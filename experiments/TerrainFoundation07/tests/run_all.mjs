import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runWindTests } from './test_wind.mjs';
import { runDune1DTests } from './test_exner1d.mjs';
import { runDune2DTests } from './test_exner2d.mjs';
import { runCATests } from './test_ca.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const groups = [
  { name: 'W_wind_threshold_flux', results: runWindTests() },
  { name: 'D1_exner_1d_dune', results: runDune1DTests() },
  { name: 'D2_exner_2d_dune', results: runDune2DTests() },
  { name: 'CA_slab_cellular_automaton', results: runCATests() }
];

try {
  const { runVisualizationTests } = await import('./test_visualization.mjs');
  groups.push({ name: 'V_visualization_consistency', results: runVisualizationTests() });
} catch (e) {
  if (e && e.code === 'ERR_MODULE_NOT_FOUND') {
    // Visualization tests are added in TASK-07; keep core test runnable before assets exist.
  } else {
    throw e;
  }
}

const summary = {
  stage: 'Stage32',
  generated_at_utc: new Date().toISOString(),
  node_version: process.version,
  groups: groups.map((g) => ({
    name: g.name,
    total: g.results.length,
    passed: g.results.filter((x) => x.status === 'PASS').length,
    failed: g.results.filter((x) => x.status === 'FAIL').length,
    results: g.results
  })),
  total: groups.reduce((s, g) => s + g.results.length, 0),
  passed: groups.reduce((s, g) => s + g.results.filter((x) => x.status === 'PASS').length, 0),
  failed: groups.reduce((s, g) => s + g.results.filter((x) => x.status === 'FAIL').length, 0)
};

fs.mkdirSync(path.join(ROOT, 'validation'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'validation', 'stage32_test_summary.json'), JSON.stringify(summary, null, 2) + '\n');

for (const g of summary.groups) {
  console.log(`\n[${g.name}] ${g.passed}/${g.total} PASS`);
  for (const t of g.results) {
    if (t.status === 'PASS') console.log(`  PASS ${t.name}`);
    else console.log(`  FAIL ${t.name} :: ${t.error}`);
  }
}
console.log(`\nSUMMARY total=${summary.total} passed=${summary.passed} failed=${summary.failed}`);
if (summary.failed > 0) process.exitCode = 1;
