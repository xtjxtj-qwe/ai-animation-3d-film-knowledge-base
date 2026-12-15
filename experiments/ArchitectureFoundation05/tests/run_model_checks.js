'use strict';
// Runs the 50 ARCH-17 structural/spatial/procedural checks and writes model_structure_checks.json.
const { EXP_DIR, P, M, C, writeJson } = require('./helpers.js');
const path = require('node:path');
const fs = require('node:fs');

const scenarios = ['A', 'B', 'C', 'D', 'TYPES'];
const perScenario = {}, models = {};
let allOk = true, totalRuns = 0, passedRuns = 0;
for (const s of scenarios) {
  const m = M.build({ scenario: s });
  const r = C.run(m);
  models[s] = { label: m.scenarioLabel, components: m.components.length, relations: m.relations.length, hash: m.hash, hashFull: m.hashFull,
    z_min: m.summary.z_min, z_max: m.summary.z_max, byType: m.summary.byType };
  perScenario[s] = r;
  totalRuns += r.summary.total; passedRuns += r.summary.passed;
  if (!r.ok) allOk = false;
  console.log(`[${s}] ${r.summary.passed}/${r.summary.total}`);
  for (const x of r.results.filter(x => !x.ok)) console.log(`  FAIL ${x.id} ${x.name} :: ${x.errors.join(' | ')}`);
}
const baseline = M.build({ scenario: 'A' });
const checks = C.CHECKS.map(c => ({ id: c.id, group: c.group, name: c.name, scenario: 'A', ok: perScenario.A.results.find(x => x.id === c.id).ok,
  errors: perScenario.A.results.find(x => x.id === c.id).errors }));
const payload = {
  generated_by: 'tests/run_model_checks.js',
  generated_at: new Date().toISOString(),
  total_checks: checks.length,
  by_group: perScenario.A.summary.byGroup,
  all_scenarios_ok: allOk,
  scenario_matrix: Object.fromEntries(scenarios.map(s => [s, { passed: perScenario[s].summary.passed, total: perScenario[s].summary.total, ok: perScenario[s].ok }])),
  checks,
  models,
  baseline_model: { scenario: 'A', components: baseline.components.length, relations: baseline.relations.length, hash: baseline.hash, hashFull: baseline.hashFull }
};
writeJson('model_structure_checks.json', payload);
fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
fs.appendFileSync(path.join(EXP_DIR, 'logs', 'model_checks.log'),
  `[${new Date().toISOString()}] checks=${checks.length} scenarios=${scenarios.length} passed=${passedRuns}/${totalRuns} all_ok=${allOk}\n`);
console.log(`SUMMARY model checks ${passedRuns}/${totalRuns} across ${scenarios.length} scenarios`);
if (!allOk) process.exit(1);