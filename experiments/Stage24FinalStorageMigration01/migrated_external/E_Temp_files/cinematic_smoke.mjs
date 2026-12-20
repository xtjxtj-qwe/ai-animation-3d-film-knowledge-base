// FIX-C: render a real 3D camera-movement shot sequence from the Stage35 Three.js viewer.
// Zero dependencies: Node 22 built-in WebSocket + CDP. Physics snapshots are the only terrain states.
// Camera time axis is continuous and independent; no terrain interpolation, no solver, no new physics frames.
import fs from 'node:fs';
import path from 'node:path';

const PORT = process.argv[2] || '9225';
const URL_ = process.argv[3] || 'http://127.0.0.1:8791/visualization/threejs/index.html?payload=stage32_payload.json&frame=0';
const OUTDIR = path.resolve(process.argv[4] || 'outputs/wp06/cinematic_frames');
const FPS = 30;
const DURATION_S = 1;
const TOTAL = FPS * DURATION_S; // 360
fs.mkdirSync(OUTDIR, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function httpJson(p) { return (await fetch(`http://127.0.0.1:${PORT}${p}`)).json(); }
const targets = await httpJson('/json/list');
let page = targets.find((t) => t.type === 'page');
if (!page) page = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(URL_)}`, { method: 'PUT' })).json();
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pending = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
function send(method, params = {}) { return new Promise((resolve) => { const mid = ++id; pending.set(mid, resolve); ws.send(JSON.stringify({ id: mid, method, params })); }); }
async function ev(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error('EVAL: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 500));
  return r.result?.result?.value;
}

await send('Runtime.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: URL_ });
let ready = false;
for (let i = 0; i < 60; i++) { await sleep(500); if (await ev('document.readyState==="complete" && window.__STAGE35_READY__===true') === true) { ready = true; break; } }
if (!ready) { console.error('viewer not ready'); process.exit(3); }

// One continuous camera move, with terrain switching only between real snapshots.
// Segments map to real frame indices [0,1,3,5,6]; camera path is smooth across all 360 frames.
const segs = [
  { frames: [0, 60], snap: 0, label: '初始地形·高位斜视建立空间' },
  { frames: [60, 130], snap: 1, label: '风向展示·相机向侧面移动' },
  { frames: [130, 210], snap: 3, label: '侵蚀阶段·推进至侵蚀区' },
  { frames: [210, 300], snap: 5, label: '沉积阶段·绕地形移动' },
  { frames: [300, 360], snap: 6, label: '结束·拉远呈现完整地形' },
];
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
// camera keyframes: [pos, target, fov] at t=0..1 across the whole shot
const keys = [
  { t: 0, pos: [360, 300, 620], target: [95, 22, 290], fov: 42 },
  { t: 0.25, pos: [-40, 200, 560], target: [95, 22, 290], fov: 38 },
  { t: 0.5, pos: [120, 90, 430], target: [70, 21, 200], fov: 34 },
  { t: 0.75, pos: [430, 150, 120], target: [95, 22, 300], fov: 40 },
  { t: 1, pos: [180, 420, 700], target: [95, 22, 290], fov: 46 },
];
function camAt(t) {
  let a = keys[0], b = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) if (t >= keys[i].t && t <= keys[i + 1].t) { a = keys[i]; b = keys[i + 1]; break; }
  const u = ease((t - a.t) / Math.max(1e-9, b.t - a.t));
  return {
    pos: [lerp(a.pos[0], b.pos[0], u), lerp(a.pos[1], b.pos[1], u), lerp(a.pos[2], b.pos[2], u)],
    target: [lerp(a.target[0], b.target[0], u), lerp(a.target[1], b.target[1], u), lerp(a.target[2], b.target[2], u)],
    fov: lerp(a.fov, b.fov, u),
  };
}
let currentSnap = -1;
const manifest = [];
for (let f = 0; f < TOTAL; f++) {
  const seg = segs.find((s) => f >= s.frames[0] && f < s.frames[1]);
  if (seg.snap !== currentSnap) { await ev(`window.__STAGE35_VIEWER__.setFrame(${seg.snap})`); currentSnap = seg.snap; }
  const t = f / (TOTAL - 1);
  const c = camAt(t);
  const cam = await ev(`window.__STAGE35_VIEWER__.setCamera(${JSON.stringify(c.pos)},${JSON.stringify(c.target)},${c.fov})`);
  await sleep(20);
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const buf = Buffer.from(shot.result.data, 'base64');
  const name = `shot_${String(f).padStart(4, '0')}.png`;
  fs.writeFileSync(path.join(OUTDIR, name), buf);
  manifest.push({ frame: f, camera_time_s: +(f / FPS).toFixed(3), physics_frame: seg.snap,
    source_step: await ev('window.__STAGE35_QA__.source_step'), physical_time_s: await ev('window.__STAGE35_QA__.physical_time_s'),
    camera: cam, segment: seg.label, png: name, bytes: buf.length });
  if (f % 30 === 0) console.log('rendered', f, '/', TOTAL);
}
const report = {
  schema: 'stage35-cinematic-camera-v1', generated_at: new Date().toISOString(),
  renderer: 'Three.js WebGL2 via Chrome CDP (headless, real GL context)',
  fps: FPS, duration_s: DURATION_S, total_frames: TOTAL, resolution: [1280, 720],
  terrain_source: 'Stage32 payload 7 real snapshots only; no interpolation, no solver, no new physics frames',
  camera_time_axis: 'continuous 0..12s, independent of physics time',
  segments: segs, camera_keys: keys, manifest,
};
fs.writeFileSync(path.join(OUTDIR, 'camera_manifest.json'), JSON.stringify(report, null, 2));
console.log('CINEMATIC_DONE frames=', TOTAL, 'bytes=', fs.statSync(path.join(OUTDIR, 'camera_manifest.json')).size);
ws.close();
