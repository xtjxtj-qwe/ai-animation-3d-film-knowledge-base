// 帧序列渲染器：不安装新依赖；复用 artifacts/TC-001/node_modules。
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROJECT = path.resolve(HERE, '..');
const REPO = path.resolve(PROJECT, '../..');
const require = createRequire(path.join(REPO, 'artifacts/TC-001/src/render.mjs'));
const puppeteer = require('puppeteer-core');

function args() {
  const out = {};
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) continue;
    const k = a[i].slice(2);
    const v = a[i + 1];
    if (v && !v.startsWith('--')) { out[k] = v; i++; }
  }
  return out;
}

const opt = args();
// 布尔开关不走 args()（它会把下一个 --xxx 当值吞掉）
const metricsOnly = process.argv.includes('--metrics-only');
const width = Number(opt.width || 1920);
const height = Number(opt.height || 1080);
const from = Number(opt.from || 0);
const to = Number(opt.to || 1799);
const outDir = path.resolve(PROJECT, opt.out || '02_Render/frames');
const metricsPath = path.resolve(PROJECT, opt.metrics || '02_Render/metrics.json');
const port = Number(opt.port || 8124);
const chrome = process.env.CHROME_PATH;
if (!chrome) throw new Error('缺少 CHROME_PATH：请设置为本地 Chrome 可执行文件绝对路径');

const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css' };
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.join(REPO, rel);
    if (!file.startsWith(REPO)) { res.writeHead(403).end(); return; }
    const data = await fs.readFile(file);
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404).end('not found'); }
});
await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: 'new',
  args: [
    '--no-sandbox', '--disable-setuid-sandbox', '--force-device-scale-factor=1',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    `--window-size=${width},${height}`
  ]
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  const consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => consoleErrors.push(String(e)));
  page.on('requestfailed', (r) => consoleErrors.push(`requestfailed ${r.url()} ${r.failure()?.errorText}`));
  await page.goto(`http://127.0.0.1:${port}/production/TheLastSignal/01_Production/index.html`, { waitUntil: 'networkidle0', timeout: 60000 });
  try {
    await page.waitForFunction(() => window.__ready === true, { timeout: 20000 });
  } catch (e) {
    console.error('页面未就绪，控制台/网络错误：', JSON.stringify(consoleErrors, null, 2));
    throw e;
  }

  await fs.mkdir(outDir, { recursive: true });
  const metrics = [];
  const started = Date.now();
  const sequence = opt.frames ? String(opt.frames).split(',').map(Number) : Array.from({ length: to - from + 1 }, (_, i) => from + i);
  for (const f of sequence) {
    const m = await page.evaluate((n) => window.getMetrics(n), f);
    metrics.push(m);
    // --metrics-only：只走指标采样，不截图。用于"只改了指标口径、像素未变"的重算，
    // 这样 metrics.json 总是由当前源码生成，不必为了一个新字段重渲 1800 帧。
    if (!metricsOnly) {
      const file = path.join(outDir, `frame-${String(f).padStart(4, '0')}.png`);
      await page.screenshot({ path: file, type: 'png', captureBeyondViewport: false });
    }
    if (sequence.length > 100 && metrics.length % 100 === 0) console.log(`rendered ${metrics.length}/${sequence.length} (${((Date.now() - started) / 1000).toFixed(1)}s)`);
  }
  await fs.mkdir(path.dirname(metricsPath), { recursive: true });
  await fs.writeFile(metricsPath, JSON.stringify({ consoleErrors, metrics, render: { width, height, from, to, started, finished: Date.now() } }, null, 2));
  console.log(JSON.stringify({ frames: metrics.length, consoleErrors, seconds: (Date.now() - started) / 1000, outDir }));
} finally {
  await browser.close();
  server.close();
}
