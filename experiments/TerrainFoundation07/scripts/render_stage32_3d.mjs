// Stage32 3D visualization generator.
// Uses the single-source payload and repository-local Three.js r160 for real geometry projection,
// then emits a self-contained interactive HTML (Canvas 2D vector drawing, NOT WebGL raster rendering).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import * as THREE from '../../../artifacts/TC-001/node_modules/three/build/three.module.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAYLOAD_PATH = path.join(ROOT, 'data', 'stage32_visualization_payload.json');
const HTML_PATH = path.join(ROOT, 'renders', 'stage32_dune_3d.html');
const LOG_PATH = path.join(ROOT, 'logs', 'stage32_render.log');
const REPORT_PATH = path.join(ROOT, 'validation', 'stage32_cross_engine_report.json');
const LOG_LINES = [];
function log(line) {
  LOG_LINES.push(line);
  console.log(line);
}

const payload = JSON.parse(fs.readFileSync(PAYLOAD_PATH, 'utf8'));
const W = payload.grid.width;
const H = payload.grid.height;
const dx = payload.grid.dx_m;
const dy = payload.grid.dy_m;
const CANVAS_W = 680;
const CANVAS_H = 420;

function canonicalHash(p) {
  const clone = { ...p };
  delete clone.sourceDataHash_sha256;
  return crypto.createHash('sha256').update(JSON.stringify(clone)).digest('hex');
}

const checks = [];
function check(id, ok, detail) {
  checks.push({ id, pass: !!ok, detail });
  log(`${ok ? 'CHECK PASS' : 'CHECK FAIL'} ${id} :: ${detail}`);
  if (!ok) throw new Error(`consistency check failed: ${id} ${detail}`);
}

log(`Stage32 render script`);
log(`threejs_path=artifacts/TC-001/node_modules/three/build/three.module.js`);
log(`three_revision=${THREE.REVISION}`);
log(`payload_path=data/stage32_visualization_payload.json`);
log(`payload_sha256=${payload.sourceDataHash_sha256}`);
log(`scenario=${payload.scenario}`);
log(`grid=${W}x${H} dx=${dx} dy=${dy} layout=${payload.grid.samplingLayout}`);
log(`render_mode=threejs_geometry_projection_to_canvas2d (NOT WebGL raster, NOT Blender)`);

// ---------- P checks ----------
check('P-01', typeof THREE.REVISION === 'string' && Number(THREE.REVISION) >= 160, `THREE.REVISION=${THREE.REVISION} read from local module`);
check('P-02', payload.schema === 'stage32-aeolian-visualization-v1' && Array.isArray(payload.snapshots) && payload.snapshots.length >= 2, `schema=${payload.schema}, snapshots=${payload.snapshots.length}`);
const recomputedHash = canonicalHash(payload);
check('P-03', recomputedHash === payload.sourceDataHash_sha256, `recomputed=${recomputedHash} equals payload hash`);
const lastSnap = payload.snapshots[payload.snapshots.length - 1];
const snapOk = payload.snapshots.every((s, idx) => idx === 0 || s.step > payload.snapshots[idx - 1].step)
  && JSON.stringify(lastSnap.sandThickness_m) === JSON.stringify(payload.final.sandThickness_m)
  && JSON.stringify(lastSnap.bedElevation_m) === JSON.stringify(payload.final.bedElevation_m);
check('P-04', snapOk, `time steps monotonic; final snapshot matches payload.final`);
const led = payload.ledger;
const closure = led.initialVolume_m3 - led.boundaryOutflowVolume_m3 - led.finalVolume_m3;
check('P-05', Math.abs(closure - led.residual_m3) < 1e-6 && Math.abs(led.residual_m3) < 1e-6, `initial-outflow-final=${closure}, residual=${led.residual_m3}`);
const finalElev = payload.final.bedElevation_m;
const finalThick = payload.final.sandThickness_m;
const profileAlongOk = payload.profiles.alongWind.every((pt) => {
  const k = pt.j * W + pt.i;
  return Math.abs(pt.bedElevation_m - finalElev[k]) < 1e-12 && Math.abs(pt.sandThickness_m - finalThick[k]) < 1e-12;
});
const profileCrossOk = payload.profiles.crossWind.every((pt) => {
  const k = pt.j * W + pt.i;
  return Math.abs(pt.bedElevation_m - finalElev[k]) < 1e-12 && Math.abs(pt.sandThickness_m - finalThick[k]) < 1e-12;
});
check('P-06', profileAlongOk && profileCrossOk && payload.profiles.alongWind.length === W && payload.profiles.crossWind.length === H, `profiles match final grid values (${payload.profiles.alongWind.length}/${payload.profiles.crossWind.length} points)`);
let mass = 0, sx = 0, sy = 0;
for (let k = 0; k < W * H; k++) {
  const i = k % W, j = Math.floor(k / W);
  const a = payload.grid.nodeAreaWeights[k];
  const v = finalThick[k] * a;
  mass += v; sx += v * (payload.grid.xOrigin_m + i * dx); sy += v * (payload.grid.yOrigin_m + j * dy);
}
const cx = sx / mass, cy = sy / mass;
const cent = payload.migration.finalCentroid;
check('P-07', Math.abs(cx - cent.centroidX_m) < 1e-9 && Math.abs(cy - cent.centroidY_m) < 1e-9 && Math.abs(mass - cent.volume_m3) < 1e-6, `recomputed centroid=(${cx.toFixed(6)}, ${cy.toFixed(6)}) mass=${mass.toFixed(6)}`);
const unitLen = Math.hypot(payload.wind.x, payload.wind.y);
check('P-08', Math.abs(unitLen - 1) < 1e-12 && payload.dimensions.verticalExaggeration === 1 && payload.dimensions.extentX_m === (W - 1) * dx && payload.dimensions.extentY_m === (H - 1) * dy, `wind unit length=${unitLen}, verticalExaggeration=${payload.dimensions.verticalExaggeration}, extent=${payload.dimensions.extentX_m}x${payload.dimensions.extentY_m} m`);

// ---------- projection ----------
const center = new THREE.Vector3(
  payload.grid.xOrigin_m + ((W - 1) * dx) / 2,
  payload.grid.yOrigin_m + ((H - 1) * dy) / 2,
  20
);
const camera = new THREE.PerspectiveCamera(38, CANVAS_W / CANVAS_H, 1, 5000);
camera.up.set(0, 0, 1);
camera.position.set(center.x + 340, center.y - 520, 430);
camera.lookAt(center);
camera.updateProjectionMatrix();
camera.updateMatrixWorld(true);

function project(x, y, z) {
  const v = new THREE.Vector3(x, y, z).project(camera);
  return {
    px: (v.x * 0.5 + 0.5) * CANVAS_W,
    py: (1 - (v.y * 0.5 + 0.5)) * CANVAS_H,
    ndcZ: v.z
  };
}

const frames = payload.snapshots.map((snap) => {
  const polys = [];
  for (let j = 0; j < H - 1; j++) {
    for (let i = 0; i < W - 1; i++) {
      const k00 = j * W + i;
      const k10 = j * W + i + 1;
      const k11 = (j + 1) * W + i + 1;
      const k01 = (j + 1) * W + i;
      const x0 = payload.grid.xOrigin_m + i * dx;
      const x1 = x0 + dx;
      const y0 = payload.grid.yOrigin_m + j * dy;
      const y1 = y0 + dy;
      const e00 = snap.bedElevation_m[k00];
      const e10 = snap.bedElevation_m[k10];
      const e11 = snap.bedElevation_m[k11];
      const e01 = snap.bedElevation_m[k01];
      const p00 = project(x0, y0, e00);
      const p10 = project(x1, y0, e10);
      const p11 = project(x1, y1, e11);
      const p01 = project(x0, y1, e01);
      const elevAvg = (e00 + e10 + e11 + e01) / 4;
      const fluxArr = snap.fluxMagnitude_kg_m_s || [];
      const fluxAvg = ((fluxArr[k00] || 0) + (fluxArr[k10] || 0) + (fluxArr[k11] || 0) + (fluxArr[k01] || 0)) / 4;
      const depth = (p00.ndcZ + p10.ndcZ + p11.ndcZ + p01.ndcZ) / 4;
      for (const p of [p00, p10, p11, p01]) {
        if (!Number.isFinite(p.px) || !Number.isFinite(p.py) || !Number.isFinite(p.ndcZ)) throw new Error('non-finite projection');
      }
      polys.push({
        pts: [p00.px, p00.py, p10.px, p10.py, p11.px, p11.py, p01.px, p01.py].map((n) => Math.round(n * 100) / 100),
        elev: Math.round(elevAvg * 1e4) / 1e4,
        flux: Math.round(fluxAvg * 1e7) / 1e7,
        depth: Math.round(depth * 1e5) / 1e5
      });
    }
  }
  polys.sort((a, b) => b.depth - a.depth);

  // Wind arrow at domain corner, z=32 m, length 55 m toward the transport direction.
  const arrowStart = { x: payload.grid.xOrigin_m + 0.1 * (W - 1) * dx, y: payload.grid.yOrigin_m + 0.88 * (H - 1) * dy, z: 32 };
  const arrowEnd = { x: arrowStart.x + payload.wind.x * 55, y: arrowStart.y + payload.wind.y * 55, z: 32 };
  const a0 = project(arrowStart.x, arrowStart.y, arrowStart.z);
  const a1 = project(arrowEnd.x, arrowEnd.y, arrowEnd.z);
  // Flux arrow near centroid, length scaled by local flux (visual aid only).
  const fx = snap.centroid?.centroidX_m ?? center.x;
  const fy = snap.centroid?.centroidY_m ?? center.y;
  const fxEnd = fx + payload.wind.x * 35;
  const fyEnd = fy + payload.wind.y * 35;
  const fz = 26;
  const f0 = project(fx, fy, fz);
  const f1 = project(fxEnd, fyEnd, fz);

  return {
    step: snap.step,
    time_s: snap.time_s,
    windFromDeg: snap.windFromDeg,
    windTowardDeg: snap.windTowardDeg,
    centroid: snap.centroid,
    windArrow: { x0: a0.px, y0: a0.py, x1: a1.px, y1: a1.py },
    fluxArrow: { x0: f0.px, y0: f0.py, x1: f1.px, y1: f1.py },
    polygons: polys
  };
});

const finiteProjection = frames.every((f) => f.polygons.every((p) => p.pts.every(Number.isFinite)));
check('V-01', finiteProjection && frames.length === payload.snapshots.length, `projected frames=${frames.length}, quads/frame=${frames[0].polygons.length}, all finite`);
const elevAll = frames.flatMap((f) => f.polygons.map((p) => p.elev));
const fluxAll = frames.flatMap((f) => f.polygons.map((p) => p.flux));
const elevRange = [Math.min(...elevAll), Math.max(...elevAll)];
const fluxRange = [Math.min(...fluxAll), Math.max(...fluxAll)];

// ---------- HTML ----------
function htmlTemplate() {
  const payloadJson = JSON.stringify(payload);
  const framesJson = JSON.stringify(frames);
  const metaJson = JSON.stringify({
    threeRevision: THREE.REVISION,
    hash: payload.sourceDataHash_sha256,
    canvasWidth: CANVAS_W,
    canvasHeight: CANVAS_H,
    elevRange,
    fluxRange,
    renderMode: 'threejs_geometry_projection_canvas2d_not_webgl'
  });
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>Stage32 风沙侵蚀与沙丘迁移 · 同源三维验证</title>
<style>
:root{--bg:#0f1419;--panel:#171f27;--border:#2a3743;--text:#e8eef4;--muted:#93a4b5;--accent:#e0a458;--ok:#5cc8a0;}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font-family:"Segoe UI","Microsoft YaHei",sans-serif;font-size:13px;line-height:1.55}
header{padding:16px 22px;border-bottom:1px solid var(--border);display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}
h1{font-size:17px;margin:0;font-weight:600}
.badges{display:flex;gap:6px;flex-wrap:wrap}
.badge{font-size:11px;padding:2px 8px;border-radius:10px;border:1px solid var(--border);color:var(--muted)}
.badge.warn{border-color:#7a5c2e;color:#e0a458}
.badge.ok{border-color:#2f6f5b;color:var(--ok)}
main{display:grid;grid-template-columns:minmax(520px,1fr) 380px;gap:14px;padding:14px 18px}
.card{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:12px}
.card h2{font-size:13px;margin:0 0 8px;color:var(--muted);font-weight:600;letter-spacing:.02em}
canvas{display:block;max-width:100%;border-radius:6px;background:#0b1015}
.controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}
button{background:#22303c;color:var(--text);border:1px solid var(--border);border-radius:6px;padding:5px 12px;cursor:pointer;font-size:12px}
button:hover{border-color:var(--accent)}
button.active{border-color:var(--accent);color:var(--accent)}
input[type=range]{flex:1;min-width:150px}
.row{display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px dashed #23303b}
.row span:first-child{color:var(--muted)}
.mono{font-family:Consolas,"SFMono-Regular",monospace;font-size:12px}
.legend{display:flex;gap:10px;align-items:center;font-size:11px;color:var(--muted);margin-top:6px}
.grad{height:8px;flex:1;border-radius:4px;background:linear-gradient(90deg,#2b4a63,#4f8a8b,#c9b36a,#f3dfb0)}
.grad.flux{background:linear-gradient(90deg,#1c2c5a,#3c7bb8,#68c3c0,#e7de68,#f08a4b)}
.note{font-size:11px;color:var(--muted);margin-top:8px}
.profiles{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}
table{width:100%;border-collapse:collapse;font-size:12px}
td,th{padding:4px 6px;border-bottom:1px solid #23303b;text-align:right}
td:first-child,th:first-child{text-align:left;color:var(--muted)}
@media(max-width:980px){main{grid-template-columns:1fr}.profiles{grid-template-columns:1fr}}
</style>
</head>
<body>
<header>
  <h1>Stage32 · 风沙侵蚀与沙丘迁移 — 同源三维验证</h1>
  <div class="badges">
    <span class="badge">Three.js r${THREE.REVISION} 几何投影</span>
    <span class="badge warn">非 WebGL 光栅渲染</span>
    <span class="badge">P2_EMPIRICAL_PROCESS</span>
    <span class="badge ok">单一数据源 payload</span>
  </div>
</header>
<main>
  <section>
    <div class="card">
      <h2>沙丘高度场时间序列（真实米制 1:1，无垂直夸张）</h2>
      <canvas id="scene" width="${CANVAS_W}" height="${CANVAS_H}"></canvas>
      <div class="controls">
        <button id="playBtn">▶ 播放时间序列</button>
        <button id="prevBtn">◀ 上一步</button>
        <button id="nextBtn">下一步 ▶</button>
        <button id="modeElev" class="active">高程着色</button>
        <button id="modeFlux">输沙通量着色</button>
        <input id="slider" type="range" min="0" max="0" value="0" step="1">
        <span id="stepLabel" class="mono"></span>
      </div>
      <div class="legend"><span>低</span><div id="legendBar" class="grad"></div><span>高</span><span id="legendRange" class="mono"></span></div>
      <div class="note">视角固定；网格为 ${W}×${H} 采样点（dx=${dx} m，dy=${dy} m），四边形面片共 ${(W - 1) * (H - 1)} 个。箭头：蓝色=风向（输沙去向），橙色=质心附近通量方向（视觉辅助）。</div>
    </div>
    <div class="card profiles">
      <div>
        <h2>剖面 A · 沿风向（y=285 m，真实 1:1）</h2>
        <canvas id="profileAlong" width="620" height="160"></canvas>
      </div>
      <div>
        <h2>剖面 B · 垂直风向（x=100 m，真实 1:1）</h2>
        <canvas id="profileCross" width="620" height="160"></canvas>
      </div>
    </div>
  </section>
  <aside>
    <div class="card">
      <h2>当前时间步</h2>
      <div class="row"><span>步数 / 时间</span><span id="rStep" class="mono"></span></div>
      <div class="row"><span>风向（来向→去向）</span><span id="rWind" class="mono"></span></div>
      <div class="row"><span>质心 (x, y)</span><span id="rCentroid" class="mono"></span></div>
      <div class="row"><span>质心位移 (Δx, Δy)</span><span id="rDisp" class="mono"></span></div>
      <div class="row"><span>质心速度 (vx, vy)</span><span id="rVel" class="mono"></span></div>
      <div class="row"><span>沙丘高度（最大厚度）</span><span id="rHeight" class="mono"></span></div>
      <div class="note">质心速度为质量加权质心位移/总时间（开边界下包含质量流出影响，不是严格形态波速）。</div>
    </div>
    <div class="card" style="margin-top:12px">
      <h2>质量账本（m³，整个模拟）</h2>
      <table>
        <tr><td>初始沙量</td><td id="lInit" class="mono"></td></tr>
        <tr><td>边界流入</td><td id="lIn" class="mono"></td></tr>
        <tr><td>边界流出</td><td id="lOut" class="mono"></td></tr>
        <tr><td>累计侵蚀</td><td id="lEro" class="mono"></td></tr>
        <tr><td>累计沉积</td><td id="lDep" class="mono"></td></tr>
        <tr><td>最终沙量</td><td id="lFinal" class="mono"></td></tr>
        <tr><td>残差</td><td id="lRes" class="mono"></td></tr>
        <tr><td>沙源耗尽可能次数</td><td id="lExh" class="mono"></td></tr>
      </table>
      <div class="note">账本闭合式：V_initial − V_outflow − V_final = residual。粒子/箭头仅用于显示，不作为守恒证据；守恒以账本与 JSON 为准。</div>
    </div>
    <div class="card" style="margin-top:12px">
      <h2>参数与来源</h2>
      <div class="row"><span>u* / u*t (m/s)</span><span id="pU" class="mono"></span></div>
      <div class="row"><span>q_sat (kg m⁻¹ s⁻¹)</span><span id="pQ" class="mono"></span></div>
      <div class="row"><span>饱和长度 L_s (m)</span><span id="pLs" class="mono"></span></div>
      <div class="row"><span>粒径 d (mm)</span><span id="pD" class="mono"></span></div>
      <div class="row"><span>坡度反馈 β</span><span id="pBeta" class="mono"></span></div>
      <div class="row"><span>dt (s) / steps</span><span id="pDt" class="mono"></span></div>
      <div class="note">数据源：<span class="mono">data/stage32_visualization_payload.json</span><br>SHA-256：<span class="mono" id="hashText"></span></div>
      <div class="note">该页面由 Three.js r${THREE.REVISION} 在 Node 侧完成真实三维几何投影，浏览器用 Canvas 2D 矢量绘制。未运行 WebGL 光栅渲染，未运行 Blender；不构成物理验证或工程预测。</div>
    </div>
  </aside>
</main>
<script>
const PAYLOAD = ${payloadJson};
const FRAMES = ${framesJson};
const META = ${metaJson};
(function(){
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d');
  const slider = document.getElementById('slider');
  slider.max = String(FRAMES.length - 1);
  let idx = 0;
  let mode = 'elev';
  let timer = null;
  const $ = (id) => document.getElementById(id);

  function rgb(t){ return Math.round(Math.max(0, Math.min(255, t))); }
  function lerp(a,b,t){ return a + (b-a)*t; }
  function colorElev(v){
    const [lo,hi] = META.elevRange;
    const t = hi > lo ? (v-lo)/(hi-lo) : 0;
    const stops = [[43,74,99],[79,138,139],[201,179,106],[243,223,176]];
    const x = Math.min(0.9999, Math.max(0, t)) * (stops.length - 1);
    const i = Math.floor(x), f = x - i;
    const c0 = stops[i], c1 = stops[i+1];
    return 'rgb(' + rgb(lerp(c0[0],c1[0],f)) + ',' + rgb(lerp(c0[1],c1[1],f)) + ',' + rgb(lerp(c0[2],c1[2],f)) + ')';
  }
  function colorFlux(v){
    const [lo,hi] = META.fluxRange;
    const t = hi > lo ? Math.sqrt(Math.max(0, (v-lo)/(hi-lo))) : 0;
    const stops = [[28,44,90],[60,123,184],[104,195,192],[231,222,104],[240,138,75]];
    const x = Math.min(0.9999, Math.max(0, t)) * (stops.length - 1);
    const i = Math.floor(x), f = x - i;
    const c0 = stops[i], c1 = stops[i+1];
    return 'rgb(' + rgb(lerp(c0[0],c1[0],f)) + ',' + rgb(lerp(c0[1],c1[1],f)) + ',' + rgb(lerp(c0[2],c1[2],f)) + ')';
  }

  function arrow(a, color, width, head){
    const dx = a.x1 - a.x0, dy = a.y1 - a.y0;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx/len, uy = dy/len;
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(a.x0,a.y0); ctx.lineTo(a.x1,a.y1); ctx.stroke();
    const h = head || 9;
    ctx.beginPath();
    ctx.moveTo(a.x1,a.y1);
    ctx.lineTo(a.x1 - ux*h - uy*h*0.5, a.y1 - uy*h + ux*h*0.5);
    ctx.lineTo(a.x1 - ux*h + uy*h*0.5, a.y1 - uy*h - ux*h*0.5);
    ctx.closePath(); ctx.fill();
  }

  function drawScene(){
    const f = FRAMES[idx];
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const g = ctx.createLinearGradient(0,0,0,canvas.height);
    g.addColorStop(0,'#0d151d'); g.addColorStop(1,'#131c24');
    ctx.fillStyle = g; ctx.fillRect(0,0,canvas.width,canvas.height);
    const polys = f.polygons;
    for (const p of polys){
      const pts = p.pts;
      ctx.beginPath();
      ctx.moveTo(pts[0],pts[1]); ctx.lineTo(pts[2],pts[3]); ctx.lineTo(pts[4],pts[5]); ctx.lineTo(pts[6],pts[7]); ctx.closePath();
      ctx.fillStyle = mode === 'elev' ? colorElev(p.elev) : colorFlux(p.flux);
      ctx.fill();
      ctx.strokeStyle = 'rgba(8,14,20,0.18)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
    arrow(f.windArrow, '#6fb8ff', 3, 12);
    arrow(f.fluxArrow, '#f0a35e', 2.5, 10);
    // frame label
    ctx.fillStyle = 'rgba(10,16,22,0.72)';
    ctx.fillRect(10,10,265,26);
    ctx.fillStyle = '#e8eef4';
    ctx.font = '12px Consolas, monospace';
    ctx.fillText('step ' + f.step + ' · t = ' + f.time_s + ' s · wind ' + f.windFromDeg + '°→' + f.windTowardDeg + '°', 18, 27);
  }

  function drawProfile(canvasId, axis){
    const cv = document.getElementById(canvasId);
    const c = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    c.clearRect(0,0,w,h);
    c.fillStyle = '#0b1015'; c.fillRect(0,0,w,h);
    const snap = PAYLOAD.snapshots[idx];
    const W = PAYLOAD.grid.width, H = PAYLOAD.grid.height;
    const dx = PAYLOAD.grid.dx_m, dy = PAYLOAD.grid.dy_m;
    const x0 = PAYLOAD.grid.xOrigin_m, y0 = PAYLOAD.grid.yOrigin_m;
    const pts = [];
    if (axis === 'along'){
      const j = 10;
      for (let i=0;i<W;i++){
        const k = j*W+i;
        pts.push({d: i*dx, v: snap.bedElevation_m[k]});
      }
    } else {
      const i = 10;
      for (let j=0;j<H;j++){
        const k = j*W+i;
        pts.push({d: j*dy, v: snap.bedElevation_m[k]});
      }
    }
    const extent = axis === 'along' ? (W-1)*dx : (H-1)*dy;
    const scale = (w - 54) / extent; // same px per metre on both axes = true 1:1
    const left = 44, baseY = h - 22;
    const maxV = Math.max.apply(null, pts.map(p => p.v));
    c.strokeStyle = '#2a3743'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(left, 12); c.lineTo(left, baseY); c.lineTo(w-8, baseY); c.stroke();
    // horizontal grid ticks every 20 m in elevation
    c.fillStyle = '#7f92a3'; c.font = '10px Consolas, monospace';
    for (let v=20; v<=maxV+2; v+=2){
      const y = baseY - v*scale;
      if (y < 10) continue;
      c.strokeStyle = 'rgba(42,55,67,0.6)'; c.beginPath(); c.moveTo(left,y); c.lineTo(w-8,y); c.stroke();
      c.fillText(v + ' m', 4, y+3);
    }
    c.beginPath();
    pts.forEach((p, i) => {
      const x = left + p.d*scale;
      const y = baseY - p.v*scale;
      if (i===0) c.moveTo(x,y); else c.lineTo(x,y);
    });
    c.strokeStyle = axis === 'along' ? '#e0a458' : '#5cc8a0'; c.lineWidth = 2; c.stroke();
    // mark max height point
    let maxIdx = 0; pts.forEach((p,i)=>{ if (p.v > pts[maxIdx].v) maxIdx = i; });
    const mx = left + pts[maxIdx].d*scale, my = baseY - pts[maxIdx].v*scale;
    c.fillStyle = '#f3dfb0'; c.beginPath(); c.arc(mx,my,3,0,Math.PI*2); c.fill();
    c.fillStyle = '#93a4b5'; c.font = '10px Consolas, monospace';
    c.fillText('1:1 px/m=' + scale.toFixed(2) + ' · max ' + pts[maxIdx].v.toFixed(2) + ' m @ ' + pts[maxIdx].d.toFixed(0) + ' m', left+4, 14);
  }

  function updateUI(){
    const f = FRAMES[idx];
    const snap = PAYLOAD.snapshots[idx];
    $('stepLabel').textContent = 'step ' + f.step + ' / ' + PAYLOAD.snapshots[PAYLOAD.snapshots.length-1].step;
    slider.value = String(idx);
    $('rStep').textContent = f.step + ' / ' + f.time_s.toFixed(0) + ' s';
    $('rWind').textContent = f.windFromDeg + '° → ' + f.windTowardDeg + '°';
    if (snap.centroid && snap.centroid.centroidX_m !== null){
      $('rCentroid').textContent = snap.centroid.centroidX_m.toFixed(2) + ', ' + snap.centroid.centroidY_m.toFixed(2) + ' m';
      const ix = PAYLOAD.migration.initialCentroid.centroidX_m;
      const iy = PAYLOAD.migration.initialCentroid.centroidY_m;
      $('rDisp').textContent = (snap.centroid.centroidX_m - ix).toFixed(3) + ', ' + (snap.centroid.centroidY_m - iy).toFixed(3) + ' m';
      const t = snap.time_s > 0 ? 1 : 0;
      $('rVel').textContent = t ? ((snap.centroid.centroidX_m - ix)/snap.time_s).toExponential(2) + ', ' + ((snap.centroid.centroidY_m - iy)/snap.time_s).toExponential(2) + ' m/s' : '0, 0 m/s';
      $('rHeight').textContent = Math.max.apply(null, snap.sandThickness_m).toFixed(3) + ' m';
    }
    drawScene();
    drawProfile('profileAlong', 'along');
    drawProfile('profileCross', 'cross');
  }

  function setMode(m){
    mode = m;
    $('modeElev').classList.toggle('active', m==='elev');
    $('modeFlux').classList.toggle('active', m==='flux');
    $('legendBar').className = 'grad' + (m==='flux' ? ' flux' : '');
    const [lo,hi] = m==='elev' ? META.elevRange : META.fluxRange;
    $('legendRange').textContent = '[' + lo.toFixed(3) + ', ' + hi.toFixed(3) + '] ' + (m==='elev' ? 'm' : 'kg/(m·s)');
    drawScene();
  }

  $('modeElev').onclick = () => setMode('elev');
  $('modeFlux').onclick = () => setMode('flux');
  slider.oninput = () => { idx = Number(slider.value); updateUI(); };
  $('prevBtn').onclick = () => { idx = (idx - 1 + FRAMES.length) % FRAMES.length; updateUI(); };
  $('nextBtn').onclick = () => { idx = (idx + 1) % FRAMES.length; updateUI(); };
  $('playBtn').onclick = () => {
    if (timer){ clearInterval(timer); timer = null; $('playBtn').textContent = '▶ 播放时间序列'; return; }
    $('playBtn').textContent = '⏸ 暂停';
    timer = setInterval(() => { idx = (idx + 1) % FRAMES.length; updateUI(); }, 700);
  };

  // static ledger and parameters
  const L = PAYLOAD.ledger;
  $('lInit').textContent = L.initialVolume_m3.toExponential(4);
  $('lIn').textContent = L.boundaryInflowVolume_m3.toExponential(4);
  $('lOut').textContent = L.boundaryOutflowVolume_m3.toExponential(4);
  $('lEro').textContent = L.erosionVolume_m3.toExponential(4);
  $('lDep').textContent = L.depositionVolume_m3.toExponential(4);
  $('lFinal').textContent = L.finalVolume_m3.toExponential(4);
  $('lRes').textContent = L.residual_m3.toExponential(3);
  $('lExh').textContent = String(L.sourceExhaustedEvents);
  const T = PAYLOAD.transport;
  $('pU').textContent = T.frictionVelocity_m_s.toFixed(4) + ' / ' + T.thresholdFrictionVelocity_m_s.toFixed(4);
  $('pQ').textContent = T.qSat_kg_m_s.toExponential(4);
  $('pLs').textContent = String(T.saturationLength_m);
  $('pD').textContent = (PAYLOAD.parameters.grainDiameter_m * 1000).toFixed(3);
  $('pBeta').textContent = String(T.slopeWindFeedbackBeta);
  $('pDt').textContent = PAYLOAD.numerical.dt_s + ' s / ' + PAYLOAD.numerical.steps;
  $('hashText').textContent = PAYLOAD.sourceDataHash_sha256;
  setMode('elev');
  updateUI();
})();
</script>
</body>
</html>`;
}

const html = htmlTemplate();
fs.mkdirSync(path.dirname(HTML_PATH), { recursive: true });
fs.writeFileSync(HTML_PATH, html, 'utf8');
const htmlHasHash = html.includes(payload.sourceDataHash_sha256);
check('V-02', htmlHasHash && html.length > 1000, `HTML embeds full payload hash and ${(Buffer.byteLength(html) / 1024).toFixed(1)} KiB of interactive scene data`);
log(`html_path=renders/stage32_dune_3d.html`);
log(`html_bytes=${Buffer.byteLength(html)}`);
log(`html_contains_full_hash=${htmlHasHash}`);
log(`checks_passed=${checks.filter((c) => c.pass).length}/${checks.length}`);
log(`consistency checks: ${checks.filter((c) => c.pass).length}/${checks.length} PASS`);

const report = {
  schema: 'stage32-cross-engine-report-v1',
  generated_at_utc: new Date().toISOString(),
  engine: {
    threejs: {
      executed: true,
      mode: 'geometry_projection_in_node_to_canvas2d',
      webgl_raster_executed: false,
      module_path: 'artifacts/TC-001/node_modules/three/build/three.module.js',
      revision: THREE.REVISION
    },
    blender: {
      executed: false,
      obstacle: 'blender executable not found in PATH; Blender is not installed in this environment'
    }
  },
  data: {
    payload_path: 'data/stage32_visualization_payload.json',
    payload_hash_sha256: payload.sourceDataHash_sha256,
    html_path: 'renders/stage32_dune_3d.html',
    frame_count: frames.length,
    quads_per_frame: frames[0].polygons.length,
    profiles: ['alongWind', 'crossWind'],
    vertical_exaggeration: 1.0
  },
  checks: {
    total: checks.length,
    passed: checks.filter((c) => c.pass).length,
    items: checks
  },
  truthfulness: 'P2_EMPIRICAL_PROCESS',
  limitations: [
    'Three.js used for real 3D projection math only; browser rendering is Canvas 2D vector, not WebGL raster.',
    'Blender was not available and no Blender render or consistency run is claimed.',
    'Visualization is not mass-conservation proof; ledger JSON is authoritative.'
  ]
};
fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2) + '\n');
fs.mkdirSync(path.dirname(LOG_PATH), { recursive: true });
fs.writeFileSync(LOG_PATH, LOG_LINES.join('\n') + '\n', 'utf8');
