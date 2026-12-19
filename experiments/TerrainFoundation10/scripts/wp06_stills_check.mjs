// WP-06 determinism / random-access check: renders the same frames twice in opposite order
// and compares PNG sha256. If the composition is a pure function of the frame index, the hashes match.
// Usage: node scripts/wp06_stills_check.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CWD = path.join(ROOT, 'visualization/remotion');
const CLI = path.join(CWD, 'node_modules/@remotion/cli/remotion-cli.js');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const STILL_DIR = path.join(ROOT, 'outputs/wp06/stills');
fs.mkdirSync(STILL_DIR, { recursive: true });

const FRAMES = [30, 150, 270, 400, 550, 700, 880, 1020];
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');

function renderStill(frame, fileName) {
  const outAbs = path.join(STILL_DIR, fileName);
  const outRel = '../../outputs/wp06/stills/' + fileName;
  execFileSync(process.execPath, [CLI, 'still', 'src/index.tsx', 'Stage35Lesson', outRel, `--frame=${frame}`, '--public-dir=public', `--browser-executable=${CHROME}`], { cwd: CWD, stdio: 'pipe' });
  if (!fs.existsSync(outAbs)) throw new Error('still not created: ' + outAbs);
  return outAbs;
}

const results = [];
for (const f of FRAMES) {
  const a = renderStill(f, `frame_${String(f).padStart(4, '0')}_passA.png`);
  results.push({ frame: f, passA: sha(a), fileA: 'outputs/wp06/stills/' + path.basename(a) });
}
for (const f of [...FRAMES].reverse()) {
  const b = renderStill(f, `frame_${String(f).padStart(4, '0')}_passB.png`);
  const r = results.find((x) => x.frame === f);
  r.passB = sha(b);
  r.fileB = 'outputs/wp06/stills/' + path.basename(b);
  r.equal = r.passA === r.passB;
}
// keep only one copy per frame (passA) to avoid duplicate large files; record both hashes in report
for (const r of results) {
  const bAbs = path.join(ROOT, r.fileB);
  if (fs.existsSync(bAbs)) fs.unlinkSync(bAbs);
  delete r.fileB;
}
const report = {
  schema: 'stage35-wp06-stills-check-v1',
  generated_at: new Date().toISOString(),
  composition: 'Stage35Lesson',
  note: 'Pass A renders frames ascending; pass B renders the same frames in descending order in fresh browser sessions. Equal sha256 means output depends only on the frame index (random access is reproducible).',
  frames: results,
  summary: { total: results.length, equal: results.filter((r) => r.equal).length, different: results.filter((r) => !r.equal).length },
};
fs.writeFileSync(path.join(ROOT, 'outputs/wp06/stills_check.json'), JSON.stringify(report, null, 2) + '\n');
console.log('WP06_STILLS_CHECK', JSON.stringify(report.summary));
if (report.summary.different > 0) process.exit(1);
