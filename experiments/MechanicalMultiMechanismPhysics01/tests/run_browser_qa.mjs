// Stage 15 browser QA runner.
//
// Launches headless Chrome against the real Stage 15 scene, waits for the deterministic boot, then
// evaluates tests/browser_checks.js inside the page and records the JSON result.
//
//   node tests/run_browser_qa.mjs
//
// Exit code 0 only when every in-page assertion passed and the page logged no uncaught error.
import fs from 'node:fs';
import path from 'node:path';
import { startSession, EXP_DIR, sleep } from './browser_harness.mjs';

const sceneRel = 'experiments/MechanicalMultiMechanismPhysics01/src/scenes/multi_mechanism_physics.html';
const tracePath = path.join(EXP_DIR, 'validation', 'nominal_trace.json');
const checksPath = path.join(EXP_DIR, 'tests', 'browser_checks.js');
const outJson = path.join(EXP_DIR, 'tests', 'browser_test_results.json');
const outLog = path.join(EXP_DIR, 'logs', 'browser_tests.log');

const lines = [];
function log(s) { lines.push(s); console.log(s); }

async function main() {
  const trace = JSON.parse(fs.readFileSync(tracePath, 'utf8'));
  const expected = {
    hashes: trace.trace.map(r => r.hash),
    x_at: {
      '0': trace.trace[0].workpiece.x,
      '40': trace.trace[40].workpiece.x,
      '143': trace.trace[143].workpiece.x
    }
  };

  const s = await startSession({ debugPort: 9334, scenePath: sceneRel });
  log(`[browser-qa] chrome up, serving ${s.port}`);

  await s.navigate(s.sceneUrl(sceneRel, 'frame=0&view=overview'));
  const t0 = Date.now();
  await s.waitReady(120000);
  log(`[browser-qa] scene ready in ${((Date.now() - t0) / 1000).toFixed(1)}s, opening errors: ${s.pageErrors.length}`);

  const src = fs.readFileSync(checksPath, 'utf8');
  await s.evaluate(src);
  const qa = await s.evaluate(`window.__browserQA(${JSON.stringify(expected)})`);

  const pageErrors = s.pageErrors.slice();
  const payload = {
    stage: 15,
    generated_at: new Date().toISOString(),
    viewport: '1280x720',
    scene: sceneRel,
    node_baseline: 'validation/nominal_trace.json',
    headless: true,
    renderer_note: 'independent CDP frame adapter, not the official HyperFrames Runtime',
    total: qa.total + 1,
    passed: qa.passed + (pageErrors.length === 0 ? 1 : 0),
    failed: qa.failed + (pageErrors.length === 0 ? 0 : 1),
    results: qa.results.concat([{
      group: 'B7-errors',
      name: 'no uncaught page error or console error during the run',
      ok: pageErrors.length === 0,
      detail: pageErrors.length ? { errors: pageErrors.slice(0, 5) } : null
    }]),
    pageErrors
  };

  fs.mkdirSync(path.dirname(outJson), { recursive: true });
  fs.writeFileSync(outJson, JSON.stringify(payload, null, 2));

  for (const r of payload.results) {
    log(`[${r.ok ? 'PASS' : 'FAIL'}] ${r.group} :: ${r.name}${r.ok ? '' : ' -> ' + (r.error || JSON.stringify(r.detail))}`);
  }
  log(`[browser-qa] ${payload.passed}/${payload.total} passed, ${payload.failed} failed`);
  if (pageErrors.length) log('[browser-qa] page errors:\n' + pageErrors.slice(0, 5).join('\n'));

  fs.mkdirSync(path.dirname(outLog), { recursive: true });
  fs.writeFileSync(outLog, lines.join('\n') + '\n');

  await s.close();
  await sleep(200);
  process.exitCode = payload.failed === 0 ? 0 : 1;
}

main().catch(async e => {
  log('[browser-qa] CRASHED: ' + (e && e.stack ? e.stack : e));
  fs.mkdirSync(path.dirname(outJson), { recursive: true });
  fs.writeFileSync(outJson, JSON.stringify({
    stage: 15, total: 1, passed: 0, failed: 1,
    results: [{ group: 'harness', name: 'browser QA crashed', ok: false, error: String(e && e.message ? e.message : e) }],
    pageErrors: []
  }, null, 2));
  fs.mkdirSync(path.dirname(outLog), { recursive: true });
  fs.writeFileSync(outLog, lines.join('\n') + '\n');
  process.exitCode = 2;
});