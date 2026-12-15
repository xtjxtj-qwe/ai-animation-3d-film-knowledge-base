// Headless CDP frame capture for the Stage14 E scene (independent frame-by-frame helper,
// NOT an official HyperFrames render). Drives real deterministic seekFrame() and screenshots.
//
// Usage:
//   node tests/capture_scene.mjs --mode=smoke
//   node tests/capture_scene.mjs --mode=keyframes
//   node tests/capture_scene.mjs --mode=video
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(EXP_DIR, '..', '..');
const mode = (process.argv.find(a => a.startsWith('--mode=')) || '').split('=')[1] || 'keyframes';
const W = 1280, H = 720;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(REPO_ROOT, urlPath);
  if (!file.startsWith(REPO_ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
];
const chrome = CHROME_CANDIDATES.find(p => fs.existsSync(p));
if (!chrome) { console.error('NO_CHROME'); process.exit(2); }

const profileDir = path.join(EXP_DIR, 'logs', '.chrome-cdp-profile');
const debugPort = 9333;
const browser = spawn(chrome, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
  '--no-first-run', '--enable-unsafe-swiftshader', '--use-angle=swiftshader',
  `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profileDir}`,
  `--window-size=${W},${H}`, 'about:blank'
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function getJson(u, opts) { const r = await fetch(u, opts); return r.json(); }

let ws;
let msgId = 0;
const pending = new Map();
const pageErrors = [];
function cdp(method, params = {}) {
  const id = ++msgId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function connect() {
  for (let i = 0; i < 40; i++) {
    try { await getJson(`http://127.0.0.1:${debugPort}/json/version`); break; }
    catch { await sleep(250); }
  }
  const target = await getJson(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: 'PUT' })
    .catch(async () => getJson(`http://127.0.0.1:${debugPort}/json/new?about:blank`));
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id); pending.delete(m.id);
      m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
    }
    if (m.method === 'Runtime.exceptionThrown') {
      pageErrors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      pageErrors.push(m.params.args.map(a => a.value || a.description || '').join(' '));
    }
  };
  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
}

async function evaluate(expr) {
  const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, timeout: 60000 });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}

async function shot(frame, view, file) {
  await evaluate(`window.setView(${JSON.stringify(view)})`);
  const info = await evaluate(`window.seekFrame(${frame})`);
  const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
  return info;
}

function viewForFrame(f) {
  // Show the push close-up, the separating workpiece, then stay wide so both Geneva
  // indexing windows (58-72, 116-129) and feeder retraction remain visible.
  if (f >= 33 && f <= 50) return 'contact';
  if (f >= 51 && f <= 60) return 'workpiece';
  return 'overview';
}

async function main() {
  await connect();
  const sf = parseInt(process.env.FRAME || '40', 10);
  const sv = process.env.VIEW || 'contact';
  const sceneUrl = `http://127.0.0.1:${port}/experiments/MechanicalPhysicsInteraction01/src/scenes/geneva_feeder_workpiece.html?frame=${sf}&view=${sv}`;
  await cdp('Page.navigate', { url: sceneUrl });
  for (let i = 0; i < 120; i++) {
    await sleep(500);
    if (await evaluate('window.__ready === true').catch(() => false)) break;
    if (i === 119) throw new Error('scene ready timeout; errors: ' + pageErrors.join('\n'));
  }
  console.log('scene ready; errors so far:', pageErrors.length);

  const keyDir = path.join(EXP_DIR, 'renders', 'keyframes');
  fs.mkdirSync(keyDir, { recursive: true });

  if (mode === 'smoke') {
    const info = await shot(sf, sv, path.join(keyDir, `smoke_f${String(sf).padStart(3, '0')}_${sv}.png`));
    console.log('smoke frame info', JSON.stringify(info));
  } else if (mode === 'keyframes') {
    const picks = [
      [20, 'overview', 'f020_overview'],
      [36, 'contact', 'f036_contact_start'],
      [42, 'contact', 'f042_pushing'],
      [47, 'workpiece', 'f047_workpiece_separating'],
      [64, 'workpiece', 'f064_after_push'],
      [124, 'overview', 'f124_overview']
    ];
    for (const [f, v, name] of picks) {
      const info = await shot(f, v, path.join(keyDir, name + '.png'));
      console.log(name, 'x=', info.workpiece_x.toFixed(4), 'gapMM=', (info.gap * 1000).toFixed(1));
    }
  } else if (mode === 'video') {
    const frameDir = path.join(EXP_DIR, 'renders', 'frames');
    fs.mkdirSync(frameDir, { recursive: true });
    const n = 144;
    const trace = [];
    for (let f = 0; f < n; f++) {
      const v = viewForFrame(f);
      const info = await shot(f, v, path.join(frameDir, `frame_${String(f).padStart(4, '0')}.png`));
      trace.push({ f, view: v, x: info.workpiece_x, gap: info.gap });
      if (f % 12 === 0) console.log(`frame ${f}/${n} x=${info.workpiece_x.toFixed(4)}`);
    }
    fs.writeFileSync(path.join(EXP_DIR, 'validation', 'video_frame_trace.json'), JSON.stringify(trace, null, 2));
    console.log('captured', n, 'frames');
  }

  if (pageErrors.length) {
    fs.writeFileSync(path.join(EXP_DIR, 'logs', 'scene_page_errors.log'), pageErrors.join('\n\n'));
    console.log('PAGE ERRORS:', pageErrors.length);
  }
}

main().catch(e => { console.error('CAPTURE_FAILED', e); process.exitCode = 1; })
  .finally(() => { browser.kill(); server.close(); setTimeout(() => process.exit(), 500); });
