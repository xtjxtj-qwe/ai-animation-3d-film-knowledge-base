// M6 动态三维场景：完全由 m6_demo_visualization.json 真实数据驱动。
// 不伪造冰厚、不用随机运动、不手绘 U 形谷；垂直夸张仅显示用并显式标注。
import * as THREE from 'three';

const DATA_URL = '../../outputs/visualization/m6_demo_visualization.json';
const el = (id) => document.getElementById(id);
const state = {
  data: null, frame: 0, playing: false, speed: 1, vexag: 8,
  lastTick: 0, accum: 0, channels: { ice: true, flow: true, smb: true, erosion: true, deposit: true }
};
let renderer, scene, camera;
let dyn = {}; // 动态对象容器
const view = {
  radius: 6500, theta: 0, phi: 1.32,
  target: new THREE.Vector3(0, 0, 0),
  defaultRadius: 6500, defaultTarget: new THREE.Vector3(0, 0, 0),
  xSpan: 6000, ySpan: 1000
};

function computeViewDefaults(data) {
  const xs = data.grid_definition.x;
  const xSpan = Math.max(1, xs[xs.length - 1] - xs[0]);
  let maxElev = 0, minElev = 0;
  for (const f of data.frames) {
    for (const v of f.channels.s) maxElev = Math.max(maxElev, v);
    for (const v of f.channels.z_b) minElev = Math.min(minElev, v);
  }
  const top = maxElev * state.vexag;
  const bottom = minElev * state.vexag;
  view.xSpan = xSpan;
  view.ySpan = Math.max(1, top - bottom);
  view.defaultTarget.set((xs[0] + xs[xs.length - 1]) / 2, (top + bottom) / 2, 0);
  view.defaultRadius = Math.max(xSpan * 1.15, view.ySpan * 4.5);
}
function resetCam() {
  view.radius = view.defaultRadius;
  view.theta = 0;
  view.phi = 1.32;
  view.target.copy(view.defaultTarget);
  updateCam();
}

function fmtTime(s) {
  if (s >= 31557600) return (s / 31557600).toFixed(3) + ' 年';
  if (s >= 3600) return (s / 3600).toFixed(2) + ' h';
  return s.toFixed(1) + ' s';
}
function fmtNum(v, digits = 3) { return Number(v).toFixed(digits); }

async function loadData() {
  const res = await fetch(DATA_URL);
  if (!res.ok) throw new Error('数据加载失败: ' + res.status);
  const data = await res.json();
  if (data.schema_version !== 'stage33-visualization-v1') throw new Error('schema 版本不匹配');
  if (data.truth_label !== 'P2_TEACHING_APPROXIMATION') throw new Error('truth_label 不符');
  return data;
}

function updateCam() {
  camera.position.set(
    view.target.x + view.radius * Math.sin(view.phi) * Math.sin(view.theta),
    view.target.y + view.radius * Math.cos(view.phi),
    view.target.z + view.radius * Math.sin(view.phi) * Math.cos(view.theta)
  );
  camera.lookAt(view.target);
}

function initThree() {
  const wrap = el('canvas-wrap');
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1220);
  scene.fog = new THREE.Fog(0x0b1220, view.defaultRadius * 0.65, view.defaultRadius * 2.6);
  camera = new THREE.PerspectiveCamera(45, wrap.clientWidth / wrap.clientHeight, 0.1, view.defaultRadius * 12);
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(wrap.clientWidth, wrap.clientHeight);
  wrap.appendChild(renderer.domElement);
  resetCam();

  // 自实现轻量轨道控制（避免额外依赖）：左键旋转、滚轮缩放、右键平移
  let dragging = null, lastX = 0, lastY = 0;
  const panStep = view.defaultRadius * 0.0003;
  const dom = renderer.domElement;
  dom.addEventListener('contextmenu', e => e.preventDefault());
  dom.addEventListener('pointerdown', e => { dragging = e.button; lastX = e.clientX; lastY = e.clientY; });
  window.addEventListener('pointerup', () => { dragging = null; });
  window.addEventListener('pointermove', e => {
    if (dragging === null) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY;
    if (dragging === 0) {
      view.theta -= dx * 0.005;
      view.phi = Math.max(0.15, Math.min(2.8, view.phi - dy * 0.005));
      updateCam();
    } else if (dragging === 2) {
      view.target.x -= dx * panStep;
      view.target.y += dy * panStep;
      updateCam();
    }
  });
  dom.addEventListener('wheel', e => {
    e.preventDefault();
    view.radius = Math.max(view.defaultRadius * 0.12, Math.min(view.defaultRadius * 4, view.radius * (1 + Math.sign(e.deltaY) * 0.08)));
    updateCam();
  }, { passive: false });
  window.__resetCam = resetCam;

  scene.add(new THREE.HemisphereLight(0xbfe6ff, 0x3a2c22, 1.8));
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(view.defaultRadius * 0.3, view.defaultRadius * 0.6, view.defaultRadius * 0.35);
  scene.add(key);
  const grid = new THREE.GridHelper(view.xSpan * 1.25, 30, 0x2c4a6b, 0x1d3350);
  grid.position.y = view.defaultTarget.y - view.ySpan * 0.55;
  scene.add(grid);
  window.addEventListener('resize', () => {
    camera.aspect = wrap.clientWidth / wrap.clientHeight; camera.updateProjectionMatrix();
    renderer.setSize(wrap.clientWidth, wrap.clientHeight);
  });
}

function makeRibbon(xs, top, bottom, colorTop, colorBottom, opacity = 1, W = 300) {
  // 生成沿 x 的带状曲面：x=网格坐标，y=高程（含显示夸张），z=展示宽度。
  const n = xs.length, positions = [], colors = [], indices = [];
  const cTop = new THREE.Color(colorTop), cBot = new THREE.Color(colorBottom);
  for (let i = 0; i < n; i++) {
    positions.push(xs[i], top[i], -W / 2, xs[i], top[i], W / 2, xs[i], bottom[i], -W / 2, xs[i], bottom[i], W / 2);
    colors.push(cTop.r, cTop.g, cTop.b, cTop.r, cTop.g, cTop.b, cBot.r, cBot.g, cBot.b, cBot.r, cBot.g, cBot.b);
  }
  for (let i = 0; i < n - 1; i++) {
    const a = i * 4, b = (i + 1) * 4;
    indices.push(a, b, a + 1, a + 1, b, b + 1);            // top
    indices.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2); // bottom
    indices.push(a, a + 2, b, a + 2, b + 2, b);             // side -
    indices.push(a + 1, b + 1, a + 3, a + 3, b + 1, b + 3); // side +
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: opacity < 1, opacity, roughness: 0.55, metalness: 0.05 });
  return new THREE.Mesh(geo, mat);
}

function clearDyn() {
  for (const o of Object.values(dyn)) {
    if (!o) continue;
    if (Array.isArray(o)) o.forEach(x => { scene.remove(x); disposeObj(x); });
    else { scene.remove(o); disposeObj(o); }
  }
  dyn = {};
}
function disposeObj(o) {
  o.traverse?.(c => { if (c.geometry) c.geometry.dispose(); if (c.material) (Array.isArray(c.material) ? c.material : [c.material]).forEach(m => m.dispose()); });
}

function buildDynamic(data, fi) {
  clearDyn();
  const f = data.frames[fi], c = f.channels;
  const xs = data.grid_definition.x;
  const vex = state.vexag;
  const s = c.s.map(v => v * vex);
  const zb = c.z_b.map(v => v * vex);
  const bandWidth = Math.max(80, view.xSpan * 0.045);
  const elevPad = Math.max(30, view.ySpan * 0.035);
  const iconR = Math.max(12, view.xSpan * 0.0025);

  // --- 冰川主体：x=真实网格，y=高程×显示夸张，z=展示宽度 ---
  if (state.channels.ice) {
    dyn.bed = makeRibbon(xs, zb, zb.map(v => v - elevPad), 0xa1887f, 0x5d4037, 1, bandWidth);
    dyn.ice = makeRibbon(xs, s, zb, 0x9fe8ff, 0x4aa8d0, 0.92, bandWidth * 0.94);
    scene.add(dyn.bed, dyn.ice);
  }

  // --- 冰流箭头：方向/相对长度来自真实 q_def 与 q_slide ---
  if (state.channels.flow) {
    const arrows = [];
    const qDef = c.q_def, qSl = c.q_slide;
    const maxQ = Math.max(1e-12, ...qDef.map(Math.abs), ...qSl.map(Math.abs));
    const arrowUnit = Math.max(100, view.xSpan * 0.018);
    for (let i = 2; i < xs.length - 2; i += 4) {
      if (c.H[i] <= 0.05) continue;
      const y = s[i] + elevPad;
      const rDef = Math.abs(qDef[i]) / maxQ;
      const lenDef = arrowUnit * (0.15 + 0.85 * rDef);
      arrows.push(new THREE.ArrowHelper(
        new THREE.Vector3(Math.sign(qDef[i]) || 1, 0, 0),
        new THREE.Vector3(xs[i], y, -bandWidth * 0.55),
        lenDef, 0xfff59d, lenDef * 0.18, lenDef * 0.09
      ));
      const rSl = Math.abs(qSl[i]) / maxQ;
      const lenSl = arrowUnit * (0.12 + 0.68 * rSl);
      arrows.push(new THREE.ArrowHelper(
        new THREE.Vector3(Math.sign(qSl[i]) || 1, 0, 0),
        new THREE.Vector3(xs[i], y - elevPad * 0.25, bandWidth * 0.55),
        lenSl, 0xce93d8, lenSl * 0.18, lenSl * 0.09
      ));
    }
    dyn.arrows = arrows; arrows.forEach(a => scene.add(a));
  }

  // --- 积累/消融 + ELA 线 ---
  if (state.channels.smb) {
    const pts = [];
    for (let i = 0; i < xs.length; i++) {
      const col = c.SMB[i] >= 0 ? 0x64b5f6 : 0xff8a65;
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(iconR, 8, 8),
        new THREE.MeshBasicMaterial({ color: col })
      );
      m.position.set(xs[i], s[i] + iconR * 2, -bandWidth * 0.72);
      pts.push(m);
    }
    dyn.smb = pts; pts.forEach(m => scene.add(m));
    const elaY = c.z_ELA * vex;
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(xs[0], elaY, -bandWidth * 0.8),
      new THREE.Vector3(xs[xs.length - 1], elaY, -bandWidth * 0.8)
    ]);
    dyn.ela = new THREE.Line(lineGeo, new THREE.LineDashedMaterial({
      color: 0x4fc3f7, dashSize: Math.max(30, view.xSpan * 0.006), gapSize: Math.max(20, view.xSpan * 0.004)
    }));
    dyn.ela.computeLineDistances(); scene.add(dyn.ela);
  }

  // --- 基岩侵蚀：柱高按本帧最大下切归一化，仅显示；数值仍来自真实 delta_z_b ---
  if (state.channels.erosion) {
    const bars = [];
    const maxDz = Math.max(1e-12, ...c.delta_z_b.map(v => Math.abs(Math.min(0, v))));
    const maxBarH = Math.max(80, view.ySpan * 0.28);
    for (let i = 0; i < xs.length; i += 2) {
      const dz = c.delta_z_b[i];
      if (dz >= -1e-12) continue;
      const depth = maxBarH * (Math.abs(dz) / maxDz);
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(12, (xs[1] - xs[0]) * 0.35), depth, bandWidth * 0.12),
        new THREE.MeshBasicMaterial({ color: 0xff7043, transparent: true, opacity: 0.78 })
      );
      m.position.set(xs[i], zb[i] - depth / 2, bandWidth * 0.35);
      m.userData = { delta_z_b_m: dz, display_normalized: true };
      bars.push(m);
    }
    dyn.erosion = bars; bars.forEach(m => scene.add(m));
  }

  // --- 碎屑/沉积概念账本：柱高按本帧四类总量归一化，仅显示 ---
  if (state.channels.deposit) {
    const V = c.V_deposit, keys = ['ground', 'lateral', 'terminal', 'outwash'];
    const cols = [0x81c784, 0x4db6ac, 0xaed581, 0xfff176];
    const total = keys.reduce((a, k) => a + V[k], 0) || 1;
    const maxBarH = Math.max(100, view.ySpan * 0.32);
    const baseY = Math.min(...zb) - maxBarH * 0.18;
    const barW = Math.max(40, view.xSpan * 0.016);
    const bars = [];
    keys.forEach((k, idx) => {
      const hgt = Math.max(1, maxBarH * (V[k] / total));
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(barW, hgt, bandWidth * 0.2),
        new THREE.MeshBasicMaterial({ color: cols[idx] })
      );
      m.position.set(xs[0] + view.xSpan * (0.06 + idx * 0.055), baseY + hgt / 2, bandWidth * 0.4);
      m.userData = { category: k, volume_m3: V[k], display_normalized: true };
      bars.push(m);
    });
    dyn.deposit = bars; bars.forEach(m => scene.add(m));
  }
}

function buildDynamicSafe(d, i) {
  try { buildDynamic(d, i); state.lastError = null; }
  catch (e) { state.lastError = e.message; console.error(e); }
}

function updateHUD(data, fi) {
  const f = data.frames[fi], c = f.channels;
  el('hud-phys').textContent = fmtTime(f.physical_time_s);
  el('hud-anim').textContent = f.animation_time_s.toFixed(2) + ' s';
  el('hud-frame').textContent = `${fi + 1}/${data.frames.length}`;
  el('hud-scale').textContent = `物理:动画 = ${data.time_scale.acceleration_ratio}:1 ｜ 垂直夸张 ×${state.vexag}`;
  el('tl-label').textContent = `帧 ${fi + 1} / ${data.frames.length}`;
  el('timeline').value = fi;
  const H = c.H;
  el('m-dtice').textContent = data.physical_time.dt_ice_s + ' s';
  el('m-dtero').textContent = data.physical_time.dt_ero_s == null ? '同 dt_ice' : data.physical_time.dt_ero_s + ' s';
  el('m-eroamp').textContent = '柱高按本帧最大下切归一化（仅显示）';
  el('m-hmax').textContent = fmtNum(Math.max(...H)) + ' m';
  el('m-vol').textContent = fmtNum(c.V_ice, 1) + ' m³';
  el('m-transit').textContent = fmtNum(c.V_transit, 4) + ' m³';
  const dep = c.V_deposit;
  el('m-dep').textContent = fmtNum(dep.ground + dep.lateral + dep.terminal + dep.outwash, 3) + ' m³';
  el('m-export').textContent = fmtNum(c.V_export, 4) + ' m³';
}

function setFrame(data, fi) {
  state.frame = Math.max(0, Math.min(data.frames.length - 1, fi));
  buildDynamicSafe(data, state.frame);
  updateHUD(data, state.frame);
}

function bindUI(data) {
  el('timeline').max = data.frames.length - 1;
  el('btn-play').onclick = () => { state.playing = true; state.lastTick = performance.now(); };
  el('btn-pause').onclick = () => { state.playing = false; };
  el('btn-reset').onclick = () => window.__resetCam && window.__resetCam();
  el('timeline').oninput = (e) => { state.playing = false; setFrame(data, parseInt(e.target.value, 10)); };
  el('speed').oninput = (e) => { state.speed = parseFloat(e.target.value); el('speed-label').textContent = state.speed + '×'; };
  el('vexag').oninput = (e) => {
    state.vexag = parseFloat(e.target.value);
    el('vexag-label').textContent = '×' + state.vexag;
    computeViewDefaults(data);
    resetCam();
    setFrame(data, state.frame);
  };
  const map = { 'c-ice': 'ice', 'c-flow': 'flow', 'c-smb': 'smb', 'c-erosion': 'erosion', 'c-deposit': 'deposit' };
  for (const [id, key] of Object.entries(map)) {
    el(id).onchange = (e) => { state.channels[key] = e.target.checked; setFrame(data, state.frame); };
  }
  window.addEventListener('keydown', e => {
    if (e.code === 'Space') { e.preventDefault(); state.playing = !state.playing; state.lastTick = performance.now(); }
  });
}

function animate(data) {
  requestAnimationFrame(() => animate(data));
  const now = performance.now();
  if (state.playing) {
    const dtSec = (now - state.lastTick) / 1000; state.lastTick = now;
    state.accum += dtSec * state.speed / data.animation_time.frame_duration_s;
    if (state.accum >= 1) {
      const step = Math.floor(state.accum); state.accum -= step;
      let next = state.frame + step;
      if (next >= data.frames.length) next = 0; // 循环播放
      setFrame(data, next);
    }
  } else state.lastTick = now;
  renderer.render(scene, camera);
}

let resolveReady, rejectReady;
const ready = new Promise((resolve, reject) => { resolveReady = resolve; rejectReady = reject; });

(async () => {
  try {
    const data = await loadData();
    state.data = data;
    computeViewDefaults(data);
    initThree();
    bindUI(data);
    setFrame(data, 0);
    el('status').textContent = `已加载 ${data.frames.length} 帧真实数据 · t=${fmtTime(data.frames[0].physical_time_s)} → ${fmtTime(data.frames[data.frames.length - 1].physical_time_s)} · 物理/动画分离`;
    animate(data);
    resolveReady({ frames: data.frames.length, dataUrl: DATA_URL });
  } catch (err) {
    state.lastError = err.message;
    el('error').style.display = 'flex';
    el('error').textContent = '初始化失败：' + err.message + '（请通过本地 HTTP 服务打开，而非 file://）';
    el('status').textContent = 'ERROR';
    console.error(err);
    rejectReady(err);
  }
})();

// 暴露给自动化验证：核对指定帧原始数值
window.__viz = {
  state,
  ready,
  setFrame: (i) => { setFrame(state.data, i); return state.data.frames[state.frame]; },
  getFrame: () => state.data.frames[state.frame],
  getError: () => state.lastError || null,
  getSceneInfo: () => ({
    children: scene.children.length,
    dynamic: Object.fromEntries(Object.entries(dyn).map(([k, v]) => [k, Array.isArray(v) ? v.length : 1])),
    camera: camera ? camera.position.toArray() : null
  })
};
