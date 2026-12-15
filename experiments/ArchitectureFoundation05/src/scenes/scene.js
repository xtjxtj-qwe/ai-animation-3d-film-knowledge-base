/* ARCH-17 Three.js teaching scene: real model -> real object state changes.
 * Shared geometry comes from one parameter source and one unified model generator;
 * this file only maps AABB components + simulation state into Three.js objects.
 */
(function () {
  'use strict';
  const ARCHKB = window.ARCHKB || {};
  const P = ARCHKB.foundationParams;
  const M = ARCHKB.model05;
  const SIM = ARCHKB.simulation05;
  const S = 0.001, CX = 30000, CY = 22000;

  const COLORS = {
    fill: 0x8b7b63, bearing_clay: 0xb98d68, soft_clay: 0x74858a, bearing_sand: 0xd8bd8b, weathered_rock: 0x9da9ac,
    foundation_isolated_step: 0xc3c8ce, foundation_strip: 0xc3c8ce, foundation_combined: 0xc3c8ce, foundation_raft: 0xbcc2c9,
    box_base_slab: 0xb5bcc4, box_top_slab: 0xc7ccd2, box_wall: 0xaab2ba, foundation_beam: 0xa9b2ba,
    foundation_cushion: 0x6f695d, pile: 0x8c969d, pile_cap: 0xb0b7be, pile_dowel: 0xd35400,
    rebar: 0xd6452f, column_dowel: 0xd35400, formwork: 0xd98b2b, setting_out: 0x2e86de,
    column: 0xcbd0d6, beam: 0xa7b0b9, slab: 0xd1d6dc, shear_wall: 0xbac2cb, wall: 0xbfc6ce,
    soil_layer: 0x9c8c74, soil_excavation: 0x9f6f4a, soil_backfill: 0xa89372,
    groundwater: 0x2f9fe0, pit_boundary: 0xe7b416
  };
  const SOIL_TYPES = new Set(['soil_layer', 'soil_excavation', 'soil_backfill']);

  let renderer, scene, camera, canvas, clipPlane, clipPlaneGround;
  let model = null, scenario = 'A', frame = 0, currentState = null, currentTimeline = null;
  let meshMap = new Map(), groupRoot = null;
  let playing = false, playHandle = null, lastPlay = 0;
  const options = { showSoil: true, showRebar: true, showFormwork: true, showWater: true, showEdges: true, clipX: null, ground: true };
  let customExplode = null;
  let viewName = 'overview';
  const cam = { theta: 0.65, phi: 0.92, radius: 48, target: new THREE.Vector3(0, -1, 0) };
  const materialCache = new Map();

  function W(x, y, z) { return [(x - CX) * S, z * S, -(y - CY) * S]; }

  function init() {
    try {
      const host = document.getElementById('scene');
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
      renderer.setPixelRatio(1);
      renderer.setSize(window.innerWidth, window.innerHeight);
      if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.setClearColor(0x0f141a, 1);
      renderer.localClippingEnabled = true;
      clipPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 1e9);
      clipPlaneGround = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e9);
      host.appendChild(renderer.domElement);
      canvas = renderer.domElement;
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.05, 500);
      const hemi = new THREE.HemisphereLight(0xffffff, 0x2a3038, 0.95); scene.add(hemi);
      const d1 = new THREE.DirectionalLight(0xffffff, 0.85); d1.position.set(35, 55, 28); scene.add(d1);
      const d2 = new THREE.DirectionalLight(0x9fc2ff, 0.32); d2.position.set(-30, 20, -25); scene.add(d2);
      const grid = new THREE.GridHelper(60, 30, 0x3b4a5a, 0x26323f);
      grid.position.y = -0.003; grid.name = 'ground-grid'; scene.add(grid);
      const axes = new THREE.AxesHelper(3); axes.position.set(-28, 0.02, 20); scene.add(axes);
      window.addEventListener('resize', onResize);
      bindPointer();
      window.__ready = true;
    } catch (err) {
      window.__initError = String(err && err.stack || err);
      const el = document.getElementById('hud'); if (el) el.textContent = '初始化失败: ' + err.message;
    }
  }

  function onResize() {
    if (!renderer) return;
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
    render();
  }

  function materialFor(comp) {
    let color = COLORS[comp.type] || 0xa0a8b0;
    if (comp.type === 'soil_layer') color = 0x9c8c74;
    const soil = SOIL_TYPES.has(comp.type);
    const trans = soil || comp.type === 'groundwater' || comp.type === 'formwork' || comp.type === 'setting_out';
    const opacity = soil ? (comp.type === 'soil_excavation' ? 0.36 : 0.32) : comp.type === 'groundwater' ? 0.28 : comp.type === 'formwork' ? 0.55 : comp.type === 'setting_out' ? 0.5 : 1;
    const key = `${color}|${trans}|${opacity}|${comp.type === 'groundwater' ? 'gw' : ''}`;
    if (materialCache.has(key)) return materialCache.get(key);
    const mat = new THREE.MeshLambertMaterial({ color, transparent: trans, opacity, depthWrite: !trans, side: THREE.DoubleSide });
    mat.clippingPlanes = [clipPlane, clipPlaneGround];
    mat.clipShadows = true;
    materialCache.set(key, mat);
    return mat;
  }
  function lineMaterial() {
    const key = 'line';
    if (materialCache.has(key)) return materialCache.get(key);
    const m = new THREE.LineBasicMaterial({ color: 0x1f2a33, transparent: true, opacity: 0.42 });
    m.clippingPlanes = [clipPlane, clipPlaneGround];
    materialCache.set(key, m);
    return m;
  }

  function disposeGroup() {
    if (!groupRoot) return;
    groupRoot.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    scene.remove(groupRoot);
    groupRoot = null; meshMap = new Map();
  }

  function buildMeshes() {
    disposeGroup();
    groupRoot = new THREE.Group(); groupRoot.name = 'ARCH17-' + scenario; scene.add(groupRoot);
    for (const comp of model.components) {
      const sx = comp.size[0] * S, sy = comp.size[1] * S, sz = comp.size[2] * S;
      /* 世界坐标：x=X，y=Z(竖向)，z=-Y —— 因此几何的 高/深 分别为 sz / sy */
      const geo = new THREE.BoxGeometry(Math.max(sx, 0.001), Math.max(sz, 0.001), Math.max(sy, 0.001));
      const mesh = new THREE.Mesh(geo, materialFor(comp));
      mesh.name = comp.id;
      mesh.userData = { id: comp.id, type: comp.type, group: comp.group };
      const base = W(comp.center[0], comp.center[1], comp.center[2]);
      mesh.position.set(base[0], base[1], base[2]);
      const soil = SOIL_TYPES.has(comp.type);
      if (soil) mesh.renderOrder = 2;
      if (comp.type === 'groundwater') mesh.renderOrder = 3;
      if (comp.group === 'reinforcement') mesh.renderOrder = 1;
      groupRoot.add(mesh);
      let edge = null;
      if (!soil && comp.group === 'structure' && comp.type !== 'groundwater' && comp.type !== 'setting_out') {
        const eg = new THREE.EdgesGeometry(geo);
        edge = new THREE.LineSegments(eg, lineMaterial());
        edge.userData.id = comp.id + '-edge';
        mesh.add(edge);
      }
      meshMap.set(comp.id, { mesh, edge, comp, baseX: base[0], baseY: base[1], baseZ: base[2], sizeZ: sz, minZ: comp.bbox.min[2] * S, group: comp.group });
    }
  }

  function setScenario(s) {
    if (!['A', 'B', 'C', 'D', 'TYPES'].includes(s)) s = 'A';
    scenario = s;
    model = M.build({ scenario });
    customExplode = null;
    buildMeshes();
    applyView(viewName);
    applyFrame();
  }

  function applyFrame() {
    if (!model) return;
    currentTimeline = P.timelineAt(frame);
    currentState = SIM.computeStateMap(model, frame);
    // clipping: CH-D cut sweep or section view clipX
    let clipX = null;
    if (typeof options.clipX === 'number') clipX = options.clipX;
    else if (currentTimeline.chapterId === 'CH-D') clipX = -30000 + currentTimeline.cut * 15000;
    else if (viewName === 'section' && scenario !== 'D') clipX = -4000;
    if (clipX != null) { clipPlane.normal.set(1, 0, 0); clipPlane.constant = -(clipX * S); }
    else { clipPlane.constant = 1e9; }
    /* 场景 D 的连续剖切：水平切面从地面以上 +1.4m 下扫到 -1.0m，逐层揭开回填土、地下水位与基础 */
    if (scenario === 'D') {
      const cutP = currentTimeline.chapterId === 'CH-D' ? currentTimeline.cut : 0.92;
      const ceilY = 1.4 - cutP * 2.4;
      clipPlaneGround.normal.set(0, -1, 0); clipPlaneGround.constant = ceilY * S;
    } else { clipPlaneGround.constant = 1e9; }

    const ex = customExplode != null ? customExplode : (currentTimeline.explode || 0);
    for (const comp of model.components) {
      const rec = meshMap.get(comp.id); if (!rec) continue;
      const st = currentState.states.get(comp.id) || { visible: true, scaleY: 1, offset_mm: [0, 0, 0] };
      let vis = st.visible;
      if (SOIL_TYPES.has(comp.type) && !options.showSoil) vis = false;
      if (comp.group === 'reinforcement' && !options.showRebar) vis = false;
      if (comp.type === 'formwork' && !options.showFormwork) vis = false;
      if (comp.type === 'groundwater' && !options.showWater) vis = false;
      rec.mesh.visible = vis;
      if (rec.edge) rec.edge.visible = vis && options.showEdges;
      if (!vis) continue;
      const sc = st.scaleY == null ? 1 : st.scaleY;
      rec.mesh.scale.set(1, sc, 1);
      let y = rec.baseY;
      if (st.bottomAnchor) y = rec.minZ + rec.sizeZ * sc / 2;
      const off = st.offset_mm || [0, 0, 0];
      let exY = 0;
      if (ex > 0) {
        if (SOIL_TYPES.has(comp.type)) exY = -3.2 * ex;
        else if (comp.type === 'groundwater') exY = -2.2 * ex;
        else if (comp.type === 'foundation_cushion') exY = 0.4 * ex;
        else if (comp.group === 'reinforcement') exY = 1.6 * ex;
        else if (comp.group === 'structure' && comp.bbox.min[2] < 0 && comp.bbox.max[2] <= 0) exY = 0.9 * ex;
        else if (comp.group === 'structure' && comp.bbox.max[2] > 0) exY = 2.8 * ex;
      }
      rec.mesh.position.set(rec.baseX + off[0] * S, y + off[2] * S + exY, rec.baseZ - off[1] * S);
    }
    updateHud();
    render();
  }

  function updateHud() {
    const hud = document.getElementById('hud'); if (!hud || !model) return;
    const t = currentTimeline, s = currentState.summary;
    const stage = t.stageKey ? ((P.construction.labels && P.construction.labels[t.stageKey]) || t.stageKey) : '';
    hud.innerHTML = `<div class="hud-title">ARCH-17 · ${escapeHtml(model.summary.label)}</div>
      <div class="hud-row">章节 ${t.chapterId} · ${escapeHtml(t.chapterLabel)}</div>
      <div class="hud-row">帧 ${String(frame).padStart(3, '0')}/360 · 30fps · ${t.stageKey ? '阶段 ' + escapeHtml(stage) + ' ' + Math.round((t.stageProgress || 0) * 100) + '%' : '视图'}</div>
      <div class="hud-row">构件 ${s.visible}/${s.total} 可见 · 地面以上 ${s.above_ground_visible} · 关系 ${model.relations.length}</div>
      <div class="hud-row">hash ${model.hash} · hashFull ${model.hashFull}</div>`;
    const legend = document.getElementById('legend');
    if (legend) legend.innerHTML = [
      ['#c3c8ce', '混凝土基础/上部结构'], ['#d6452f', '钢筋示意（抽样）'], ['#b98d68', '土层（视觉假设）'],
      ['#2f9fe0', '地下水位'], ['#d98b2b', '模板'], ['#e7b416', '基坑边界/放线']
    ].map(([c, label]) => `<span class="lg"><i style="background:${c}"></i>${label}</span>`).join('');
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])); }

  function render() {
    if (!renderer || !camera) return;
    renderer.render(scene, camera);
  }

  function applyView(name) {
    viewName = name || 'overview';
    const baseTargetY = scenario === 'D' ? -8 : scenario === 'TYPES' ? -5.5 : scenario === 'C' ? -5.5 : 1.2;
    const presets = {
      overview: { theta: 0.62, phi: scenario === 'A' ? 1.12 : scenario === 'B' ? 1.08 : scenario === 'C' ? 1.06 : scenario === 'D' ? 1.2 : 1.06,
        radius: scenario === 'A' ? 84 : scenario === 'B' ? 64 : scenario === 'C' ? 100 : scenario === 'D' ? 90 : 92,
        tx: scenario === 'D' ? 5 : 0 },
      plan: { theta: 0.0001, phi: 1.48, radius: scenario === 'D' || scenario === 'C' ? 96 : 74 },
      section: { theta: 0.78, phi: 1.2, radius: 72, tx: scenario === 'D' ? 4 : 0 },
      pile_detail: { theta: 0.68, phi: 1.16, radius: 30, tx: -12, ty: -3.2, tz: 9 },
      rebar_detail: { theta: 0.75, phi: 1.05, radius: 14, tx: -20, ty: -1.0, tz: 12 },
      exploded: { theta: 0.65, phi: 0.95, radius: 78 },
      types: { theta: 0.52, phi: 1.05, radius: 94 }
    };
    const p = presets[viewName] || presets.overview;
    cam.theta = p.theta; cam.phi = p.phi; cam.radius = p.radius;
    cam.target.set(p.tx != null ? p.tx : 0, p.ty != null ? p.ty : baseTargetY, p.tz != null ? p.tz : 0);
    updateCamera();
  }
  function updateCamera() {
    if (!camera) return;
    const r = cam.radius, cp = Math.cos(cam.phi);
    camera.position.set(cam.target.x + r * cp * Math.sin(cam.theta), cam.target.y + r * Math.sin(cam.phi), cam.target.z + r * cp * Math.cos(cam.theta));
    camera.lookAt(cam.target);
    camera.updateMatrixWorld();
  }
  function bindPointer() {
    let drag = false, lx = 0, ly = 0;
    canvas.addEventListener('pointerdown', e => { drag = true; lx = e.clientX; ly = e.clientY; });
    window.addEventListener('pointerup', () => { drag = false; });
    window.addEventListener('pointermove', e => {
      if (!drag) return;
      cam.theta -= (e.clientX - lx) * 0.008;
      cam.phi = Math.max(0.08, Math.min(1.52, cam.phi - (e.clientY - ly) * 0.006));
      lx = e.clientX; ly = e.clientY; updateCamera(); render();
    });
    canvas.addEventListener('wheel', e => { cam.radius = Math.max(6, Math.min(140, cam.radius * (1 + Math.sign(e.deltaY) * 0.08))); updateCamera(); render(); e.preventDefault(); }, { passive: false });
  }

  function seekFrame(f) {
    frame = Math.max(0, Math.min(P.timeline.frames - 1, Math.round(Number(f) || 0)));
    applyFrame();
  }
  function play() {
    if (playing) return; playing = true; lastPlay = performance.now();
    const tick = now => {
      if (!playing) return;
      const dt = now - lastPlay; lastPlay = now;
      if (dt >= 1000 / P.timeline.fps - 2) { frame = (frame + 1) % P.timeline.frames; applyFrame(); }
      playHandle = requestAnimationFrame(tick);
    };
    playHandle = requestAnimationFrame(tick);
  }
  function pause() { playing = false; if (playHandle) cancelAnimationFrame(playHandle); playHandle = null; }
  function setOption(k, v) {
    if (k === 'explode') { customExplode = v == null ? null : Number(v); applyFrame(); return; }
    options[k] = v; applyFrame();
  }
  function setCinema(on) {
    const hud = document.getElementById('hud'), legend = document.getElementById('legend'), panel = document.getElementById('panel'), hint = document.querySelector('.hint');
    for (const el of [hud, legend, panel, hint]) if (el) el.style.display = on ? 'none' : '';
  }
  function getInfo() {
    const s = currentState ? currentState.summary : null;
    return {
      ready: true, scenario, label: model ? model.summary.label : '', frame, chapterId: currentTimeline ? currentTimeline.chapterId : null,
      chapterLabel: currentTimeline ? currentTimeline.chapterLabel : null, stageKey: currentTimeline ? currentTimeline.stageKey : null,
      stageProgress: currentTimeline ? currentTimeline.stageProgress : null, superProgress: currentTimeline ? currentTimeline.superProgress : null,
      cut: currentTimeline ? currentTimeline.cut : 0, explode: currentTimeline ? currentTimeline.explode : 0,
      hash: model ? model.hash : null, hashFull: model ? model.hashFull : null,
      components: model ? model.components.length : 0, relations: model ? model.relations.length : 0,
      visible: s ? s.visible : 0, above_ground_visible: s ? s.above_ground_visible : 0,
      meshCount: meshMap.size, view: viewName, options: { ...options }, playing,
      three: THREE.REVISION, canvas: canvas ? { width: canvas.width, height: canvas.height } : null
    };
  }
  function getScene() {
    return {
      scenario, label: model.summary.label, hash: model.hash, hashFull: model.hashFull,
      components: model.components.map(c => ({ id: c.id, type: c.type, group: c.group, bbox: c.bbox })),
      relations: model.relations.map(r => ({ id: r.id, kind: r.kind, from: r.from, to: r.to })),
      spaces: model.spaces.map(sp => ({ ...sp })),
      stateSummary: currentState ? currentState.summary : null
    };
  }
  function probe() {
    render();
    const gl = renderer.getContext();
    const w = canvas.width, h = canvas.height;
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let nonBg = 0;
    for (let i = 0; i < px.length; i += 16) {
      if (Math.abs(px[i] - 15) > 10 || Math.abs(px[i + 1] - 20) > 10 || Math.abs(px[i + 2] - 26) > 10) nonBg++;
    }
    const sampled = Math.ceil(px.length / 16);
    let meshYSum = 0, visibleMeshes = 0;
    for (const rec of meshMap.values()) if (rec.mesh.visible) { meshYSum += rec.mesh.position.y; visibleMeshes++; }
    return { nonBackgroundRatio: nonBg / sampled, sampled, width: w, height: h, glError: gl.getError(), meshes: meshMap.size, visibleMeshes, meshYSum: Math.round(meshYSum * 1000) / 1000, frame, scenario };
  }
  function probeCamera() { return { position: camera.position.toArray(), target: cam.target.toArray(), radius: cam.radius, theta: cam.theta, phi: cam.phi, view: viewName }; }

  window.ARCH17 = { setScenario, setView: applyView, setOption, setExplode: v => setOption('explode', v), seekFrame, play, pause, setCinema, getInfo, getScene, probe, probeCamera, getModel: () => model, getState: () => currentState };

  window.addEventListener('DOMContentLoaded', () => {
    init();
    if (!window.__initError) {
      try { setScenario('A'); seekFrame(0); } catch (err) { window.__initError = String(err && err.stack || err); console.error(err); }
    }
  });
})();