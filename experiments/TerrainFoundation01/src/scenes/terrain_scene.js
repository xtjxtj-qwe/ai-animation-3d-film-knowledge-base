/* Stage 26 统一 Three.js 场景（TERR-01 / TERR-02 / TERR-03）。
 * 单一渲染引擎展示：教学地形数据（分辨率/垂直夸张/显示模式/等高线）、9 种地貌模型、规则网格/TIN/LOD/分块。
 * 展示层仅做 m 单位与高程缩放（显示用）；所有网格由 src/core 模块实时生成，与 Node 资产/测试同源。
 */
(function () {
  'use strict';
  if (!window.THREE) throw new Error('THREE 未加载');
  const T26 = window.TERRAIN_PARAMS26;
  const TF = window.TF26;
  const bgColor = 0x0b1220;
  const canvas = document.getElementById('scene-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(window.innerWidth, window.innerHeight, false); renderer.setClearColor(bgColor, 1);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bgColor);
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 20000); camera.up.set(0, 0, 1);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x30435a, 0.95); scene.add(hemi);
  const dir1 = new THREE.DirectionalLight(0xffffff, 1.1); dir1.position.set(1.4, -1.2, 2.2); scene.add(dir1);
  const dir2 = new THREE.DirectionalLight(0x8fc7ff, 0.45); dir2.position.set(-1.5, 1.3, 0.6); scene.add(dir2);
  const root = new THREE.Group(); scene.add(root);
  const contourGroup = new THREE.Group(); scene.add(contourGroup);

  const state = {
    course: 'TERR-01', landformId: 'mountain', resolutionFactor: 1, verticalScale: 1,
    displayMode: 'elevation', wireOverlay: false, showContours: false, terrainMeshMode: 'regular', lodLevel: 0, view: 'iso'
  };
  const loadingEl = document.getElementById('loading');
  const infoEl = document.getElementById('info');

  // 确定性教学网格（清洗后）
  const rawGrid = TF.teachingData.generateTeachingGrid();
  const cleanResult = TF.grid.cleanGrid(rawGrid);
  const cleanGrid = cleanResult.grid;
  const extent = (cleanGrid.width - 1) * cleanGrid.cell_size_m;
  let currentMeshes = [];
  let currentStats = {};
  let contourCache = null;
  let tinCache = null, tilesCache = null, seamCache = null;
  const lodCache = {};

  // 颜色
  function elevColor(t) {
    const stops = [[0, [84, 130, 94]], [0.35, [150, 165, 100]], [0.6, [180, 150, 105]], [0.8, [160, 130, 110]], [1, [236, 236, 236]]];
    t = Math.max(0, Math.min(1, t));
    for (let i = 0; i < stops.length - 1; i++) {
      const [t0, c0] = stops[i], [t1, c1] = stops[i + 1];
      if (t <= t1) { const k = (t - t0) / (t1 - t0); return [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k].map(v => v / 255); }
    }
    return [236 / 255, 236 / 255, 236 / 255];
  }
  const ASPECT_COLORS = { N: [0.82, 0.29, 0.36], NE: [0.93, 0.68, 0.29], E: [0.91, 0.84, 0.35], SE: [0.40, 0.63, 0.51], S: [0.18, 0.53, 0.67], SW: [0.36, 0.42, 0.72], W: [0.61, 0.35, 0.71], NW: [0.76, 0.42, 0.60], flat: [0.81, 0.84, 0.87] };

  function vertexColorsFor(meshObj, grid, mode, analysis, tint) {
    const V = meshObj.positions.length / 3; const colors = new Float32Array(V * 3);
    const minZ = meshObj.metadata.bounds.min[2], maxZ = meshObj.metadata.bounds.max[2];
    const W = grid.width, c = grid.cell_size_m;
    const sampleI = meshObj.metadata.sample_indices ? meshObj.metadata.sample_indices.i : null;
    const sampleJ = meshObj.metadata.sample_indices ? meshObj.metadata.sample_indices.j : null;
    const nx = meshObj.metadata.nx || 0;
    for (let k = 0; k < V; k++) {
      let rgb;
      if ((mode === 'slope' || mode === 'aspect') && analysis) {
        let gi, gj;
        if (sampleI && sampleJ && nx) { gi = sampleI[k % nx]; gj = sampleJ[Math.floor(k / nx)]; }
        else { gi = Math.round(meshObj.positions[k * 3] / c); gj = Math.round(meshObj.positions[k * 3 + 1] / c); }
        const gk = gj * W + gi;
        if (mode === 'slope') { const sl = analysis.slope_deg[gk] || 0; rgb = elevColor(Math.min(1, sl / 45)); }
        else { rgb = ASPECT_COLORS[analysis.compass[gk]] || ASPECT_COLORS.flat; }
      } else {
        const z = meshObj.positions[k * 3 + 2]; rgb = elevColor((z - minZ) / (maxZ - minZ || 1));
      }
      if (tint) rgb = rgb.map(v => v * tint[k] || v * 0.85);
      colors[k * 3] = rgb[0]; colors[k * 3 + 1] = rgb[1]; colors[k * 3 + 2] = rgb[2];
    }
    return colors;
  }
  function makeGeometry(meshObj, grid, mode, analysis, tint) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(meshObj.positions), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(meshObj.normals), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(meshObj.uvs), 2));
    if (mode !== 'normals') geo.setAttribute('color', new THREE.BufferAttribute(vertexColorsFor(meshObj, grid, mode, analysis, tint), 3));
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(meshObj.indices), 1));
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    return geo;
  }
  function makeMeshVisual(meshObj, grid, opts) {
    const o = opts || {};
    const display = o.displayMode || state.displayMode;
    const isNormals = display === 'normals';
    const isWire = display === 'wireframe';
    const mat = isNormals ? new THREE.MeshNormalMaterial({ side: THREE.DoubleSide, flatShading: false })
      : new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.86, metalness: 0.04, wireframe: isWire });
    const mesh = new THREE.Mesh(makeGeometry(meshObj, grid, display, o.analysis, o.tint), mat);
    mesh.userData = { id: o.id || meshObj.kind, triangles: meshObj.indices.length / 3, vertices: meshObj.positions.length / 3 };
    if ((state.wireOverlay || isWire) && meshObj.indices && !isWire) {
      const wgeo = new THREE.WireframeGeometry(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(meshObj.positions), 3)).setIndex(new THREE.BufferAttribute(new Uint32Array(meshObj.indices), 1)));
      const wmat = new THREE.LineBasicMaterial({ color: 0x0f1a26, transparent: true, opacity: 0.32 });
      mesh.add(new THREE.LineSegments(wgeo, wmat));
    }
    return mesh;
  }
  function clearRoot() {
    for (const obj of root.children.slice()) {
      root.remove(obj);
      obj.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (Array.isArray(o.material)) o.material.forEach(m => m.dispose()); else o.material.dispose(); } });
    }
    for (const obj of contourGroup.children.slice()) {
      contourGroup.remove(obj);
      if (obj.geometry) obj.geometry.dispose(); if (obj.material) obj.material.dispose();
    }
    currentMeshes = [];
  }
  function addMeshAndStats(meshObj, grid, opts) {
    const mesh = makeMeshVisual(meshObj, grid, opts);
    root.add(mesh); currentMeshes.push(mesh);
    return { vertices: meshObj.positions.length / 3, triangles: meshObj.indices.length / 3 };
  }

  function buildContours(grid, scale) {
    const con = TF.analysis.contourSegments(grid, T26.teaching.contour_interval_m);
    const pos = [];
    for (const seg of con.segments) {
      const za = TF.grid.elevationAt(grid, seg.a[0], seg.a[1]); const zb = TF.grid.elevationAt(grid, seg.b[0], seg.b[1]);
      if (za == null || zb == null) continue;
      pos.push(seg.a[0], seg.a[1], za * scale + 4, seg.b[0], seg.b[1], zb * scale + 4);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    const line = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x2b1608, transparent: true, opacity: 0.9 }));
    contourGroup.add(line); contourGroup.visible = true;
    return con;
  }

  let lastInfo = {};
  function rebuild() {
    clearRoot(); contourGroup.visible = false; contourGroup.clear && contourGroup.clear();
    let stats = { vertices: 0, triangles: 0, build_ms: 0, resolution: null, contour_segments: 0, seam: null, lod_levels: null };
    let grid = cleanGrid; let analysis = null; let meshesBuilt = [];
    if (state.course === 'TERR-01') {
      grid = TF.grid.resampleGrid(cleanGrid, state.resolutionFactor);
      const sa = TF.analysis.slopeAspectGrid(grid); analysis = sa;
      const meshObj = TF.mesh.buildRegularMesh(grid, { step: 1, heightScale: state.verticalScale });
      const s = addMeshAndStats(meshObj, grid, { analysis, id: 'TERR-01-regular' }); meshesBuilt.push(meshObj);
      stats.vertices = s.vertices; stats.triangles = s.triangles; stats.build_ms = meshObj.metadata.build_ms;
      stats.resolution = { factor: state.resolutionFactor, width: grid.width, height: grid.height, cell_size_m: grid.cell_size_m };
      stats.z_range = [meshObj.metadata.bounds.min[2], meshObj.metadata.bounds.max[2]];
      stats.slope_mean_deg = sa.stats.mean_slope_deg;
      if (state.showContours) { const con = buildContours(grid, state.verticalScale); stats.contour_segments = con.segments.length; stats.contour_summary = con.summary; }
    } else if (state.course === 'TERR-02') {
      const def = T26.landforms.find(d => d.id === state.landformId) || T26.landforms[0];
      const lgrid = TF.landforms.generateLandform(def);
      const meshObj = TF.mesh.buildRegularMesh(lgrid, { step: 1, heightScale: state.verticalScale });
      const s = addMeshAndStats(meshObj, lgrid, { id: 'TERR-02-' + def.id }); meshesBuilt.push(meshObj);
      const v = TF.landforms.validateLandform(lgrid);
      stats.vertices = s.vertices; stats.triangles = s.triangles; stats.build_ms = meshObj.metadata.build_ms;
      stats.landform = { id: def.id, zh: def.zh, en: def.en, metrics: v.metrics, feature_validation: v, section: def.section, mechanism: def.mechanism };
      grid = lgrid;
    } else { // TERR-03
      if (state.terrainMeshMode === 'regular') {
        const meshObj = TF.mesh.buildRegularMesh(cleanGrid, { step: 1, heightScale: 1 });
        const s = addMeshAndStats(meshObj, cleanGrid, { id: 'TERR-03-regular' }); meshesBuilt.push(meshObj);
        stats.vertices = s.vertices; stats.triangles = s.triangles; stats.build_ms = meshObj.metadata.build_ms; stats.kind = 'regular';
      } else if (state.terrainMeshMode === 'tin') {
        if (!tinCache) tinCache = TF.mesh.buildTINMesh(cleanGrid, { sampleStep: 1 });
        const s = addMeshAndStats(tinCache, cleanGrid, { id: 'TERR-03-tin' }); meshesBuilt.push(tinCache);
        stats.vertices = s.vertices; stats.triangles = s.triangles; stats.build_ms = tinCache.metadata.build_ms; stats.kind = 'tin';
      } else if (state.terrainMeshMode === 'lod') {
        const lv = Number(state.lodLevel);
        if (!lodCache[lv]) lodCache[lv] = TF.mesh.buildLODMesh(cleanGrid, lv);
        const m = lodCache[lv]; const s = addMeshAndStats(m, cleanGrid, { id: 'TERR-03-lod' + lv }); meshesBuilt.push(m);
        stats.vertices = s.vertices; stats.triangles = s.triangles; stats.build_ms = m.metadata.build_ms; stats.kind = 'lod'; stats.lod_level = lv; stats.lod_step = m.metadata.step;
      } else if (state.terrainMeshMode === 'tiles') {
        if (!tilesCache) { tilesCache = TF.mesh.buildTiles(cleanGrid, { tilesX: 2, tilesY: 2, step: 1 }); seamCache = TF.mesh.tileSeamReport(tilesCache); }
        const tints = [1, 0.88, 1.08, 0.95];
        tilesCache.tiles.forEach((tile, ti) => {
          const tint = new Array(tile.positions.length / 3).fill(tints[ti] || 1);
          const s = addMeshAndStats(tile, cleanGrid, { id: tile.tile_id, tint }); meshesBuilt.push(tile);
          stats.vertices += s.vertices; stats.triangles += s.triangles;
        });
        stats.build_ms = tilesCache.build_ms; stats.kind = 'tiles'; stats.tile_count = tilesCache.tiles.length; stats.seam = seamCache;
      }
    }
    currentStats = { stats, grid, analysis, meshesBuilt };
    lastInfo = null;
    renderInfo(); fitCamera();
  }

  // ---- 相机与交互 ----
  let camAz = -0.85, camEl = 0.62, camRadius = 1550;
  const camTarget = new THREE.Vector3(extent / 2, extent / 2, 120);
  function updateCamera() {
    camTarget.set(extent / 2, extent / 2, 120);
    const ce = Math.cos(camEl), se = Math.sin(camEl);
    camera.position.set(camTarget.x + camRadius * ce * Math.cos(camAz), camTarget.y + camRadius * ce * Math.sin(camAz), camTarget.z + camRadius * se);
    camera.lookAt(camTarget); camera.updateProjectionMatrix();
  }
  function fitCamera() {
    const zr = currentStats && currentStats.stats && currentStats.stats.z_range;
    if (zr) camTarget.z = (zr[0] + zr[1]) / 2;
    updateCamera();
  }
  function setView(view) {
    state.view = view;
    if (view === 'top') { camAz = -Math.PI / 2; camEl = 1.48; camRadius = 1450; }
    else if (view === 'front') { camAz = -Math.PI / 2; camEl = 0.12; camRadius = 1500; }
    else if (view === 'side') { camAz = 0; camEl = 0.12; camRadius = 1500; }
    else { camAz = -0.85; camEl = 0.62; camRadius = 1550; }
    document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    updateCamera(); render();
  }
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, az: camAz, el: camEl }; });
  window.addEventListener('pointerup', () => { drag = null; });
  window.addEventListener('pointermove', e => {
    if (!drag) return;
    camAz = drag.az - (e.clientX - drag.x) * 0.008; camEl = Math.max(0.08, Math.min(1.5, drag.el + (e.clientY - drag.y) * 0.006)); updateCamera(); render();
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); camRadius = Math.max(450, Math.min(6000, camRadius * (1 + e.deltaY * 0.001))); updateCamera(); render(); }, { passive: false });

  function render() { renderer.render(scene, camera); }
  function renderInfo() {
    const s = currentStats.stats || {};
    const lines = [];
    lines.push(`课程: ${state.course} | 显示: ${state.displayMode} | 线框叠加: ${state.wireOverlay ? '开' : '关'}`);
    if (state.course === 'TERR-01') {
      lines.push(`分辨率: ${s.resolution ? s.resolution.width + '×' + s.resolution.height + ' / ' + s.resolution.cell_size_m + ' m' : '-'} | Z 夸张: ${state.verticalScale.toFixed(1)}×`);
      lines.push(`网格: 顶点 ${s.vertices} / 三角形 ${s.triangles} | 构建 ${Number(s.build_ms || 0).toFixed(2)} ms`);
      if (s.z_range) lines.push(`显示高程范围: ${s.z_range[0].toFixed(1)} – ${s.z_range[1].toFixed(1)} m（含夸张）| 平均坡度 ${Number(s.slope_mean_deg || 0).toFixed(1)}°`);
      if (state.showContours) lines.push(`等高线(50 m): ${s.contour_segments || 0} 段`);
    } else if (state.course === 'TERR-02') {
      const lf = s.landform;
      if (lf) {
        lines.push(`地貌: ${lf.zh}（${lf.en}）| 形态检查: ${lf.feature_validation.ok ? 'PASS' : 'FAIL'} — ${lf.feature_validation.feature_label}`);
        const m = lf.metrics;
        lines.push(`高差 ${m.relief_m.toFixed(0)} m | 平均坡度 ${m.mean_slope_deg.toFixed(1)}° | 陡坡 ${(m.steep_fraction * 100).toFixed(0)}% | 平坦 ${(m.flat_fraction * 100).toFixed(0)}%`);
        lines.push(`峰数 ${m.peak_count} | 基面平坦 ${(m.base_flat_fraction * 100).toFixed(0)}% | 边缘-中心 ${m.edge_mean_minus_center_m.toFixed(0)} m`);
        lines.push(`剖面: ${lf.section}`);
      }
      lines.push(`网格: 顶点 ${s.vertices} / 三角形 ${s.triangles} | 构建 ${Number(s.build_ms || 0).toFixed(2)} ms`);
    } else {
      lines.push(`网格类型: ${state.terrainMeshMode}${state.terrainMeshMode === 'lod' ? ' · LOD' + state.lodLevel : ''} | 顶点 ${s.vertices} / 三角形 ${s.triangles} | 构建 ${Number(s.build_ms || 0).toFixed(2)} ms`);
      if (state.terrainMeshMode === 'tiles' && s.seam) lines.push(`分块: ${s.tile_count} 块 | 接缝 ${s.seam.seam_count} 条 | 最大位置差 ${s.seam.max_position_diff_m} m | 最大法线差 ${s.seam.max_normal_component_diff}`);
      if (state.terrainMeshMode === 'tin') lines.push('Delaunay TIN（Bowyer-Watson）：1089 顶点 / 2048 三角形');
    }
    lines.push(`真实性: GEOMETRY_VALIDATED（教学合成数据，非真实 DEM/GIS）`);
    infoEl.textContent = lines.join('\n');
  }

  function syncUI() {
    document.getElementById('course-select').value = state.course;
    document.getElementById('landform-select').value = state.landformId;
    document.getElementById('resolution-select').value = String(state.resolutionFactor);
    document.getElementById('mesh-mode-select').value = state.terrainMeshMode;
    document.getElementById('lod-select').value = String(state.lodLevel);
    document.getElementById('exag-range').value = String(state.verticalScale);
    document.getElementById('exag-val').textContent = Number(state.verticalScale).toFixed(1) + '×';
    document.getElementById('contour-toggle').checked = !!state.showContours;
    document.getElementById('wire-overlay').checked = !!state.wireOverlay;
    document.querySelectorAll('[data-display]').forEach(b => b.classList.toggle('active', b.dataset.display === state.displayMode));
    document.getElementById('resolution-row').classList.toggle('hidden', state.course !== 'TERR-01');
    document.getElementById('exag-row').classList.toggle('hidden', state.course === 'TERR-03');
    document.getElementById('landform-row').classList.toggle('hidden', state.course !== 'TERR-02');
    document.getElementById('meshmode-row').classList.toggle('hidden', state.course !== 'TERR-03');
    document.getElementById('lod-row').classList.toggle('hidden', !(state.course === 'TERR-03' && state.terrainMeshMode === 'lod'));
    document.getElementById('display-modes').querySelectorAll('[data-display=slope],[data-display=aspect]').forEach(b => b.style.display = (state.course === 'TERR-01') ? '' : 'none');
  }
  const LAND = {};
  (T26.landforms || []).forEach(d => { LAND[d.id] = d; });

  const api = {
    ready: false,
    setCourse(course) { if (!['TERR-01', 'TERR-02', 'TERR-03'].includes(course)) throw new Error('unknown course'); state.course = course; if (course !== 'TERR-01' && (state.displayMode === 'slope' || state.displayMode === 'aspect')) state.displayMode = 'elevation'; syncUI(); rebuild(); render(); return api.getInfo(); },
    setLandform(id) { if (!LAND[id]) throw new Error('unknown landform: ' + id); state.landformId = id; state.course = 'TERR-02'; syncUI(); rebuild(); render(); return api.getInfo(); },
    setResolution(factor) { factor = Number(factor); if (![1, 2, 4, 8].includes(factor)) throw new Error('resolution factor must be 1/2/4/8'); state.resolutionFactor = factor; syncUI(); rebuild(); render(); return api.getInfo(); },
    setVerticalScale(scale) { scale = Number(scale); if (!(scale >= 1 && scale <= 3)) throw new Error('vertical scale must be in [1,3]'); state.verticalScale = scale; syncUI(); rebuild(); render(); return api.getInfo(); },
    setDisplayMode(mode) { if (!['elevation', 'wireframe', 'normals', 'slope', 'aspect'].includes(mode)) throw new Error('unknown display mode'); if ((mode === 'slope' || mode === 'aspect') && state.course !== 'TERR-01') throw new Error('slope/aspect display requires TERR-01'); state.displayMode = mode; syncUI(); rebuild(); render(); return api.getInfo(); },
    setWireframe(enabled) { state.wireOverlay = !!enabled; syncUI(); rebuild(); render(); return api.getInfo(); },
    setContours(enabled) { state.showContours = !!enabled; if (state.course !== 'TERR-01') state.course = 'TERR-01'; syncUI(); rebuild(); render(); return api.getInfo(); },
    setTerrainMeshMode(mode) { if (!['regular', 'tin', 'lod', 'tiles'].includes(mode)) throw new Error('unknown terrain mesh mode'); state.course = 'TERR-03'; state.terrainMeshMode = mode; syncUI(); rebuild(); render(); return api.getInfo(); },
    setLodLevel(level) { level = Number(level); if (![0, 1, 2].includes(level)) throw new Error('lod level must be 0/1/2'); state.course = 'TERR-03'; state.terrainMeshMode = 'lod'; state.lodLevel = level; syncUI(); rebuild(); render(); return api.getInfo(); },
    setView,
    getInfo() {
      const s = currentStats.stats || {};
      return {
        course: state.course, display_mode: state.displayMode, vertical_scale: state.verticalScale, resolution_factor: state.resolutionFactor,
        landform_id: state.landformId, terrain_mesh_mode: state.terrainMeshMode, lod_level: state.lodLevel,
        wire_overlay: state.wireOverlay, show_contours: state.showContours,
        vertices: s.vertices || 0, triangles: s.triangles || 0, build_ms: s.build_ms || 0,
        resolution: s.resolution || null, z_range: s.z_range || null, slope_mean_deg: s.slope_mean_deg || null,
        contour_segments: s.contour_segments || 0, contour_summary: s.contour_summary || null,
        landform: s.landform || null, kind: s.kind || null, tile_count: s.tile_count || null, seam: s.seam || null,
        mesh_count: currentMeshes.length, truthfulness_level: 'GEOMETRY_VALIDATED', teaching_assumption: true,
        data_provenance: 'synthetic_teaching_sample'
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
        const i = (y * w + x) * 4; const diff = Math.abs(px[i] - 11) + Math.abs(px[i + 1] - 18) + Math.abs(px[i + 2] - 32);
        total++; if (diff > 20) nonBg++;
      }
      return { nonBackgroundRatio: nonBg / Math.max(1, total), glError: gl.getError(), width: w, height: h, meshCount: currentMeshes.length, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls, course: state.course };
    }
  };

  function bindUI() {
    const lfSel = document.getElementById('landform-select');
    (T26.landforms || []).forEach(d => { const o = document.createElement('option'); o.value = d.id; o.textContent = d.zh + '（' + d.en + '）'; lfSel.appendChild(o); });
    const resSel = document.getElementById('resolution-select');
    (T26.teaching.resolution_levels || []).forEach(r => { const o = document.createElement('option'); o.value = String(r.factor); o.textContent = r.label; resSel.appendChild(o); });
    document.getElementById('course-select').addEventListener('change', e => api.setCourse(e.target.value));
    lfSel.addEventListener('change', e => api.setLandform(e.target.value));
    resSel.addEventListener('change', e => api.setResolution(e.target.value));
    document.getElementById('exag-range').addEventListener('input', e => api.setVerticalScale(e.target.value));
    document.getElementById('mesh-mode-select').addEventListener('change', e => api.setTerrainMeshMode(e.target.value));
    document.getElementById('lod-select').addEventListener('change', e => api.setLodLevel(e.target.value));
    document.querySelectorAll('[data-display]').forEach(b => b.addEventListener('click', () => api.setDisplayMode(b.dataset.display)));
    document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => api.setView(b.dataset.view)));
    document.getElementById('contour-toggle').addEventListener('change', e => api.setContours(e.target.checked));
    document.getElementById('wire-overlay').addEventListener('change', e => api.setWireframe(e.target.checked));
    window.addEventListener('resize', () => { renderer.setSize(window.innerWidth, window.innerHeight, false); camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); render(); });
  }

  window.TERRAIN26 = api;
  try {
    bindUI(); syncUI(); rebuild(); renderInfo(); render();
    window.__ready = true; api.ready = true;
    if (loadingEl) loadingEl.classList.add('hidden');
  } catch (e) {
    window.__initError = String(e && e.stack || e);
    if (loadingEl) loadingEl.textContent = '加载失败: ' + String(e);
    throw e;
  }
})();