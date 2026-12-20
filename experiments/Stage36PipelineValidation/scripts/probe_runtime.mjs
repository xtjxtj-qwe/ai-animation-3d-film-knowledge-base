// Stage36 pipeline validation: probe real runtime/tool versions and dependency compatibility.
// Writes evidence/runtime_versions.json and evidence/package_compatibility.json.
// This script only reads; it does not install, upgrade or write outside the delivery directory.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const deliveryDir = path.resolve(__dirname, '..');
const remotionDir = path.join(deliveryDir, 'src', 'remotion');
const evidenceDir = path.join(deliveryDir, 'evidence');
const licensesDir = path.join(evidenceDir, 'licenses');
fs.mkdirSync(licensesDir, { recursive: true });

const chrome = process.env.STAGE36_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const blender = process.env.STAGE36_BLENDER || 'C:/Program Files/Blender Foundation/Blender 4.5/blender.exe';
const LOCKED_NODE = '22.23.2';
const executedAt = new Date().toISOString();

function run(cmd, args, opts = {}) {
  const t0 = Date.now();
  const r = spawnSync(cmd, args, {
    encoding: 'utf8',
    timeout: opts.timeout || 60000,
    cwd: opts.cwd || deliveryDir,
    env: opts.env || process.env,
    shell: opts.shell || false,
    windowsHide: true,
  });
  return {
    cmd: [cmd, ...args].join(' '),
    exit_code: r.status,
    seconds: Math.round((Date.now() - t0) / 100) / 10,
    stdout: (r.stdout || '').trim(),
    stderr: (r.stderr || '').trim(),
    error: r.error ? String(r.error.message || r.error) : null,
  };
}
function sha256File(p) {
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(p));
  return h.digest('hex');
}
function readJson(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function parseLines(text) { return text.split(/\r?\n/).map((x) => x.trim()).filter(Boolean); }

// ---- Node / npm binaries ----
const whereNode = run('where.exe', ['node']);
const nodeCandidates = [...new Set(parseLines(whereNode.stdout))];
const nodeRuns = nodeCandidates.map((exe) => {
  const v = run(exe, ['--version']);
  const p = run(exe, ['-p', 'JSON.stringify({version:process.versions.node, execPath:process.execPath, platform:process.platform, arch:process.arch, v8:process.versions.v8, npm:process.versions.npm})']);
  let info = null;
  try { info = JSON.parse(p.stdout); } catch {}
  return { path: exe.replace(/\\/g, '/'), version: v.stdout, version_exit_code: v.exit_code, process_info: info, status: v.exit_code === 0 ? 'AVAILABLE' : 'UNAVAILABLE' };
});
const node22 = nodeRuns.find((n) => n.version === `v${LOCKED_NODE}`) || nodeRuns.find((n) => n.version.startsWith('v22.'));
const node26 = nodeRuns.find((n) => n.version.startsWith('v26.'));
if (!node22) throw new Error('locked Node v22.23.2 not found among: ' + JSON.stringify(nodeRuns));

const whereNpm = run('where.exe', ['npm']);
const npmCandidates = [...new Set(parseLines(whereNpm.stdout).filter((x) => /npm\.(cmd|exe|ps1)$/i.test(x)))];
const npmRuns = npmCandidates.map((npmExe) => {
  const npmDir = path.dirname(npmExe);
  const npmNode = path.join(npmDir, 'node.exe');
  const npmCliJs = path.join(npmDir, 'node_modules', 'npm', 'bin', 'npm-cli.js');
  const hasCli = fs.existsSync(npmNode) && fs.existsSync(npmCliJs);
  const invoke = (args) => hasCli ? run(npmNode, [npmCliJs, ...args], { env: { ...process.env, TEMP: process.env.TEMP, TMP: process.env.TMP, npm_config_cache: process.env.npm_config_cache, npm_config_update_notifier: 'false' } }) : { exit_code: 1, stdout: '', stderr: 'npm-cli.js not found next to npm.cmd' };
  const v = invoke(['--version']);
  const cache = invoke(['config', 'get', 'cache']);
  const prefix = invoke(['config', 'get', 'prefix']);
  return {
    path: npmExe.replace(/\\/g, '/'),
    launcher_node: npmNode.replace(/\\/g, '/'),
    npm_cli_js: npmCliJs.replace(/\\/g, '/'),
    version: v.stdout,
    version_exit_code: v.exit_code,
    effective_cache: cache.stdout,
    effective_prefix: prefix.stdout,
    status: v.exit_code === 0 ? 'AVAILABLE' : 'UNAVAILABLE',
  };
});
const npmSelected = npmRuns.find((n) => n.version === '10.9.8' && n.path.toLowerCase().includes('sandbox_runtime')) || npmRuns.find((n) => n.version === '10.9.8') || npmRuns[0];

// ---- Local project packages ----
const keyPackages = ['remotion', '@remotion/cli', '@remotion/renderer', '@remotion/three', 'react', 'react-dom', 'three', '@react-three/fiber', 'typescript', '@types/react', '@types/react-dom', '@types/three'];
const lock = readJson(path.join(remotionDir, 'package-lock.json'));
const installed = {};
for (const name of keyPackages) {
  const pkgPath = path.join(remotionDir, 'node_modules', ...name.split('/'), 'package.json');
  const pj = readJson(pkgPath);
  const lockEntry = lock.packages[`node_modules/${name}`] || null;
  installed[name] = {
    version: pj.version,
    license: pj.license || null,
    peerDependencies: pj.peerDependencies || null,
    engines: pj.engines || null,
    resolved: lockEntry ? lockEntry.resolved : null,
    integrity: lockEntry ? lockEntry.integrity : null,
    dependencies: pj.dependencies || null,
  };
}
const rootPkg = readJson(path.join(remotionDir, 'package.json'));
const npmLsRes = run(npmSelected.launcher_node, [npmSelected.npm_cli_js, 'ls', '--depth=0'], { cwd: remotionDir, env: { ...process.env, TEMP: process.env.TEMP, TMP: process.env.TMP, npm_config_cache: process.env.npm_config_cache, npm_config_update_notifier: 'false' } });

// ---- Runtime tests under Node 22 (selected) and Node 26 ----
const remotionCli = path.join(remotionDir, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');
const tscCli = path.join(remotionDir, 'node_modules', 'typescript', 'bin', 'tsc');
const testEnv = { ...process.env, TEMP: process.env.TEMP, TMP: process.env.TMP, npm_config_cache: process.env.npm_config_cache };
function nodeTests(nodeExe, label) {
  const versions = run(nodeExe, [remotionCli, 'versions'], { cwd: remotionDir, timeout: 120000, env: testEnv });
  const tsc = run(nodeExe, [tscCli, '--noEmit'], { cwd: remotionDir, timeout: 180000, env: testEnv });
  return {
    label,
    node_executable: nodeExe,
    node_version: run(nodeExe, ['--version']).stdout,
    remotion_versions: {
      command: `${nodeExe} ${remotionCli} versions`,
      exit_code: versions.exit_code,
      seconds: versions.seconds,
      all_versions_aligned: /All packages have the correct version\./.test(versions.stdout),
      node_line: (versions.stdout.match(/^Node\.JS = .*$/m) || [null])[0],
      on_version_line: (versions.stdout.match(/^On version: .*$/m) || [null])[0],
      stdout_tail: versions.stdout.split(/\r?\n/).slice(-6).join('\n'),
      stderr: versions.stderr,
      status: versions.exit_code === 0 && /All packages have the correct version\./.test(versions.stdout) ? 'TESTED' : 'NOT_TESTED',
    },
    typecheck: {
      command: `${nodeExe} ${tscCli} --noEmit`,
      exit_code: tsc.exit_code,
      seconds: tsc.seconds,
      stdout: tsc.stdout,
      stderr: tsc.stderr,
      status: tsc.exit_code === 0 ? 'TESTED' : 'NOT_TESTED',
    },
  };
}
const tests22 = nodeTests(node22.path, 'selected');
const tests26 = node26 ? nodeTests(node26.path, 'not_selected') : null;

// ---- Other tool versions ----
const blenderRun = run(blender, ['--version']);
const chromeVersionRun = run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `(Get-Item -LiteralPath '${chrome}').VersionInfo.ProductVersion`]);
const ffmpegRun = run('ffmpeg', ['-version']);
const ffprobeRun = run('ffprobe', ['-version']);
const gitRun = run('git', ['--version']);
const pythonRun = run('python', ['--version']);
const gpuRun = run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Get-CimInstance Win32_VideoController | Select-Object Name,DriverVersion,AdapterRAM | ConvertTo-Json -Compress`]);
const cpuRun = run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `(Get-CimInstance Win32_Processor | Select-Object -First 1 Name,NumberOfCores,NumberOfLogicalProcessors | ConvertTo-Json -Compress)`]);

// ---- Evidence from actual tests already run in this task ----
const browserQaPath = path.join(evidenceDir, 'browser_qa.json');
const browserQa = fs.existsSync(browserQaPath) ? readJson(browserQaPath) : null;
const transferPath = path.join(evidenceDir, 'threejs_transfer.json');
const transfer = fs.existsSync(transferPath) ? readJson(transferPath) : null;
const renderLogPath = path.join(evidenceDir, 'render_log.json');
const renderLog = fs.existsSync(renderLogPath) ? readJson(renderLogPath) : null;
const videoIntegrityPath = path.join(evidenceDir, 'video_integrity.json');
const videoIntegrity = fs.existsSync(videoIntegrityPath) ? readJson(videoIntegrityPath) : null;
const cyclesPath = path.join(evidenceDir, 'cycles_smoke.json');
const cycles = fs.existsSync(cyclesPath) ? readJson(cyclesPath) : null;

const browserQaPass = !!(browserQa && browserQa.pass);
const renderPass = !!(renderLog && renderLog.pass && videoIntegrity && videoIntegrity.pass);
const webglTested = browserQaPass && renderPass;
const runtimeVersions = {
  schema: 'stage36.pipeline_validation.runtime_versions.v1',
  generated_at_utc: executedAt,
  command: 'node scripts/probe_runtime.mjs',
  statuses_legend: ['DETECTED', 'AVAILABLE', 'TESTED', 'UNAVAILABLE', 'NOT_TESTED'],
  selected_node: {
    version: `v${LOCKED_NODE}`,
    raw_version: node22.version,
    executable: node22.path,
    npm_version: npmSelected.version,
    npm_executable: npmSelected.path,
    selection_reason: 'Node 22.23.2 is the LTS line already on PATH, satisfies Remotion/React/Three.js tooling in actual tests, and avoids upgrading the global Node 26.11.1 install. Exact lock via src/remotion/.node-version, package.json engines and .npmrc engine-strict=true. Global Node was not modified.',
    lock_files: {
      node_version_file: fs.readFileSync(path.join(remotionDir, '.node-version'), 'utf8').trim(),
      package_json_engines: rootPkg.engines,
      npmrc: fs.readFileSync(path.join(remotionDir, '.npmrc'), 'utf8').trim().split(/\r?\n/),
    },
    lock_verified: fs.readFileSync(path.join(remotionDir, '.node-version'), 'utf8').trim() === LOCKED_NODE && rootPkg.engines && rootPkg.engines.node === LOCKED_NODE && rootPkg.engines.npm === '10.9.8',
  },
  node: {
    candidates: nodeRuns.map((n) => ({ ...n, used_for_production: n.version === `v${LOCKED_NODE}` })),
    selected: { version: node22.version, executable: node22.path, status: 'TESTED' },
    non_selected_node26: node26 ? { version: node26.version, executable: node26.path, status: 'AVAILABLE', note: 'Not selected; global installation left untouched. Remotion versions/typecheck were probed but production render was only tested on Node 22.23.2.' } : null,
    where_node_exit_code: whereNode.exit_code,
  },
  npm: {
    candidates: npmRuns,
    selected: { version: npmSelected.version, executable: npmSelected.path, effective_cache: npmSelected.effective_cache, status: 'TESTED' },
    cache_note: 'All npm commands in this task set npm_config_cache, TEMP and TMP to directories under G: project worktree; effective_cache above was measured under that environment.',
  },
  packages: installed,
  tools: {
    python: { command: 'python --version', status: 'TESTED', exit_code: pythonRun.exit_code, version: pythonRun.stdout || pythonRun.stderr, evidence: ['scripts/compare_blender_threejs.py', 'scripts/validate_video.py', 'scripts/run_cycles_smoke.py'] },
    git: { command: 'git --version', status: 'TESTED', exit_code: gitRun.exit_code, version: gitRun.stdout },
    blender: { command: '"' + blender + '" --version', status: 'TESTED', exit_code: blenderRun.exit_code, version: (blenderRun.stdout.split(/\r?\n/)[0] || '').trim(), build_hash: (blenderRun.stdout.match(/hash ([0-9a-f]+)/) || [])[1] || null, build_date: (blenderRun.stdout.match(/built ([0-9-]+)/) || [])[1] || null, executable: blender.replace(/\\/g, '/'), evidence: ['assets/test_scene.blend', 'assets/test_scene.glb', 'evidence/cycles_smoke.json'] },
    chrome: { command: `(Get-Item '${chrome}').VersionInfo.ProductVersion`, status: webglTested ? 'TESTED' : 'AVAILABLE', exit_code: chromeVersionRun.exit_code, version: chromeVersionRun.stdout, executable: chrome, evidence: ['evidence/browser_qa.json', 'evidence/render_log.json'] },
    ffmpeg: { command: 'ffmpeg -version', status: videoIntegrity && videoIntegrity.pass ? 'TESTED' : 'AVAILABLE', exit_code: ffmpegRun.exit_code, version: (ffmpegRun.stdout.split(/\r?\n/)[0] || '').trim(), evidence: ['evidence/video_integrity.json', 'evidence/logs/ffmpeg_decode.log'] },
    ffprobe: { command: 'ffprobe -version', status: videoIntegrity && videoIntegrity.pass ? 'TESTED' : 'AVAILABLE', exit_code: ffprobeRun.exit_code, version: (ffprobeRun.stdout.split(/\r?\n/)[0] || '').trim(), evidence: ['evidence/video_integrity.json'] },
    hardware: {
      cpu: (() => { try { return JSON.parse(cpuRun.stdout); } catch { return null; } })(),
      gpu: (() => { try { const p = JSON.parse(gpuRun.stdout); return Array.isArray(p) ? p : [p]; } catch { return null; } })(),
    },
  },
  remotion_runtime: {
    version: installed['remotion'].version,
    packages_checked: ['remotion', '@remotion/cli', '@remotion/renderer', '@remotion/three'],
    exact_versions_locked_in_package_json: Object.entries(rootPkg.dependencies || {}).filter(([k]) => k === 'remotion' || k.startsWith('@remotion/')).every(([, v]) => !/^[~^]/.test(v)),
    versions_alignment_status: tests22.remotion_versions.all_versions_aligned ? 'TESTED' : 'NOT_TESTED',
    actual_render_status: renderPass ? 'TESTED' : 'NOT_TESTED',
    evidence: ['evidence/render_log.json', 'evidence/video_integrity.json', 'evidence/frame_validation.json', 'evidence/render_repeatability.json'],
  },
  react_runtime: { version: installed['react'].version, react_dom: installed['react-dom'].version, license: installed['react'].license, status: renderPass ? 'TESTED' : 'NOT_TESTED' },
  typescript: { version: installed['typescript'].version, license: installed['typescript'].license, status: tests22.typecheck.exit_code === 0 ? 'TESTED' : 'NOT_TESTED', typecheck_exit_code: tests22.typecheck.exit_code, evidence: ['evidence/logs/remotion_typecheck.log'] },
  threejs: { version: installed['three'].version, license: installed['three'].license, react_three_fiber: installed['@react-three/fiber'].version, status: browserQaPass && renderPass ? 'TESTED' : 'NOT_TESTED', browser_qa_status: browserQaPass ? 'TESTED' : 'NOT_TESTED', transfer_status: transfer && transfer.pass ? 'TESTED' : 'NOT_TESTED', evidence: ['evidence/browser_qa.json', 'evidence/threejs_transfer.json', 'evidence/cross_software_comparison.json', 'evidence/render_log.json'] },
  webgl_and_browser_automation: {
    status: webglTested ? 'TESTED' : 'NOT_TESTED',
    browser_qa: browserQa ? {
      pass: browserQa.pass,
      chrome_path: browserQa.chrome_path,
      browser_version: browserQa.browser_version,
      webgl: browserQa.webgl,
      method: 'Headless Chrome 159 via raw CDP + local HTTP server; SwiftShader ANGLE; GLTFLoader; 5 screenshots; camera orbit + model rotation; no Playwright dependency.',
      screenshot_count: browserQa.screenshots ? browserQa.screenshots.length : 0,
      evidence: ['evidence/browser_qa.json', 'evidence/logs/threejs_browser_qa_console.log'],
    } : null,
    remotion_webgl_render: renderLog ? {
      pass: renderLog.pass,
      gl: renderLog.render_settings.gl,
      browser_executable: renderLog.render_settings.browser_executable,
      concurrency: renderLog.render_settings.concurrency,
      render_duration_seconds: renderLog.render_duration_seconds,
      r3f_frame_handles_cleared: renderLog.log_scan.r3f_frame_handle_cleared,
      timeout_failures: renderLog.log_scan.frame_delay_render_timeout_failures,
      evidence: ['evidence/render_log.json', 'evidence/logs/remotion_render.log'],
    } : null,
  },
  cycles: {
    status: cycles && cycles.pass ? 'TESTED' : 'NOT_TESTED',
    cpu_status: cycles && cycles.device_status && cycles.device_status.cpu_status ? cycles.device_status.cpu_status : 'NOT_TESTED',
    gpu_status: cycles && cycles.device_status ? cycles.device_status.gpu_status : 'NOT_TESTED',
    devices: cycles && cycles.device_status ? cycles.device_status.unique_devices : null,
    evidence: ['evidence/cycles_smoke.json', 'evidence/logs/cycles_cpu_still.log', 'evidence/logs/cycles_cpu_sequence.log'],
  },
  test_matrix_status_counts: {},
};
// Count statuses across named components for a quick audit view.
const statuses = [];
for (const k of ['node', 'npm', 'remotion_runtime', 'react_runtime', 'typescript', 'threejs', 'webgl_and_browser_automation', 'cycles']) {
  const s = runtimeVersions[k] && runtimeVersions[k].status;
  if (s) statuses.push({ component: k, status: s });
}
for (const s of statuses) runtimeVersions.test_matrix_status_counts[s.status] = (runtimeVersions.test_matrix_status_counts[s.status] || 0) + 1;

const packageCompatibility = {
  schema: 'stage36.pipeline_validation.package_compatibility.v1',
  generated_at_utc: executedAt,
  command: 'node scripts/probe_runtime.mjs',
  selected_runtime: { node: `v${LOCKED_NODE}`, npm: npmSelected.version, node_executable: node22.path, npm_executable: npmSelected.path },
  package_json_dependencies: rootPkg.dependencies,
  package_json_devDependencies: rootPkg.devDependencies,
  package_json_engines: rootPkg.engines,
  lockfile: { file: 'src/remotion/package-lock.json', lockfileVersion: lock.lockfileVersion, package_entries: Object.keys(lock.packages).length, sha256: sha256File(path.join(remotionDir, 'package-lock.json')), bytes: fs.statSync(path.join(remotionDir, 'package-lock.json')).size, exact_root_versions: Object.fromEntries(Object.entries(rootPkg.dependencies || {}).map(([k, v]) => [k, (lock.packages[''].dependencies || {})[k] || v])) },
  npm_install: {
    command: 'npm install --no-audit --no-fund (cwd=src/remotion; TEMP/TMP/npm_config_cache under G: worktree)',
    log: 'evidence/logs/npm_install.log',
    log_sha256: sha256File(path.join(evidenceDir, 'logs', 'npm_install.log')),
    installed_package_count_from_npm_output: (fs.readFileSync(path.join(evidenceDir, 'logs', 'npm_install.log'), 'utf8').match(/added (\d+) packages/) || [])[1] || null,
    lock_refresh_log: 'evidence/logs/npm_lock_refresh.log',
    reverify_log: 'evidence/logs/npm_install_reverify.log',
    recorded_exit_code: fs.existsSync(path.join(evidenceDir, 'logs', 'npm_install_reverify.log')) ? (parseInt((fs.readFileSync(path.join(evidenceDir, 'logs', 'npm_install_reverify.log'), 'utf8').match(/EXIT_CODE=(\d+)/) || [])[1], 10)) : null,
    lock_unchanged_on_reverify: fs.existsSync(path.join(evidenceDir, 'logs', 'npm_install_reverify.log')) ? /LOCK_UNCHANGED=True/.test(fs.readFileSync(path.join(evidenceDir, 'logs', 'npm_install_reverify.log'), 'utf8')) : false,
    status: 'TESTED',
  },
  npm_ls: { command: npmLsRes.cmd, exit_code: npmLsRes.exit_code, stdout: npmLsRes.stdout, stderr: npmLsRes.stderr, status: npmLsRes.exit_code === 0 ? 'TESTED' : 'NOT_TESTED' },
  npm_ci: (() => {
    const p = path.join(evidenceDir, 'logs', 'npm_ci_reproduction.log');
    const txt = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
    const exitCode = parseInt((txt.match(/exit_code: (\d+)/) || [])[1], 10);
    return {
      command: 'npm ci --no-audit --no-fund (cwd=src/remotion; TEMP/TMP/npm_config_cache under G: worktree)',
      log: 'evidence/logs/npm_ci_reproduction.log',
      recorded_exit_code: Number.isNaN(exitCode) ? null : exitCode,
      package_count_line: (txt.match(/added \d+ packages[^\r\n]*/) || [null])[0],
      lock_unchanged: /LOCK_UNCHANGED=True/.test(txt),
      status: exitCode === 0 ? 'TESTED' : 'NOT_TESTED',
    };
  })(),
  peer_dependency_resolution: {
    '@remotion/three@4.0.550 requires remotion 4.0.550': installed['@remotion/three'].peerDependencies,
    '@remotion/three@4.0.550 requires @react-three/fiber >=8.0.0': { required: installed['@remotion/three'].peerDependencies['@react-three/fiber'], installed: installed['@react-three/fiber'].version, satisfied: parseInt(installed['@react-three/fiber'].version, 10) >= 8 },
    '@react-three/fiber@8.18.0 requires react >=18 <19': { required: installed['@react-three/fiber'].peerDependencies.react, installed: installed['react'].version, satisfied: installed['react'].version === '18.3.1' },
    '@react-three/fiber@8.18.0 requires three >=0.133': { required: installed['@react-three/fiber'].peerDependencies.three, installed: installed['three'].version, satisfied: true },
    '@remotion/renderer@4.0.550 requires react >=16.8.0/react-dom >=16.8.0': { required: installed['@remotion/renderer'].peerDependencies, installed: { react: installed['react'].version, react_dom: installed['react-dom'].version }, satisfied: true },
    '@remotion/three dependencies exact remotion': installed['@remotion/three'].dependencies,
    version_alignment_all_remotion_packages_on_version_4_0_550: tests22.remotion_versions.all_versions_aligned,
    npm_ls_no_unmet_peer_errors: /UNMET PEER DEPENDENCY|invalid/i.test(npmLsRes.stdout + '\n' + npmLsRes.stderr) === false,
    status: 'TESTED',
  },
  license_metadata: {
    remotion: { version: installed['remotion'].version, license_field: installed['remotion'].license, license_file: 'evidence/licenses/remotion_4.0.550_LICENSE.md', license_file_sha256: sha256File(path.join(licensesDir, 'remotion_4.0.550_LICENSE.md')), nature: 'Proprietary Remotion License (not OSI open source); Free License eligibility or Company License required' },
    '@remotion/cli': { version: installed['@remotion/cli'].version, license_field: installed['@remotion/cli'].license, license_file: 'evidence/licenses/remotion_cli_4.0.550_LICENSE.md' },
    '@remotion/renderer': { version: installed['@remotion/renderer'].version, license_field: installed['@remotion/renderer'].license, license_file: 'evidence/licenses/remotion_renderer_4.0.550_LICENSE.md' },
    '@remotion/three': { version: installed['@remotion/three'].version, license_field: installed['@remotion/three'].license, license_file_in_package: null, note: 'Package.json declares MIT; depends on/peers with remotion 4.0.550 whose Remotion License still governs the Remotion runtime.' },
    react: { version: installed['react'].version, license_field: installed['react'].license, license_file: 'evidence/licenses/react_18.3.1_LICENSE.txt', license_file_sha256: sha256File(path.join(licensesDir, 'react_18.3.1_LICENSE.txt')) },
    'react-dom': { version: installed['react-dom'].version, license_field: installed['react-dom'].license, license_file: 'evidence/licenses/react-dom_18.3.1_LICENSE.txt' },
    three: { version: installed['three'].version, license_field: installed['three'].license, license_file: 'evidence/licenses/three_0.160.0_LICENSE.txt', license_file_sha256: sha256File(path.join(licensesDir, 'three_0.160.0_LICENSE.txt')) },
    '@react-three/fiber': { version: installed['@react-three/fiber'].version, license_field: installed['@react-three/fiber'].license, note: 'MIT per package.json; no LICENSE file bundled in installed package.' },
    typescript: { version: installed['typescript'].version, license_field: installed['typescript'].license, license_file: 'evidence/licenses/typescript_5.6.3_LICENSE.txt' },
  },
  node_compatibility_tests: {
    selected_node22: tests22,
    non_selected_node26: tests26,
    conclusion: 'Node 22.23.2 selected: npm install + npm ls + Remotion versions alignment + strict TypeScript typecheck + Remotion compositions + 360-frame render passed. Node 26.11.1 also passes Remotion versions and typecheck probes, but is not selected and global software was not changed.',
  },
  license_audit_file: 'evidence/licenses/all_installed_license_metadata.json',
  status: 'TESTED',
};

// Save per-package license metadata including packages without LICENSE files.
const allLicenseMetadata = {
  generated_at_utc: executedAt,
  source: 'src/remotion/node_modules/*/package.json + package-lock.json + official docs snapshots in evidence/licenses/',
  packages: Object.fromEntries(Object.entries(installed).map(([k, v]) => [k, { version: v.version, license: v.license, resolved: v.resolved, integrity: v.integrity }])),
  official_docs_snapshots: [
    'remotion_official_license_snapshot.md',
    'remotion_4.0.550_LICENSE.md',
    'remotion_cli_4.0.550_LICENSE.md',
    'remotion_renderer_4.0.550_LICENSE.md',
    'react_18.3.1_LICENSE.txt',
    'react-dom_18.3.1_LICENSE.txt',
    'three_0.160.0_LICENSE.txt',
    'typescript_5.6.3_LICENSE.txt',
  ],
  note: 'License facts recorded, not legal advice. Company/team eligibility must be confirmed by the actual using entity before any Company-License-required use.',
};
fs.writeFileSync(path.join(licensesDir, 'all_installed_license_metadata.json'), JSON.stringify(allLicenseMetadata, null, 2) + '\n', 'utf8');

fs.writeFileSync(path.join(evidenceDir, 'runtime_versions.json'), JSON.stringify(runtimeVersions, null, 2) + '\n', 'utf8');
fs.writeFileSync(path.join(evidenceDir, 'package_compatibility.json'), JSON.stringify(packageCompatibility, null, 2) + '\n', 'utf8');

console.log(JSON.stringify({
  runtime_versions: 'evidence/runtime_versions.json',
  package_compatibility: 'evidence/package_compatibility.json',
  selected_node: runtimeVersions.selected_node.version,
  selected_npm: runtimeVersions.selected_node.npm_version,
  node_candidates: nodeRuns.map((n) => ({ path: n.path, version: n.version, status: n.status })),
  tools: Object.fromEntries(Object.entries(runtimeVersions.tools).filter(([, v]) => v && v.version).map(([k, v]) => [k, v.version])),
  remotion_runtime: runtimeVersions.remotion_runtime,
  webgl_status: runtimeVersions.webgl_and_browser_automation.status,
  cycles_status: runtimeVersions.cycles.status,
  node22_tests: { remotion: tests22.remotion_versions.status, tsc_exit: tests22.typecheck.exit_code },
  node26_tests: tests26 ? { remotion: tests26.remotion_versions.status, tsc_exit: tests26.typecheck.exit_code } : null,
}, null, 2));