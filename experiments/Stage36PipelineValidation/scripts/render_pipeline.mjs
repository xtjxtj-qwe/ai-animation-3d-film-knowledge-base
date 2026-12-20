// Stage36 pipeline validation: render the Remotion + Three.js composition to MP4.
// Wraps the official Remotion CLI, enforces the locked Node runtime, verifies the
// GLB hash, records wall-clock duration and process-tree resource usage, and
// writes evidence/render_log.json.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const deliveryDir = path.resolve(__dirname, '..');
const remotionDir = path.join(deliveryDir, 'src', 'remotion');
const logsDir = path.join(deliveryDir, 'evidence', 'logs');
fs.mkdirSync(logsDir, { recursive: true });

const argv = process.argv.slice(2);
function argValue(name, fallback) {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : fallback;
}
const outputPath = path.resolve(deliveryDir, argValue('output', 'outputs/pipeline_validation.mp4'));
const logPath = path.resolve(deliveryDir, argValue('log', 'evidence/render_log.json'));
const logName = argValue('log-name', 'remotion_render.log');
const remotionLogPath = path.join(logsDir, logName);
const framesArg = argValue('frames', null);
const chrome = process.env.STAGE36_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const LOCKED_NODE = '22.23.2';
const compositionId = 'PipelineValidation';

function sha256File(p) {
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(p));
  return h.digest('hex');
}
function readJson(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function round(n, d = 3) { const f = 10 ** d; return Math.round(n * f) / f; }

const startedAt = new Date();
const result = {
  schema: 'stage36.pipeline_validation.render_log.v1',
  task: 'TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01',
  purpose: 'Technical validation sample only; NOT a Stage36 course asset.',
  executed_at_utc: startedAt.toISOString(),
  command: `node scripts/render_pipeline.mjs${argv.length ? ' ' + argv.join(' ') : ''}`,
  cwd: remotionDir,
  node: {
    version: process.version,
    exec_path: process.execPath,
    locked_version: LOCKED_NODE,
    lock_pass: process.versions.node === LOCKED_NODE,
    platform: process.platform,
    arch: process.arch,
  },
  machine: {
    platform: os.platform(),
    release: os.release(),
    cpu_count: os.cpus().length,
    total_memory_mb: round(os.totalmem() / 1048576, 1),
    free_memory_start_mb: round(os.freemem() / 1048576, 1),
  },
  environment: {
    TEMP: process.env.TEMP || null,
    TMP: process.env.TMP || null,
    npm_config_cache: process.env.npm_config_cache || null,
    chrome_path: chrome,
  },
  inputs: {},
  installed_packages: {},
  render_settings: {
    composition_id: compositionId,
    entry_point: 'src/index.ts',
    codec: 'h264',
    crf: 18,
    pixel_format: 'yuv420p',
    gl: 'angle',
    browser_executable: chrome,
    concurrency: 2,
    frames: framesArg || '0-359 (full composition)',
    expected_width: 1920,
    expected_height: 1080,
    expected_fps: 30,
    expected_duration_seconds: 12.0,
    audio: 'none; --muted and no audio composition track intended (pipeline smoke test uses no BGM/SFX/voiceover)',
  },
  output: null,
  logs: {},
  resource_usage: null,
  log_scan: null,
  failed_frames: [],
  errors: [],
  pass: false,
};

try {
  if (!result.node.lock_pass) {
    throw new Error(`Node runtime lock mismatch: current=${process.version}, locked=v${LOCKED_NODE}. Use the locked runtime (see src/remotion/.node-version).`);
  }
  if (!fs.existsSync(chrome)) throw new Error('Chrome executable not found: ' + chrome);
  if (!fs.existsSync(remotionDir) || !fs.existsSync(path.join(remotionDir, 'package.json'))) throw new Error('Remotion project missing');

  const glbPath = path.join(deliveryDir, 'assets', 'test_scene.glb');
  const publicGlbPath = path.join(remotionDir, 'public', 'test_scene.glb');
  const blenderJsonPath = path.join(deliveryDir, 'evidence', 'blender_export.json');
  if (!fs.existsSync(glbPath)) throw new Error('missing assets/test_scene.glb');
  if (!fs.existsSync(publicGlbPath)) throw new Error('missing src/remotion/public/test_scene.glb');
  const glbSha = sha256File(glbPath);
  const publicGlbSha = sha256File(publicGlbPath);
  if (glbSha !== publicGlbSha) throw new Error(`GLB copy mismatch: assets=${glbSha} public=${publicGlbSha}`);

  result.inputs = {
    glb: { path: 'assets/test_scene.glb', bytes: fs.statSync(glbPath).size, sha256: glbSha },
    public_glb: { path: 'src/remotion/public/test_scene.glb', bytes: fs.statSync(publicGlbPath).size, sha256: publicGlbSha, matches_assets_glb: glbSha === publicGlbSha },
    blender_export_json: fs.existsSync(blenderJsonPath) ? { path: 'evidence/blender_export.json', bytes: fs.statSync(blenderJsonPath).size, sha256: sha256File(blenderJsonPath) } : null,
    remotion_package_json: { path: 'src/remotion/package.json', sha256: sha256File(path.join(remotionDir, 'package.json')) },
    remotion_package_lock_json: { path: 'src/remotion/package-lock.json', sha256: sha256File(path.join(remotionDir, 'package-lock.json')) },
    remotion_config: { path: 'src/remotion/remotion.config.ts', sha256: sha256File(path.join(remotionDir, 'remotion.config.ts')) },
    source_files: ['src/remotion/src/index.ts', 'src/remotion/src/Root.tsx', 'src/remotion/src/PipelineValidation.tsx', 'src/remotion/src/sceneParams.ts'].map((rel) => ({
      path: rel,
      sha256: sha256File(path.join(deliveryDir, rel)),
    })),
  };

  const pkgNames = ['remotion', '@remotion/cli', '@remotion/renderer', '@remotion/three', 'react', 'react-dom', 'three', '@react-three/fiber', 'typescript'];
  for (const name of pkgNames) {
    const pj = readJson(path.join(remotionDir, 'node_modules', name, 'package.json'));
    result.installed_packages[name] = { version: pj.version, license: pj.license || null };
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);

  const cliPath = path.join(remotionDir, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');
  const args = [
    cliPath,
    'render',
    'src/index.ts',
    compositionId,
    outputPath,
    '--codec=h264',
    '--crf=18',
    '--pixel-format=yuv420p',
    '--gl=angle',
    `--browser-executable=${chrome}`,
    '--concurrency=2',
    '--timeout=60000',
    '--log=verbose',
    '--muted',
    '--overwrite',
  ];
  if (framesArg) args.push(`--frames=${framesArg}`);
  result.render_settings.frames = framesArg || '0-359 (full composition)';
  result.render_settings.cli_args = args;
  result.command_full = `node "${cliPath}" ${args.slice(1).map((a) => (a.includes(' ') ? `"${a}"` : a)).join(' ')}`;

  const logFd = fs.openSync(remotionLogPath, 'w');
  const t0 = process.hrtime.bigint();
  const child = spawn(process.execPath, args, {
    cwd: remotionDir,
    env: { ...process.env },
    stdio: ['ignore', logFd, logFd],
    windowsHide: true,
  });

  // Sample the render process tree every 2 seconds. PowerShell CIM includes
  // node -> chrome / compositor descendants; failures are non-fatal.
  const samples = [];
  const sampleScript = `$root=${child.pid}; $all=Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,WorkingSetSize,PrivatePageCount; $ids=New-Object System.Collections.Generic.HashSet[int]; [void]$ids.Add($root); $changed=$true; while($changed){$changed=$false; foreach($p in $all){ if($ids.Contains([int]$p.ParentProcessId) -and -not $ids.Contains([int]$p.ProcessId)){ [void]$ids.Add([int]$p.ProcessId); $changed=$true }}}; $sel=@($all | Where-Object { $ids.Contains([int]$_.ProcessId) }); $ws=0; $priv=0; foreach($p in $sel){$ws+=[int64]$p.WorkingSetSize; $priv+=[int64]$p.PrivatePageCount}; $names=($sel | Group-Object Name | ForEach-Object { "$($_.Name):$($_.Count)" }) -join ','; [pscustomobject]@{process_count=$sel.Count; working_set_bytes=$ws; private_bytes=$priv; names=$names} | ConvertTo-Json -Compress`;
  let samplingActive = true;
  const sampleOnce = () => {
    if (!samplingActive) return;
    try {
      const raw = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', sampleScript], { encoding: 'utf8', timeout: 5000, windowsHide: true }).trim();
      const parsed = JSON.parse(raw.split(/\r?\n/).filter(Boolean).pop());
      samples.push({
        t_sec: round(Number(process.hrtime.bigint() - t0) / 1e9, 2),
        machine_free_memory_mb: round(os.freemem() / 1048576, 1),
        process_count: parsed.process_count,
        working_set_mb: round(parsed.working_set_bytes / 1048576, 1),
        private_mb: round(parsed.private_bytes / 1048576, 1),
        names: parsed.names,
      });
    } catch (e) {
      samples.push({ t_sec: round(Number(process.hrtime.bigint() - t0) / 1e9, 2), machine_free_memory_mb: round(os.freemem() / 1048576, 1), error: String(e.message || e) });
    }
  };
  const sampler = setInterval(sampleOnce, 2000);
  setTimeout(sampleOnce, 800);

  const exitInfo = await new Promise((resolve) => {
    child.on('error', (err) => resolve({ code: null, signal: null, error: String(err && err.stack || err) }));
    child.on('exit', (code, signal) => resolve({ code, signal, error: null }));
  });
  samplingActive = false;
  clearInterval(sampler);
  const durationSec = Number(process.hrtime.bigint() - t0) / 1e9;
  fs.closeSync(logFd);

  result.exit_code = exitInfo.code;
  result.signal = exitInfo.signal;
  result.child_spawn_error = exitInfo.error;
  result.render_duration_seconds = round(durationSec, 3);
  result.finished_at_utc = new Date().toISOString();
  result.output = fs.existsSync(outputPath)
    ? { path: path.relative(deliveryDir, outputPath).replace(/\\/g, '/'), bytes: fs.statSync(outputPath).size, sha256: sha256File(outputPath) }
    : null;

  const logRaw = fs.readFileSync(remotionLogPath);
  const logText = logRaw.toString('utf8');
  result.logs = {
    remotion_render_log: {
      path: path.relative(deliveryDir, remotionLogPath).replace(/\\/g, '/'),
      bytes: logRaw.length,
      sha256: sha256File(remotionLogPath),
      lines: logText.split(/\r?\n/).length,
    },
  };
  const countMatches = (re) => (logText.match(re) || []).length;
  result.log_scan = {
    gl_angle_logged: /gl = angle/.test(logText),
    browser_executable_logged: logText.includes(chrome),
    concurrency_2x_logged: /Concurrency = 2x/.test(logText),
    three_canvas_created_handle_cleared: countMatches(/Waiting for <ThreeCanvas\/> to be created" handle was cleared/g),
    r3f_frame_handle_cleared: countMatches(/Waiting for R3F to render frame \d+" handle was cleared/g),
    frame_delay_render_timeout_failures: countMatches(/delayRender\(\)\s+timed out|TimeoutError:.*delayRender|delayRender.*exceeded/gi),
    render_error_lines: countMatches(/^\s*(Error|TypeError|ReferenceError|Uncaught)\b.*$/gm),
    webgl_context_lost_lines: countMatches(/WebGL context lost|CONTEXT_LOST_WEBGL/gi),
    exception_lines: countMatches(/Uncaught Exception|UnhandledPromiseRejection/gi),
    rendered_progress_lines: countMatches(/^Rendered \d+\/\d+/gm),
  };
  result.failed_frames = [];
  if (result.log_scan.frame_delay_render_timeout_failures > 0 || result.log_scan.webgl_context_lost_lines > 0 || result.log_scan.exception_lines > 0) {
    result.failed_frames.push({ reason: 'log scan detected frame/render failure signature', see: 'log_scan' });
  }

  const okSamples = samples.filter((s) => typeof s.working_set_mb === 'number');
  result.resource_usage = {
    sampler: 'PowerShell Get-CimInstance Win32_Process process-tree powershell sampler every 2s + os.freemem()',
    sample_count: samples.length,
    valid_sample_count: okSamples.length,
    peak_process_tree_working_set_mb: okSamples.length ? Math.max(...okSamples.map((s) => s.working_set_mb)) : null,
    peak_process_tree_private_mb: okSamples.length ? Math.max(...okSamples.map((s) => s.private_mb)) : null,
    peak_process_count: okSamples.length ? Math.max(...okSamples.map((s) => s.process_count)) : null,
    min_machine_free_memory_mb: samples.length ? Math.min(...samples.map((s) => s.machine_free_memory_mb)) : null,
    max_process_names_seen: okSamples.map((s) => s.names).filter(Boolean).slice(-1)[0] || null,
    samples,
  };

  result.pass = (
    exitInfo.code === 0 &&
    result.output !== null &&
    result.output.bytes > 50000 &&
    result.log_scan.frame_delay_render_timeout_failures === 0 &&
    result.log_scan.webgl_context_lost_lines === 0 &&
    result.log_scan.exception_lines === 0 &&
    result.log_scan.three_canvas_created_handle_cleared >= 1 &&
    result.log_scan.r3f_frame_handle_cleared >= 1
  );
  if (!result.pass) result.errors.push('render wrapper pass criteria not met');
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  fs.writeFileSync(logPath, JSON.stringify(result, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({
    pass: result.pass,
    exit_code: result.exit_code,
    render_duration_seconds: result.render_duration_seconds,
    output: result.output,
    log_scan: result.log_scan,
    peak_process_tree_working_set_mb: result.resource_usage.peak_process_tree_working_set_mb,
    peak_process_count: result.resource_usage.peak_process_count,
    render_log: path.relative(deliveryDir, logPath).replace(/\\/g, '/'),
  }, null, 2));
  if (!result.pass) process.exitCode = 1;
} catch (err) {
  result.errors.push(String(err && err.stack ? err.stack : err));
  result.finished_at_utc = new Date().toISOString();
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  fs.writeFileSync(logPath, JSON.stringify(result, null, 2) + '\n', 'utf8');
  console.error(JSON.stringify(result, null, 2));
  process.exitCode = 1;
}