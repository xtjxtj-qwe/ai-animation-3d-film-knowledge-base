import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const projectRoot = process.env.PREFLIGHT_PROJECT_ROOT;
const chrome = process.env.PREFLIGHT_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profileDir = process.env.PREFLIGHT_CHROME_PROFILE;
const outJson = process.argv[2];
if (!projectRoot || !profileDir) throw new Error('missing env');
const threePath = path.join(projectRoot, 'experiments', 'TerrainFoundation10', 'visualization', 'threejs', 'vendor', 'three.module.js');
const threeSrc = fs.readFileSync(threePath);
const html = `<!doctype html><html><body><pre id="result">PENDING</pre><script type="module">
import * as THREE from '/three.module.js';
try {
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  renderer.setSize(160, 90, false);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101820);
  const camera = new THREE.PerspectiveCamera(45, 160 / 90, 0.1, 100);
  camera.position.set(3, 3, 4); camera.lookAt(0, 0, 0);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), new THREE.MeshStandardMaterial({ color: 0x3388cc, roughness: 0.5 }));
  scene.add(mesh);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, 2.0));
  const dir = new THREE.DirectionalLight(0xffffff, 2.0); dir.position.set(4, 5, 3); scene.add(dir);
  function checksum(dataUrl) { let h = 0; for (let i = 0; i < dataUrl.length; i++) h = (Math.imul(h, 31) + dataUrl.charCodeAt(i)) | 0; return h; }
  renderer.render(scene, camera);
  const url1 = renderer.domElement.toDataURL('image/png');
  const check1 = checksum(url1);
  const pos1 = camera.position.toArray();
  camera.position.set(-3.2, 2.2, 3.6); camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
  const url2 = renderer.domElement.toDataURL('image/png');
  const check2 = checksum(url2);
  const pos2 = camera.position.toArray();
  const gl = renderer.getContext();
  const result = {
    ok: true,
    three_revision: THREE.REVISION,
    webgl_version: gl.getParameter(gl.VERSION),
    webgl_renderer: gl.getParameter(gl.RENDERER),
    camera_positions: [pos1, pos2],
    frame_checksum: [check1, check2],
    frame_dataurl_length: [url1.length, url2.length],
    camera_motion_changed_pixels_checksum: check1 !== check2
  };
  document.getElementById('result').textContent = JSON.stringify(result);
} catch (e) {
  document.getElementById('result').textContent = JSON.stringify({ ok: false, error: String(e && e.stack || e) });
}
</script></body></html>`;
const server = http.createServer((req, res) => {
  if (req.url === '/smoke.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); }
  else if (req.url === '/three.module.js') { res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' }); res.end(threeSrc); }
  else { res.writeHead(404); res.end('not found'); }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
fs.mkdirSync(profileDir, { recursive: true });
const chromeArgs = [
  '--headless=new', '--no-sandbox', '--disable-gpu-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--no-first-run', '--disable-extensions', '--disable-background-networking', '--remote-debugging-port=0',
  `--user-data-dir=${profileDir}`, `http://127.0.0.1:${port}/smoke.html`
];
const child = spawn(chrome, chromeArgs, { stdio: 'ignore', windowsHide: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const record = {
  executed_at_utc: new Date().toISOString(),
  chrome_path: chrome,
  three_vendor_path: path.relative(projectRoot, threePath).replace(/\\/g, '/'),
  three_vendor_bytes: threeSrc.length,
  command_mode: 'CDP remote-debugging-port=0; Headless new; SwiftShader',
  exit_code: null, errors: [], result: null, chrome_stderr_tail: ''
};
try {
  const portFile = path.join(profileDir, 'DevToolsActivePort');
  let dbgPort = null;
  for (let i = 0; i < 100; i++) {
    if (fs.existsSync(portFile)) { const lines = fs.readFileSync(portFile, 'utf8').trim().split(/\r?\n/); dbgPort = Number(lines[0]); if (dbgPort) break; }
    await sleep(200);
  }
  if (!dbgPort) throw new Error('DevToolsActivePort not found');
  const targets = await (await fetch(`http://127.0.0.1:${dbgPort}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page' && t.url.includes('/smoke.html')) || targets.find((t) => t.type === 'page');
  if (!page) throw new Error('no page target');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  const send = (method, params = {}) => new Promise((resolve) => { const mid = ++id; pending.set(mid, resolve); ws.send(JSON.stringify({ id: mid, method, params })); });
  let value = 'PENDING';
  for (let i = 0; i < 60; i++) {
    const r = await send('Runtime.evaluate', { expression: "document.getElementById('result') ? document.getElementById('result').textContent : 'PENDING'", returnByValue: true });
    value = r.result?.result?.value || 'PENDING';
    if (value !== 'PENDING') break;
    await sleep(250);
  }
  try { record.result = JSON.parse(value); } catch { record.errors.push('non-json result: ' + value.slice(0, 200)); }
  await send('Browser.close');
  ws.close();
} catch (e) {
  record.errors.push(String(e && e.stack || e));
} finally {
  server.close();
  await sleep(500);
  if (!child.killed) { try { child.kill(); } catch {} }
  record.exit_code = child.exitCode;
}
fs.writeFileSync(outJson, JSON.stringify(record, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(record, null, 2));
if (!record.result || !record.result.ok) process.exitCode = 1;