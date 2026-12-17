#!/usr/bin/env node
/**
 * Validate the blocked-state deliverables and repository protection for
 * TASK-SCULTA-02-AGENT-EXEC-02. Passing this script validates the honesty and
 * completeness of the investigation/blocking package; it does NOT validate an
 * end-to-end Agent pilot (which requires user authorization).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const taskRoot = path.resolve(scriptDir, '..');
const repoRoot = path.resolve(taskRoot, '../../../..');
const taskRel = 'tools/ScultaFoundation02/agent_execution/agent-exec-02';
const baseline = '5a05b64deae921af0e2681882bb3a558daa43e78';
const expectedMain = '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f';
const expectedBranch = 'tools/sculta-foundation-02-agent-exec-02';
const protectedStageRefs = {
  'refs/remotes/origin/learning/terrain-foundation-01': 'bb775ff7ad267064d7d2550829d5de1f02264aad',
  'refs/remotes/origin/learning/terrain-foundation-02': '4de651edad276a6929c2a1520d9ae227efaaef53',
  'refs/remotes/origin/learning/terrain-foundation-03': '2339c06f8b8953967c77b45e996d132cfea07b8c',
  'refs/remotes/origin/learning/terrain-foundation-04': 'd93430a4e1ce7442d3448a551a1121145c8e88aa',
  'refs/remotes/origin/learning/terrain-foundation-05': 'e8a46fa46f863d105dab94d8ee3ae86402794953',
  'refs/remotes/origin/learning/terrain-foundation-06': '269378bdda0055d79ab56f6ecce7f8f4a691939f',
  'refs/remotes/origin/learning/terrain-foundation-07': 'b4a9de7d637454105a6c7318a226e4d0f45a3625'
};

const results = [];
function git(args) {
  return execFileSync('git', ['-C', repoRoot, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}
function check(name, condition, detail = '') {
  results.push({ name, passed: Boolean(condition), detail: String(detail) });
  console.log(`${condition ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}
function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(taskRoot, rel), 'utf8'));
}
function exists(rel) {
  return fs.existsSync(path.join(taskRoot, rel));
}

check('branch is tools/sculta-foundation-02-agent-exec-02', git(['branch', '--show-current']) === expectedBranch, git(['branch', '--show-current']));
let baselineAncestor = false;
try { git(['merge-base', '--is-ancestor', baseline, 'HEAD']); baselineAncestor = true; } catch {}
check('baseline is ancestor of HEAD', baselineAncestor, baseline);
check('local main unchanged', git(['rev-parse', 'main']) === expectedMain, git(['rev-parse', 'main']));
let remoteMain = '';
try { remoteMain = git(['rev-parse', 'refs/remotes/origin/main']); } catch {}
check('origin/main unchanged', remoteMain === expectedMain, remoteMain || 'missing');

for (const [ref, expected] of Object.entries(protectedStageRefs)) {
  let actual = '';
  try { actual = git(['rev-parse', ref]); } catch {}
  check(`protected ref unchanged: ${ref}`, actual === expected, actual || 'missing');
}

// No tracked changes outside the new task directory from baseline or in working tree.
const outsideDiff = git(['diff', '--name-only', baseline, '--', '.', `:(exclude)${taskRel}`]);
check('no tracked file outside agent-exec-02 differs from baseline', outsideDiff === '', outsideDiff.replaceAll('\n', ', '));
const workingDiff = git(['diff', '--name-only', '--', '.']);
const workingOutside = workingDiff.split('\n').filter(Boolean).filter((file) => !file.startsWith(taskRel + '/'));
check('no tracked working-tree changes outside agent-exec-02', workingOutside.length === 0, workingOutside.join(', '));
const stagedDiff = git(['diff', '--cached', '--name-only', '--', '.']);
const stagedOutside = stagedDiff.split('\n').filter(Boolean).filter((file) => !file.startsWith(taskRel + '/'));
check('no staged changes outside agent-exec-02', stagedOutside.length === 0, stagedOutside.join(', '));

const requiredDocs = [
  'README.md', 'RUNNER_OPTIONS.md', 'AUTH_SETUP.md', 'USAGE_CAPTURE.md',
  'SESSION_ISOLATION.md', 'PILOT_FLANGE.md', 'VALIDATION_REPORT.md', 'GAP.md',
  'logs/auth_probe.log', 'logs/pilot_agent.log', 'logs/validation.log', 'logs/capture_usage_tests.log',
  'scripts/capture_usage.mjs', 'scripts/test_capture_usage.mjs', 'scripts/validate_agent_exec_02.mjs'
];
for (const rel of requiredDocs) check(`required file exists: ${rel}`, exists(rel));

const auth = readJson('evidence/auth/auth_status.json');
check('auth status is honestly blocked', auth.evidence_status === 'INVESTIGATION_ONLY_BLOCKED_BY_AUTH', auth.evidence_status);
check('auth probe observed authentication required', auth.bundled_cli_auth_required === true && auth.authenticated === false);
check('no session or usage claimed before authorization', auth.bundled_cli_session_id === null && auth.bundled_cli_usage === null);
check('no credentials read or copied recorded', auth.credentials_read_or_copied === false);

const usage = readJson('evidence/usage/usage_capture_status.json');
check('usage status is blocked/UNAVAILABLE', usage.evidence_status === 'USAGE_UNAVAILABLE' && usage.input_tokens === 'UNAVAILABLE' && usage.output_tokens === 'UNAVAILABLE' && usage.total_tokens === 'UNAVAILABLE');

const sessions = readJson('evidence/sessions/session_status.json');
check('session isolation honestly not verified', sessions.evidence_status === 'NOT_VERIFIED_BLOCKED_BY_AUTH' && sessions.verified_session_count === 0);

const pilot = readJson('evidence/pilot/pilot_status.json');
check('pilot honestly not executed', pilot.evidence_status === 'NOT_EXECUTED_BLOCKED_BY_AUTH' && pilot.agent_runs_completed === 0);

const pilotFiles = fs.readdirSync(path.join(taskRoot, 'evidence/pilot'));
check('no fabricated model artifact in evidence/pilot', !pilotFiles.some((file) => /\.(glb|gltf|blend)$/i.test(file)), pilotFiles.join(', '));

const authLog = fs.readFileSync(path.join(taskRoot, 'logs/auth_probe.log'), 'utf8');
check('auth log contains real auth-required evidence', authLog.includes('Authentication required'));
const pilotLog = fs.readFileSync(path.join(taskRoot, 'logs/pilot_agent.log'), 'utf8');
check('pilot log records NOT_EXECUTED, not a fake run', pilotLog.includes('NOT_EXECUTED'));

const gapText = fs.readFileSync(path.join(taskRoot, 'GAP.md'), 'utf8');
const gapIds = ['SCULTA-GAP-040', 'SCULTA-GAP-041', 'SCULTA-GAP-042', 'SCULTA-GAP-043'];
const requiredGapFields = ['问题描述', '影响范围', '证据', '当前状态', '解决条件', '后续建议'];
function extractGapSection(text, gapId) {
  const lines = text.split(/\r?\n/);
  const headingPattern = new RegExp(`^##\\s+${gapId}(?:\\b|[：:])`);
  const start = lines.findIndex((line) => headingPattern.test(line));
  if (start === -1) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^##\s+/.test(lines[i])) { end = i; break; }
  }
  return lines.slice(start, end).join('\n');
}
for (const gapId of gapIds) {
  const section = extractGapSection(gapText, gapId);
  check(`GAP present: ${gapId}`, Boolean(section), section ? 'section found' : 'missing heading');
  const missingFields = section ? requiredGapFields.filter((field) => !section.includes(field)) : requiredGapFields;
  check(`GAP required fields present: ${gapId}`, Boolean(section) && missingFields.length === 0, missingFields.length === 0 ? requiredGapFields.join(', ') : `missing: ${missingFields.join(', ')}`);
}
const legacyGapHeadings = [...gapText.matchAll(/^##\s+(SCULTA-GAP-(\d{3}))/gm)]
  .map((match) => Number(match[2]))
  .filter((num) => num >= 1 && num <= 39);
check('no GAP-001..039 section added or modified in task GAP.md', legacyGapHeadings.length === 0, legacyGapHeadings.join(', '));
const historicalGapDiff = git(['diff', '--name-only', baseline, '--', 'tools/ScultaFoundation02/agent_execution/GAP.md']);
check('historical AGENT-EXEC-01 GAP file unchanged from baseline', historicalGapDiff === '', historicalGapDiff.replaceAll('\n', ', '));

const captureTests = spawnSync(process.execPath, [path.join(taskRoot, 'scripts/test_capture_usage.mjs')], { encoding: 'utf8' });
const captureOutput = captureTests.stdout || '';
const captureSummary = captureOutput.trim().split(/\r?\n/).filter(Boolean).pop() || '';
check('capture_usage synthetic parser tests pass (12 cases)', captureTests.status === 0 && /SUMMARY total=12 passed=12 failed=0/.test(captureSummary), captureSummary || (captureTests.stderr || '').trim());
const requiredCaptureBoundaryCases = [
  '05_platform_omits_total_computes_normalized',
  '08_total_string_rejected',
  '09_total_negative_rejected',
  '10_total_decimal_rejected',
  '11_total_null_rejected_not_omitted',
  '12_total_non_finite_rejected'
];
const missingCaptureBoundaryCases = requiredCaptureBoundaryCases.filter((name) => !captureOutput.includes(`PASS | ${name} |`));
check('capture_usage boundary tests executed: omitted/string/negative/decimal/null/non-finite total', missingCaptureBoundaryCases.length === 0, missingCaptureBoundaryCases.length === 0 ? requiredCaptureBoundaryCases.join(', ') : `missing: ${missingCaptureBoundaryCases.join(', ')}`);

const usageDirFiles = fs.readdirSync(path.join(taskRoot, 'evidence/usage'));
const formalAUsageFiles = usageDirFiles.filter((file) => {
  if (!file.endsWith('.json') || file === 'usage_capture_status.json') return false;
  try {
    const content = JSON.parse(fs.readFileSync(path.join(taskRoot, 'evidence/usage', file), 'utf8'));
    return content.evidence_status === 'CAPTURED_A_CLASS';
  } catch { return true; }
});
check('no real or synthetic A-class usage record exists in evidence/usage', formalAUsageFiles.length === 0, formalAUsageFiles.join(', '));

// Sensitive credential filename check in task tree (excluding ignored .local).
function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.local') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else acc.push(path.relative(taskRoot, full).replaceAll('\\', '/'));
  }
  return acc;
}
const allFiles = walk(taskRoot);
const suspicious = allFiles.filter((rel) => /(^|\/)(auth\.json|credentials[^/]*|cookies[^/]*|[^/]*\.cookie)$/i.test(rel));
check('no credential files committed under task directory', suspicious.length === 0, suspicious.join(', '));

const validationReport = fs.readFileSync(path.join(taskRoot, 'VALIDATION_REPORT.md'), 'utf8');
check('validation report does not claim end-to-end pass', /NOT PASSED|BLOCKED/i.test(validationReport) && !/END_TO_END_PASSED/.test(validationReport));

const failed = results.filter((r) => !r.passed);
const summary = {
  validated_at: new Date().toISOString(),
  scope: 'FIX-01/FIX-02/FIX-03 blocked-state package, GAP auto-validation, capture parser boundary tests, and repository protection',
  total_checks: results.length,
  passed: results.length - failed.length,
  failed: failed.length,
  overall: failed.length === 0 ? 'BLOCKED_STATE_PACKAGE_VALID' : 'VALIDATION_FAILED',
  note: 'This result does not mean authorization, usage capture, session isolation, or the flange pilot passed.'
};
const logLines = [
  ...results.map((r) => `${r.passed ? 'PASS' : 'FAIL'} | ${r.name}${r.detail ? ' | ' + r.detail : ''}`),
  `SUMMARY ${JSON.stringify(summary)}`
];
fs.writeFileSync(path.join(taskRoot, 'logs/validation.log'), logLines.join('\n') + '\n', 'utf8');
console.log(`SUMMARY ${JSON.stringify(summary)}`);
process.exit(failed.length === 0 ? 0 : 1);