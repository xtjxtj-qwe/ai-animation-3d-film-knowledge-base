/* Stage 25 统一 Three.js 场景阅读器（BRDG-09~14）。
 * 单一场景引擎显示九个模型：DECK / ASM / CONB / CONC / ENVP / ENVV / ENVU / ANIM / CMP。
 * 支持：场景/变体切换、视图、分层显隐、拆解因子、装配/拆解演示（BRDG-10）、
 * 施工序列与动画时间轴播放（BRDG-11/13，暂停/继续/回放，镜头运动与物体运动分别开关）。
 * 展示层只做 mm→m 换算（唯一单位转换点）；几何与偏移数据全部来自 model25.js。
 */
(function () {
  'use strict';
  if (!window.THREE) throw new Error('THREE 未加载');
  const B25 = window.BRIDGEPARAMS25;
  const Lib = B25.library;
  const Model = B25.model;
  const Kin = B25.generic.kinematics;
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
  let currentModel = null, currentScene = 'DECK', currentVariant = 'standard', currentOverrides = {};
  let hiddenLayers = new Set(), hiddenIds = new Set(), explodeFactor = 0;
  let meshes = [];
  let cameraTarget = new THREE.Vector3(), cameraRadius = 20, viewMode = 'overview';
  let needsRender = true;

  /* 交互模式：explode（分层拆解）/ assembly（装配拆解演示）/ timeline（施工或动画时间） */
  let mode = 'explode';
  let assemblyDirection = 'assemble', assemblyProgress = 1, assemblyOffsets = {};
  let timelineSource = 'construction', timelineTime = 0, timelineOffsets = {}, cameraOverride = null;
  let cameraMotionEnabled = true, objectMotionEnabled = true;
  let playback = null, assemblyPlaying = false, lastFrameTs = 0;

  const layerColors = { deck_slab: '#7f93a8', superstructure: '#2f6ea8', deck_accessory: '#9fb6ca', pavement: '#3b3f46', waterproof: '#c9a227', joint: '#e07a3c', drain: '#4aa3c7', lighting: '#ffd27a', marking: '#f2f2f2', sign: '#d94f4f', walkway: '#8b9caf', conduit: '#b06ad6', approach: '#6b7c8d', substructure: '#7f93a8', bearing: '#ff7b54', foundation: '#566674', terrain: '#6d7f5b', water: '#2a7fb8', road: '#4c4f55', surrounding: '#5f8f5f', construction_aux: '#e0503c' };

  function clearModel() {
    while (modelRoot.children.length) {
      const ch = modelRoot.children.pop();
      ch.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (Array.isArray(o.material)) o.material.forEach(m => m.dispose()); else o.material.dispose(); } });
    }
    meshes = [];
  }

  function explodeVector(comp) {
    if (comp.attrs && Array.isArray(comp.attrs.decompose_offset_mm)) return comp.attrs.decompose_offset_mm;
    return Lib.LAYER_EXPLODE[comp.layer] || [0, 0, 0];
  }

  function buildMesh(comp) {
    const color = new THREE.Color(comp.display.color || Lib.colorFor(comp.type));
    const baseOpacity = comp.display.opacity != null ? comp.display.opacity : 0.94;
    const opacity = comp.category === 'non_structural' && comp.layer !== 'water' ? Math.min(baseOpacity, 0.6) : baseOpacity;
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.56, metalness: 0.12, transparent: opacity < 1, opacity, side: THREE.DoubleSide });
    const L = comp.size[0] / 1000, W = comp.size[1] / 1000, D = comp.size[2] / 1000;
    let mesh;
    if (comp.geometry_kind === 'oriented_segment' && comp.obb_basis) {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(L, W, D), mat);
      const b = comp.obb_basis;
      const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(b.u[0], b.u[1], b.u[2]), new THREE.Vector3(b.v[0], b.v[1], b.v[2]), new THREE.Vector3(b.w[0], b.w[1], b.w[2]));
      mesh.quaternion.setFromRotationMatrix(m);
    } else {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(L, W, D), mat);
    }
    mesh.position.set(comp.center[0] / 1000, comp.center[1] / 1000, comp.center[2] / 1000);
    mesh.userData = {
      id: comp.id, layer: comp.layer,
      baseCenter: new THREE.Vector3(comp.center[0] / 1000, comp.center[1] / 1000, comp.center[2] / 1000),
      explode: new THREE.Vector3().fromArray(explodeVector(comp).map(v => v / 1000))
    };
    return mesh;
  }

  function applyMeshState() {
    let visible = 0;
    const asmMode = mode === 'assembly' && !!currentModel.assembly_system;
    const tMode = mode === 'timeline' && (!!currentModel.construction || !!currentModel.animation);
    for (const mesh of meshes) {
      const visibleNow = !hiddenLayers.has(mesh.userData.layer) && !hiddenIds.has(mesh.userData.id);
      mesh.visible = visibleNow;
      const id = mesh.userData.id;
      if (asmMode) {
        const off = assemblyOffsets[id] || [0, 0, 0];
        mesh.position.copy(mesh.userData.baseCenter).add(new THREE.Vector3(off[0] / 1000, off[1] / 1000, off[2] / 1000));
      } else if (tMode) {
        const off = objectMotionEnabled ? (timelineOffsets[id] || [0, 0, 0]) : [0, 0, 0];
        mesh.position.copy(mesh.userData.baseCenter).add(new THREE.Vector3(off[0] / 1000, off[1] / 1000, off[2] / 1000));
      } else {
        mesh.position.copy(mesh.userData.baseCenter).addScaledVector(mesh.userData.explode, explodeFactor);
      }
      if (visibleNow) visible++;
    }
    return visible;
  }

  function applyCameraOverride() {
    if (mode === 'timeline' && cameraMotionEnabled && cameraOverride && cameraOverride.defined) {
      camera.position.set(cameraOverride.position_mm[0] / 1000, cameraOverride.position_mm[1] / 1000, cameraOverride.position_mm[2] / 1000);
      camera.up.set(0, 0, 1);
      camera.lookAt(cameraOverride.target_mm[0] / 1000, cameraOverride.target_mm[1] / 1000, cameraOverride.target_mm[2] / 1000);
    }
  }

  function renderInfo(visibleCount) {
    const infoEl = document.getElementById('info');
    if (!infoEl || !currentModel) return;
    const layers = Model.layersWithVectors(currentModel);
    const layerText = layers.map(l => `${l.layer}:${l.count}`).join(' · ');
    const vis = visibleCount != null ? visibleCount : currentModel.components.length;
    let extra = `mode=${mode}`;
    if (mode === 'assembly' && currentModel.assembly_system) {
      const st = currentModel.assembly_state ? currentModel.assembly_state.state_label : '';
      extra += `  assembly=${assemblyDirection}@${assemblyProgress.toFixed(2)} ${st}`;
    }
    if (mode === 'timeline') {
      extra += `  timeline=${timelineSource}@${timelineTime.toFixed(2)}s`;
      if (playback) extra += `  playing=${playback.state.playing}  playCount=${playback.state.playCount}`;
      extra += `  camera=${cameraMotionEnabled ? 'on' : 'off'}  object=${objectMotionEnabled ? 'on' : 'off'}`;
      const seq = timelineSource === 'construction' ? currentModel.construction : currentModel.animation;
      if (seq) extra += `  duration=${seq.duration_s}s`;
    }
    infoEl.textContent =
      `scene=${currentModel.sceneId}  variant=${currentModel.variant}  course=${currentModel.meta.course}\n` +
      `components=${currentModel.components.length}  relations=${currentModel.relations.length}  visible=${vis}\n` +
      `hash=${currentModel.hash}  hash_full=${currentModel.hash_full}\n` +
      `explode=${explodeFactor.toFixed(2)}  ${extra}\n` +
      `layers: ${layerText}\n` +
      `truthfulness=${currentModel.meta.truthfulness_level}  grading_ceiling=${currentModel.meta.grading_ceiling}`;
  }

  function rebuildLayerPanel() {
    const box = document.getElementById('layers');
    if (!box || !currentModel) return;
    const layers = Model.layersWithVectors(currentModel);
    box.innerHTML = '<div class="sect-title">图层可见性（分层显隐）</div>' + layers.map(l =>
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
    needsRender = true;
  }

  function timelineDuration() {
    if (timelineSource === 'construction' && currentModel.construction) return currentModel.construction.duration_s;
    if (timelineSource === 'animation' && currentModel.animation) return currentModel.animation.duration_s;
    return 0;
  }

  function refreshTimeline() {
    const dur = timelineDuration();
    cameraOverride = null;
    timelineOffsets = {};
    if (timelineSource === 'construction' && currentModel.construction) {
      const r = Model.evaluateAt(currentModel, timelineTime);
      const cs = (r.construction && r.construction.component_states) || {};
      for (const c of currentModel.components) {
        const st = cs[c.id];
        if (st && st.position_mm) timelineOffsets[c.id] = [st.position_mm[0] - c.center[0], st.position_mm[1] - c.center[1], st.position_mm[2] - c.center[2]];
      }
    } else if (timelineSource === 'animation' && currentModel.animation) {
      const r = Model.evaluateAt(currentModel, timelineTime, { cameraMotion: true });
      const a = r.animation;
      if (a) {
        timelineOffsets = a.object_offsets || {};
        cameraOverride = a.camera || null;
      }
    }
    const tl = document.getElementById('stage25-time');
    if (tl) { tl.max = String(dur || 1); tl.value = String(timelineTime); }
    const tv = document.getElementById('time-val');
    if (tv) tv.textContent = timelineTime.toFixed(2) + ' s';
  }

  function setAssemblyOffsets() {
    assemblyOffsets = {};
    let st = null;
    if (currentModel && currentModel.assembly_system) {
      const m = Model.applyAssemblyState(currentModel, { mode: 'sequence', direction: assemblyDirection, progress: assemblyProgress });
      st = m.assembly_state;
      for (const c of m.components) {
        const o = currentModel.components.find(x => x.id === c.id);
        if (o) assemblyOffsets[c.id] = [c.center[0] - o.center[0], c.center[1] - o.center[1], c.center[2] - o.center[2]];
      }
    }
    currentModel && (currentModel.assembly_state = st);
  }

  function rebuild(keepHidden) {
    if (!keepHidden) { hiddenLayers = new Set(); hiddenIds = new Set(); explodeFactor = 0; const s = document.getElementById('stage25-explode'); if (s) s.value = '0'; const ev = document.getElementById('explode-val'); if (ev) ev.textContent = '0.00'; }
    currentModel = Model.build(currentScene, { variant: currentVariant, overrides: currentOverrides });
    clearModel();
    meshes = currentModel.components.map(comp => { const mesh = buildMesh(comp); modelRoot.add(mesh); return mesh; });
    mode = 'explode'; explodeFactor = 0;
    assemblyDirection = 'assemble'; assemblyProgress = 1; assemblyOffsets = {};
    timelineTime = 0; timelineOffsets = {}; cameraOverride = null;
    if (currentModel.construction) timelineSource = 'construction';
    else if (currentModel.animation) timelineSource = 'animation';
    playback = currentModel.animation ? Kin.createPlayback(currentModel.animation) : (currentModel.construction ? Kin.createPlayback(currentModel.construction) : null);
    assemblyPlaying = false;
    /* 上下文相关的分区显示 */
    const asmSect = document.getElementById('assembly-sect');
    const tlSect = document.getElementById('timeline-sect');
    const tlSrcRow = document.getElementById('timeline-source-row');
    if (asmSect) asmSect.classList.toggle('hidden', !currentModel.assembly_system);
    if (tlSect) tlSect.classList.toggle('hidden', !(currentModel.construction || currentModel.animation));
    if (tlSrcRow) tlSrcRow.classList.toggle('hidden', !(currentModel.construction && currentModel.animation));
    const srcSel = document.getElementById('stage25-timeline-source');
    if (srcSel) srcSel.value = timelineSource;
    if (mode === 'assembly') setAssemblyOffsets();
    refreshTimeline();
    rebuildLayerPanel();
    fitCamera(viewMode);
    const vis = applyMeshState();
    renderInfo(vis);
    render();
  }

  function render() {
    applyCameraOverride();
    renderer.render(scene, camera);
    needsRender = false;
  }

  function frame(ts) {
    if (lastFrameTs && playback) {
      const dt = Math.min(0.1, (ts - lastFrameTs) / 1000);
      if (mode === 'timeline' && playback.state.playing) {
        playback.step(dt);
        timelineTime = playback.state.t;
        refreshTimeline();
        applyMeshState();
        needsRender = true;
      }
      if (mode === 'assembly' && assemblyPlaying) {
        assemblyProgress = Math.min(1, assemblyProgress + dt / 4);
        setAssemblyOffsets();
        applyMeshState();
        needsRender = true;
        if (assemblyProgress >= 1) assemblyPlaying = false;
      }
    }
    lastFrameTs = ts;
    if (needsRender) render();
    requestAnimationFrame(frame);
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

  /* UI 绑定 */
  function bindUI() {
    const sel = document.getElementById('stage25-scene-select');
    sel.innerHTML = Model.SCENE_IDS.map(id => `<option value="${id}">${id} · ${B25.scenes[id].name}</option>`).join('');
    sel.value = currentScene;
    sel.addEventListener('change', () => api.setScene(sel.value));
    const vsel = document.getElementById('stage25-variant-select');
    vsel.innerHTML = Object.entries(B25.variants).map(([k, v]) => `<option value="${k}">${k} · ${v.label}</option>`).join('');
    vsel.value = currentVariant;
    vsel.addEventListener('change', () => api.setVariant(vsel.value));
    const ex = document.getElementById('stage25-explode');
    ex.addEventListener('input', () => api.setExplode(parseFloat(ex.value)));
    document.getElementById('stage25-restore').addEventListener('click', () => api.restoreAll());
    document.getElementById('stage25-reset').addEventListener('click', () => { currentOverrides = {}; rebuild(false); });
    document.querySelectorAll('button[data-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('button[data-view]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        api.setView(btn.getAttribute('data-view'));
      });
    });
    document.querySelectorAll('button[data-direction]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('button[data-direction]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        api.setAssemblyState({ direction: btn.getAttribute('data-direction'), progress: assemblyProgress, mode: 'sequence' });
      });
    });
    const ap = document.getElementById('stage25-assembly-progress');
    ap.addEventListener('input', () => api.setAssemblyState({ direction: assemblyDirection, progress: parseFloat(ap.value), mode: 'sequence' }));
    document.getElementById('stage25-assembly-play').addEventListener('click', () => {
      assemblyDirection = 'assemble'; assemblyProgress = 0; assemblyPlaying = true; mode = 'assembly'; setAssemblyOffsets(); applyMeshState(); render();
    });
    document.getElementById('stage25-assembly-reset').addEventListener('click', () => api.setAssemblyState({ direction: 'assemble', progress: 0, mode: 'sequence' }));
    const tl = document.getElementById('stage25-time');
    tl.addEventListener('input', () => api.setTime(parseFloat(tl.value)));
    document.getElementById('stage25-timeline-source').addEventListener('change', (e) => api.setTimelineSource(e.target.value));
    document.getElementById('stage25-play').addEventListener('click', () => api.play());
    document.getElementById('stage25-pause').addEventListener('click', () => api.pause());
    document.getElementById('stage25-resume').addEventListener('click', () => api.resume());
    document.getElementById('stage25-replay').addEventListener('click', () => api.replay());
    document.getElementById('stage25-camera-motion').addEventListener('change', (e) => { cameraMotionEnabled = e.target.checked; needsRender = true; renderInfo(); });
    document.getElementById('stage25-object-motion').addEventListener('change', (e) => { objectMotionEnabled = e.target.checked; applyMeshState(); renderInfo(); needsRender = true; });
  }

  function ensurePlayback() {
    const tl = timelineSource === 'construction' ? currentModel.construction : currentModel.animation;
    if (!tl) throw new Error('当前场景没有该时间轴: ' + timelineSource);
    if (!playback || playback.state.duration_s !== tl.duration_s) playback = Kin.createPlayback(tl);
    return playback;
  }

  const api = {
    ready: false,
    get sceneId() { return currentScene; },
    get variant() { return currentVariant; },
    setScene(id) {
      if (!Model.SCENE_IDS.includes(id)) throw new Error('未知场景: ' + id);
      currentScene = id; currentOverrides = {}; currentVariant = 'standard';
      const sel = document.getElementById('stage25-scene-select'); if (sel) sel.value = id;
      const vsel = document.getElementById('stage25-variant-select'); if (vsel) vsel.value = currentVariant;
      rebuild(false); render(); return api.getInfo();
    },
    setVariant(v) {
      if (!B25.variants[v]) throw new Error('未知 variant: ' + v);
      currentVariant = v; const vsel = document.getElementById('stage25-variant-select'); if (vsel) vsel.value = v;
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
      mode = 'explode'; assemblyPlaying = false; explodeFactor = f;
      if (playback) playback.pause();
      const ex = document.getElementById('stage25-explode'); if (ex) ex.value = String(Math.max(0, Math.min(1, f)));
      const ev = document.getElementById('explode-val'); if (ev) ev.textContent = f.toFixed(2);
      const vis = applyMeshState(); renderInfo(vis); render(); return { explode: explodeFactor, mode };
    },
    setAssemblyState(state) {
      if (!currentModel.assembly_system) throw new Error('该场景没有装配系统');
      const st = state || {};
      if (st.direction) assemblyDirection = st.direction === 'disassemble' ? 'disassemble' : 'assemble';
      if (st.progress != null) { const p = Number(st.progress); if (!Number.isFinite(p)) throw new Error('invalid progress'); assemblyProgress = Math.max(0, Math.min(1, p)); }
      mode = 'assembly'; assemblyPlaying = false;
      if (playback) playback.pause();
      setAssemblyOffsets();
      const ap = document.getElementById('stage25-assembly-progress'); if (ap) ap.value = String(assemblyProgress);
      const av = document.getElementById('assembly-val'); if (av) av.textContent = assemblyProgress.toFixed(2);
      document.querySelectorAll('button[data-direction]').forEach(b => b.classList.toggle('active', b.getAttribute('data-direction') === assemblyDirection));
      const vis = applyMeshState(); renderInfo(vis); render(); return api.getInfo();
    },
    setTimelineSource(src) {
      if (!['construction', 'animation'].includes(src)) throw new Error('invalid timeline source: ' + src);
      if (src === 'construction' && !currentModel.construction) throw new Error('该场景没有施工序列');
      if (src === 'animation' && !currentModel.animation) throw new Error('该场景没有动画时间轴');
      timelineSource = src; timelineTime = 0; playback = Kin.createPlayback(src === 'construction' ? currentModel.construction : currentModel.animation);
      mode = 'timeline';
      const ss = document.getElementById('stage25-timeline-source'); if (ss) ss.value = src;
      refreshTimeline(); const vis = applyMeshState(); renderInfo(vis); render(); return api.getInfo();
    },
    setTime(t) {
      const tl = timelineSource === 'construction' ? currentModel.construction : currentModel.animation;
      if (!tl) throw new Error('当前场景没有时间轴');
      const tt = Number(t); if (!Number.isFinite(tt)) throw new Error('invalid time');
      mode = 'timeline'; assemblyPlaying = false;
      timelineTime = Math.max(0, Math.min(tl.duration_s, tt));
      const pb = ensurePlayback(); pb.pause(); pb.seek(timelineTime);
      refreshTimeline(); const vis = applyMeshState(); renderInfo(vis); render(); return api.getInfo();
    },
    play() {
      const tl = timelineSource === 'construction' ? currentModel.construction : currentModel.animation;
      if (!tl) throw new Error('当前场景没有时间轴');
      mode = 'timeline'; assemblyPlaying = false;
      playback = Kin.createPlayback(tl);
      timelineTime = 0; playback.play(); refreshTimeline(); const vis = applyMeshState(); renderInfo(vis); render();
      return api.getInfo();
    },
    pause() { if (playback) playback.pause(); renderInfo(); render(); return api.getInfo(); },
    resume() {
      const tl = timelineSource === 'construction' ? currentModel.construction : currentModel.animation;
      if (!tl) throw new Error('当前场景没有时间轴');
      if (!playback) playback = Kin.createPlayback(tl);
      mode = 'timeline'; playback.pause(); playback.resume(); refreshTimeline(); const vis = applyMeshState(); renderInfo(vis); render();
      return api.getInfo();
    },
    replay() {
      const tl = timelineSource === 'construction' ? currentModel.construction : currentModel.animation;
      if (!tl) throw new Error('当前场景没有时间轴');
      playback = Kin.createPlayback(tl);
      mode = 'timeline'; assemblyPlaying = false;
      timelineTime = 0; playback.replay(); refreshTimeline(); const vis = applyMeshState(); renderInfo(vis); render();
      return api.getInfo();
    },
    setCameraMotion(enabled) { cameraMotionEnabled = !!enabled; const el = document.getElementById('stage25-camera-motion'); if (el) el.checked = cameraMotionEnabled; needsRender = true; renderInfo(); render(); return api.getInfo(); },
    setObjectMotion(enabled) { objectMotionEnabled = !!enabled; const el = document.getElementById('stage25-object-motion'); if (el) el.checked = objectMotionEnabled; const vis = applyMeshState(); renderInfo(vis); render(); return api.getInfo(); },
    advance(seconds) {
      if (!playback) throw new Error('没有可播放的时间轴');
      playback.step(Number(seconds) || 0);
      timelineTime = playback.state.t; refreshTimeline();
      const vis = applyMeshState(); renderInfo(vis); render(); return api.getInfo();
    },
    setLayer(layer, visible) {
      if (visible) hiddenLayers.delete(layer); else hiddenLayers.add(layer);
      const cb = document.querySelector(`#layers input[data-layer="${layer}"]`); if (cb) cb.checked = !!visible;
      const vis = applyMeshState(); renderInfo(vis); render(); return api.getInfo();
    },
    setHidden(id, hidden) {
      if (!currentModel.components.some(c => c.id === id)) throw new Error('未知构件 ID: ' + id);
      if (hidden) hiddenIds.add(id); else hiddenIds.delete(id);
      const vis = applyMeshState(); renderInfo(vis); render(); return api.getInfo();
    },
    restoreAll() {
      hiddenLayers = new Set(); hiddenIds = new Set();
      document.querySelectorAll('#layers input[type=checkbox]').forEach(el => { el.checked = true; });
      const vis = applyMeshState(); renderInfo(vis); render(); return api.getInfo();
    },
    setView(view) { fitCamera(view); render(); return { view: viewMode }; },
    query(filter) { return Model.query(currentModel, filter || {}).map(c => c.id); },
    relationsFor(id, type) { return Model.relationsFor(currentModel, id, type); },
    getModel() { return currentModel; },
    getInfo() {
      let vis = 0; for (const mesh of meshes) if (mesh.visible) vis++;
      const pb = playback ? playback.state : null;
      return {
        sceneId: currentScene, variant: currentVariant, course: currentModel.meta.course,
        components: currentModel.components.length, relations: currentModel.relations.length,
        hash: currentModel.hash, hash_full: currentModel.hash_full, visible: vis,
        mode, explode: explodeFactor, hiddenLayers: [...hiddenLayers], hiddenIds: [...hiddenIds],
        layers: Model.layersWithVectors(currentModel),
        has_assembly: !!currentModel.assembly_system, has_construction: !!currentModel.construction, has_animation: !!currentModel.animation,
        assembly: currentModel.assembly_system ? { direction: assemblyDirection, progress: assemblyProgress, state: currentModel.assembly_state || null } : null,
        timeline: (currentModel.construction || currentModel.animation) ? { source: timelineSource, time: timelineTime, duration: timelineDuration(), playing: pb ? pb.playing : false, playCount: pb ? pb.playCount : 0, camera_motion: cameraMotionEnabled, object_motion: objectMotionEnabled, camera_override_defined: !!(cameraOverride && cameraOverride.defined) && cameraMotionEnabled, camera_track_defined: !!(cameraOverride && cameraOverride.defined), } : null,
        truthfulness_level: currentModel.meta.truthfulness_level, grading_ceiling: currentModel.meta.grading_ceiling,
        overrides: currentOverrides
      };
    },
    probe() {
      applyCameraOverride(); render();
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
      let movedMeshes = 0;
      for (const m of meshes) {
        if (!m.visible) continue;
        const d = m.position.distanceTo(m.userData.baseCenter);
        if (d > 1e-6) movedMeshes++;
      }
      return { nonBackgroundRatio: nonBg / Math.max(1, total), glError, width: w, height: h, visibleMeshes, meshCount: meshes.length, movedMeshes, mode, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
    },
    meshPositions() {
      const out = {};
      for (const m of meshes) out[m.userData.id] = [m.position.x, m.position.y, m.position.z];
      return out;
    }
  };

  window.BRIDGE25 = api;
  window.addEventListener('resize', () => { renderer.setSize(window.innerWidth, window.innerHeight, false); camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); needsRender = true; });
  try {
    bindUI();
    currentScene = 'DECK'; currentVariant = 'standard';
    rebuild(false);
    render();
    document.getElementById('loading').style.display = 'none';
    api.ready = true; window.__ready = true;
    requestAnimationFrame(frame);
  } catch (err) {
    window.__initError = String(err && err.stack || err);
    const ld = document.getElementById('loading'); if (ld) ld.textContent = '初始化失败: ' + err.message;
    throw err;
  }
})();