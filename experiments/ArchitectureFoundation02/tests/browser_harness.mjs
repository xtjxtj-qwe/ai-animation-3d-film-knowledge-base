// ArchitectureFoundation02 / headless-Chrome CDP harness.
//
// 与 experiments/ArchitectureFoundation01/tests/browser_harness.mjs 是同一套做法，
// 唯一差别是 EXP_DIR / profile / 端口。Stage 16 那份把路径写死在 Exp01 内，
// 直接引用会把截图和 profile 写回旧阶段目录，因此这里保留一份薄粘合层：
// 只负责“起静态服务 + 开无头 Chrome + CDP 截图”，
// 所有模型/校验/图纸逻辑仍然来自 src/ 与 Stage 16 的共享模块，不含核心代码副本。
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const EXP_DIR = path.resolve(__dirname, '..');
export const REPO_ROOT = path.resolve(EXP_DIR, '..', '..');
export const W = 1280, H = 720;

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

export const sleep = ms => new Promise(r => setTimeout(r, ms));

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
];

export async function startSession({ debugPort = 9402, viewport = [W, H] } = {}) {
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

  const chrome = CHROME_CANDIDATES.find(p => fs.existsSync(p));
  if (!chrome) throw new Error('NO_CHROME');

  const profileDir = path.join(EXP_DIR, 'logs', '.chrome-cdp-profile');
  const browser = spawn(chrome, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--no-first-run', '--enable-unsafe-swiftshader', '--use-angle=swiftshader',
    `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profileDir}`,
    `--window-size=${viewport[0]},${viewport[1]}`, 'about:blank'
  ], { stdio: 'ignore' });

  const pageErrors = [];
  let ws = null, msgId = 0;
  const pending = new Map();

  function cdp(method, params = {}) {
    const id = ++msgId;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async function getJson(u, opts) { const r = await fetch(u, opts); return r.json(); }

  for (let i = 0; i < 80; i++) {
    try { await getJson(`http://127.0.0.1:${debugPort}/json/version`); break; }
    catch { await sleep(250); }
  }
  const target = await getJson(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: 'PUT' })
    .catch(() => getJson(`http://127.0.0.1:${debugPort}/json/new?about:blank`));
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
  await cdp('Emulation.setDeviceMetricsOverride', { width: viewport[0], height: viewport[1], deviceScaleFactor: 1, mobile: false });

  async function evaluate(expr) {
    const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, timeout: 180000 });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }

  async function navigate(url) { await cdp('Page.navigate', { url }); }

  async function waitReady(timeoutMs = 120000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      const ok = await evaluate('window.__ready === true').catch(() => false);
      if (ok) return true;
      const err = await evaluate('window.__initError || null').catch(() => null);
      if (err) throw new Error('scene init failed: ' + err);
      await sleep(350);
    }
    throw new Error('scene ready timeout; page errors: ' + pageErrors.slice(0, 5).join(' | '));
  }

  async function shot(file) {
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    return file;
  }

  function sceneUrl(rel, q = '') {
    return `http://127.0.0.1:${port}/${rel.split(path.sep).join('/')}${q ? '?' + q : ''}`;
  }

  async function close() {
    try { ws && ws.close(); } catch { /* ignore */ }
    browser.kill();
    server.close();
  }

  return { server, browser, port, cdp, evaluate, navigate, waitReady, shot, sceneUrl, pageErrors, close, sleep };
}