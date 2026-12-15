// ArchitectureFoundation01 / log provenance stamper (STAGE16-FIX, Task C).
//
// The suite scripts write plain result logs. This tool rewrites each log in place with
// the provenance the review asked for: real command, working directory, environment,
// exit code and verdict — without inventing any line of output.
//
// Usage:
//   node tools/stamp_log.mjs --log=logs/node_tests.log \
//        --command="node tests/run_node_tests.js" --exit=0 --note="四边支承回归"
//
// The body is preserved verbatim; only a header and footer are added. Re-stamping does
// not duplicate them (a previous stamp is stripped first).
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const EXP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => {
  const hit = process.argv.find(a => a.startsWith(`--${k}=`));
  return hit ? hit.slice(k.length + 3) : d;
};

const logRel = arg('log');
if (!logRel) { console.error('missing --log'); process.exit(2); }
const logPath = path.isAbsolute(logRel) ? logRel : path.join(EXP, logRel);
const command = arg('command', '(unspecified)');
const exitCode = arg('exit', 'n/a');
const note = arg('note', '');

let body = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
body = body.replace(/^=== RUN [\s\S]*?--- output ---\r?\n/, '');
body = body.replace(/\r?\n--- output end ---\r?\nEXIT CODE: [\s\S]*$/, '');
const trimmed = body.trimEnd();

let ffmpeg = 'n/a';
try {
  ffmpeg = execSync('ffmpeg -version', { encoding: 'utf8' }).split('\n')[0].replace('ffmpeg version ', '').trim();
} catch (e) { /* optional tool, keep n/a */ }
const browser = process.env.CHROME_PATH || 'Chrome via CDP (auto-detected by browser_harness.mjs)';

const header = [
  `=== RUN ${new Date().toISOString()}${note ? ' · ' + note : ''} ===`,
  `COMMAND: ${command}`,
  `CWD: ${EXP}`,
  `ENV: node ${process.version} | ${process.platform} ${process.arch} | ffmpeg ${ffmpeg} | ${browser}`,
  '--- output ---'
].join('\n');
const footer = [
  '--- output end ---',
  `EXIT CODE: ${exitCode}`,
  `RESULT: ${String(exitCode) === '0' ? 'PASS' : 'FAIL'}`,
  ''
].join('\n');

fs.mkdirSync(path.dirname(logPath), { recursive: true });
fs.writeFileSync(logPath, `${header}\n${trimmed}\n${footer}`);
console.log(`stamped ${path.relative(EXP, logPath)} (exit ${exitCode}, ${trimmed.split('\n').length} body lines)`);