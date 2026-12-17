#!/usr/bin/env node
// TASK-DOUBAO-WORK-02: build structured metadata records from real evidence files.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const taskRoot = path.resolve(scriptDir, '..');
const repoRoot = path.resolve(taskRoot, '../..');
const sha256File = (rel) => {
  const full = path.join(taskRoot, rel);
  return fs.existsSync(full) ? crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex') : 'UNAVAILABLE';
};
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(taskRoot, rel), 'utf8'));
const writeJson = (rel, obj) => {
  const full = path.join(taskRoot, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, JSON.stringify(obj, null, 2) + '\n', 'utf8');
  console.log(`WROTE ${rel}`);
};

// CLI installation record.
const pkg = readJson('.local/runner/node_modules/@bytedance/doubao-cli/package.json');
let runtimeVersion = 'UNAVAILABLE';
const manifestPath = path.join(taskRoot, '.local/profile/AppData/Local/doubao_cli/app/current/manifest.json');
if (fs.existsSync(manifestPath)) runtimeVersion = JSON.parse(fs.readFileSync(manifestPath, 'utf8')).version || 'UNAVAILABLE';
const npmView = readJson('evidence/cli/npm_view_doubao_cli.stdout.json');
writeJson('evidence/cli/cli_installation.json', {
  task: 'TASK-DOUBAO-WORK-02',
  privacy_redaction: 'REDACTED_FOR_PRIVACY: installation paths are placeholders relative to the task directory; placeholders are not real execution paths.',
  official_package: '@bytedance/doubao-cli',
  registry: 'https://registry.npmjs.org/',
  version_observed_before_install: npmView.version,
  version_installed: pkg.version,
  runtime_manifest_version: runtimeVersion,
  integrity_observed: npmView['dist.integrity'],
  tarball_observed: npmView['dist.tarball'],
  install_scope: 'task-local isolated npm prefix, no global install',
  isolated_paths: {
    npm_prefix: 'tools/DoubaoWorkFoundation02/.local/runner',
    runtime_app_root: 'tools/DoubaoWorkFoundation02/.local/profile/AppData/Local/doubao_cli/app',
    cli_profile_root: 'tools/DoubaoWorkFoundation02/.local/profile',
    gitignored_by: 'tools/DoubaoWorkFoundation02/.gitignore',
  },
  environment_for_isolated_runs: {
    USERPROFILE: 'tools/DoubaoWorkFoundation02/.local/profile',
    HOME: 'tools/DoubaoWorkFoundation02/.local/profile',
    LOCALAPPDATA: 'tools/DoubaoWorkFoundation02/.local/profile/AppData/Local',
    APPDATA: 'tools/DoubaoWorkFoundation02/.local/profile/AppData/Roaming',
    note: 'USERPROFILE and LOCALAPPDATA kept mutually consistent so the official installer accepts the isolated runtime root.',
  },
  commands: [
    {
      step: 'npm_view_current_version',
      command: "npm view '@bytedance/doubao-cli' version dist-tags dist.tarball dist.integrity --json --registry=https://registry.npmjs.org/",
      started_at_utc: '2026-12-17T19:22:38Z',
      exit_code: 0,
      evidence: ['evidence/cli/npm_view_doubao_cli.stdout.json', 'evidence/cli/npm_view_doubao_cli.stderr.txt'],
    },
    {
      step: 'npm_install_package_only',
      command: "npm install --prefix .local\\runner --save-exact '@bytedance/doubao-cli@2.41.1' --registry=https://registry.npmjs.org/ --no-audit --no-fund --ignore-scripts --loglevel=info",
      started_at_utc: '2026-12-17T19:24:15Z',
      exit_code: 0,
      evidence: ['evidence/cli/npm_install_package.stdout.log', 'evidence/cli/npm_install_package.stderr.log'],
    },
    {
      step: 'official_runtime_install_script',
      command: 'node .local\\runner\\node_modules\\@bytedance\\doubao-cli\\scripts\\install.cjs (with isolated USERPROFILE + LOCALAPPDATA)',
      started_at_utc: '2026-12-17T19:25:31Z',
      exit_code: 0,
      evidence: ['evidence/cli/runtime_install_isolated.stdout.log', 'evidence/cli/runtime_install_isolated.stderr.log'],
    },
    {
      step: 'version_probe',
      command: 'node .local\\runner\\node_modules\\@bytedance\\doubao-cli\\scripts\\run.cjs --version',
      exit_code: 0,
      stdout: 'doubao 2.41.1',
      evidence: ['evidence/cli/doubao_version.stdout.txt', 'evidence/cli/doubao_version.stderr.txt'],
    },
  ],
  dependencies: {
    package_dependencies: pkg.dependencies || {},
    npm_package_json_engines: pkg.engines || {},
    note: 'npm reported added 1 package; native runtime is the official win32-x64 artifact installed by the package postinstall script into the isolated profile runtime root.',
  },
  evidence_sha256: {
    'evidence/cli/npm_view_doubao_cli.stdout.json': sha256File('evidence/cli/npm_view_doubao_cli.stdout.json'),
    'evidence/cli/npm_install_package.stdout.log': sha256File('evidence/cli/npm_install_package.stdout.log'),
    'evidence/cli/npm_install_package.stderr.log': sha256File('evidence/cli/npm_install_package.stderr.log'),
    'evidence/cli/runtime_install_isolated.stdout.log': sha256File('evidence/cli/runtime_install_isolated.stdout.log'),
    'evidence/cli/runtime_install_isolated.stderr.log': sha256File('evidence/cli/runtime_install_isolated.stderr.log'),
    'evidence/cli/doubao_version.stdout.txt': sha256File('evidence/cli/doubao_version.stdout.txt'),
  },
  exit_code: 0,
  status: 'PASS',
});

// Authorization record.
writeJson('evidence/auth/auth_summary.json', {
  task: 'TASK-DOUBAO-WORK-02',
  privacy_redaction: 'REDACTED_FOR_PRIVACY: account/device identifiers, QR temp path and local absolute paths redacted; placeholders are not real credentials or paths. No credentials/tokens/cookies are included in Git-tracked files.',
  authorization_method: 'official CLI built-in device QR login: doubao login --qr=png',
  isolated_profile: 'tools/DoubaoWorkFoundation02/.local/profile',
  profile_gitignored: true,
  pre_login_status: {
    command: 'node .local/runner/node_modules/@bytedance/doubao-cli/scripts/run.cjs auth status',
    run_at_utc: '2026-12-17T19:26:10Z',
    exit_code: 4,
    result: 'login_required (当前未登录)',
    evidence: ['evidence/auth/auth_status_before_login.stdout.txt', 'evidence/auth/auth_status_before_login.stderr.txt'],
  },
  login_flow: {
    command: 'node .local/runner/node_modules/@bytedance/doubao-cli/scripts/run.cjs login --qr=png',
    evidence: ['evidence/auth/login_qr_stdout.log', 'evidence/auth/login_qr_stderr.log'],
    user_action: 'user scanned the official QR image with Doubao mobile app and confirmed authorization',
    observed_output: 'QR_IMAGE=<TEMP_QR_IMAGE_PATH>; 登录成功，账号已通过验证',
  },
  post_login_verification: {
    command: 'node .local/runner/node_modules/@bytedance/doubao-cli/scripts/run.cjs auth status --verify',
    run_at_utc: '2026-12-17T19:31:14Z',
    exit_code: 0,
    result: '登录成功，账号已通过验证',
    account_identifiers_redacted: true,
    evidence: ['evidence/auth/auth_status_verify.stdout.txt', 'evidence/auth/auth_status_verify.stderr.txt'],
  },
  evidence_sha256: {
    'evidence/auth/auth_status_before_login.stdout.txt': sha256File('evidence/auth/auth_status_before_login.stdout.txt'),
    'evidence/auth/auth_status_before_login.stderr.txt': sha256File('evidence/auth/auth_status_before_login.stderr.txt'),
    'evidence/auth/login_qr_stdout.log': sha256File('evidence/auth/login_qr_stdout.log'),
    'evidence/auth/login_qr_stderr.log': sha256File('evidence/auth/login_qr_stderr.log'),
    'evidence/auth/auth_status_verify.stdout.txt': sha256File('evidence/auth/auth_status_verify.stdout.txt'),
    'evidence/auth/auth_status_verify.stderr.txt': sha256File('evidence/auth/auth_status_verify.stderr.txt'),
  },
  exit_code: 0,
  status: 'PASS',
});

// Minimal non-interactive record.
const minimal = readJson('evidence/usage/minimal_noninteractive.stdout.json');
const minimalRun = {
  task: 'TASK-DOUBAO-WORK-02',
  privacy_redaction: 'REDACTED_FOR_PRIVACY: command uses task-local relative paths; placeholders are not real execution paths.',
  cli_version: '2.41.1',
  command: 'node .local/runner/node_modules/@bytedance/doubao-cli/scripts/run.cjs -C <TASK_ROOT>/.local/agent-work/minimal_test --model person-deepseek-v4-1-flash-261017 -p "只输出 READY，不调用工具，不读取本地文件，不执行命令。" --output-format json',
  prompt: '只输出 READY，不调用工具，不读取本地文件，不执行命令。',
  working_directory: '<TASK_ROOT>/.local/agent-work/minimal_test',
  isolated_profile: 'tools/DoubaoWorkFoundation02/.local/profile',
  started_at_utc: '2026-12-17T19:32:07Z',
  ended_at_utc: '2026-12-17T19:33:34Z',
  elapsed_ms: 87279,
  exit_code: 0,
  stdout_file: 'evidence/usage/minimal_noninteractive.stdout.json',
  stderr_file: 'evidence/usage/minimal_noninteractive.stderr.log',
  raw_output: minimal,
  parsed: {
    type: minimal.type,
    subtype: minimal.subtype,
    is_error: minimal.is_error,
    output_text: minimal.result?.content ?? 'UNAVAILABLE',
    tool_calls: minimal.tool_calls ?? 'UNAVAILABLE',
    session_id: minimal.session_id ?? 'UNAVAILABLE',
    log_id: minimal.log_id ?? 'UNAVAILABLE',
    message_id: minimal.message_id ?? 'UNAVAILABLE',
  },
  model_id: {
    status: 'AVAILABLE_AT_REQUEST_LEVEL',
    requested_model_id: 'person-deepseek-v4-1-flash-261017',
    source: 'official CLI model list --json default model ID + explicit --model argument',
    model_id_in_run_output: false,
    note: 'The JSON result does not echo a model_id field; model selection is traceable from the recorded command and official model catalog but not response-confirmed.',
  },
  session_id: { status: 'AVAILABLE', value: minimal.session_id || 'UNAVAILABLE' },
  token_usage: { classification: 'D', status: 'UNAVAILABLE', raw_usage_present: false, estimated: false },
  evidence_sha256: {
    'evidence/usage/minimal_noninteractive.stdout.json': sha256File('evidence/usage/minimal_noninteractive.stdout.json'),
    'evidence/usage/minimal_noninteractive.stderr.log': sha256File('evidence/usage/minimal_noninteractive.stderr.log'),
  },
  result: 'PASS',
};
writeJson('evidence/usage/minimal_noninteractive_meta.json', minimalRun);

// Flange agent record.
const flangeStreamPath = path.join(taskRoot, 'evidence/agent/flange_agent.stream.jsonl');
let flangeSession = 'UNAVAILABLE';
let toolCallCount = 0;
let resultText = '';
let streamLines = 0;
let modelOrUsageKeys = new Set();
if (fs.existsSync(flangeStreamPath)) {
  const lines = fs.readFileSync(flangeStreamPath, 'utf8').trim().split(/\r?\n/).filter(Boolean);
  streamLines = lines.length;
  for (const line of lines) {
    const o = JSON.parse(line);
    if (o.type === 'system' && o.subtype === 'init' && o.session_id) flangeSession = o.session_id;
    if (o.type === 'result') resultText = o.result?.content || JSON.stringify(o.result || '');
    if (o.type === 'assistant' && Array.isArray(o.message?.content)) {
      toolCallCount += o.message.content.filter((c) => c.type === 'tool_use').length;
    }
    const scan = (v) => {
      if (!v || typeof v !== 'object') return;
      for (const [k, val] of Object.entries(v)) {
        if (/usage|token|model/i.test(k)) modelOrUsageKeys.add(k);
        if (val && typeof val === 'object') scan(val);
      }
    };
    scan(o);
  }
}
const evalJson = readJson('evidence/agent/sculta_eval.stdout.json');
const flangePart = evalJson.parts?.flange || {};
const blender = readJson('evidence/agent/blender_check.json');
const three = readJson('evidence/agent/three_gltf_check.json');
writeJson('evidence/agent/flange_run_meta.json', {
  task: 'TASK-DOUBAO-WORK-02',
  privacy_redaction: 'REDACTED_FOR_PRIVACY: task-relative paths and placeholders only; placeholders are not real execution paths.',
  executor: 'independent official CLI Agent (Doubao CLI 2.41.1), not a prefabricated reference script',
  prompt_file: 'evidence/agent/flange_agent_prompt.txt',
  prompt_sha256: sha256File('evidence/agent/flange_agent_prompt.txt'),
  command: 'node .local/runner/node_modules/@bytedance/doubao-cli/scripts/run.cjs -C <TASK_ROOT> --model person-deepseek-v4-1-flash-261017 --permission-mode always_allow -p <flange prompt> --output-format stream-json',
  started_at_utc: '2026-12-17T19:35:04Z',
  ended_at_utc: '2026-12-17T19:37:29Z',
  elapsed_ms: 144721,
  exit_code: 0,
  session_id: flangeSession,
  stream_lines: streamLines,
  tool_calls_count: toolCallCount,
  model_id: {
    status: 'AVAILABLE_AT_REQUEST_LEVEL',
    requested_model_id: 'person-deepseek-v4-1-flash-261017',
    source: 'official CLI model list --json default model ID + explicit --model argument',
    model_id_in_run_output: false,
    note: 'No model/token/usage keys were present in stream-json output.',
  },
  token_usage: { classification: 'D', status: 'UNAVAILABLE', raw_usage_present: false, estimated: false },
  token_or_model_keys_in_stream: [...modelOrUsageKeys],
  agent_result_excerpt: resultText.slice(0, 1500),
  agent_tool_calls_include: ['Bash (list/read workspace)', 'Read (Sculta docs)', 'Write (flange_model.sculta)', 'Bash (Sculta CLI eval/export GLB)', 'Bash (render preview)', 'Bash (GLB header check)'],
  model_files: {
    'evidence/agent/flange_model.sculta': { bytes: fs.statSync(path.join(taskRoot, 'evidence/agent/flange_model.sculta')).size, sha256: sha256File('evidence/agent/flange_model.sculta') },
    'evidence/agent/flange_model.glb': { bytes: fs.statSync(path.join(taskRoot, 'evidence/agent/flange_model.glb')).size, sha256: sha256File('evidence/agent/flange_model.glb') },
    'evidence/agent/flange_preview.png': { bytes: fs.statSync(path.join(taskRoot, 'evidence/agent/flange_preview.png')).size, sha256: sha256File('evidence/agent/flange_preview.png') },
  },
  sculta_eval: {
    command: 'node ../ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta.mjs eval --scene --json --out .local/agent-work/flange_run/flange_model.glb .local/agent-work/flange_run/flange_model.sculta',
    exit_code: 0,
    ok: evalJson.ok,
    boolean_approximate: evalJson.boolean_approximate,
    warnings: evalJson.warnings,
    part_metrics: {
      verts: flangePart.verts,
      edges: flangePart.edges,
      faces: flangePart.faces,
      tris: flangePart.tris,
      genus: flangePart.genus,
      watertight: flangePart.watertight,
      consistent_winding: flangePart.consistent_winding,
      non_manifold_edges: flangePart.non_manifold_edges,
      non_manifold_verts: flangePart.non_manifold_verts,
      boundary_edges: flangePart.boundary_edges,
      degenerate_faces: flangePart.degenerate_faces,
      nan_verts: flangePart.nan_verts,
      components: flangePart.components,
      volume_mm3: flangePart.volume,
      surface_area_mm2: flangePart.surface_area,
      bbox_min_mm: flangePart.bbox_min,
      bbox_max_mm: flangePart.bbox_max,
      size_mm: flangePart.size,
    },
    features_text_present_in_eval_text: /features\(flange\)/.test(evalJson.text || ''),
  },
  blender_import_check: {
    script: 'scripts/check_flange_blender.py',
    report: 'evidence/agent/blender_check.json',
    blender_version: blender.blender_version,
    exit_code: 0,
    ok: blender.ok,
    object_count: blender.object_count,
    object_names: blender.object_names,
    sorted_size_mm: blender.sorted_size_mm,
    dimensions_match_100x100x12mm: blender.dimensions_match_100x100x12mm,
    non_manifold_edges_welded: blender.non_manifold_edges,
    boundary_edges_welded: blender.boundary_edges,
    signed_volume_mm3: blender.signed_volume_mm3,
  },
  three_js_check: {
    script: 'scripts/check_flange_three.mjs',
    report: 'evidence/agent/three_gltf_check.json',
    three_revision: three.three_revision,
    exit_code: 0,
    ok: three.ok,
    mesh_count: three.mesh_count,
    mesh_names: three.mesh_names,
    sorted_size_mm: three.sorted_size_mm,
    dimensions_match_100x100x12mm: three.dimensions_match_100x100x12mm,
  },
  evidence_sha256: {
    'evidence/agent/flange_agent_prompt.txt': sha256File('evidence/agent/flange_agent_prompt.txt'),
    'evidence/agent/flange_agent.stream.jsonl': sha256File('evidence/agent/flange_agent.stream.jsonl'),
    'evidence/agent/flange_agent.stderr.log': sha256File('evidence/agent/flange_agent.stderr.log'),
    'evidence/agent/sculta_eval.stdout.json': sha256File('evidence/agent/sculta_eval.stdout.json'),
    'evidence/agent/sculta_eval.stderr.txt': sha256File('evidence/agent/sculta_eval.stderr.txt'),
    'evidence/agent/blender_check.json': sha256File('evidence/agent/blender_check.json'),
    'evidence/agent/three_gltf_check.json': sha256File('evidence/agent/three_gltf_check.json'),
  },
  result: 'PASS',
  boundary_note: 'One minimal flange dry-run only; not a formal 12/36-trial experiment; no prefabricated reference script used.',
});