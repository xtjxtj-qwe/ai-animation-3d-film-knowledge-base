import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');

const RUN_ID = `stage23-archive-${new Date().toISOString().replace(/[-:.TZ]/g, '')}-${process.pid}`;
const INITIAL_CLEAN_TARGETS = [
  'logs/archive_final_audit.log',
];
const POST_STEP1_CLEAN_TARGETS = [
  'validation/render_manifest.json',
  'validation/archive_consistency_report.json',
  'logs/render_manifest.log',
  'logs/archive_consistency.log',
];
const env = { ...process.env, STAGE23_ARCHIVE_RUN_ID: RUN_ID, STAGE23_ARCHIVE_FRESH_LOG: '1' };
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

for (const relTarget of INITIAL_CLEAN_TARGETS) {
  const full = path.join(EXP, relTarget);
  if (fs.existsSync(full)) fs.rmSync(full, { force: true });
}
console.log(`[archive-flow] run_id=${RUN_ID} fresh-log mode enabled; step1 overwrites document_path_report/document_path_check.log, then removes stale step2/step3 reports+logs before regenerating them unidirectionally`);

async function runStep(label, script, args = []) {
  console.log(`[archive-flow] ${label}: node tests/${script}${args.length ? ' ' + args.join(' ') : ''}`);
  const result = spawnSync(process.execPath, [path.join(__dirname, script), ...args], {
    cwd: EXP,
    env,
    encoding: 'utf8',
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) throw new Error(`${label} exited with status ${result.status}`);
  return result;
}

(async () => {
  try {
    await runStep('step1 document path check', 'check_document_paths.mjs');
    for (const relTarget of POST_STEP1_CLEAN_TARGETS) {
      const full = path.join(EXP, relTarget);
      if (fs.existsSync(full)) fs.rmSync(full, { force: true });
    }
    console.log(`[archive-flow] removed stale step2/step3 targets: ${POST_STEP1_CLEAN_TARGETS.join(', ')}`);
    await delay(40);
    await runStep('step2 render manifest', 'write_render_manifest.mjs');
    await delay(40);
    await runStep('step3 archive consistency', 'check_stage23_archive.mjs');
    await delay(40);

    console.log('[archive-flow] step4 read-only final audit: node tests/audit_archive_evidence.mjs');
    const auditResult = spawnSync(process.execPath, [path.join(__dirname, 'audit_archive_evidence.mjs')], {
      cwd: EXP,
      env,
      encoding: 'utf8',
    });
    const auditLogText = (auditResult.stdout || '') + (auditResult.stderr || '');
    fs.writeFileSync(path.join(EXP, 'logs', 'archive_final_audit.log'), auditLogText, 'utf8');
    if (auditResult.stdout) process.stdout.write(auditResult.stdout);
    if (auditResult.stderr) process.stderr.write(auditResult.stderr);
    if (auditResult.status !== 0) throw new Error(`step4 read-only final audit exited with status ${auditResult.status}`);
    console.log(`[archive-flow] PASS run_id=${RUN_ID} unidirectional sequence complete: document_path -> render_manifest -> archive_consistency -> read_only_audit`);
  } catch (error) {
    console.error(`[archive-flow] FAIL: ${error.message}`);
    process.exit(1);
  }
})();