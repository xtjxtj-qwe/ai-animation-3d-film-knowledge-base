'use strict';
/* ARCH-18 模型结构/几何/关系/阶段检查：对 10 个场景运行同一套 checks.js 分类检查。
 * 输出 validation/model_structure_checks.json 与 logs/model_checks.log。
 */
const {
  M, P, SCENARIOS, GROUP_DEFS, groupOf, runResult, writeJson, writeLog
} = require('./helpers.js');
const path = require('node:path');
const fs = require('node:fs');

const perScenario = {};
const models = {};
let allOk = true, totalRuns = 0, passedRuns = 0, failedRuns = 0, notApplicableRuns = 0;

for (const s of SCENARIOS) {
  const m = M.build({ scenario: s });
  const r = runResult(m);
  perScenario[s] = r;
  models[s] = {
    label: m.scenarioLabel,
    components: m.components.length,
    relations: m.relations.length,
    hash: m.hash,
    hashFull: m.hashFull,
    z_min: m.summary.z_min,
    z_max: m.summary.z_max,
    byType: m.summary.byType,
    byGroup: m.summary.byGroup
  };
  totalRuns += r.total;
  passedRuns += r.passed;
  failedRuns += r.failed;
  notApplicableRuns += r.not_applicable;
  if (!r.ok || !r.raw_ok) allOk = false;
  console.log(`[${s}] PASS ${r.passed}/${r.total} FAIL ${r.failed} NA ${r.not_applicable}`);
  for (const x of r.results.filter(x => x.status === 'FAIL')) {
    console.log(`  FAIL ${x.id} ${x.name} :: ${(x.errors || []).join(' | ')}`);
  }
}

/* 分组覆盖是真实的元检查：每组必须有 check.js 提供的检查项，缺失即判失败。 */
const base = perScenario.FULL;
const coverageErrors = [];
for (const g of GROUP_DEFS) {
  const n = base.results.filter(x => groupOf(x.id) === g.prefix).length;
  if (n === 0) coverageErrors.push(`分组 ${g.prefix}(${g.label}) 无检查项`);
}
if (coverageErrors.length) allOk = false;

const checks = base.results.map(x => ({
  id: x.id,
  group: groupOf(x.id),
  name: x.name,
  scenario: 'FULL',
  status: x.status || (x.ok === true ? 'PASS' : 'FAIL'),
  ok: x.ok === true,
  errors: x.errors || []
}));

const payload = {
  generated_by: 'tests/run_model_checks.js',
  generated_at: new Date().toISOString(),
  stage: 'ARCH-18',
  schema: (P.meta && P.meta.schema) || 'arch18-full-v1',
  total_checks: checks.length,
  by_group: base.byGroup,
  group_defs: GROUP_DEFS,
  coverage_errors: coverageErrors,
  all_scenarios_ok: allOk,
  scenario_matrix: Object.fromEntries(SCENARIOS.map(s => [s, {
    applicable: perScenario[s].total, passed: perScenario[s].passed,
    not_applicable: perScenario[s].not_applicable, failed: perScenario[s].failed,
    total: perScenario[s].total, ok: perScenario[s].ok
  }])),
  checks,
  models,
  per_scenario_results: perScenario,
  baseline_model: {
    scenario: 'FULL', components: models.FULL.components, relations: models.FULL.relations,
    hash: models.FULL.hash, hashFull: models.FULL.hashFull
  },
  classification: { passed: passedRuns, failed: failedRuns, not_applicable: notApplicableRuns,
    note: 'NOT_APPLICABLE 不计入适用性检查总数，也不计入通过数' },
  checks_api: { run_returns: 'ok,total,passed,failed,not_applicable,results[{id,name,status,ok,errors}]', group_from_id_prefix: true }
};
writeJson('model_structure_checks.json', payload);
writeLog('model_checks.log', `[${new Date().toISOString()}] checks=${checks.length} scenarios=${SCENARIOS.length} PASS=${passedRuns}/${totalRuns} FAIL=${failedRuns} NA=${notApplicableRuns} all_ok=${allOk} coverage_errors=${coverageErrors.length}`);
console.log(`SUMMARY model checks PASS ${passedRuns}/${totalRuns} FAIL ${failedRuns} NA ${notApplicableRuns} across ${SCENARIOS.length} scenarios; groups=${Object.keys(base.byGroup).join(',')}`);
if (!allOk) process.exit(1);
