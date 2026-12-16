/* BRIDGE-FOUNDATION-01 Three.js 教学场景（数据层 mm → 场景层 m，仅在此处换算）。 */
(function () {
  'use strict';
  const BRIDGE = window.BRIDGEPARAMS || {};
  const M = BRIDGE.model;
  const SIM = BRIDGE.simulation;
  const qs = new URLSearchParams(location.search);
  const COLORS = {
    deck_slab: 0xb8c7d6, girder_web: 0xd18a2e, girder_flange: 0xe3ac4a, box_top: 0xc7d6e4, box_bottom: 0x8e9fb2,
    box_web: 0x2f6ea8, diaphragm: 0x6f90aa, hollow_slab: 0x9fc194, wet_joint: 0x918f82, arch_rib_segment: 0xd18a2e,
    spandrel_fill: 0xb08968, spandrel_column: 0xe3ac4a, spandrel_arch_segment: 0xd99a45, transverse_brace: 0x7f9bb5,
    bearing: 0xe0503c, abutment: 0x7d8a99, pier: 0x66798d, pier_cap: 0x7f93a8, foundation: 0x566674, barrier: 0xc9b18c,
    sidewalk: 0xa6b4bf, median: 0x88a06b, lane: 0x4c6378, approach_road: 0x5f7385, riverbed_terrain: 0x3a4a58
  };
  const state = {
    sceneId: qs.get('scene') || 'S', variant: qs.get('variant') || 'standard',
    progress: qs.get('progress') == null ? 1 : Number(qs.get('progress')), view: qs.get('view') || 'overview',
    showEdges: true, model: null, group: null, target: null,
    info: { visible: 0, components: 0, relations: 0, openings: 0, hash: '', hashFull: '' }
  };
  const host = document.getElementById('scene');
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
  renderer.setPixelRatio(1); renderer.setSize(window.innerWidth, window.innerHeight); renderer.setClearColor(0x0f141a, 1);
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.fog = null;
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 700);
  scene.add(new THREE.HemisphereLight(0xdcecff, 0x26323e, 1.15));
  const dir1 = new THREE.DirectionalLight(0xffffff, 1.5); dir1.position.set(24, -18, 30); scene.add(dir1);
  const dir2 = new THREE.DirectionalLight(0xaaccee, 0.65); dir2.position.set(-24, 18, 12); scene.add(dir2);
  const grid = new THREE.GridHelper(90, 45, 0x294055, 0x1b2b39); grid.position.z = -0.02; scene.add(grid);
  const toM = mm => mm / 1000;

  function disposeGroup() {
    if (!state.group) return;
    state.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    scene.remove(state.group); state.group = null;
  }
  function currentCounts(m) { const c = {}; for (const x of m.components) c[x.type] = (c[x.type] || 0) + 1; return c; }
  function buildGroup() {
    disposeGroup();
    const m = M.build(state.sceneId, state.variant);
    state.model = m;
    const g = new THREE.Group(); g.name = 'scene_' + state.sceneId;
    const counts = currentCounts(m), seen = {};
    let visible = 0;
    for (const c of m.components) {
      const idx = seen[c.type] || 0; seen[c.type] = idx + 1;
      const p = state.progress >= 0.999 ? 1 : SIM.progressFor(c.type, state.progress, state.sceneId, idx, counts[c.type]);
      const geoState = SIM.animatedGeometry(c, p);
      if (!geoState.visible) continue;
      const sx = toM(geoState.size[0]), sy = toM(geoState.size[1]), sz = toM(geoState.size[2]);
      const geo = new THREE.BoxGeometry(sx, sy, sz);
      const op = c.category === 'non_structural' ? 0.42 : (['deck_slab', 'box_top'].includes(c.type) ? 0.74 : 0.92);
      const mat = new THREE.MeshStandardMaterial({ color: COLORS[c.type] || 0x9aa7b4, roughness: 0.72, metalness: c.type === 'arch_rib_segment' ? 0.15 : 0.05, transparent: op < 1, opacity: op, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(toM(geoState.center[0]), toM(geoState.center[1]), toM(geoState.center[2]));
      mesh.rotation.y = geoState.rotation[1] || 0;
      mesh.userData = { id: c.id, type: c.type, category: c.category, zone: c.zone, progress: p };
      g.add(mesh);
      if (state.showEdges) {
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), new THREE.LineBasicMaterial({ color: 0x14202c, transparent: true, opacity: 0.45 }));
        edges.position.copy(mesh.position); edges.rotation.copy(mesh.rotation); g.add(edges);
      }
      visible++;
    }
    const bb = new THREE.Box3().setFromObject(g);
    const ctr = bb.getCenter(new THREE.Vector3());
    g.position.set(-ctr.x, -ctr.y, -0.02);
    state.group = g; scene.add(g);
    state.info = { sceneId: m.sceneId, variant: m.variant, progress: state.progress, components: m.components.length, relations: m.relations.length, openings: m.openings.length, visible, hash: m.hash, hashFull: m.hash_full };
    setView(state.view);
    updateHud(); syncPanel();
  }
  function setView(view) {
    state.view = view || 'overview';
    const spanM = Math.max(26, state.model ? toM(state.model.params.layout.total_bridge_length_mm) * 0.82 : 26);
    const b = spanM;
    const presets = {
      overview: [b * 0.92, -b * 1.05, b * 0.72], top: [0.01, -0.01, b * 1.75], front: [0, -b * 1.55, b * 0.28],
      side: [b * 1.55, 0, b * 0.28], section: [b * 0.42, -b * 1.5, b * 0.5], compare: [b * 0.68, -b * 1.15, b * 0.9]
    };
    const p = presets[state.view] || presets.overview;
    camera.position.set(p[0], p[1], p[2]);
    const target = new THREE.Vector3(0, 0, -0.2);
    camera.up.set(0, 0, 1); camera.lookAt(target); state.target = target;
  }
  function updateHud() {
    const hud = document.getElementById('hud'), model = state.model;
    if (hud && model) hud.innerHTML = `<div class="hud-title">BRIDGE Stage 23 · ${M.SCENE_NAMES[state.sceneId]}（${state.sceneId} · ${state.variant}）</div><div class="hud-row">构件 ${state.info.components} · 关系 ${state.info.relations} · 孔洞 ${state.info.openings} · 可见 ${state.info.visible} · hash ${state.info.hash}</div><div class="hud-row">跨径 [${model.params.spans_mm.join(', ')}] mm · 桥宽 ${model.params.layout.deck_width_mm} mm · 桥长 ${model.params.layout.total_bridge_length_mm} mm</div><div class="hud-row hud-warn">STRUCTURE_VALIDATED · 教学假设参数，非规范/承载力验算；GAP 见 GAPS.md</div>`;
    const legend = document.getElementById('legend');
    if (legend && model) {
      const types = [...new Set(model.components.map(c => c.type))];
      legend.innerHTML = types.map(t => `<span class="lg"><i style="background:#${(COLORS[t] || 0x999999).toString(16).padStart(6, '0')}"></i>${t}</span>`).join('');
    }
  }
  function buildPanel() {
    const panel = document.getElementById('panel'); if (!panel) return;
    panel.innerHTML = `<b style="color:#fff">BRIDGE Stage 23 交互面板</b>
      <label>桥梁场景</label><select id="bridge-scene-select">${M.SCENES.map(s => `<option value="${s}">${s} ${M.SCENE_NAMES[s]}</option>`).join('')}</select>
      <label>参数变体</label><select id="bridge-variant-select"><option value="standard">standard 标准教学桥宽</option><option value="wide">wide 加宽教学变体</option></select>
      <label>装配进度 <span id="bridge-progress-label">100%</span></label><input id="bridge-progress-range" type="range" min="0" max="1" step="0.01" value="1">
      <label>视角</label><select id="bridge-view-select"><option value="overview">overview 总览</option><option value="top">top 平面</option><option value="front">front 立面</option><option value="side">side 侧视</option><option value="section">section 断面</option><option value="compare">compare 对比视角</option></select>
      <button id="bridge-edges-btn">隐藏构件边线</button><button id="bridge-done-btn">完成态（全部构件）</button>
      <div style="color:#9fb6ca;margin-top:6px">唯一参数源：config/bridge_params.js · 数据层 mm / +Z 向上 · 场景层统一换算 m</div>`;
    document.getElementById('bridge-scene-select').addEventListener('change', e => setScene(e.target.value));
    document.getElementById('bridge-variant-select').addEventListener('change', e => setVariant(e.target.value));
    document.getElementById('bridge-progress-range').addEventListener('input', e => setProgress(Number(e.target.value)));
    document.getElementById('bridge-view-select').addEventListener('change', e => setView(e.target.value));
    document.getElementById('bridge-edges-btn').addEventListener('click', () => { state.showEdges = !state.showEdges; buildGroup(); });
    document.getElementById('bridge-done-btn').addEventListener('click', () => setProgress(1));
    syncPanel();
  }
  function syncPanel() {
    const ss = document.getElementById('bridge-scene-select'), vs = document.getElementById('bridge-variant-select'), ps = document.getElementById('bridge-progress-range'), vw = document.getElementById('bridge-view-select'), pl = document.getElementById('bridge-progress-label'), eb = document.getElementById('bridge-edges-btn');
    if (ss) ss.value = state.sceneId; if (vs) vs.value = state.variant; if (ps) ps.value = String(state.progress); if (vw) vw.value = state.view;
    if (pl) pl.textContent = Math.round(state.progress * 100) + '%'; if (eb) eb.textContent = state.showEdges ? '隐藏构件边线' : '显示构件边线';
  }
  function setScene(s) { state.sceneId = s; buildGroup(); }
  function setVariant(v) { state.variant = v; buildGroup(); }
  function setProgress(t) { state.progress = Math.max(0, Math.min(1, Number(t))); buildGroup(); }
  function setEdges(b) { state.showEdges = !!b; buildGroup(); }
  function probe() {
    renderer.render(scene, camera);
    const gl = renderer.getContext(), w = renderer.domElement.width, h = renderer.domElement.height;
    const buf = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    let non = 0;
    for (let i = 0; i < buf.length; i += 4) if (Math.abs(buf[i] - 15) + Math.abs(buf[i + 1] - 20) + Math.abs(buf[i + 2] - 26) > 18) non++;
    return { nonBackgroundRatio: non / (w * h), glError: gl.getError(), width: w, height: h };
  }
  function render() { renderer.render(scene, camera); requestAnimationFrame(render); }
  let drag = null;
  renderer.domElement.addEventListener('mousedown', e => { drag = { x: e.clientX, y: e.clientY }; });
  window.addEventListener('mouseup', () => { drag = null; });
  window.addEventListener('mousemove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY };
    const v = camera.position.clone().sub(state.target || new THREE.Vector3()); const r = v.length();
    const theta = Math.atan2(v.y, v.x) - dx * 0.006;
    let phi = Math.acos(Math.max(-0.99, Math.min(0.99, v.z / r))) - dy * 0.006;
    phi = Math.max(0.1, Math.min(Math.PI * 0.49, phi));
    camera.position.set(r * Math.sin(phi) * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta), r * Math.cos(phi)).add(state.target || new THREE.Vector3());
    camera.up.set(0, 0, 1); camera.lookAt(state.target || new THREE.Vector3());
  });
  renderer.domElement.addEventListener('wheel', e => {
    e.preventDefault();
    const v = camera.position.clone().sub(state.target || new THREE.Vector3());
    v.multiplyScalar(e.deltaY > 0 ? 1.08 : 0.92);
    camera.position.copy((state.target || new THREE.Vector3()).clone().add(v));
  }, { passive: false });
  window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });

  const api = { setScene, setVariant, setProgress, setView, setEdges, probe, getInfo: () => JSON.parse(JSON.stringify(state.info)), getModel: () => state.model, ready: false };
  window.BRIDGE = api;
  try { buildPanel(); buildGroup(); render(); api.ready = true; window.__ready = true; }
  catch (e) { window.__initError = String(e && e.stack || e); console.error(e); }
})();