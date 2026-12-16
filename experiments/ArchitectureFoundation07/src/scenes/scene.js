/* ARCH-19 Three.js 教学场景（场景层统一 mm→m 转换；数据层仍为 mm）。 */
(function () {
  'use strict';
  const ARCHKB = window.ARCHKB || {};
  const M = ARCHKB.model19;
  const SIM = ARCHKB.simulation19;
  const qs = new URLSearchParams(location.search);
  const COLORS = { column: 0x7d8a99, main_beam: 0xd18a2e, secondary_beam: 0xe3ac4a, edge_beam: 0xb36b2d, slab: 0xb8c7d6, screed: 0xd9d0b8, rib: 0xd99a45, column_capital: 0x8a6bb0, drop_panel: 0x735592, steel_column: 0x3c5a7a, steel_beam: 0x2f6ea8, steel_deck: 0x6f90aa, deck_rib: 0x86a7bf, shear_stud: 0xe0503c, concrete_topping: 0xcfcfc8, precast_hollow_slab: 0x9fc194, precast_composite_panel: 0x8aa87f, topping_layer: 0xc9c9bd, joint_fill: 0x918f82, joint_sealant: 0x3c3c3c, support_beam: 0xc58a42, finish_layer: 0xe3dfcf };
  const state = { sceneId: qs.get('scene') || 'A', variant: qs.get('variant') || 'standard', progress: qs.get('progress') == null ? 1 : Number(qs.get('progress')), view: qs.get('view') || 'overview', showEdges: true, model: null, group: null, info: { visible: 0, components: 0, relations: 0, openings: 0, hash: '', hashFull: '' } };
  const host = document.getElementById('scene');
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
  renderer.setPixelRatio(1); renderer.setSize(window.innerWidth, window.innerHeight); renderer.setClearColor(0x0f141a, 1);
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.fog = null;
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 500);
  const hemi = new THREE.HemisphereLight(0xdcecff, 0x26323e, 1.15); scene.add(hemi);
  const dir1 = new THREE.DirectionalLight(0xffffff, 1.5); dir1.position.set(18, -14, 26); scene.add(dir1);
  const dir2 = new THREE.DirectionalLight(0xaaccee, 0.65); dir2.position.set(-18, 14, 10); scene.add(dir2);
  const grid = new THREE.GridHelper(36, 36, 0x294055, 0x1b2b39); grid.position.z = -0.01; scene.add(grid);

  const toM = mm => mm / 1000;
  function disposeGroup() {
    if (!state.group) return;
    state.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    scene.remove(state.group); state.group = null;
  }
  function progressFor(type, t) {
    if (['A', 'C', 'E'].includes(state.sceneId)) return SIM.progressFor(type, t, state.sceneId);
    return 1;
  }
  function buildGroup() {
    disposeGroup();
    const m = M.build(state.sceneId, state.variant);
    state.model = m;
    const g = new THREE.Group(); g.name = 'scene_' + state.sceneId;
    const t = state.progress;
    let visible = 0;
    for (const c of m.components) {
      let p = progressFor(c.type, t);
      if (p <= 0.001) continue;
      const sx = toM(c.size[0]), sy = toM(c.size[1]), sz = toM(c.size[2]);
      const geo = new THREE.BoxGeometry(sx, sy, sz);
      const op = c.category === 'non_structural' ? 0.45 : (c.type === 'slab' || c.type === 'concrete_topping' || c.type === 'topping_layer' ? 0.72 : 0.92);
      const mat = new THREE.MeshStandardMaterial({ color: COLORS[c.type] || 0x9aa7b4, roughness: 0.72, metalness: c.type.startsWith('steel') ? 0.35 : 0.05, transparent: op < 1, opacity: op, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      let cx = toM(c.center[0]), cy = toM(c.center[1]), cz = toM(c.center[2]);
      if (p < 0.999) {
        if (['column', 'steel_column', 'shear_stud', 'column_capital', 'drop_panel'].includes(c.type)) {
          mesh.scale.z = Math.max(0.02, p);
          cz = toM(c.bbox.min[2]) + sz * p / 2;
        } else if (['main_beam', 'secondary_beam', 'edge_beam', 'steel_beam', 'rib', 'deck_rib', 'support_beam', 'steel_deck'].includes(c.type)) {
          if (c.size[0] >= c.size[1]) { mesh.scale.x = Math.max(0.02, p); cx = toM(c.bbox.min[0]) + sx * p / 2; }
          else { mesh.scale.y = Math.max(0.02, p); cy = toM(c.bbox.min[1]) + sy * p / 2; }
        } else {
          mesh.scale.x = Math.max(0.02, p); mesh.scale.y = Math.max(0.02, p); mesh.scale.z = Math.max(0.02, p);
        }
      }
      mesh.position.set(cx, cy, cz);
      mesh.userData = { id: c.id, type: c.type, category: c.category, zone: c.zone };
      g.add(mesh);
      if (state.showEdges) {
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), new THREE.LineBasicMaterial({ color: 0x14202c, transparent: true, opacity: 0.5 }));
        edges.position.copy(mesh.position); edges.scale.copy(mesh.scale); edges.rotation.copy(mesh.rotation); g.add(edges);
      }
      visible++;
    }
    // 洞口示意（楼板洞口以红色线框框出）
    if (m.openings) for (const o of m.openings) {
      if (o.type === 'void') continue;
      const w = toM((o.max[0] - o.min[0]) / 2), d = toM((o.max[1] - o.min[1]) / 2), h = toM((o.max[2] - o.min[2]) / 2);
      const wire = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, d, h)), new THREE.LineBasicMaterial({ color: 0xff7f50 }));
      wire.position.set(toM((o.min[0] + o.max[0]) / 2), toM((o.min[1] + o.max[1]) / 2), toM((o.min[2] + o.max[2]) / 2));
      g.add(wire);
    }
    // 统一居中
    const bb = new THREE.Box3().setFromObject(g);
    const ctr = bb.getCenter(new THREE.Vector3());
    g.position.set(-ctr.x, -ctr.y, 0);
    state.group = g; scene.add(g);
    state.info = { sceneId: m.sceneId, variant: m.variant, progress: state.progress, components: m.components.length, relations: m.relations.length, openings: m.openings.length, visible, hash: m.hash, hashFull: m.hash_full };
    setView(state.view);
    updateHud();
  }
  function setView(view) {
    state.view = view || 'overview';
    const base = 14;
    const presets = {
      overview: [base, -base * 1.05, base * 0.95], top: [0.01, -0.01, base * 1.75], front: [0, -base * 1.55, base * 0.42],
      side: [base * 1.55, 0, base * 0.42], section: [base * 0.4, -base * 1.5, base * 0.6], compare: [base * 0.7, -base * 1.15, base * 1.1]
    };
    const p = presets[state.view] || presets.overview;
    camera.position.set(p[0], p[1], p[2]);
    const target = new THREE.Vector3(0, 0, 0.1);
    camera.up.set(0, 0, 1); camera.lookAt(target);
    state.target = target;
  }
  function updateHud() {
    const hud = document.getElementById('hud');
    const model = M.build(state.sceneId, state.variant);
    if (hud) hud.innerHTML = `<div class="hud-title">ARCH-19 楼盖体系 · ${M.SCENE_NAMES[state.sceneId]}（场景 ${state.sceneId} · ${state.variant}）</div><div class="hud-row">构件 ${state.info.components} · 关系 ${state.info.relations} · 洞口/void ${state.info.openings} · 可见 ${state.info.visible} · hash ${state.info.hash}</div><div class="hud-row hud-warn">STRUCTURE_VALIDATED · 教学假设参数，非规范/承载力验算；未知项见 GAP</div>`;
    const legend = document.getElementById('legend');
    if (legend) {
      const types = [...new Set(model.components.map(c => c.type))];
      legend.innerHTML = types.map(t => `<span class="lg"><i style="background:#${(COLORS[t] || 0x999999).toString(16).padStart(6, '0')}"></i>${t}</span>`).join('');
    }
  }
  function setScene(s) { state.sceneId = s; buildGroup(); }
  function setVariant(v) { state.variant = v; buildGroup(); }
  function setProgress(t) { state.progress = Math.max(0, Math.min(1, Number(t))); buildGroup(); }
  function setEdges(b) { state.showEdges = !!b; buildGroup(); }
  function probe() {
    renderer.render(scene, camera);
    const gl = renderer.getContext();
    const w = renderer.domElement.width, h = renderer.domElement.height;
    const buf = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    let non = 0;
    for (let i = 0; i < buf.length; i += 4) { if (Math.abs(buf[i] - 15) + Math.abs(buf[i + 1] - 20) + Math.abs(buf[i + 2] - 26) > 18) non++; }
    return { nonBackgroundRatio: non / (w * h), glError: gl.getError(), width: w, height: h };
  }
  function render() { renderer.render(scene, camera); requestAnimationFrame(render); }
  // 简单拖拽旋转 + 滚轮缩放
  let drag = null;
  renderer.domElement.addEventListener('mousedown', e => { drag = { x: e.clientX, y: e.clientY }; });
  window.addEventListener('mouseup', () => { drag = null; });
  window.addEventListener('mousemove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY };
    const v = camera.position.clone().sub(state.target || new THREE.Vector3());
    const r = v.length();
    let theta = Math.atan2(v.y, v.x) - dx * 0.006;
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
  window.ARCH19 = api;
  try {
    buildGroup(); render();
    api.ready = true; window.__ready = true;
  } catch (e) {
    window.__initError = String(e && e.stack || e); console.error(e);
  }
})();