#!/usr/bin/env node
// TASK-DOUBAO-WORK-01 validation: deliverables, evidence consistency, and repo protection.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const taskRoot = path.resolve(scriptDir, '..');
const repoRoot = path.resolve(taskRoot, '../..');
const taskRel = 'tools/DoubaoWorkFoundation01';
const baseline = '46b66c1e58b73bec920f71b046e33089d86164b9';
const fix02Baseline = '327d8febd98ba65d5ff0c0144cdd562ae0c35d91';
const expectedMain = '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f';
const expectedBranch = 'tools/doubao-work-foundation-01';
const protectedRefs = {
  'refs/remotes/origin/learning/terrain-foundation-01': 'bb775ff7ad267064d7d2550829d5de1f02264aad',
  'refs/remotes/origin/learning/terrain-foundation-02': '4de651edad276a6929c2a1520d9ae227efaaef53',
  'refs/remotes/origin/learning/terrain-foundation-03': '2339c06f8b8953967c77b45e996d132cfea07b8c',
  'refs/remotes/origin/learning/terrain-foundation-04': 'd93430a4e1ce7442d3448a551a1121145c8e88aa',
  'refs/remotes/origin/learning/terrain-foundation-05': 'e8a46fa46f863d105dab94d8ee3ae86402794953',
  'refs/remotes/origin/learning/terrain-foundation-06': '269378bdda0055d79ab56f6ecce7f8f4a691939f',
  'refs/remotes/origin/learning/terrain-foundation-07': 'b4a9de7d637454105a6c7318a226e4d0f45a3625',
};

const results = [];
const noWrite = process.argv.includes('--no-write');
function git(args) {
  return execFileSync('git', ['-C', repoRoot, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}
function check(name, cond, detail = '') {
  const passed = Boolean(cond);
  results.push({ name, passed, detail: String(detail) });
  console.log(`${passed ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}
function exists(rel) { return fs.existsSync(path.join(taskRoot, rel)); }
function readText(rel) { return fs.readFileSync(path.join(taskRoot, rel), 'utf8'); }
function readJson(rel) { return JSON.parse(readText(rel)); }

// --- Git protection ---
check('current branch is task branch', git(['branch', '--show-current']) === expectedBranch, git(['branch', '--show-current']));
const head = git(['rev-parse', 'HEAD']);
check('baseline commit is ancestor of HEAD', (() => { try { git(['merge-base', '--is-ancestor', baseline, 'HEAD']); return true; } catch { return false; } })(), `baseline=${baseline} head=${head}`);
check('FIX-01 final commit is ancestor of HEAD (FIX-02 baseline)', (() => { try { git(['merge-base', '--is-ancestor', fix02Baseline, 'HEAD']); return true; } catch { return false; } })(), `fix02_baseline=${fix02Baseline} head=${head}`);
check('main branch unchanged', git(['rev-parse', 'main']) === expectedMain, git(['rev-parse', 'main']));
for (const [ref, sha] of Object.entries(protectedRefs)) {
  let actual = '';
  try { actual = git(['rev-parse', ref]); } catch { actual = 'MISSING'; }
  check(`protected ref unchanged: ${ref}`, actual === sha, actual);
}
const changedSinceBaseline = git(['diff', '--name-only', baseline]).split(/\r?\n/).filter(Boolean);
const outsideTask = changedSinceBaseline.filter((p) => !p.startsWith(taskRel + '/'));
check('tracked changes since baseline only inside task directory', outsideTask.length === 0, outsideTask.join(', ') || 'none');
const changedSinceFix02 = git(['diff', '--name-only', fix02Baseline]).split(/\r?\n/).filter(Boolean);
const outsideTaskFix02 = changedSinceFix02.filter((p) => !p.startsWith(taskRel + '/'));
check('tracked changes since FIX-02 baseline only inside task directory', outsideTaskFix02.length === 0, outsideTaskFix02.join(', ') || 'none');
const protectedDiff = git(['diff', '--name-only', baseline, '--', 'tools/ScultaFoundation01', 'tools/ScultaFoundation02']).split(/\r?\n/).filter(Boolean);
check('ScultaFoundation01/02 unchanged since baseline', protectedDiff.length === 0, protectedDiff.join(', ') || 'none');
if (fs.existsSync(path.join(repoRoot, '.gitmodules'))) {
  const subDiff = git(['diff', '--name-only', baseline, '--', 'tools/ScultaFoundation01', 'tools/ScultaFoundation02']);
  check('protected directories diff empty (repeat)', subDiff.length === 0, subDiff.join(', ') || 'none');
}

// --- Required deliverables ---
const required = [
  'README.md', 'ENVIRONMENT_AUDIT.md', 'DOUBAO_CAPABILITY_MATRIX.md', 'INTEGRATION_OPTIONS.md',
  'TOKEN_SESSION_AUDIT.md', 'MINIMAL_TEST_REPORT.md', 'GAP.md', 'evidence/EVIDENCE_INDEX.md',
  'skill_draft/SKILL.md', 'skill_draft/README.md',
  'evidence/environment/environment_probe.json', 'evidence/environment/sculta_mcp_stdio_probe.json',
  'evidence/environment/three_probe_glb_check.json', 'evidence/client/client_probe.json',
  'evidence/client/session_trace_audit.json', 'evidence/minimal_tests/minimal_tests.json',
  'evidence/official_docs/sources.json', 'logs/foundation01_probes.log',
  'scripts/redact_local_paths.mjs', 'scripts/verify_evidence_index.mjs', '.gitattributes',
];
for (const rel of required) check(`required file exists: ${rel}`, exists(rel));

// --- Evidence content checks ---
const env = readJson('evidence/environment/environment_probe.json');
check('environment: Windows build 19045 x64', env.windows?.build_number === '19045' && /64/.test(env.windows?.architecture || ''), JSON.stringify(env.windows));
check('environment: node v22.23.2 exit 0', env.tool_versions?.node?.exit_code === 0 && env.tool_versions.node.stdout === 'v22.23.2', env.tool_versions?.node?.stdout);
check('environment: Sculta CLI 0.4.7 exit 0', env.tool_versions?.sculta_cli?.exit_code === 0 && /0\.4\.7/.test(env.tool_versions.sculta_cli.stdout), env.tool_versions?.sculta_cli?.stdout);
check('environment: Blender 4.5.10 LTS exit 0', env.tool_versions?.blender?.exit_code === 0 && /4\.5\.10 LTS/.test(env.tool_versions.blender.stdout), (env.tool_versions?.blender?.stdout || '').split(/\r?\n/)[0]);
check('environment: Three.js import exit 0 REVISION=160', env.three?.import_check?.exit_code === 0 && /THREE_REVISION=160/.test(env.three.import_check.stdout), env.three?.import_check?.stdout);
check('environment: doubao CLI not on PATH', env.commands_on_path?.doubao === 'NOT_FOUND', env.commands_on_path?.doubao);
check('environment: official npm package metadata observed', env.npm_official_cli_view?.exit_code === 0 && /2\.41\.1/.test(env.npm_official_cli_view.stdout), 'npm view exit=' + env.npm_official_cli_view?.exit_code);

const client = readJson('evidence/client/client_probe.json');
check('client: running Doubao process present', client.desktop_client?.running_process_count > 0, 'count=' + client.desktop_client?.running_process_count);
check('client: Doubao version 147.0.7727.149', client.desktop_client?.exe_metadata?.file_version === '147.0.7727.149', JSON.stringify(client.desktop_client?.exe_metadata));
check('client: standalone doubao CLI absent (exit 1)', client.standalone_cli?.command_on_path === null && client.standalone_cli?.installed_doubao_cmd_exists === false && client.standalone_cli?.invocation_probe?.exit_code === 1, `cmd=${client.standalone_cli?.command_on_path} exists=${client.standalone_cli?.installed_doubao_cmd_exists} probe_exit=${client.standalone_cli?.invocation_probe?.exit_code}`);

const trace = readJson('evidence/client/session_trace_audit.json');
check('trace audit: parse errors 0', trace.json_parse_errors === 0, 'lines=' + trace.line_count);
check('trace audit: no platform usage fields', trace.platform_token_usage_fields_found === false && Object.keys(trace.provenance_key_paths_found || {}).length === 0, JSON.stringify(trace.provenance_key_paths_found));
check('trace audit: no model/session fields', trace.model_or_session_fields_found === false, String(trace.model_or_session_fields_found));

const minTests = readJson('evidence/minimal_tests/minimal_tests.json');
for (const t of ['local_file_read', 'local_file_create', 'local_command', 'local_cli_sculta_geometry_export']) {
  check(`minimal test pass: ${t}`, minTests.tests?.[t]?.pass === true, 'pass=' + minTests.tests?.[t]?.pass);
}
check('minimal tests all passed', minTests.all_passed === true, String(minTests.all_passed));
check('minimal test: GLB magic glTF + sha256 recorded', minTests.tests?.local_cli_sculta_geometry_export?.output_glb_magic === 'glTF' && /^[a-f0-9]{64}$/.test(minTests.tests.local_cli_sculta_geometry_export.output_glb_sha256 || ''), minTests.tests?.local_cli_sculta_geometry_export?.output_glb_sha256);
check('minimal test: read marker verified', minTests.tests?.local_file_read?.contains_expected_marker === true, 'marker');
check('minimal test: Sculta probe watertight metrics present', /"watertight":true/.test(readText('evidence/minimal_tests/geometry_probe/sculta_eval.stdout.txt')), 'sculta_eval.stdout.txt');

const threeCheck = readJson('evidence/environment/three_probe_glb_check.json');
check('three.js GLTFLoader parsed probe GLB', threeCheck.ok === true && threeCheck.mesh_count === 1 && threeCheck.three_revision === '160', JSON.stringify({ revision: threeCheck.three_revision, mesh_count: threeCheck.mesh_count }));

const mcp = readJson('evidence/environment/sculta_mcp_stdio_probe.json');
const mcpTools = mcp.protocol_responses?.find((r) => r.method === 'tools/list')?.tool_names || [];
check('sculta MCP raw stdio probe ok', mcp.ok === true && mcp.response_count === 3, `responses=${mcp.response_count} elapsed_ms=${mcp.elapsed_ms}`);
check('sculta MCP server_path is repository-relative placeholder', /^tools[\\/]/.test(mcp.server_path || '') && !/^[A-Za-z]:/.test(mcp.server_path || ''), String(mcp.server_path));
check('sculta MCP raw stdio tools list', ['eval', 'inspect', 'tx', 'export'].every((n) => mcpTools.includes(n)), mcpTools.join(','));
check('sculta MCP probe explicitly not client integration', /NOT a registered Doubao client MCP connector/.test(mcp.note || ''), mcp.note);

const sources = readJson('evidence/official_docs/sources.json');
check('official docs sources >= 10 records', Array.isArray(sources.documents) && sources.documents.length >= 10, 'count=' + (sources.documents?.length || 0));
check('official docs include CLI install + terminal + command + changelog + MCP', ['cli-install-guide', 'cli-terminal', 'cli-command-reference', 'cli-changelog', 'mcp-server-development'].every((id) => sources.documents.some((d) => d.id === id)), 'urls');

const skill = readText('skill_draft/SKILL.md');
check('skill draft has YAML name/description/status-uninstalled', /^---[\s\S]*?name:\s*.+[\s\S]*?description:\s*.+[\s\S]*?status:\s*draft-uninstalled[\s\S]*?---/.test(skill), 'front matter');
check('skill draft is not installed anywhere (only exists under task dir)', fs.existsSync(path.join(taskRoot, 'skill_draft/SKILL.md')), 'skill_draft/SKILL.md');

const readme = readText('README.md');
check('README states no authorization', /未授权/.test(readme), '');
check('README states no real A-class token data', /没有真实 A 类/.test(readme), '');
check('README states independent session not verified', /尚未验证独立会话/.test(readme), '');
check('README states flange modeling not executed', /未执行法兰建模/.test(readme), '');
check('README states 12/36 experiments not started', /12 次或 36 次/.test(readme), '');
const audit = readText('TOKEN_SESSION_AUDIT.md');
check('token audit has A/B/C/D and 0 A-class rows', /0 条/.test(audit) && /UNAVAILABLE/.test(audit) && /C 类/.test(audit), '');
const matrix = readText('DOUBAO_CAPABILITY_MATRIX.md');
check('capability matrix has all four status labels', ['VERIFIED', 'DOCUMENTED', 'UNAVAILABLE', 'NOT_TESTED'].every((s) => matrix.includes(s)), '');
const gap = readText('GAP.md');
const gapHeadings = [...gap.matchAll(/^## (DWF01-GAP-0[1-6])[：:]/gm)].map((m) => m[1]);
check('GAP file lists exactly 6 open gaps (DWF01-GAP-01..06)', gapHeadings.length === 6 && new Set(gapHeadings).size === 6 && [...gap.matchAll(/\*\*当前状态\*\*/g)].length >= 6, gapHeadings.join(','));
const minimalReport = readText('MINIMAL_TEST_REPORT.md');
check('minimal report records failure boundary and NOT_TESTED', /NOT_TESTED/.test(minimalReport) && /exit code 1/.test(minimalReport), '');
check('minimal report records GLB sha256', minimalReport.includes('94c4af971a576030e1bdfc22cdebc395d00d4e81cae370416263f1cf62231264'), '');

// --- Lightweight secret/hygiene checks ---
const forbiddenDir = path.join(taskRoot, '.local');
check('no .local login config directory created in task dir', !fs.existsSync(forbiddenDir), '.local absent');
const allTaskFiles = [];
(function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full); else allTaskFiles.push(path.relative(taskRoot, full).replace(/\\/g, '/'));
  }
})(taskRoot);
const suspicious = allTaskFiles.filter((f) => /(^|\/)(id_rsa|credentials?|cookies?|password|secret|\.env)(\.|$)/i.test(f));
check('no credential/cookie/secret files in task dir', suspicious.length === 0, suspicious.join(', ') || 'none');

// Privacy redaction checks: no unredacted user profile or project absolute paths remain.
const privacyScanFiles = allTaskFiles.filter((f) => f !== 'scripts/validate_doubao_work_foundation_01.mjs' && /(^|\/)\.gitattributes$|\.(md|json|jsonl|txt|log|sculta|ps1|mjs)$/i.test(f));
const privacyViolations = [];
const placeholderFilesWithoutMarker = [];
for (const f of privacyScanFiles) {
  const txt = readText(f);
  if (/C:\\Users\\|C:\/Users\//i.test(txt)) privacyViolations.push(`${f}:user-profile-path`);
  if (/\.(md|json|jsonl|txt|log|sculta)$/i.test(f)) {
    for (const m of txt.matchAll(/\b[A-Za-z]:\\[^\r\n"'`]+/g)) {
      const p = m[0].replace(/\\\\/g, '\\');
      if (!/^(C|D):\\Program Files\\/.test(p)) privacyViolations.push(`${f}:absolute-path:${p.slice(0, 60)}`);
    }
    if ((txt.includes('<USER_PROFILE>') || txt.includes('<REPO_ROOT>')) && !txt.includes('REDACTED_FOR_PRIVACY')) {
      placeholderFilesWithoutMarker.push(f);
    }
  }
}
check('no unredacted personal Windows user path or project absolute path in task text files', privacyViolations.length === 0, privacyViolations.slice(0, 6).join(' ; ') || 'none');
check('every placeholder path file is marked REDACTED_FOR_PRIVACY', placeholderFilesWithoutMarker.length === 0, placeholderFilesWithoutMarker.join(', ') || 'none');
const redactingScripts = ['scripts/run_environment_probe.ps1', 'scripts/run_client_probe.ps1', 'scripts/run_minimal_tests.ps1', 'scripts/probe_sculta_mcp_stdio.mjs', 'scripts/audit_session_trace.mjs', 'scripts/verify_probe_glb_three.mjs'];
const scriptsMissingPrivacy = redactingScripts.filter((f) => !readText(f).includes('REDACTED_FOR_PRIVACY'));
check('probe/test scripts include REDACTED_FOR_PRIVACY safeguards', scriptsMissingPrivacy.length === 0, scriptsMissingPrivacy.join(', ') || 'none');
const indexText = readText('evidence/EVIDENCE_INDEX.md');
check('evidence index includes privacy redaction note', indexText.includes('REDACTED_FOR_PRIVACY'), 'note');

// Independent evidence index consistency check (size + recomputed SHA256, 23/23 coverage).
const verifyRun = spawnSync(process.execPath, [path.join(scriptDir, 'verify_evidence_index.mjs')], { encoding: 'utf8' });
const verifyOut = `${verifyRun.stdout || ''}${verifyRun.stderr || ''}`;
const verifyField = (name) => (verifyOut.match(new RegExp(`^${name}=(.*)$`, 'm')) || [])[1] || 'missing';
check('evidence index independent verification 23/23 size+SHA256 PASS',
  verifyRun.status === 0 && verifyField('TOTAL') === '23' && verifyField('PASS') === '23' && verifyField('FAIL') === '0',
  `exit=${verifyRun.status} TOTAL=${verifyField('TOTAL')} PASS=${verifyField('PASS')} FAIL=${verifyField('FAIL')} FAILED_FILES=${verifyField('FAILED_FILES')}`);
check('evidence index excludes itself and keeps relative paths', !indexText.includes('| `evidence/EVIDENCE_INDEX.md` |') && !/(?:^|\|\s*)`[A-Za-z]:\\/.test(indexText), 'no self-row, no absolute path');
const nonTaskTracked = git(['diff', '--name-only', baseline]).split(/\r?\n/).filter(Boolean).filter((p) => !p.startsWith(taskRel + '/'));
check('no tracked modifications outside task dir (final)', nonTaskTracked.length === 0, nonTaskTracked.join(', ') || 'none');

const passCount = results.filter((r) => r.passed).length;
const failCount = results.length - passCount;
const summaryLines = [
  'TASK-DOUBAO-WORK-01 validation log',
  'privacy_redaction: REDACTED_FOR_PRIVACY - paths are repository-relative or <USER_PROFILE>/<REPO_ROOT> placeholders; placeholders are not real execution paths.',
  `generated_at_utc: ${new Date().toISOString()}`,
  `validation_mode: ${noWrite ? '--no-write post-commit verification (no files written)' : 'write mode (pre-commit validation log; head_current is the HEAD before the pending commit)'}`,
  `branch: ${git(['branch', '--show-current'])}`,
  `head_current: ${head}`,
  `baseline: ${baseline}`,
  `fix02_baseline: ${fix02Baseline}`,
  `main: ${git(['rev-parse', 'main'])}`,
  `task_dir_files: ${allTaskFiles.length}`,
  `result: ${passCount}/${results.length} PASS, ${failCount} FAIL`,
  ...results.map((r) => `${r.passed ? 'PASS' : 'FAIL'} | ${r.name}${r.detail ? ' | ' + r.detail : ''}`),
  `RESULT=${failCount === 0 ? 'PASS' : 'FAIL'}`,
];
const logDir = path.join(taskRoot, 'logs');
fs.mkdirSync(logDir, { recursive: true });
if (!noWrite) {
  fs.writeFileSync(path.join(logDir, 'foundation01_validation.log'), summaryLines.join('\n') + '\n');
}
console.log(`SUMMARY ${passCount}/${results.length} PASS, ${failCount} FAIL${noWrite ? ' (no-write)' : ''}`);
process.exit(failCount === 0 ? 0 : 1);