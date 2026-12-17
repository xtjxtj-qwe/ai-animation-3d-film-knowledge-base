#!/usr/bin/env node
// TASK-DOUBAO-WORK-02 validation: official CLI isolation, auth, minimal call,
// token audit, independent flange Agent dry-run, evidence index, privacy, and repo protection.
// Privacy note: REDACTED_FOR_PRIVACY - this script prints repository-relative paths or placeholders only.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const taskRoot = path.resolve(scriptDir, '..');
const repoRoot = path.resolve(taskRoot, '../..');
const taskRel = 'tools/DoubaoWorkFoundation02';
const baseline = '002cef5164aac90f179b925fa5e22651c4d12c05';
const expectedMain = '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f';
const expectedBranch = 'tools/doubao-work-foundation-02';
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
function sha256File(rel) { return crypto.createHash('sha256').update(fs.readFileSync(path.join(taskRoot, rel))).digest('hex'); }
function toPosix(p) { return p.split(path.sep).join('/'); }
function walkTask(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === '.local' || ent.name === 'node_modules') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkTask(full, out);
    else out.push(toPosix(path.relative(taskRoot, full)));
  }
  return out;
}
function scanKeys(obj, re, out = []) {
  if (!obj || typeof obj !== 'object') return out;
  for (const [k, v] of Object.entries(obj)) {
    if (re.test(k)) out.push(k);
    if (v && typeof v === 'object') scanKeys(v, re, out);
  }
  return out;
}

// --- Git protection ---
const branch = git(['branch', '--show-current']);
const head = git(['rev-parse', 'HEAD']);
check('current branch is task branch', branch === expectedBranch, branch);
check('baseline commit is ancestor of HEAD', (() => { try { git(['merge-base', '--is-ancestor', baseline, 'HEAD']); return true; } catch { return false; } })(), `baseline=${baseline} head=${head}`);
check('main branch unchanged', git(['rev-parse', 'main']) === expectedMain, git(['rev-parse', 'main']));
for (const [ref, sha] of Object.entries(protectedRefs)) {
  let actual = '';
  try { actual = git(['rev-parse', ref]); } catch { actual = 'MISSING'; }
  check(`protected ref unchanged: ${ref}`, actual === sha, actual);
}
const changedSinceBaseline = git(['diff', '--name-only', baseline]).split(/\r?\n/).filter(Boolean);
const outsideTask = changedSinceBaseline.filter((p) => !p.startsWith(taskRel + '/'));
check('tracked changes since baseline only inside task directory', outsideTask.length === 0, outsideTask.join(', ') || 'none');
const protectedDiff = git(['diff', '--name-only', baseline, '--', 'tools/ScultaFoundation01', 'tools/ScultaFoundation02']).split(/\r?\n/).filter(Boolean);
check('ScultaFoundation01/02 unchanged since baseline', protectedDiff.length === 0, protectedDiff.join(', ') || 'none');
const dwf01Diff = git(['diff', '--name-only', baseline, '--', 'tools/DoubaoWorkFoundation01']).split(/\r?\n/).filter(Boolean);
check('DoubaoWorkFoundation01 historical evidence unchanged since baseline', dwf01Diff.length === 0, dwf01Diff.join(', ') || 'none');

// --- Required deliverables ---
const required = [
  'README.md', 'CLI_INSTALLATION.md', 'AUTHORIZATION_STATUS.md', 'RUNTIME_CAPABILITY_REPORT.md',
  'MINIMAL_NON_INTERACTIVE_TEST.md', 'TOKEN_USAGE_AUDIT.md', 'FLANGE_AGENT_DRY_RUN.md', 'GAP.md',
  'evidence/EVIDENCE_INDEX.md', '.gitignore', '.gitattributes',
  'evidence/cli/cli_installation.json', 'evidence/cli/doubao_version.stdout.txt',
  'evidence/auth/auth_summary.json', 'evidence/auth/auth_status_verify.stdout.txt',
  'evidence/usage/minimal_noninteractive.stdout.json', 'evidence/usage/minimal_noninteractive_meta.json',
  'evidence/usage/token_usage_audit.json', 'evidence/usage/model_list.stdout.json',
  'evidence/agent/flange_agent.stream.jsonl', 'evidence/agent/flange_agent_prompt.txt',
  'evidence/agent/flange_model.sculta', 'evidence/agent/flange_model.glb', 'evidence/agent/flange_preview.png',
  'evidence/agent/sculta_eval.stdout.json', 'evidence/agent/blender_check.json', 'evidence/agent/three_gltf_check.json',
  'evidence/agent/flange_run_meta.json',
  'scripts/redact_evidence.mjs', 'scripts/token_usage_audit.mjs', 'scripts/check_flange_blender.py',
  'scripts/check_flange_three.mjs', 'scripts/build_records.mjs', 'scripts/build_evidence_index.mjs',
  'scripts/verify_evidence_index.mjs', 'scripts/validate_doubao_work_foundation_02.mjs',
  'logs/foundation02_probes.log', 'logs/token_usage_audit.log',
];
for (const rel of required) check(`required file exists: ${rel}`, exists(rel));

// --- Gitignore / credential hygiene ---
const gitignore = readText('.gitignore');
check('.gitignore ignores .local/ and node_modules/', /^\.local\/?$/m.test(gitignore) && /^node_modules\/?$/m.test(gitignore), '.local + node_modules');
let ignoredLocal = false;
try { execFileSync('git', ['-C', repoRoot, 'check-ignore', '-q', path.join(taskRoot, '.local/profile')], { stdio: 'ignore' }); ignoredLocal = true; } catch { ignoredLocal = false; }
check('.local/profile is git-ignored', ignoredLocal, 'git check-ignore exit 0');
let ignoredRunner = false;
try { execFileSync('git', ['-C', repoRoot, 'check-ignore', '-q', path.join(taskRoot, '.local/runner/node_modules')], { stdio: 'ignore' }); ignoredRunner = true; } catch { ignoredRunner = false; }
check('.local/runner/node_modules is git-ignored', ignoredRunner, 'git check-ignore exit 0');
const trackedLocal = git(['ls-files', '--', `${taskRel}/.local`]).split(/\r?\n/).filter(Boolean);
check('no .local files tracked by git', trackedLocal.length === 0, trackedLocal.join(', ') || 'none');

// --- CLI install checks ---
const cli = readJson('evidence/cli/cli_installation.json');
check('CLI: official npm package and version 2.41.1', cli.official_package === '@bytedance/doubao-cli' && cli.version_installed === '2.41.1' && cli.runtime_manifest_version === '2.41.1' && cli.version_observed_before_install === '2.41.1', `${cli.official_package}@${cli.version_installed}`);
check('CLI: task-local isolated paths only (no absolute path)', /^tools\/DoubaoWorkFoundation02\/\.local\//.test(cli.isolated_paths?.npm_prefix || '') && /^tools\/DoubaoWorkFoundation02\/\.local\//.test(cli.isolated_paths?.cli_profile_root || '') && !/^[A-Za-z]:/.test(cli.isolated_paths?.npm_prefix || ''), cli.isolated_paths?.npm_prefix);
check('CLI: install commands recorded with exit code 0', Array.isArray(cli.commands) && cli.commands.length >= 4 && cli.commands.every((c) => c.exit_code === 0), `commands=${cli.commands?.length}`);
check('CLI: version probe stdout is doubao 2.41.1', readText('evidence/cli/doubao_version.stdout.txt').trim() === 'doubao 2.41.1', readText('evidence/cli/doubao_version.stdout.txt').trim());
check('CLI: official runtime install log confirms 2.41.1', /2\.41\.1/.test(readText('evidence/cli/runtime_install_isolated.stdout.log')), 'evidence/cli/runtime_install_isolated.stdout.log');
check('CLI: npm package install exit 0 records isolated prefix command', cli.commands?.some((c) => c.step === 'npm_install_package_only' && /--prefix \.local\\runner/.test(c.command) && c.exit_code === 0), 'prefix .local\\runner');

// --- Authorization checks ---
const auth = readJson('evidence/auth/auth_summary.json');
check('auth: official CLI QR method used', /official CLI.*QR|login --qr=png/i.test(auth.authorization_method || '') && /login --qr=png/.test(auth.login_flow?.command || ''), auth.authorization_method);
check('auth: pre-login status exit 4 login_required', auth.pre_login_status?.exit_code === 4 && /login_required/.test(auth.pre_login_status?.result || ''), `exit=${auth.pre_login_status?.exit_code}`);
check('auth: post-login verify exit 0 and verified', auth.post_login_verification?.exit_code === 0 && /登录成功/.test(auth.post_login_verification?.result || ''), auth.post_login_verification?.result);
check('auth: verify stdout proves official account verified (redacted IDs)', /登录成功，账号已通过验证/.test(readText('evidence/auth/auth_status_verify.stdout.txt')) && /REDACTED_USER_ID/.test(readText('evidence/auth/auth_status_verify.stdout.txt')), 'REDACTED_USER_ID present');
check('auth: isolated profile is git-ignored', auth.profile_gitignored === true && /^tools\/DoubaoWorkFoundation02\/\.local\/profile$/.test(auth.isolated_profile || ''), auth.isolated_profile);
check('auth: no credentials/cookies/tokens committed in evidence', !walkTask(taskRoot).some((f) => /(^|\/)(id_rsa|credentials?|cookies?|password|secret|\.env)(\.|$)/i.test(f)), 'filename scan');

// --- Minimal non-interactive checks ---
const minimal = readJson('evidence/usage/minimal_noninteractive.stdout.json');
const minimalMeta = readJson('evidence/usage/minimal_noninteractive_meta.json');
check('minimal: exit 0 and READY result', minimalMeta.exit_code === 0 && minimal.type === 'result' && minimal.subtype === 'success' && minimal.is_error === false && minimal.result?.content === 'READY', `type=${minimal.type} result=${minimal.result?.content}`);
check('minimal: tool_calls empty', Array.isArray(minimal.tool_calls) && minimal.tool_calls.length === 0 && minimal.tool_calls_truncated === false, `count=${minimal.tool_calls?.length}`);
check('minimal: real session_id available', /^\d{10,}$/.test(minimal.session_id || '') && minimalMeta.session_id?.value === minimal.session_id, minimal.session_id);
check('minimal: model_id request-level recorded with explicit boundary', minimalMeta.model_id?.requested_model_id === 'person-deepseek-v4-1-flash-261017' && minimalMeta.model_id?.model_id_in_run_output === false, `${minimalMeta.model_id?.requested_model_id}; response_echo=${minimalMeta.model_id?.model_id_in_run_output}`);
check('minimal: no model/usage keys present in raw JSON result', scanKeys(minimal, /usage|token|^model$/i).length === 0, scanKeys(minimal, /usage|token|^model$/i).join(',') || 'none');
check('minimal: raw stdout and stderr evidence retained', exists('evidence/usage/minimal_noninteractive.stdout.json') && exists('evidence/usage/minimal_noninteractive.stderr.log') && fs.statSync(path.join(taskRoot, 'evidence/usage/minimal_noninteractive.stderr.log')).size > 0, `stderr_bytes=${fs.statSync(path.join(taskRoot, 'evidence/usage/minimal_noninteractive.stderr.log')).size}`);
check('minimal: session export contains query/response only, no usage/model', (() => { const ex = JSON.parse(readText('evidence/usage/session_export_38460946894407682.json')); return Array.isArray(ex) && ex.length >= 1 && ex.every((r) => Object.keys(r).sort().join(',') === 'query,response'); })(), 'query/response only');
const modelListText = readText('evidence/usage/model_list.stdout.json');
check('model list: official catalog contains selected model ID', modelListText.includes('person-deepseek-v4-1-flash-261017'), 'person-deepseek-v4-1-flash-261017');

// --- Token audit checks ---
const audit = readJson('evidence/usage/token_usage_audit.json');
check('token audit: 14/14 synthetic boundary tests PASS', audit.synthetic_boundary_tests?.total === 14 && audit.synthetic_boundary_tests?.pass === 14 && audit.synthetic_boundary_tests?.fail === 0 && audit.synthetic_boundary_tests?.cases?.every((c) => c.pass === true), `${audit.synthetic_boundary_tests?.pass}/${audit.synthetic_boundary_tests?.total}`);
check('token audit: real runs A=0 B=0 C=0 D=3', audit.conclusion?.real_A_class_runs === 0 && audit.conclusion?.real_B_class_runs === 0 && audit.conclusion?.real_C_class_estimates === 0 && audit.conclusion?.real_D_class_runs === 3 && audit.real_runs?.length === 3 && audit.real_runs.every((r) => r.classification === 'D' && r.token_fields_present === false), JSON.stringify(audit.conclusion));
check('token audit: conclusion D_UNAVAILABLE and no estimates', audit.conclusion?.status === 'D_UNAVAILABLE' && audit.conclusion?.token_usage_available === false, audit.conclusion?.status);
check('token audit: audit log records PASS and 14/14', /synthetic_tests: 14\/14 PASS, 0 FAIL/.test(readText('logs/token_usage_audit.log')) && /RESULT=PASS/.test(readText('logs/token_usage_audit.log')), 'logs/token_usage_audit.log');

// --- Flange Agent dry-run checks ---
const flangeMeta = readJson('evidence/agent/flange_run_meta.json');
const streamText = readText('evidence/agent/flange_agent.stream.jsonl');
const streamLines = streamText.trim().split(/\r?\n/).filter(Boolean);
let streamParseErrors = 0;
let toolUseCount = 0;
let streamUsageModelKeys = [];
for (const line of streamLines) {
  try {
    const obj = JSON.parse(line);
    if (obj.type === 'assistant' && Array.isArray(obj.message?.content)) toolUseCount += obj.message.content.filter((c) => c.type === 'tool_use').length;
    scanKeys(obj, /usage|token/i, streamUsageModelKeys);
  } catch { streamParseErrors += 1; }
}
check('flange: Agent execution exit 0 with independent session', flangeMeta.exit_code === 0 && flangeMeta.session_id === '38461048130555138' && flangeMeta.executor?.includes('independent'), `session=${flangeMeta.session_id}`);
check('flange: stream-json 94 lines valid JSONL and 20 tool calls', streamParseErrors === 0 && streamLines.length === 94 && toolUseCount === 20 && flangeMeta.tool_calls_count === 20, `lines=${streamLines.length} tool_use=${toolUseCount} parse_errors=${streamParseErrors}`);
check('flange: stream contains no usage/token keys', streamUsageModelKeys.length === 0, streamUsageModelKeys.join(',') || 'none');
check('flange: token usage remains D UNAVAILABLE', flangeMeta.token_usage?.classification === 'D' && flangeMeta.token_usage?.status === 'UNAVAILABLE' && flangeMeta.token_usage?.estimated === false, `${flangeMeta.token_usage?.classification}/${flangeMeta.token_usage?.status}`);
check('flange: prompt file present and non-empty', readText('evidence/agent/flange_agent_prompt.txt').length > 100 && /Sculta/.test(readText('evidence/agent/flange_agent_prompt.txt')), 'prompt');
const evalJson = readJson('evidence/agent/sculta_eval.stdout.json');
const evalText = evalJson.text || '';
const pm = evalJson.parts?.flange || {};
check('flange: Sculta eval ok, watertight, single component, genus 7', evalJson.ok === true && evalJson.boolean_approximate === false && pm.watertight === true && pm.consistent_winding === true && pm.components === 1 && pm.genus === 7, JSON.stringify({ ok: evalJson.ok, watertight: pm.watertight, genus: pm.genus, components: pm.components }));
check('flange: topology non-manifold=0 boundary=0 degenerate=0', pm.non_manifold_edges === 0 && pm.non_manifold_verts === 0 && pm.boundary_edges === 0 && pm.degenerate_faces === 0 && pm.nan_verts === 0, `NM=${pm.non_manifold_edges} B=${pm.boundary_edges}`);
check('flange: bbox size [100,100,12] mm, volume ~79478.856', JSON.stringify(pm.size) === '[100,100,12]' && Math.abs(pm.volume - 79478.85613209145) < 0.001, `size=${JSON.stringify(pm.size)} vol=${pm.volume}`);
check('flange: center bore d30 and six d10 bores on PCD72', /bore axis=\+z r=15\.000 d=30\.000/.test(evalText) && (evalText.match(/bore axis=\+z r=5\.000 d=10\.000/g) || []).length === 6 && /\[-36\.000,0\.000,6\.000\]/.test(evalText) && /\[36\.000,0\.000,6\.000\]/.test(evalText) && /\[-18\.000,-31\.177,6\.000\]/.test(evalText) && /\[18\.000,31\.177,6\.000\]/.test(evalText), '7 bore features + PCD coords');
check('flange: three z-sections all loops=8', (evalText.match(/loops=8/g) || []).length === 3, `loops=8 count=${(evalText.match(/loops=8/g) || []).length}`);
check('flange: GLB exists with glTF magic and expected size', (() => { const b = fs.readFileSync(path.join(taskRoot, 'evidence/agent/flange_model.glb')); return b.length === 127916 && b.subarray(0, 4).toString('ascii') === 'glTF'; })(), 'glTF 127916 B');
check('flange: .sculta source retained (1815 B)', fs.statSync(path.join(taskRoot, 'evidence/agent/flange_model.sculta')).size === 1815, '1815 B');
const blender = readJson('evidence/agent/blender_check.json');
check('Blender: actual import ok, 1 object flange, dimensions 100x100x12 mm', blender.ok === true && blender.blender_version === '4.5.10 LTS' && blender.object_count === 1 && blender.object_names?.includes('flange') && blender.dimensions_match_100x100x12mm === true && JSON.stringify(blender.sorted_size_mm) === '[12,100,100]', `version=${blender.blender_version} size=${JSON.stringify(blender.sorted_size_mm)}`);
check('Blender: welded topology 0 non-manifold / 0 boundary, volume matches', blender.non_manifold_edges === 0 && blender.boundary_edges === 0 && Math.abs(blender.signed_volume_mm3 - 79478.857) < 0.01, `NM=${blender.non_manifold_edges} B=${blender.boundary_edges} vol=${blender.signed_volume_mm3}`);
const three = readJson('evidence/agent/three_gltf_check.json');
check('Three.js: r160 GLTFLoader parsed GLB, 1 mesh, dimensions 100x100x12 mm', three.ok === true && three.three_revision === '160' && three.mesh_count === 1 && three.dimensions_match_100x100x12mm === true && JSON.stringify(three.sorted_size_mm) === '[12,100,100]', `rev=${three.three_revision} size=${JSON.stringify(three.sorted_size_mm)}`);

// --- GAP checks ---
const gapText = readText('GAP.md');
const gapIds = [...gapText.matchAll(/DWF02-GAP-0[1-8]/g)].map((m) => m[0]);
const uniqueGapIds = [...new Set(gapIds)].sort();
check('GAP: DWF02-GAP-01..08 all present', uniqueGapIds.length === 8 && ['01', '02', '03', '04', '05', '06', '07', '08'].every((n) => gapIds.includes(`DWF02-GAP-${n}`)), uniqueGapIds.join(','));
check('GAP: all DWF02 GAP rows remain OPEN', /DWF02-GAP-01/.test(gapText) && (gapText.match(/\*\*OPEN\*\*/g) || []).length >= 8, `OPEN_markers=${(gapText.match(/\*\*OPEN\*\*/g) || []).length}`);
check('GAP: DWF01 GAPs untouched in DWF01 directory', !gapText.includes('DWF01-GAP-01') || /不关闭/.test(gapText), 'DWF02 independent numbering');

// --- README/acceptance statement checks ---
const readme = readText('README.md');
check('README: records A-J acceptance matrix and statuses', ['CLI 安装', '官方授权', '非交互调用', 'session_id', 'model_id', 'Token usage', '法兰 Agent 建模', 'Blender 导入', 'Three.js 解析', '隐私与仓库保护'].every((s) => readme.includes(s)), 'A-J rows');
check('README: states D-class token unavailable and no formal 12/36 experiments', /D 类/.test(readme) && /UNAVAILABLE/.test(readme) && /12 次或 36 次/.test(readme) && /未启动/.test(readme), 'boundary');
check('README: states stop and await independent review', /等待独立审核/.test(readme) && /未修改 `main`/.test(readme), 'stop notice');

// --- Privacy scan ---
const allTaskFiles = walkTask(taskRoot).sort();
const textExt = /\.(md|json|jsonl|txt|log|sculta|mjs|py|ps1)$|(^|\/)\.(gitignore|gitattributes)$/i;
const textFiles = allTaskFiles.filter((f) => textExt.test(f));
const privacyViolations = [];
const placeholderFilesWithoutMarker = [];
const userPathRe = /[A-Za-z]:\\{1,2}Users\\{1,2}[A-Za-z0-9._-]+/i;
const userPathForwardRe = /[A-Za-z]:\/{1,2}Users\/{1,2}[A-Za-z0-9._-]+/i;
const repoPathRe = /[A-Za-z]:\\{1,2}mywork\b|AI代码动画与3D影视制作知识库[\\/]/i;
const dataFiles = textFiles.filter((f) => /\.(md|json|jsonl|txt|log|sculta)$/i.test(f));
for (const f of textFiles) {
  const txt = readText(f);
  if (userPathRe.test(txt)) privacyViolations.push(`${f}:user-profile-path`);
  if (userPathForwardRe.test(txt)) privacyViolations.push(`${f}:user-profile-forward-path`);
  if (f !== 'scripts/redact_evidence.mjs' && f !== 'scripts/validate_doubao_work_foundation_02.mjs' && repoPathRe.test(txt)) privacyViolations.push(`${f}:repo-absolute-path`);
  if (dataFiles.includes(f)) {
    for (const m of txt.matchAll(/\b[A-Za-z]:[\\/][^\s"'`<>|]+/g)) {
      const p = m[0].replace(/\\\\/g, '\\');
      privacyViolations.push(`${f}:absolute-path:${p.slice(0, 50)}`);
    }
  }
  if (/<USER_PROFILE>|<REPO_ROOT>|<TASK_ROOT>|<TEMP_QR_IMAGE_PATH>|<REDACTED_USER_ID>|<REDACTED_DEVICE_ID>/.test(txt) && !txt.includes('REDACTED_FOR_PRIVACY')) {
    // Raw JSONL transcripts stay byte-structure-preserving JSONL; the accompanying metadata file carries the marker.
    if (!(f === 'evidence/agent/flange_agent.stream.jsonl' && readText('evidence/agent/flange_run_meta.json').includes('REDACTED_FOR_PRIVACY'))) {
      placeholderFilesWithoutMarker.push(f);
    }
  }
}
check('privacy: no unredacted Windows user path or project absolute path in task text files', privacyViolations.length === 0, privacyViolations.slice(0, 6).join(' ; ') || 'none');
check('privacy: every placeholder file carries REDACTED_FOR_PRIVACY marker', placeholderFilesWithoutMarker.length === 0, placeholderFilesWithoutMarker.join(', ') || 'none');
const guardScripts = ['scripts/redact_evidence.mjs', 'scripts/build_records.mjs', 'scripts/build_evidence_index.mjs', 'scripts/verify_evidence_index.mjs'];
check('privacy: redaction/index scripts include REDACTED_FOR_PRIVACY safeguards', guardScripts.every((f) => readText(f).includes('REDACTED_FOR_PRIVACY')), guardScripts.join(', '));
const indexText = readText('evidence/EVIDENCE_INDEX.md');
check('privacy: evidence index includes REDACTED_FOR_PRIVACY note', indexText.includes('REDACTED_FOR_PRIVACY'), 'note');
check('privacy: evidence does not include .local/qrcode or auth raw credential files', !allTaskFiles.some((f) => /qrcode|\.local\//i.test(f) || /(^|\/)(id_rsa|credentials?|cookies?|password|secret|\.env)(\.|$)/i.test(f)), 'no qrcode/credential files tracked');
const sourceScriptContent = readText('evidence/agent/flange_model.sculta');
check('privacy: flange source model contains no personal/absolute paths', !/[A-Za-z]:[\\/]/.test(sourceScriptContent) && !/Users/.test(sourceScriptContent), 'clean');

// --- Evidence index independent verification ---
const verifyRun = spawnSync(process.execPath, [path.join(scriptDir, 'verify_evidence_index.mjs')], { encoding: 'utf8' });
const verifyOut = `${verifyRun.stdout || ''}${verifyRun.stderr || ''}`;
const verifyField = (name) => (verifyOut.match(new RegExp(`^${name}=(.*)$`, 'm')) || [])[1] || 'missing';
const vTotal = verifyField('TOTAL');
const vExpected = verifyField('EXPECTED_TOTAL');
const vPass = verifyField('PASS');
const vFail = verifyField('FAIL');
const vFailedFiles = verifyField('FAILED_FILES');
const vResult = verifyField('RESULT');
check('evidence index: independent verification covers all files and matches bytes+SHA256',
  verifyRun.status === 0 && vResult === 'PASS' && vFail === '0' && vPass === vTotal && vTotal === vExpected,
  `exit=${verifyRun.status} TOTAL=${vTotal} EXPECTED_TOTAL=${vExpected} PASS=${vPass} FAIL=${vFail} FAILED_FILES=${vFailedFiles}`);
check('evidence index: excludes itself and uses relative paths', !indexText.includes('| `evidence/EVIDENCE_INDEX.md` |') && !/(?:^|\|\s*)`[A-Za-z]:[\\/]/.test(indexText), 'no self-row/no absolute path');
const nonTaskTracked = git(['diff', '--name-only', baseline]).split(/\r?\n/).filter(Boolean).filter((p) => !p.startsWith(taskRel + '/'));
check('no tracked modifications outside task dir (final)', nonTaskTracked.length === 0, nonTaskTracked.join(', ') || 'none');

const passCount = results.filter((r) => r.passed).length;
const failCount = results.length - passCount;
const summaryLines = [
  'TASK-DOUBAO-WORK-02 validation log',
  'privacy_redaction: REDACTED_FOR_PRIVACY - paths are repository/task-relative or placeholders; placeholders are not real execution paths or credentials.',
  `generated_at_utc: ${new Date().toISOString()}`,
  `validation_mode: ${noWrite ? '--no-write verification (no files written)' : 'write mode (pre-commit validation log; head_current is the HEAD before the pending commit)'}`,
  `branch: ${branch}`,
  `head_current: ${head}`,
  `baseline: ${baseline}`,
  `main: ${git(['rev-parse', 'main'])}`,
  `task_dir_files: ${allTaskFiles.length}`,
  `result: ${passCount}/${results.length} PASS, ${failCount} FAIL`,
  ...results.map((r) => `${r.passed ? 'PASS' : 'FAIL'} | ${r.name}${r.detail ? ' | ' + r.detail : ''}`),
  `RESULT=${failCount === 0 ? 'PASS' : 'FAIL'}`,
];
const logDir = path.join(taskRoot, 'logs');
fs.mkdirSync(logDir, { recursive: true });
if (!noWrite) {
  fs.writeFileSync(path.join(logDir, 'foundation02_validation.log'), summaryLines.join('\n') + '\n');
}
console.log(`SUMMARY ${passCount}/${results.length} PASS, ${failCount} FAIL${noWrite ? ' (no-write)' : ''}`);
process.exit(failCount === 0 ? 0 : 1);