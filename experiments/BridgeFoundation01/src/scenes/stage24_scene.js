/* Stage 24 统一 Three.js 场景阅读器（BRDG-05~08）。
 * 单一场景引擎显示五个模型：CS / CSH / SB / SUB / LIB；支持场景/变体切换、参数覆盖、分层隐藏、单件隐藏、拆解与恢复。
 * 展示层只做 mm→m 换算（唯一单位转换点），与 Blender/模型/图纸同源读取 model24.js。
 */
(function () {
  'use strict';
  if (!window.THREE) throw new Error('THREE 未加载');
  const B24 = window.BRIDGEPARAMS24;
  const Lib = B24.library;
  const Model = B24.model;
  const bgColor = 0x0b1220;
  const canvas = document.getElementById('scene-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(bgColor, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bgColor);
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.05, 5000);
  camera.up.set(0, 0, 1);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x30435a, 1.0); scene.add(hemi);
  const dir1 = new THREE.DirectionalLight(0xffffff, 1.15); dir1.position.set(1.2, -1.6, 2.4); scene.add(dir1);
  const dir2 = new THREE.DirectionalLight(0x8fc7ff, 0.55); dir2.position.set(-1.5, 1.2, 0.6); scene.add(dir2);

  const modelRoot = new THREE.Group(); scene.add(modelRoot);
  let currentModel = null, currentScene = 'CS', currentVariant = 'standard', currentOverrides = {};
  let hiddenLayers = new Set(), hiddenIds = new Set(), explodeFactor = 0;
  let meshes = [];
  let cameraTarget = new THREE.Vector3(), cameraRadius = 20, viewMode = 'overview';
  let orbit = { theta: 0, phi: 0, zoom: 1 };
  let needsRender = true;

  const layerColors = { tower: '#9fb6ca', cable: '#e3ac4a', anchor: '#e0503c', deck: '#2f6ea8', bearing: '#ff7b54', substructure: '#7f93a8', foundation: '#566674', accessory: '#8b9caf', catalog: '#6f8fa8' };

  function clearModel() {
    while (modelRoot.children.length) {
      const ch = modelRoot.children.pop();
      ch.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (Array.isArray(o.material)) o.material.forEach(m => m.dispose()); else o.material.dispose(); } });
    }
    meshes = [];
  }

  function buildMesh(comp) {
    const color = new THREE.Color(comp.display.color || Lib.colorFor(comp.type));
    const opacity = comp.category === 'non_structural' ? Math.min(comp.display.opacity || 0.5, 0.42) : (comp.display.opacity != null ? comp.display.opacity : 0.94);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.56, metalness: 0.12, transparent: opacity < 1, opacity, side: THREE.DoubleSide });
    let geo;
    if (comp.geometry_kind === 'oriented_segment') {
      const L = comp.size[0] / 1000, W = comp.size[1] / 1000, D = comp.size[2] / 1000;
      geo = new THREE.BoxGeometry(L, W, D);
      const b = comp.obb_basis;
      const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(b.u[0], b.u[1], b.u[2]), new THREE.Vector3(b.v[0], b.v[1], b.v[2]), new THREE.Vector3(b.w[0], b.w[1], b.w[2]));
      const q = new THREE.Quaternion().setFromRotationMatrix(m);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.quaternion.copy(q);
      mesh.position.set(comp.center[0] / 1000, comp.center[1] / 1000, comp.center[2] / 1000);
      mesh.userData = { id: comp.id, layer: comp.layer, baseCenter: new THREE.Vector3(comp.center[0] / 1000, comp.center[1] / 1000, comp.center[2] / 1000), offset: new THREE.Vector3().fromArray((comp.attrs.decompose_offset_mm || [0, 0, 0]).map(v => v / 1000)) };
      return mesh;
    }
    geo = new THREE.BoxGeometry(comp.size[0] / 1000, comp.size[1] / 1000, comp.size[2] / 1000);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(comp.center[0] / 1000, comp.center[1] / 1000, comp.center[2] / 1000);
    mesh.userData = { id: comp.id, layer: comp.layer, baseCenter: new THREE.Vector3(comp.center[0] / 1000, comp.center[1] / 1000, comp.center[2] / 1000), offset: new THREE.Vector3().fromArray((comp.attrs.decompose_offset_mm || [0, 0, 0]).map(v => v / 1000)) };
    return mesh;
  }

  function applyMeshState() {
    let visible = 0;
    for (const mesh of meshes) {
      const layerHidden = hiddenLayers.has(mesh.userData.layer);
      const idHidden = hiddenIds.has(mesh.userData.id);
      const visibleNow = !layerHidden && !idHidden;
      mesh.visible = visibleNow;
      mesh.position.copy(mesh.userData.baseCenter).addScaledVector(mesh.userData.offset, explodeFactor);
      if (visibleNow) visible++;
    }
    renderInfo(visible);
    needsRender = true;
  }

  function renderInfo(visibleCount) {
    const infoEl = document.getElementById('info');
    if (!infoEl || !currentModel) return;
    const layers = Model.layersWithVectors(currentModel);
    const layerText = layers.map(l => `${l.layer}:${l.count}`).join(' · ');
    const vis = visibleCount != null ? visibleCount : currentModel.components.length;
    infoEl.textContent =
      `scene=${currentModel.sceneId}  variant=${currentModel.variant}  course=${currentModel.meta.course}\n` +
      `components=${currentModel.components.length}  relations=${currentModel.relations.length}  assemblies=${currentModel.assemblies.length}  visible=${vis}\n` +
      `hash=${currentModel.hash}  hash_full=${currentModel.hash_full}\n` +
      `explode=${explodeFactor.toFixed(2)}  layers: ${layerText}\n` +
      `truthfulness=${currentModel.meta.truthfulness_level}`;
  }

  function rebuildLayerPanel() {
    const box = document.getElementById('layers');
    if (!box || !currentModel) return;
    const layers = Model.layersWithVectors(currentModel);
    box.innerHTML = '<div style="color:#8fa9c4;margin-bottom:3px;">图层可见性（分组/隐藏/显示）</div>' + layers.map(l =>
      `<div class="layer-item"><label title="${l.layer}"><input type="checkbox" data-layer="${l.layer}" ${hiddenLayers.has(l.layer) ? '' : 'checked'}> <span class="swatch" style="background:${layerColors[l.layer] || '#9aa7b4'}"></span>${l.layer} <span style="color:#7f98b1;">(${l.count})</span></label><span style="color:#5f7690;font-size:10px;">${l.explode_offset_mm.map(v => (v / 1000).toFixed(1)).join('/')}m</span></div>`
    ).join('');
    box.querySelectorAll('input[type=checkbox]').forEach(el => {
      el.addEventListener('change', () => api.setLayer(el.getAttribute('data-layer'), el.checked));
    });
  }

  function computeBounds() {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const c of currentModel.components) for (let i = 0; i < 3; i++) { if (c.bbox.min[i] < min[i]) min[i] = c.bbox.min[i]; if (c.bbox.max[i] > max[i]) max[i] = c.bbox.max[i]; }
    return { min: min.map(v => v / 1000), max: max.map(v => v / 1000) };
  }

  function fitCamera(view) {
    if (!currentModel) return;
    viewMode = view || viewMode || 'overview';
    const b = computeBounds();
    cameraTarget = new THREE.Vector3((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2);
    cameraRadius = Math.max(1, Math.hypot(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]) / 2);
    const fov = THREE.MathUtils.degToRad(camera.fov);
    const dirs = { overview: [1.15, -1.55, 0.9], top: [0, -0.001, 1], front: [0, -1, 0.18], side: [1, 0, 0.18] };
    const d = new THREE.Vector3(...(dirs[viewMode] || dirs.overview)).normalize();
    camera.up.set(0, 0, 1);
    if (viewMode === 'top') camera.up.set(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(camera.up, d).normalize();
    const upv = new THREE.Vector3().crossVectors(d, right).normalize();
    let maxX = 0, maxY = 0, maxDepth = 0;
    for (const x of [b.min[0], b.max[0]]) for (const y of [b.min[1], b.max[1]]) for (const z of [b.min[2], b.max[2]]) {
      const v = new THREE.Vector3(x, y, z).sub(cameraTarget);
      maxX = Math.max(maxX, Math.abs(v.dot(right)));
      maxY = Math.max(maxY, Math.abs(v.dot(upv)));
      maxDepth = Math.max(maxDepth, Math.abs(v.dot(d)));
    }
    const aspect = Math.max(0.2, camera.aspect || window.innerWidth / window.innerHeight);
    const dist = Math.max(maxX / (Math.tan(fov / 2) * aspect), maxY / Math.tan(fov / 2)) * 1.06 + maxDepth * 0.22;
    camera.position.copy(cameraTarget).addScaledVector(d, dist);
    camera.near = Math.max(0.05, dist / 2000); camera.far = Math.max(2000, dist * 20);
    camera.lookAt(cameraTarget);
    camera.updateProjectionMatrix();
    orbit = { theta: 0, phi: 0, zoom: 1 };
    needsRender = true;
  }

  function rebuild(keepHidden) {
    if (!keepHidden) { hiddenLayers = new Set(); hiddenIds = new Set(); explodeFactor = 0; const s = document.getElementById('stage24-explode'); if (s) s.value = '0'; const ev = document.getElementById('explode-val'); if (ev) ev.textContent = '0.00'; }
    currentModel = Model.build(currentScene, { variant: currentVariant, overrides: currentOverrides });
    clearModel();
    meshes = currentModel.components.map(comp => { const mesh = buildMesh(comp); modelRoot.add(mesh); return mesh; });
    rebuildLayerPanel();
    fitCamera(viewMode);
    applyMeshState();
    render();
  }

  function render() {
    renderer.render(scene, camera);
    needsRender = false;
  }

  function animate() {
    if (needsRender) render();
    requestAnimationFrame(animate);
  }

  /* 轻量轨道交互 */
  let dragging = false, lastX = 0, lastY = 0;
  const spherical = new THREE.Spherical();
  function orbitDrag(dx, dy) {
    const off = camera.position.clone().sub(cameraTarget);
    spherical.setFromVector3(off);
    spherical.theta -= dx * 0.006;
    spherical.phi = Math.max(0.08, Math.min(Math.PI - 0.08, spherical.phi - dy * 0.006));
    off.setFromSpherical(spherical);
    camera.position.copy(cameraTarget).add(off);
    camera.lookAt(cameraTarget);
    needsRender = true;
  }
  canvas.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!dragging) return; orbitDrag(e.clientX - lastX, e.clientY - lastY); lastX = e.clientX; lastY = e.clientY; });
  canvas.addEventListener('pointerup', e => { dragging = false; try { canvas.releasePointerCapture(e.pointerId); } catch (err) {} });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const off = camera.position.clone().sub(cameraTarget).multiplyScalar(e.deltaY > 0 ? 1.08 : 0.925);
    camera.position.copy(cameraTarget).add(off);
    camera.lookAt(cameraTarget);
    needsRender = true;
  }, { passive: false });
  window.addEventListener('resize', () => { renderer.setSize(window.innerWidth, window.innerHeight, false); camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); needsRender = true; });

  /* UI 绑定 */
  function bindUI() {
    const sel = document.getElementById('stage24-scene-select');
    sel.innerHTML = Model.SCENE_IDS.map(id => `<option value="${id}">${id} · ${Model.SCENE_NAMES[id]}</option>`).join('');
    sel.value = currentScene;
    sel.addEventListener('change', () => api.setScene(sel.value));
    const vsel = document.getElementById('stage24-variant-select');
    vsel.innerHTML = Object.entries(B24.variants).map(([k, v]) => `<option value="${k}">${k} · ${v.label}</option>`).join('');
    vsel.value = currentVariant;
    vsel.addEventListener('change', () => api.setVariant(vsel.value));
    const ex = document.getElementById('stage24-explode');
    ex.addEventListener('input', () => api.setExplode(parseFloat(ex.value)));
    document.getElementById('stage24-restore').addEventListener('click', () => api.restoreAll());
    document.getElementById('stage24-reset').addEventListener('click', () => { currentOverrides = {}; rebuild(false); });
    document.querySelectorAll('button[data-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('button[data-view]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        api.setView(btn.getAttribute('data-view'));
      });
    });
  }

  const api = {
    ready: false,
    get sceneId() { return currentScene; },
    get variant() { return currentVariant; },
    setScene(id) {
      if (!Model.SCENE_IDS.includes(id)) throw new Error('未知场景: ' + id);
      currentScene = id; currentOverrides = {}; currentVariant = 'standard';
      const sel = document.getElementById('stage24-scene-select'); if (sel) sel.value = id;
      const vsel = document.getElementById('stage24-variant-select'); if (vsel) vsel.value = currentVariant;
      rebuild(false); render(); return api.getInfo();
    },
    setVariant(v) {
      if (!B24.variants[v]) throw new Error('未知 variant: ' + v);
      currentVariant = v; const vsel = document.getElementById('stage24-variant-select'); if (vsel) vsel.value = v;
      rebuild(true); render(); return api.getInfo();
    },
    setOverrides(obj) {
      currentOverrides = obj && typeof obj === 'object' ? JSON.parse(JSON.stringify(obj)) : {};
      rebuild(true); render(); return api.getInfo();
    },
    clearOverrides() { currentOverrides = {}; rebuild(true); render(); return api.getInfo(); },
    setExplode(factor) {
      const f = Number(factor);
      if (!Number.isFinite(f)) throw new Error('invalid explode factor');
      explodeFactor = f;
      const ex = document.getElementById('stage24-explode'); if (ex) ex.value = String(Math.max(0, Math.min(1, f)));
      const ev = document.getElementById('explode-val'); if (ev) ev.textContent = f.toFixed(2);
      applyMeshState(); render(); return { explode: explodeFactor };
    },
    setLayer(layer, visible) {
      if (visible) hiddenLayers.delete(layer); else hiddenLayers.add(layer);
      const cb = document.querySelector(`#layers input[data-layer="${layer}"]`); if (cb) cb.checked = !!visible;
      applyMeshState(); render(); return api.getInfo();
    },
    setHidden(id, hidden) {
      if (!currentModel.components.some(c => c.id === id)) throw new Error('未知构件 ID: ' + id);
      if (hidden) hiddenIds.add(id); else hiddenIds.delete(id);
      applyMeshState(); render(); return api.getInfo();
    },
    restoreAll() {
      hiddenLayers = new Set(); hiddenIds = new Set();
      document.querySelectorAll('#layers input[type=checkbox]').forEach(el => { el.checked = true; });
      applyMeshState(); render(); return api.getInfo();
    },
    setView(view) { fitCamera(view); render(); return { view: viewMode }; },
    query(filter) { return Model.query(currentModel, filter || {}).map(c => c.id); },
    relationsFor(id, type) { return Model.relationsFor(currentModel, id, type); },
    getModel() { return currentModel; },
    getInfo() {
      let vis = 0; for (const mesh of meshes) if (mesh.visible) vis++;
      return {
        sceneId: currentScene, variant: currentVariant, course: currentModel.meta.course,
        components: currentModel.components.length, relations: currentModel.relations.length,
        assemblies: currentModel.assemblies.length, zones: currentModel.zones.length,
        hash: currentModel.hash, hash_full: currentModel.hash_full, visible: vis,
        explode: explodeFactor, hiddenLayers: [...hiddenLayers], hiddenIds: [...hiddenIds],
        layers: Model.layersWithVectors(currentModel),
        truthfulness_level: currentModel.meta.truthfulness_level,
        overrides: currentOverrides
      };
    },
    probe() {
      render();
      const gl = renderer.getContext();
      const w = canvas.width, h = canvas.height;
      const px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let nonBg = 0, total = 0;
      for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) {
        const i = (y * w + x) * 4;
        const diff = Math.abs(px[i] - 11) + Math.abs(px[i + 1] - 18) + Math.abs(px[i + 2] - 32);
        total++; if (diff > 20) nonBg++;
      }
      const glError = gl.getError();
      const visibleMeshes = meshes.filter(m => m.visible).length;
      return { nonBackgroundRatio: nonBg / Math.max(1, total), glError, width: w, height: h, visibleMeshes, meshCount: meshes.length, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
    }
  };

  window.BRIDGE24 = api;
  try {
    bindUI();
    currentScene = 'CS'; currentVariant = 'standard';
    rebuild(false);
    render();
    document.getElementById('loading').style.display = 'none';
    api.ready = true; window.__ready = true;
    animate();
  } catch (err) {
    window.__initError = String(err && err.stack || err);
    const ld = document.getElementById('loading'); if (ld) ld.textContent = '初始化失败: ' + err.message;
    throw err;
  }
})();