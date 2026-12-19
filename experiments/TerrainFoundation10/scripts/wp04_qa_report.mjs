// Parse the playwright-cli raw eval output of scripts/qa_eval.js and write outputs/wp04/wp04_qa.json.
// Usage: node scripts/wp04_qa_report.mjs [raw.txt] [out.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const rawPath = path.resolve(process.argv[2] || path.join(ROOT, 'outputs/wp04/qa_raw.txt'));
const outPath = path.resolve(process.argv[3] || path.join(ROOT, 'outputs/wp04/wp04_qa.json'));

const raw = fs.readFileSync(rawPath, 'utf8');
const lines = raw.split(/\r?\n/);
const idx = lines.findIndex((l) => l.startsWith('### Result'));
if (idx < 0) throw new Error('No ### Result section in ' + rawPath);
const payloadLine = lines[idx + 1].trim();
const outer = JSON.parse(payloadLine); // JSON string returned by the async IIFE
const data = JSON.parse(outer);

const report = {
  schema: 'stage35-wp04-viewer-qa-v1',
  generated_at: new Date().toISOString(),
  browser: {
    tool: 'playwright-cli',
    engine: 'Chromium via Playwright',
    webgl: 'WebGL2 (renderer.capabilities.isWebGL2)',
  },
  server: 'python -m http.server 8791 --bind 127.0.0.1 (served experiments/TerrainFoundation10)',
  summary: data.summary,
  checks: data.checks,
  final_state: data.final_state,
  stage32_frame_states: data.stage32_frame_states || [],
};
fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
console.log('WP04_QA_SUMMARY', JSON.stringify(report.summary), 'frame_states=', report.stage32_frame_states.length);
if (report.summary.failed > 0) {
  for (const c of report.checks) if (c.status !== 'PASS') console.log('FAILED', c.id, c.detail);
  process.exit(1);
}
