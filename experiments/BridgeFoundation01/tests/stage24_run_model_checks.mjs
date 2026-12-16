// Stage 24 结构/参数/连接/拆解检查执行器（五个场景 × standard/wide）
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const Model = require('../src/core/stage24/model24.js');
const Checks = require('../src/validation/stage24_checks.js');
const B24 = global.BRIDGEPARAMS24;

const lines = [];
const log = s => { lines.push(s); console.log(s); };
const report = {
  stage: 24,
  generated_at: new Date().toISOString(),
  checker: 'experiments/BridgeFoundation01/src/validation/stage24_checks.js',
  truthfulness_level: B24.meta.truthfulness_level,
  truthfulness_note: B24.meta.engineering_boundary,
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
    log(`${id}/${variant}\tcomponents=${m.components.length}\trelations=${m.relations.length}\thash=${m.hash}\ttotal=${res.total}\tP=${res.passed}\tF=${res.failed}\tNA=${res.not_applicable}\tok=${res.ok}`);
    for (const r of res.results) {
      if (r.status === 'FAIL') log(`  FAIL ${r.id} ${r.title}: ${r.detail}`);
    }
  }
}
report.allOk = report.allOk && report.totals.failed === 0 && report.totals.passed === report.totals.applicable;
log(`STAGE24_MODEL_CHECKS runs=${report.totals.runs} total=${report.totals.total} applicable=${report.totals.applicable} pass=${report.totals.passed} fail=${report.totals.failed} not_applicable=${report.totals.not_applicable} allOk=${report.allOk}`);
fs.mkdirSync(path.join(EXP_DIR, 'validation'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage24_model_structure_checks.json'), JSON.stringify(report, null, 2) + '\n');
fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'logs', 'stage24_model_checks.log'), lines.join('\n') + '\n');
process.exit(report.allOk ? 0 : 1);