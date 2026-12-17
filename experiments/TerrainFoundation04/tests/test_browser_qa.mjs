// Stage 29 Three.js 同源读取/可视化与 Blender 一致性自动化验证（headless Chrome CDP，复用 Stage27 范式）。
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const REPO = path.resolve(EXP, '..', '..');
const W = 1280, H = 720, DEBUG_PORT = 9449;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const CHROME_CANDIDATES = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe', path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe')];

async function startSession({ debugPort = DEBUG_PORT, viewport = [W, H] } = {}) {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(req.url.split('?')[0]);
    const file = path.join(REPO, urlPath);
    if (!file.startsWith(REPO) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const chrome = CHROME_CANDIDATES.find(p => fs.existsSync(p));
  if (!chrome) throw new Error('NO_CHROME');
  const profileDir = path.join(EXP, 'logs', '.chrome-cdp-profile-29');
  fs.mkdirSync(profileDir, { recursive: true });
  const browser = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-first-run', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profileDir}`, `--window-size=${viewport[0]},${viewport[1]}`, 'about:blank'], { stdio: 'ignore' });
  const pageErrors = []; let ws = null, msgId = 0; const pending = new Map();
  function cdp(method, params = {}) { const id = ++msgId; return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); }); }
  async function getJson(u, opts) { const r = await fetch(u, opts); return r.json(); }
  for (let i = 0; i < 80; i++) { try { await getJson(`http://127.0.0.1:${debugPort}/json/version`); break; } catch { await sleep(250); } }
  const target = await getJson(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: 'PUT' }).catch(() => getJson(`http://127.0.0.1:${debugPort}/json/new?about:blank`));
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const { resolve, reject } = pending.get(m.id); pending.delete(m.id); m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result); }
    if (m.method === 'Runtime.exceptionThrown') pageErrors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') pageErrors.push(m.params.args.map(a => a.value || a.description || '').join(' '));
  };
  await cdp('Page.enable'); await cdp('Runtime.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: viewport[0], height: viewport[1], deviceScaleFactor: 1, mobile: false });
  async function evaluate(expr) { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, timeout: 180000 }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; }
  async function navigate(url) { await cdp('Page.navigate', { url }); }
  async function waitReady(timeoutMs = 60000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      const ok = await evaluate('!!(window.STAGE29 && window.STAGE29.probe && window.STAGE29.probe().ready === true)').catch(() => false);
      if (ok) return true;
      const err = await evaluate('window.__initError || null').catch(() => null);
      if (err) throw new Error('scene init failed: ' + err);
      await sleep(300);
    }
    throw new Error('scene ready timeout; page errors: ' + pageErrors.slice(0, 5).join(' | '));
  }
  async function shot(file) { const { data } = await cdp('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(data, 'base64')); return file; }
  function sceneUrl(rel, q = '') { return `http://127.0.0.1:${port}/${rel.split(path.sep).join('/')}${q ? '?' + q : ''}`; }
  async function close() { try { ws && ws.close(); } catch {} try { browser.kill(); } catch {} try { server.close(); } catch {} }
  return { server, browser, port, debugPort, cdp, evaluate, navigate, waitReady, shot, sceneUrl, pageErrors, close, sleep, W, H };
}

function check(id, title, expected, actual, pass) { return { id, title, expected, actual, pass: !!pass }; }

async function main() {
  const reportPath = path.join(EXP, 'validation', 'threejs_report.json');
  const viewsDir = path.join(EXP, 'renders', 'views');
  fs.mkdirSync(viewsDir, { recursive: true });
  const checks = [];
  const views = [];
  let session;
  try {
    session = await startSession();
    await session.navigate(session.sceneUrl('experiments/TerrainFoundation04/three/stage29_scene.html'));
    await session.waitReady();
    const bootProbe = await session.evaluate('window.STAGE29.probe()');
    const bootInfo = await session.evaluate('window.STAGE29.getInfo()');
    checks.push(check('TH-01', 'Three.js 场景加载同源真实 DEM，Scientific 网格 289 顶点 / 512 三角形，科学尺度 1:1，无 GL 错误', { vertices: 289, triangles: 512, dx: 190.332348, dy: 276.35, verticalScale: 1 }, bootInfo, bootInfo.vertices === 289 && bootInfo.triangles === 512 && Math.abs(bootInfo.dx_m - 190.332348) < 1e-9 && Math.abs(bootInfo.dy_m - 276.35) < 1e-9 && bootInfo.display_vertical_scale === 1 && bootInfo.scientific_data_modified === false && bootProbe.glError === 0 && bootProbe.nonBackgroundRatio > 0.02));
    const realModes = [['elevation', 'stage29_01_elevation.png'], ['slope', 'stage29_02_slope.png'], ['flow', 'stage29_03_flow_d8.png'], ['accumulation', 'stage29_04_accumulation.png']];
    for (const [mode, file] of realModes) {
      const info = await session.evaluate(`window.STAGE29.setMode(${JSON.stringify(mode)})`);
      const probe = await session.evaluate('window.STAGE29.probe()');
      const p = path.join(viewsDir, file);
      await session.shot(p);
      views.push({ file: `renders/views/${file}`, mode, bytes: fs.statSync(p).size, probe, extent: [info.extent_x_m, info.extent_y_m], scalarRanges: info.scalar_ranges, flowLineObject: info.flow_line_object });
      checks.push(check(`TH-${String(checks.length + 1).padStart(2, '0')}`, `真实 DEM 模式 ${mode} 渲染成功、非背景像素比例足够、无 GL 错误`, { mode, nonBackgroundRatio: '>0.02', glError: 0 }, { nonBackgroundRatio: probe.nonBackgroundRatio, glError: probe.glError, vertices: info.vertices, triangles: info.triangles, extras: mode === 'flow' ? info.flow_line_object : undefined }, probe.mode === mode && probe.glError === 0 && probe.nonBackgroundRatio > 0.02 && info.vertices === 289 && info.triangles === 512));
    }
    const pitBefore = await session.evaluate('window.STAGE29.setDataset("pit")');
    const pBefore = await session.evaluate('window.STAGE29.probe()');
    await session.shot(path.join(viewsDir, 'stage29_05_fill_before.png'));
    views.push({ file: 'renders/views/stage29_05_fill_before.png', mode: 'fill-before', bytes: fs.statSync(path.join(viewsDir, 'stage29_05_fill_before.png')).size, probe: pBefore });
    const pitAfterInfo = await session.evaluate('window.STAGE29.setMode("fill-after")');
    const pAfter = await session.evaluate('window.STAGE29.probe()');
    await session.shot(path.join(viewsDir, 'stage29_06_fill_after.png'));
    views.push({ file: 'renders/views/stage29_06_fill_after.png', mode: 'fill-after', bytes: fs.statSync(path.join(viewsDir, 'stage29_06_fill_after.png')).size, probe: pAfter });
    const pitDiffInfo = await session.evaluate('window.STAGE29.setMode("fill-diff")');
    const pDiff = await session.evaluate('window.STAGE29.probe()');
    await session.shot(path.join(viewsDir, 'stage29_07_fill_diff.png'));
    views.push({ file: 'renders/views/stage29_07_fill_diff.png', mode: 'fill-diff', bytes: fs.statSync(path.join(viewsDir, 'stage29_07_fill_diff.png')).size, probe: pDiff });
    checks.push(check('TH-06', '5×5 填洼前后差异：中心 z 0→4 m、深度 4 m、填高体积 400 m³，diff 模式显示原始 wireframe，无 GL 错误', { before: 0, after: 4, depth: 4, volume: 400, wireframe: true }, { pitBeforeFill: pitBefore.fill_demo, pitAfterFill: pitAfterInfo.fill_demo, pitDiffFill: pitDiffInfo.fill_demo, wireframePresent: pitDiffInfo.pit_wireframe_present, probe: pDiff, bytes: views.slice(-3).map(v => v.bytes) }, pitBefore.fill_demo.displayed_center_z === 0 && pitBefore.fill_demo.displayed_fill_depth_m === 0 && pitAfterInfo.fill_demo.displayed_center_z === 4 && pitAfterInfo.fill_demo.displayed_fill_depth_m === 4 && pitDiffInfo.fill_demo.displayed_fill_depth_m === 4 && pitDiffInfo.pit_wireframe_present === true && pDiff.glError === 0 && pDiff.nonBackgroundRatio > 0.02 && views.slice(-3).every(v => v.bytes > 5000)));
    let rejectedDataset = false, rejectedMode = false;
    try { await session.evaluate('window.STAGE29.setDataset("not-a-dataset")'); } catch { rejectedDataset = true; }
    try { await session.evaluate('window.STAGE29.setDataset("real"); window.STAGE29.setMode("fill-before")'); } catch { rejectedMode = true; }
    checks.push(check('TH-07', '负向：未知 dataset / 错误 mode 被拒绝并抛错，不静默渲染', { rejectedDataset: true, rejectedMode: true }, { rejectedDataset, rejectedMode }, rejectedDataset && rejectedMode));
    checks.push(check('TH-08', '页面运行期间无 JS 异常或 console.error', [], session.pageErrors.slice(), session.pageErrors.length === 0));

    // Cross-engine with Blender
    const blender = JSON.parse(fs.readFileSync(path.join(EXP, 'validation', 'blender_report.json'), 'utf8'));
    const blenderReal = blender.checks.find(c => c.id === 'BL-01');
    const blenderHash = blender.checks.find(c => c.id === 'BL-03');
    const blenderPit = blender.checks.find(c => c.id === 'BL-04');
    const realInfo = await session.evaluate('window.STAGE29.setDataset("real")');
    const crossOk = realInfo.width === 17 && realInfo.height === 17 && realInfo.vertices === 289 && realInfo.triangles === 512 &&
      Math.abs(realInfo.extent_x_m - blenderReal.actual.bounds.extent_x) < 1e-6 && Math.abs(realInfo.extent_y_m - blenderReal.actual.bounds.extent_y) < 1e-6 &&
      Math.abs(realInfo.z_min_m - blenderReal.actual.bounds.z_min) < 1e-9 && Math.abs(realInfo.z_max_m - blenderReal.actual.bounds.z_max) < 1e-9 &&
      realInfo.source_hash === blenderHash.actual.payload_source_hash && blender.ok === true;
    checks.push(check('INT-01', 'Blender 与 Three.js 使用同一 payload，真实 DEM 水平/垂直尺寸、顶点/面数、源哈希一致', { blender: { extent: blenderReal.actual.bounds, vertices: blenderReal.actual.vertices, faces: blenderReal.actual.faces, hash: blenderHash.actual.payload_source_hash }, three: { extentX: realInfo.extent_x_m, extentY: realInfo.extent_y_m, z: [realInfo.z_min_m, realInfo.z_max_m], vertices: realInfo.vertices, triangles: realInfo.triangles, hash: realInfo.source_hash } }, { realInfo, blenderOk: blender.ok }, crossOk));
    checks.push(check('INT-02', 'Blender 与 Three.js 的填洼前后中心值/填高体积一致（同一 5×5 fixture）', { blender: blenderPit.actual, three: pitAfterInfo.fill_demo }, { blenderPit: blenderPit.actual, threePit: pitAfterInfo.fill_demo }, blenderPit.actual.center_before === 0 && blenderPit.actual.center_after === 4 && pitAfterInfo.fill_demo.before_center_z === 0 && pitAfterInfo.fill_demo.after_center_z === 4 && Math.abs(blenderPit.actual.fill_volume_m3 - pitAfterInfo.fill_demo.filled_volume_m3) < 1e-9));
  } catch (err) {
    checks.push(check('TH-ERROR', '浏览器验证执行异常', 'no exception', String(err && err.stack || err), false));
  } finally {
    if (session) await session.close();
  }
  const passed = checks.filter(c => c.pass).length;
  const report = {
    schema: 'terrain-stage29-threejs-report-v1',
    method: 'headless Chrome CDP 加载 experiments/TerrainFoundation04/three/stage29_scene.html；页面 fetch 读取 data/stage29_visualization_payload.json 与 data/compare_square_5x5.json，THREE r 加载 experiments/Mechanical3DRenderingHyperFrames01/src/three.min.js。',
    browser: 'Chrome headless + SwiftShader WebGL',
    input_files: ['data/stage29_visualization_payload.json', 'data/compare_square_5x5.json'],
    views,
    checks,
    summary: { total: checks.length, passed, failed: checks.length - passed },
    cannot_prove: '截图仅证明同源高度场/标量场被 Three.js 读取与显示；不证明 GIS 投影正确性、水文物理真实性或成片质量。',
    scientific_data_not_modified_by_display: true
  };
  report.ok = report.summary.failed === 0;
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({ summary: report.summary, ok: report.ok }));
  if (!report.ok) { for (const c of checks.filter(c => !c.pass)) console.error(c.id, JSON.stringify(c.actual).slice(0, 500)); process.exitCode = 1; }
}
main();