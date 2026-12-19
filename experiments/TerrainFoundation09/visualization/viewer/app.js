// Stage34 Three.js 可视化：只读消费模型导出帧；波浪动画仅表达波浪，不作为输沙证据。
import * as THREE from 'three';

const stage = document.getElementById('stage');
const errBox = document.getElementById('err');
function showErr(msg) { errBox.style.display = 'block'; errBox.textContent = '错误: ' + msg; console.error(msg); }

let renderer, scene, camera, controls;
let bundle = null, frameIdx = 0, playing = false, speed = 1, timer = null;
let sceneObjs = {};
// 相机注视点：随数据域中心更新（沿岸 y 可达数千米，不能固定注视原点）。
let camTarget = new THREE.Vector3(0, 0, 0);
let camRadius = 150;
// 仅用于显示的剖面缩放；绝不写回模型物理数据，UI 与 QA 日志中单独记录。
const PROFILE_VIEW = { horizontal: 2, vertical: 3, y_offset: 8 };

async function init() {
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    stage.appendChild(renderer.domElement);
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1620);
    camera = new THREE.PerspectiveCamera(50, 1, 0.1, 20000);
    camera.position.set(-60, 55, 90);
    // 简易轨道控制（内置，避免额外依赖）
    setupControls();
    window.addEventListener('resize', onResize);
    document.getElementById('dataset').addEventListener('change', e => loadData(e.target.value));
    document.getElementById('play').addEventListener('click', togglePlay);
    document.getElementById('prev').addEventListener('click', () => setFrame(frameIdx - 1));
    document.getElementById('next').addEventListener('click', () => setFrame(frameIdx + 1));
    document.getElementById('scrub').addEventListener('input', e => setFrame(Math.round(+e.target.value)));
    document.getElementById('speed').addEventListener('change', e => { speed = +e.target.value; if (playing) restartTimer(); });
    document.getElementById('showProfile').addEventListener('change', renderFrame);
    await loadData('example_viz_short.json');
    animate();
    window.__STAGE34_READY__ = true;
  } catch (e) { showErr(String(e && e.stack || e)); }
}

function setupControls() {
  let drag = false, px = 0, py = 0, pan = false;
  const el = renderer.domElement;
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('mousedown', e => { drag = true; pan = e.button === 2; px = e.clientX; py = e.clientY; });
  window.addEventListener('mouseup', () => drag = false);
  window.addEventListener('mousemove', e => {
    if (!drag) return;
    const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
    if (pan) { camera.position.x -= dx * 0.12; camera.position.y += dy * 0.12; }
    else {
      const r = camera.position.length();
      const sph = new THREE.Spherical().setFromVector3(camera.position);
      sph.theta -= dx * 0.005; sph.phi = Math.max(0.1, Math.min(Math.PI - 0.1, sph.phi - dy * 0.005));
      camera.position.setFromSpherical(sph); camera.position.setLength(r);
    }
    camera.lookAt(camTarget);
  });
  el.addEventListener('wheel', e => { e.preventDefault(); const d = camera.position.clone().sub(camTarget).multiplyScalar(e.deltaY > 0 ? 1.08 : 0.92); camera.position.copy(camTarget).add(d); camera.lookAt(camTarget); }, { passive: false });
}
function onResize() {
  if (!renderer) return;
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}

async function loadData(name) {
  try {
    const res = await fetch('../../outputs/' + name);
    if (!res.ok) throw new Error(`fetch ${name}: ${res.status}`);
    bundle = await res.json();
    frameIdx = 0;
    // 设置相机注视点到域中心，并按沿岸跨度调整视距，保证地形可见。
    const f0 = bundle.frames[0];
    const yMid = f0.grid.y0 + (f0.grid.n - 1) * f0.grid.dy / 2;
    camTarget.set(0, 0, yMid);
    const span = Math.max(40, (f0.grid.n - 1) * f0.grid.dy);
    camRadius = span * 0.85;
    // 偏俯视角度：清晰看到沿岸条带与侵蚀/沉积，避免细长线状视图。
    camera.position.set(camRadius * 0.35, span * 0.7, yMid + camRadius * 0.45);
    camera.lookAt(camTarget);
    document.getElementById('scrub').max = String(bundle.frames.length - 1);
    document.getElementById('limits').textContent = (bundle.frames[0].limitations || []).join(' · ');
    renderFrame();
  } catch (e) { showErr(String(e)); }
}

function clearScene() {
  for (const k of Object.keys(sceneObjs)) { scene.remove(sceneObjs[k]); sceneObjs[k].geometry?.dispose?.(); }
  sceneObjs = {};
}

function renderFrame() {
  if (!bundle) return;
  try {
    clearScene();
    const f = bundle.frames[frameIdx];
    const xs = f.shoreline.xs, n = xs.length, dy = f.grid.dy, y0 = f.grid.y0;
    // 地形带：沿岸 y 方向，岸线位置 xs 向海为正；用条带表达沙滩/海洋分界。
    const seaMat = new THREE.MeshStandardMaterial({ color: 0x1f6f8b, roughness: 0.6, transparent: true, opacity: 0.85 });
    const landMat = new THREE.MeshStandardMaterial({ color: 0x7d8461, roughness: 0.95, side: THREE.DoubleSide });
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9c08a, roughness: 0.9, side: THREE.DoubleSide });
    const V = [], I = [], cols = [];
    // 横岸坐标 X = -xs（向海为负 X），沿岸 Y = y0+i*dy。绘制 x∈[-40,40] 的条带，岸线在 x=-xs。
    const band = 40;
    for (let i = 0; i < n; i++) {
      const y = y0 + i * dy;
      const shore = -xs[i];
      // 海侧三角带
      const base = V.length / 3;
      V.push(-band, 0, y, shore, 0, y, shore, 0, y + dy, -band, 0, y + dy);
      I.push(base, base+1, base+2, base, base+2, base+3);
      const c = new THREE.Color(0x1f6f8b); for (let q=0;q<4;q++) cols.push(c.r,c.g,c.b);
      // 沙滩带
      const b2 = V.length / 3;
      V.push(shore, 0, y, shore + 6, 0.6, y, shore + 6, 0.6, y + dy, shore, 0, y + dy);
      I.push(b2,b2+1,b2+2,b2,b2+2,b2+3);
      const cs = new THREE.Color(0xd9c08a); for (let q=0;q<4;q++) cols.push(cs.r,cs.g,cs.b);
      // 陆地带
      const b3 = V.length / 3;
      V.push(shore+6,0.6,y, band,3,y, band,3,y+dy, shore+6,0.6,y+dy);
      I.push(b3,b3+1,b3+2,b3,b3+2,b3+3);
      const cl = new THREE.Color(0x7d8461); for (let q=0;q<4;q++) cols.push(cl.r,cl.g,cl.b);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(V, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.setIndex(I); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors:true, roughness:0.85, side:THREE.DoubleSide }));
    scene.add(mesh); sceneObjs.terrain = mesh;
    scene.add(new THREE.HemisphereLight(0xbfe6ff, 0x444433, 1.4));
    const dir = new THREE.DirectionalLight(0xffffff, 1.1); dir.position.set(-40,80,20); scene.add(dir); sceneObjs.light = dir;

    // 侵蚀/沉积标记（实心标记来自模型 dxs，非视觉伪装）
    const mk = (vals, color, yoff) => {
      const g = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color });
      for (let i=0;i<n;i++) {
        if (vals[i] <= 1e-9) continue;
        const s = Math.min(3, 0.6 + vals[i]*4);
        const cube = new THREE.Mesh(new THREE.BoxGeometry(s, 0.5, dy*0.8), mat);
        cube.position.set(-xs[i], yoff, y0+i*dy);
        g.add(cube);
      }
      scene.add(g); return g;
    };
    sceneObjs.ero = mk(f.shoreline.erosion, 0xe05a4d, 0.5);
    sceneObjs.dep = mk(f.shoreline.deposition, 0x46b98a, 0.9);

    // FIX-F：波向箭头来自当前帧 theta_wave_deg；Q 箭头仍来自真实 Q_bulk，两者独立编码。
    const thetaDeg = Number(f.wave_conditions.theta_wave_deg);
    const thetaRad = thetaDeg * Math.PI / 180;
    // 物理 x 向海为正，视图 X=-x；沿岸物理 y 对应视图 Z。
    const waveDir = new THREE.Vector3(-Math.cos(thetaRad), 0, Math.sin(thetaRad)).normalize();
    const waveGroup = new THREE.Group();
    for (let k = 1; k <= 3; k++) {
      const origin = new THREE.Vector3(-band * 0.72, 2.4, y0 + (n - 1) * dy * k / 4);
      const arrow = new THREE.ArrowHelper(waveDir, origin, 14, 0x8fd3ff, 4, 2.4);
      waveGroup.add(arrow);
    }
    scene.add(waveGroup); sceneObjs.waveArrow = waveGroup;

    const Q = f.transport.Q_bulk;
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffc857 });
    const qGroup = new THREE.Group();
    for (let k=2;k<Q.length-1;k+=4) {
      const q = Q[k];
      if (Math.abs(q) < 1e-9) continue;
      const len = Math.min(18, Math.abs(q)*60);
      const geo2 = new THREE.ConeGeometry(1.2, len, 6);
      const cone = new THREE.Mesh(geo2, arrowMat);
      cone.rotation.x = Math.PI/2;
      if (q < 0) cone.rotation.z = Math.PI;
      cone.position.set(-band*0.6, 2, y0+(k-0.5)*dy);
      qGroup.add(cone);
    }
    scene.add(qGroup); sceneObjs.transport = qGroup;

    // 时间轴水面波动（仅视觉表达波浪，非输沙证据）
    const waveGeo = new THREE.PlaneGeometry(band*2, (n-1)*dy, 20, Math.max(2,n));
    const wv = waveGeo.attributes.position;
    const tt = frameIdx * 0.5;
    // 波纹相位沿 waveDir 推进；方向改变时视觉相位随之改变，但仅表达波浪，不作为输沙证据。
    for (let i = 0; i < wv.count; i++) {
      const xx = wv.getX(i), yy = wv.getY(i);
      const phase = (xx * waveDir.x + yy * waveDir.z) * 0.28 - tt * 1.1;
      wv.setZ(i, 0.6 * Math.sin(phase) + 0.25 * Math.sin(phase * 0.53 + yy * 0.02));
    }
    waveGeo.computeVertexNormals();
    const waveMesh = new THREE.Mesh(waveGeo, new THREE.MeshStandardMaterial({ color:0x2f8fb0, transparent:true, opacity:0.25, side:THREE.DoubleSide, roughness:0.4 }));
    waveMesh.rotation.x = -Math.PI/2; waveMesh.position.set(0,0.4,(y0+(n-1)*dy)/2);
    scene.add(waveMesh); sceneObjs.wave = waveMesh;

    if (document.getElementById('showProfile').checked) renderProfileOverlay(f);
    updatePanel(f);
    onResize();
  } catch (e) { showErr(String(e && e.stack || e)); }
}

function renderProfileOverlay(f) {
  const p = f.beach_profile;
  const g = new THREE.Group();
  const mat = new THREE.LineBasicMaterial({ color: 0xffd27f });
  const shift = Number(p.shoreline_shift_m || 0); // 剖面 xc 坐标位移（向陆为正）
  const pts = [];
  for (let i = 0; i < p.xc.length; i++) {
    pts.push(new THREE.Vector3(
      (p.xc[i] + shift) * PROFILE_VIEW.horizontal,
      p.z[i] * PROFILE_VIEW.vertical + PROFILE_VIEW.y_offset,
      10
    ));
  }
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
  const slPts = [
    new THREE.Vector3((p.xc[0] + shift) * PROFILE_VIEW.horizontal, p.sea_level_m * PROFILE_VIEW.vertical + PROFILE_VIEW.y_offset, 10),
    new THREE.Vector3((p.xc[p.xc.length - 1] + shift) * PROFILE_VIEW.horizontal, p.sea_level_m * PROFILE_VIEW.vertical + PROFILE_VIEW.y_offset, 10)
  ];
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(slPts), new THREE.LineBasicMaterial({ color: 0x5cc9e8 })));
  scene.add(g); sceneObjs.profile = g;
  // 供浏览器烟测读取：确认剖面确实应用了位移，且显示缩放不被写回物理数据。
  window.__STAGE34_PROFILE_VIEW__ = {
    shift_m: shift,
    shift_convention: p.shift_convention,
    display_horizontal: PROFILE_VIEW.horizontal,
    display_vertical: PROFILE_VIEW.vertical,
    first_display_x: pts[0].x,
    model_xc0_m: p.xc[0]
  };
}

function updatePanel(f) {
  const fmt = (x,d=3) => (x===undefined||x===null?'—':Number(x).toFixed(d));
  document.getElementById('frameN').textContent = `${frameIdx+1} / ${bundle.frames.length}`;
  document.getElementById('timeV').textContent = fmt(f.time.t,0)+' s';
  document.getElementById('waveV').textContent = `${fmt(f.wave_conditions.Hs,2)} m / ${fmt(f.wave_conditions.T,1)} s`;
  document.getElementById('alphaV').textContent = fmt(f.wave_conditions.alpha_b_deg,1)+'°';
  const theta = Number(f.wave_conditions.theta_wave_deg);
  document.getElementById('waveDirV').textContent = `${fmt(theta,1)}° → 传播方向`;
  const Q = f.transport.Q_bulk; const qmid = Q[Math.floor(Q.length/2)];
  document.getElementById('qv').textContent = fmt(qmid,5)+' m³/s';
  window.__STAGE34_VIZ_STATE__ = {
    dataset: document.getElementById('dataset').value,
    frame: frameIdx,
    t_s: f.time.t,
    theta_wave_deg: theta,
    wave_dir_view: { x: -Math.cos(theta * Math.PI / 180), z: Math.sin(theta * Math.PI / 180) },
    q_mid_bulk: qmid,
    q_sign: Math.sign(qmid),
    boundary_method: f.grid.boundary_method,
    profile_shift_m: Number(f.beach_profile.shoreline_shift_m || 0),
    truth_label: f.authenticity.truth_label
  };
  document.getElementById('cumV').textContent = fmt(f.transport.cumulative_volume_m3,2)+' m³';
  const L = f.sediment_ledger;
  document.getElementById('l0').textContent = fmt(L.V_initial,2);
  document.getElementById('lb').textContent = `${fmt(L.V_in_boundary,2)} / ${fmt(L.V_out_boundary,2)}`;
  document.getElementById('le').textContent = `${fmt(L.V_erosion,2)} / ${fmt(L.V_deposition,2)}`;
  document.getElementById('lerr').textContent = fmt(L.V_error,6);
  document.getElementById('lf').textContent = fmt(L.V_final,2);
  document.getElementById('scrub').value = String(frameIdx);
}

function setFrame(i) { if (!bundle) return; frameIdx = Math.max(0, Math.min(bundle.frames.length-1, i)); renderFrame(); }
function togglePlay() { playing = !playing; document.getElementById('play').textContent = playing ? '⏸ 暂停' : '▶ 播放'; if (playing) restartTimer(); else clearInterval(timer); }
function restartTimer() { clearInterval(timer); timer = setInterval(() => { setFrame(frameIdx+1); if (frameIdx >= bundle.frames.length-1) togglePlay(); }, 700/speed); }
function animate() { requestAnimationFrame(animate); if (renderer) renderer.render(scene, camera); }

init();
