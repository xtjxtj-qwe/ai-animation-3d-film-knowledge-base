// ARCH-18 headless-Chrome CDP harness（复制 ARCH-17 范式，改 EXP_DIR 与调试端口 9406）。
// 静态服务仓库根；模型/校验/场景逻辑全部来自本阶段 src/，不含核心代码副本。
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const EXP_DIR = path.resolve(__dirname, '..');
export const REPO_ROOT = path.resolve(EXP_DIR, '..', '..');
export const W = 1280, H = 720;
export const DEBUG_PORT = 9406;

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.css': 'text/css'
};

export const sleep = ms => new Promise(r => setTimeout(r, ms));

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
];

export async function startSession({ debugPort = DEBUG_PORT, viewport = [W, H] } = {}) {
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

  const profileDir = path.join(EXP_DIR, 'logs', '.chrome-cdp-profile-18');
  const browser = spawn(chrome, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--no-first-run', '--enable-unsafe-swiftshader', '--use-angle=swiftshader',
    '--ignore-gpu-blocklist', '--enable-webgl',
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
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: viewport[0], height: viewport[1], deviceScaleFactor: 1, mobile: false
  });

  async function evaluate(expr) {
    const r = await cdp('Runtime.evaluate', {
      expression: expr, awaitPromise: true, returnByValue: true, timeout: 180000
    });
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    }
    return r.result.value;
  }
  async function navigate(url) { await cdp('Page.navigate', { url }); }
  async function waitReady(timeoutMs = 120000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      const ok = await evaluate('window.ARCH18 && window.ARCH18.ready === true && window.__ready === true').catch(() => false);
      if (ok) return true;
      const err = await evaluate('window.__initError || (window.ARCH18 && window.ARCH18.bootError) || null').catch(() => null);
      if (err) throw new Error('scene init failed: ' + err);
      await sleep(350);
    }
    throw new Error('scene ready timeout; page errors: ' + pageErrors.slice(0, 5).join(' | '));
  }
  async function shotJpeg(file, quality = 82) {
    const { data } = await cdp('Page.captureScreenshot', { format: 'jpeg', quality });
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    return file;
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
    try { browser.kill(); } catch { /* ignore */ }
    try { server.close(); } catch { /* ignore */ }
  }

  // 统一别名，便于测试脚本按任务书名称调用。
  return {
    server, browser, port, debugPort, cdp, evaluate, evaluateJS: evaluate, eval: evaluate,
    navigate, waitReady, shot, shotJpeg, screenshot: shot, sceneUrl,
    pageErrors, close, sleep, W, H
  };
}
