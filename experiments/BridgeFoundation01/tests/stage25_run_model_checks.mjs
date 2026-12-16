// Stage 25 结构/参数/连接/装配/施工/环境/动画/综合检查执行器（九个场景 × standard/wide）
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const Model = require('../src/core/stage25/model25.js');
const Checks = require('../src/validation/stage25_checks.js');
const B25 = global.BRIDGEPARAMS25;

const lines = [];
const log = s => { lines.push(s); console.log(s); };
const report = {
  stage: 25,
  generated_at: new Date().toISOString(),
  checker: 'experiments/BridgeFoundation01/src/validation/stage25_checks.js',
  truthfulness_level: B25.meta.truthfulness_level,
  grading_ceiling: B25.meta.grading_ceiling,
  truthfulness_note: B25.meta.engineering_boundary,
  kinematics_scope: B25.meta.kinematics_scope,
  check_definitions: Checks.listChecks(),
  scenes: {},
  totals: { runs: 0, total: 0, applicable: 0, passed: 0, failed: 0, not_applicable: 0 },
  allOk: true
};
for (const id of Model.SCENE_IDS) {
  report.scenes[id] = {};
  for (const variant of ['standard', 'wide']) {
    const m = Model.build(id, { variant });
    const res = Checks.run(m);
    report.scenes[id][variant] = res;
    report.totals.runs++;
    report.totals.total += res.total;
    report.totals.applicable += res.applicable;
    report.totals.passed += res.passed;
    report.totals.failed += res.failed;
    report.totals.not_applicable += res.not_applicable;
    if (!res.ok) report.allOk = false;
    log(`${id}/${variant}\tcomponents=${m.components.length}\trelations=${m.relations.length}\thash=${m.hash}\ttotal=${res.total}\tapplicable=${res.applicable}\tP=${res.passed}\tF=${res.failed}\tNA=${res.not_applicable}\tok=${res.ok}`);
    for (const r of res.results) {
      if (r.status === 'FAIL') log(`  FAIL ${r.id} ${r.title}: ${r.detail}`);
    }
  }
}
report.allOk = report.allOk && report.totals.failed === 0 && report.totals.passed === report.totals.applicable;
log(`STAGE25_MODEL_CHECKS runs=${report.totals.runs} total=${report.totals.total} applicable=${report.totals.applicable} pass=${report.totals.passed} fail=${report.totals.failed} not_applicable=${report.totals.not_applicable} allOk=${report.allOk}`);
fs.mkdirSync(path.join(EXP_DIR, 'validation'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage25_model_structure_checks.json'), JSON.stringify(report, null, 2) + '\n');
fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'logs', 'stage25_model_checks.log'), lines.join('\n') + '\n');
process.exit(report.allOk ? 0 : 1);