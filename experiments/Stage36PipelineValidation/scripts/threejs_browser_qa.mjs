// Stage36 pipeline validation: real browser QA for GLTFLoader + Three.js.
// Uses local Chrome via raw CDP (no Playwright dependency), serves the delivery
// directory over 127.0.0.1, executes real page actions, captures screenshots,
// and writes evidence/threejs_transfer.json + evidence/browser_qa.json + console log.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const deliveryDir = path.resolve(__dirname, '..');
const evidenceDir = path.join(deliveryDir, 'evidence');
const screenshotsDir = path.join(evidenceDir, 'screenshots');
const logsDir = path.join(evidenceDir, 'logs');
fs.mkdirSync(screenshotsDir, { recursive: true });
fs.mkdirSync(logsDir, { recursive: true });

const chrome = process.env.STAGE36_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const tempBase = process.env.STAGE36_TEMP_DIR || path.join(deliveryDir, '.qa_tmp');
const profileDir = process.env.STAGE36_CHROME_PROFILE || path.join(tempBase, 'chrome-qa-profile');
const keepProfile = process.env.STAGE36_KEEP_PROFILE === '1';
const outTransferPath = path.join(evidenceDir, 'threejs_transfer.json');
const outQaPath = path.join(evidenceDir, 'browser_qa.json');
const consoleLogPath = path.join(logsDir, 'threejs_browser_qa_console.log');
const executedAt = new Date().toISOString();
const command = 'node scripts/threejs_browser_qa.mjs';
const viewport = { width: 1920, height: 1080, deviceScaleFactor: 1 };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha256File = (p) => {
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(p));
  return h.digest('hex');
};

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.png': 'image/png',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
};

function startServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const urlObj = new URL(req.url, 'http://127.0.0.1');
        let rel = decodeURIComponent(urlObj.pathname);
        if (rel === '/') rel = '/src/threejs/index.html';
        const normalized = path.normalize(rel).replace(/^([/\\])+/, '');
        const full = path.resolve(rootDir, normalized);
        if (!full.startsWith(path.resolve(rootDir) + path.sep) && full !== path.resolve(rootDir)) {
          res.writeHead(403); res.end('forbidden'); return;
        }
        if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('not found: ' + normalized);
          return;
        }
        const data = fs.readFileSync(full);
        const type = mime[path.extname(full).toLowerCase()] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length, 'Cache-Control': 'no-store' });
        res.end(data);
      } catch (e) {
        res.writeHead(500); res.end(String(e));
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const server = await startServer(deliveryDir);
const port = server.address().port;
const pageUrl = `http://127.0.0.1:${port}/src/threejs/index.html`;
fs.mkdirSync(profileDir, { recursive: true });

const record = {
  schema: 'stage36.pipeline_validation.browser_qa.v1',
  executed_at_utc: executedAt,
  command,
  purpose: 'Real browser load of Blender-exported GLB via Three.js GLTFLoader; NOT Stage36 course material.',
  page_url: pageUrl,
  server_root: deliveryDir,
  viewport,
  chrome_path: chrome,
  chrome_args: [],
  browser_version: null,
  page_load: { reached_ready: false, phase: null, timing: null },
  glb_http_response: null,
  webgl: null,
  console_messages: [],
  console_errors: [],
  page_exceptions: [],
  failed_requests: [],
  steps: [],
  screenshots: [],
  checks: {},
  metrics_summary: null,
  errors: [],
  pass: false,
};
const consoleLines = [];
function logLine(s) {
  const line = `[${new Date().toISOString()}] ${s}`;
  consoleLines.push(line);
  console.log(line);
}

const chromeArgs = [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu-sandbox',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-extensions',
  '--disable-background-networking',
  '--disable-sync',
  '--disable-component-update',
  '--hide-scrollbars',
  '--force-device-scale-factor=1',
  `--window-size=${viewport.width},${viewport.height}`,
  '--remote-debugging-port=0',
  `--user-data-dir=${profileDir}`,
  'about:blank',
];
record.chrome_args = chromeArgs;

let child;
let ws;
let pending = new Map();
let messageId = 0;
let browserWs = null;

try {
  logLine('starting chrome: ' + chrome);
  child = spawn(chrome, chromeArgs, { stdio: ['ignore', 'ignore', 'ignore'], windowsHide: true });

  const portFile = path.join(profileDir, 'DevToolsActivePort');
  let dbgPort = null;
  for (let i = 0; i < 150; i++) {
    if (fs.existsSync(portFile)) {
      const lines = fs.readFileSync(portFile, 'utf8').trim().split(/\r?\n/);
      dbgPort = Number(lines[0]);
      if (dbgPort) break;
    }
    await sleep(200);
  }
  if (!dbgPort) throw new Error('DevToolsActivePort not found after 30s');
  logLine('devtools port detected: ' + dbgPort);

  const targets = await (await fetch(`http://127.0.0.1:${dbgPort}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page' && t.url.includes('/src/threejs/index.html')) || targets.find((t) => t.type === 'page');
  if (!page) throw new Error('no page target found');
  logLine('page target: ' + page.url);

  // Browser-level CDP for version info.
  try {
    const versionData = await (await fetch(`http://127.0.0.1:${dbgPort}/json/version`)).json();
    record.browser_version = versionData.Browser || null;
    record.browser_ws_version = versionData['User-Agent'] || null;
  } catch (e) {
    record.errors.push('json/version failed: ' + e);
  }

  browserWs = new WebSocket(page.webSocketDebuggerUrl);
  const wsEvents = [];
  await new Promise((resolve, reject) => {
    browserWs.onopen = resolve;
    browserWs.onerror = (e) => reject(new Error('websocket error'));
  });
  browserWs.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m);
      pending.delete(m.id);
    } else if (m.method) {
      wsEvents.push(m);
      const p = m.params || {};
      if (m.method === 'Runtime.consoleAPICalled') {
        const args = (p.args || []).map((a) => a.value !== undefined ? String(a.value) : (a.description || a.type));
        const entry = { type: p.type, args, timestamp: p.timestamp };
        record.console_messages.push(entry);
        logLine(`console.${p.type}: ${args.join(' ')}`);
        if (p.type === 'error') record.console_errors.push(entry);
      } else if (m.method === 'Runtime.exceptionThrown') {
        const ex = p.exceptionDetails || {};
        const entry = {
          text: ex.text || '',
          exception: ex.exception ? (ex.exception.description || ex.exception.value || '') : null,
          url: ex.url || null,
          line: ex.lineNumber,
          column: ex.columnNumber,
        };
        record.page_exceptions.push(entry);
        logLine('page exception: ' + JSON.stringify(entry));
      } else if (m.method === 'Log.entryAdded') {
        const e = p.entry || {};
        const entry = { source: e.source, level: e.level, text: e.text, url: e.url || null, line: e.lineNumber };
        record.console_messages.push({ type: 'log.' + e.level, args: [e.text], source: e.source, url: e.url || null });
        logLine(`log.${e.level} [${e.source}]: ${e.text}`);
        if (e.level === 'error') record.console_errors.push(entry);
      } else if (m.method === 'Network.loadingFailed') {
        const entry = { requestId: p.requestId, errorText: p.errorText, blockedReason: p.blockedReason || null, type: p.type || null };
        record.failed_requests.push(entry);
        logLine('network failed: ' + JSON.stringify(entry));
      } else if (m.method === 'Network.responseReceived') {
        const r = p.response || {};
        if (r.url && (r.url.endsWith('/assets/test_scene.glb') || r.url.endsWith('/evidence/blender_export.json'))) {
          if (r.url.endsWith('/assets/test_scene.glb')) {
            record.glb_http_response = { url: r.url, status: r.status, mimeType: r.mimeType, fromDiskCache: r.fromDiskCache, fromServiceWorker: r.fromServiceWorker };
          }
          logLine(`response ${r.status} ${r.mimeType} ${r.url}`);
        }
      }
    }
  };

  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++messageId;
    pending.set(id, resolve);
    try {
      browserWs.send(JSON.stringify({ id, method, params }));
    } catch (e) {
      pending.delete(id);
      reject(e);
    }
  });
  // Simple timeout wrapper for CDP calls.
  const sendTimeout = (method, params = {}, timeoutMs = 30000) => Promise.race([
    send(method, params),
    new Promise((_, reject) => setTimeout(() => reject(new Error(`CDP timeout: ${method}`)), timeoutMs)),
  ]);

  for (const domain of ['Page', 'Runtime', 'Log', 'Network']) {
    const r = await sendTimeout(`${domain}.enable`);
    if (r.error) throw new Error(`enable ${domain} failed: ${JSON.stringify(r.error)}`);
  }
  await sendTimeout('Emulation.setDeviceMetricsOverride', { ...viewport, mobile: false });
  logLine('CDP domains enabled; navigating/reloading with deterministic viewport');
  const nav = await sendTimeout('Page.navigate', { url: pageUrl });
  if (nav.error) throw new Error('Page.navigate failed: ' + JSON.stringify(nav.error));

  // Poll page readiness.
  let qaState = null;
  for (let i = 0; i < 240; i++) {
    const ev = await sendTimeout('Runtime.evaluate', { expression: 'window.__qaState ? ({phase: window.__qaState.phase, error: window.__qaState.error, timing: window.__qaState.timing}) : null', returnByValue: true });
    const val = ev.result?.result?.value;
    if (val) {
      qaState = val;
      if (val.phase === 'ready' || val.phase === 'error') break;
    }
    await sleep(250);
  }
  record.page_load.phase = qaState ? qaState.phase : null;
  record.page_load.timing = qaState ? qaState.timing : null;
  record.page_load.reached_ready = !!(qaState && qaState.phase === 'ready');
  logLine('page phase: ' + JSON.stringify(qaState));
  if (!record.page_load.reached_ready) throw new Error('page did not reach ready: ' + JSON.stringify(qaState));

  async function evalValue(expression, timeoutMs = 60000) {
    const r = await sendTimeout('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, timeoutMs);
    if (r.error) throw new Error(`Runtime.evaluate error: ${JSON.stringify(r.error)}`);
    const res = r.result || {};
    if (res.exceptionDetails) throw new Error('page eval exception: ' + JSON.stringify(res.exceptionDetails));
    return res.result ? res.result.value : undefined;
  }

  const metrics = await evalValue('window.__qaGetMetrics()');
  const stepsOrder = ['baseline', 'camera_orbit_a', 'camera_orbit_b', 'model_rotated', 'restore_baseline'];
  const captureRecords = [];
  for (let i = 0; i < stepsOrder.length; i++) {
    const step = stepsOrder[i];
    logLine('running step: ' + step);
    const res = await evalValue(`window.__qaStep(${JSON.stringify(step)})`);
    if (!res || !res.ok) throw new Error(`step ${step} failed: ` + JSON.stringify(res));
    await sleep(150);
    const shot = await sendTimeout('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
    if (shot.error) throw new Error('captureScreenshot failed: ' + JSON.stringify(shot.error));
    const pngBase64 = shot.result.data;
    const png = Buffer.from(pngBase64, 'base64');
    const fileName = `${String(i + 1).padStart(2, '0')}_${step}.png`;
    const filePath = path.join(screenshotsDir, fileName);
    fs.writeFileSync(filePath, png);
    const sha = sha256File(filePath);
    const shotEntry = {
      step,
      file: `evidence/screenshots/${fileName}`,
      bytes: png.length,
      sha256: sha,
      width: png.readUInt32BE(16),
      height: png.readUInt32BE(20),
    };
    record.screenshots.push(shotEntry);
    record.steps.push({ step, record: res.record, screenshot: shotEntry });
    captureRecords.push({ step, ...res.record });
    logLine(`step ${step} ok: screenshot ${fileName} ${png.length} bytes sha256=${sha}; changed_vs_baseline=${res.record.changed_ratio_vs_baseline ? res.record.changed_ratio_vs_baseline.changed_ratio : 'n/a'}`);
  }

  const finalState = await evalValue('window.__qaGetState()');
  record.webgl = metrics.webgl;
  record.metrics_summary = {
    three_revision: metrics.three_revision,
    loader: metrics.loader,
    mesh_count: metrics.mesh_count,
    unique_material_names: metrics.unique_material_names,
    gltf_scene_children: metrics.gltf_scene_children,
    camera_fixed_pass: metrics.camera_fixed.pass,
    webgl_version: metrics.webgl.version,
    webgl_renderer: metrics.webgl.renderer,
  };

  const base = captureRecords.find((c) => c.step === 'baseline');
  const camA = captureRecords.find((c) => c.step === 'camera_orbit_a');
  const camB = captureRecords.find((c) => c.step === 'camera_orbit_b');
  const rot = captureRecords.find((c) => c.step === 'model_rotated');
  const shotInfoOk = record.screenshots.every((s) => s.bytes > 10000 && s.width === viewport.width && s.height === viewport.height);
  record.checks = {
    page_reached_ready: record.page_load.reached_ready,
    glb_http_200: record.glb_http_response && record.glb_http_response.status === 200,
    glb_loaded_by_gltf_loader: metrics.loader.includes('GLTFLoader') && metrics.mesh_count === 4,
    webgl_rendered_non_uniform: base && base.non_dark_ratio > 0.02 && base.rgba_fnv1a_checksum !== 0,
    fixed_camera_matches_blender: !!metrics.camera_fixed.pass,
    camera_motion_changed_pixels: !!(camA && camB && camA.changed_ratio_vs_baseline && camB.changed_ratio_vs_baseline && camA.changed_ratio_vs_baseline.changed_ratio > 0.01 && camB.changed_ratio_vs_baseline.changed_ratio > 0.01),
    model_rotation_changed_pixels: !!(rot && rot.changed_ratio_vs_baseline && rot.changed_ratio_vs_baseline.changed_ratio > 0.005),
    restore_baseline_returns_to_baseline_checksum: !!(base && captureRecords.find((c) => c.step === 'restore_baseline') && captureRecords.find((c) => c.step === 'restore_baseline').rgba_fnv1a_checksum === base.rgba_fnv1a_checksum),
    screenshots_saved_with_full_resolution: shotInfoOk,
    no_console_errors: record.console_errors.length === 0,
    no_page_exceptions: record.page_exceptions.length === 0,
    no_failed_requests: record.failed_requests.length === 0,
  };
  record.pass = Object.values(record.checks).every(Boolean);
  logLine('checks: ' + JSON.stringify(record.checks));

  const transfer = {
    schema: 'stage36.pipeline_validation.threejs_transfer.v1',
    executed_at_utc: executedAt,
    command,
    purpose: 'Real Three.js GLTFLoader import metrics for cross-software comparison.',
    glb_url: '/assets/test_scene.glb',
    glb_file: 'assets/test_scene.glb',
    glb_sha256: sha256File(path.join(deliveryDir, 'assets', 'test_scene.glb')),
    three_revision: metrics.three_revision,
    loader: metrics.loader,
    metrics,
    qa_steps: record.steps,
    final_page_state: finalState,
    browser_checks: record.checks,
    pass: record.pass,
  };
  fs.writeFileSync(outTransferPath, JSON.stringify(transfer, null, 2) + '\n', 'utf8');
  fs.writeFileSync(outQaPath, JSON.stringify(record, null, 2) + '\n', 'utf8');
  logLine('wrote ' + outTransferPath + ' and ' + outQaPath);

  await sendTimeout('Browser.close').catch(() => {});
  await sleep(500);
  try { browserWs.close(); } catch {}
  if (child && !child.killed) { try { child.kill(); } catch {} }

  if (!record.pass) process.exitCode = 1;
} catch (e) {
  record.errors.push(String(e && e.stack ? e.stack : e));
  logLine('FATAL: ' + String(e && e.stack ? e.stack : e));
  try {
    if (browserWs && browserWs.readyState === 1) {
      browserWs.send(JSON.stringify({ id: ++messageId, method: 'Browser.close', params: {} }));
    }
  } catch {}
  fs.writeFileSync(outQaPath, JSON.stringify(record, null, 2) + '\n', 'utf8');
  process.exitCode = 1;
} finally {
  try { server.close(); } catch {}
  await sleep(400);
  if (child && !child.killed) {
    try { child.kill(); } catch {}
  }
  fs.writeFileSync(consoleLogPath, consoleLines.join('\n') + '\n', 'utf8');
  if (!keepProfile) {
    await sleep(400);
    try { fs.rmSync(profileDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 300 }); } catch (e) { console.error('profile cleanup warning: ' + e.message); }
  }
}