/* Stage 27 统一 Three.js 场景（TERR-04 / TERR-05 / TERR-06 / TASK-A DEM / TASK-B 网格进阶）。
 * 与 Node 测试/资产导出共享同一套 src/core 模块；仅使用本地 three.min.js 与 Stage 26 只读模块。
 * 真实性：GEOMETRY_VALIDATED（合成教学几何与材质参数；真实 DEM 仅验证采样/显示管线，不代表测绘精度）。
 */
(function () {
  'use strict';
  if (!window.THREE) throw new Error('THREE 未加载');
  const TF = window.TF26;
  const P27 = window.TERRAIN_PARAMS27;
  const CC = window.TF27.canyonCliff;
  const WS = window.TF27.water;
  const SM = window.TF27.surface;
  const DEM = window.TF27.dem;
  const ADV = window.TF27.meshAdvanced;
  const bgColor = 0x0b1220;
  const canvas = document.getElementById('scene-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(window.innerWidth, window.innerHeight, false); renderer.setClearColor(bgColor, 1);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bgColor);
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 50000); camera.up.set(0, 0, 1);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x30435a, 0.95));
  const dir1 = new THREE.DirectionalLight(0xffffff, 1.15); dir1.position.set(1.4, -1.2, 2.2); scene.add(dir1);
  const dir2 = new THREE.DirectionalLight(0x8fc7ff, 0.45); dir2.position.set(-1.5, 1.3, 0.6); scene.add(dir2);
  const root = new THREE.Group(); scene.add(root);

  const FEATURES = {
    'TERR-04': ['v_canyon', 'u_canyon', 'box_canyon', 'vertical_cliff', 'steep_slope', 'talus_apron'],
    'TERR-05': ['river', 'lake', 'coast'],
    'TERR-06': ['combined', 'height_slope', 'triplanar'],
    'DEM': ['mount_rainier'],
    'ADV': ['improved_normal', 'breakline_tin', 'subdivide_steep', 'cliff_wall']
  };
  const FEATURE_LABELS = {
    v_canyon: 'V 形峡谷', u_canyon: 'U 形峡谷', box_canyon: '箱形峡谷',
    vertical_cliff: '近垂直崖壁', steep_slope: '陡坡', talus_apron: '崩积坡/碎石堆',
    river: '河流与河谷', lake: '湖泊与岸线', coast: '海岸与沙滩崖带',
    combined: '联合材质混合（高度+坡度）', height_slope: '高度/坡度混合', triplanar: '三平面投影权重',
    mount_rainier: 'Mount Rainier · Copernicus GLO-90 采样 17×17',
    improved_normal: '陡峰法线连续性改善（karst）', breakline_tin: '断裂线约束 TIN（box canyon）',
    subdivide_steep: '陡坡局部细分（talus apron）', cliff_wall: '悬崖垂直面衔接（vertical cliff）'
  };
  const state = { course: 'TERR-04', feature: 'v_canyon', displayMode: 'elevation', view: 'iso' };
  const loadingEl = document.getElementById('loading');
  const infoEl = document.getElementById('info');

  const rawGrid = TF.teachingData.generateTeachingGrid();
  const cleanGrid = TF.grid.cleanGrid(rawGrid).grid;
  const talusScriptGrid = CC.generateCliff('talus_apron');
  const verticalCliffGrid = CC.generateCliff('vertical_cliff');
  const boxCanyonGrid = CC.generateCanyon('box_canyon');
  const karstGrid = TF.landforms.generateLandform(window.TERRAIN_PARAMS26.landforms.find(d => d.id === 'karst_peak_forest'));
  const demDataset = window.TF27_REAL_DEM;
  const demValidation = DEM.validateDemDataset(demDataset);
  const demBuilt = DEM.buildDemMesh(demDataset);

  let currentMeshes = [];
  let lastStats = {};
  let backdrop = null;

  function elevColor(t) {
    const stops = [[0, [84, 130, 94]], [0.35, [150, 165, 100]], [0.6, [180, 150, 105]], [0.8, [160, 130, 110]], [1, [236, 236, 236]]];
    t = Math.max(0, Math.min(1, t));
    for (let i = 0; i < stops.length - 1; i++) {
      const [t0, c0] = stops[i], [t1, c1] = stops[i + 1];
      if (t <= t1) { const k = (t - t0) / (t1 - t0); return [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k].map(v => v / 255); }
    }
    return [236 / 255, 236 / 255, 236 / 255];
  }
  function hexRGB(hex) { const n = parseInt(hex.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }

  function clearRoot() {
    for (const obj of root.children.slice()) {
      root.remove(obj);
      obj.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (Array.isArray(o.material)) o.material.forEach(m => m.dispose()); else o.material.dispose(); } });
    }
    currentMeshes = [];
  }

  function basicMeshGeometry(meshObj, colors) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(meshObj.positions), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(meshObj.normals), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(meshObj.uvs), 2));
    if (colors) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(meshObj.indices), 1));
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    return geo;
  }

  function colorsFromGrid(meshObj, mode, opts) {
    const o = opts || {};
    const V = meshObj.positions.length / 3, colors = new Float32Array(V * 3);
    const minZ = meshObj.metadata.bounds.min[2], maxZ = meshObj.metadata.bounds.max[2];
    const samples = o.materialSamples || null;
    for (let k = 0; k < V; k++) {
      const z = meshObj.positions[k * 3 + 2];
      let rgb;
      if (mode === 'slope') {
        const t = Math.max(0, Math.min(1, (z - minZ) / ((maxZ - minZ) || 1)));
        rgb = elevColor(t).map(v => v * 0.78);
        // 陡坡偏红：用相邻顶点高差近似强调（仅显示）
        const x = meshObj.positions[k * 3], y = meshObj.positions[k * 3 + 1];
        const gdx = o.grid.dx_m || o.grid.cell_size_m || 1, gdy = o.grid.dy_m || o.grid.cell_size_m || 1;
        const gz = o.grid ? (TF.grid.elevationAt(o.grid, Math.min(o.grid.width - 1, Math.max(0, x / gdx)), Math.min(o.grid.height - 1, Math.max(0, y / gdy))) || z) : z;
        rgb[0] = Math.min(1, rgb[0] + 0.25);
      } else if (samples && samples[k]) {
        const w = samples[k].weights;
        rgb = [0, 0, 0];
        for (const name of Object.keys(w)) {
          const m = P27.material.materials[name]; const c = hexRGB(m.base_color);
          rgb[0] += c[0] * w[name]; rgb[1] += c[1] * w[name]; rgb[2] += c[2] * w[name];
        }
      } else if (mode === 'triplanar') {
        const p = [meshObj.positions[k * 3], meshObj.positions[k * 3 + 1], meshObj.positions[k * 3 + 2]];
        const n = [meshObj.normals[k * 3], meshObj.normals[k * 3 + 1], meshObj.normals[k * 3 + 2]];
        const tri = SM.triplanarSample(p, n, 8);
        rgb = [tri.weights.x * 0.85 + 0.1, tri.weights.y * 0.85 + 0.1, tri.weights.z * 0.85 + 0.1];
      } else {
        rgb = elevColor((z - minZ) / ((maxZ - minZ) || 1));
      }
      colors[k * 3] = rgb[0]; colors[k * 3 + 1] = rgb[1]; colors[k * 3 + 2] = rgb[2];
    }
    return colors;
  }

  function addMesh(meshObj, opts) {
    const o = opts || {};
    const display = state.displayMode;
    const isNormals = display === 'normals';
    const isWire = display === 'wireframe';
    const mat = o.material ? o.material
      : isNormals ? new THREE.MeshNormalMaterial({ side: THREE.DoubleSide, flatShading: false })
        : new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.86, metalness: 0.04, wireframe: isWire });
    const colors = (!isNormals && !o.material) ? colorsFromGrid(meshObj, display, o) : null;
    const mesh = new THREE.Mesh(basicMeshGeometry(meshObj, colors), mat);
    mesh.userData = { id: o.id || meshObj.kind, triangles: meshObj.indices.length / 3, vertices: meshObj.positions.length / 3 };
    root.add(mesh); currentMeshes.push(mesh);
    return { vertices: meshObj.positions.length / 3, triangles: meshObj.indices.length / 3 };
  }

  function zRangeOf(meshes) {
    let min = Infinity, max = -Infinity;
    for (const m of meshes) for (let k = 2; k < m.positions.length; k += 3) { if (m.positions[k] < min) min = m.positions[k]; if (m.positions[k] > max) max = m.positions[k]; }
    return Number.isFinite(min) ? [Math.round(min * 1000) / 1000, Math.round(max * 1000) / 1000] : null;
  }

  function terrainMeshFromGrid(grid, heightScale, step) {
    return TF.mesh.buildRegularMesh(grid, { step: step || 1, heightScale: heightScale || 1 });
  }

  let extentX = 2400, extentY = 2000, zCenter = 0;
  function rebuild() {
    clearRoot();
    backdrop = null;
    const course = state.course, feat = state.feature;
    const stats = { vertices: 0, triangles: 0, mesh_count: 0, build_ms: 0, z_range: null, validation: null, notes: [], kind: null, material_counts: null, water_material: null, dem: null, advanced: null };
    const add = (meshObj, opts) => { const s = addMesh(meshObj, opts); stats.vertices += s.vertices; stats.triangles += s.triangles; stats.build_ms += (meshObj.metadata && Number(meshObj.metadata.build_ms)) || 0; return s; };

    if (course === 'TERR-04') {
      const isCanyon = feat.endsWith('_canyon');
      const grid = isCanyon ? CC.generateCanyon(feat) : CC.generateCliff(feat);
      const mesh = terrainMeshFromGrid(grid, 1, 1);
      add(mesh, { grid, id: feat });
      const val = isCanyon ? CC.validateCanyon(grid) : CC.validateCliff(grid);
      stats.validation = { ok: val.ok, errors: val.errors || [], summary: val.metrics || val.statistics || null };
      stats.kind = isCanyon ? 'canyon_heightfield' : 'cliff_heightfield';
      stats.notes.push(isCanyon ? '参数化峡谷横断面沿 Y 方向延伸为高度场' : '高度场表达悬崖/陡坡；近垂直面需要独立崖面网格或局部细分');
      stats.z_range = zRangeOf([mesh]); extentX = (grid.width - 1) * grid.cell_size_m; extentY = (grid.height - 1) * grid.cell_size_m; zCenter = (stats.z_range[0] + stats.z_range[1]) / 2;
    } else if (course === 'TERR-05') {
      const sceneObj = feat === 'river' ? WS.generateRiverScene() : feat === 'lake' ? WS.generateLakeScene() : WS.generateCoastScene();
      const grid = sceneObj.grid;
      const mesh = terrainMeshFromGrid(grid, 1, 1);
      add(mesh, { grid, id: 'TERR-05-terrain-' + feat });
      const val = feat === 'river' ? WS.validateRiverScene(sceneObj) : feat === 'lake' ? WS.validateLakeScene(sceneObj) : WS.validateCoastScene(sceneObj);
      const wm = sceneObj.water_mesh;
      const matKey = feat;
      const preset = WS.waterMaterialPreset(matKey);
      const wmat = new THREE.MeshStandardMaterial({ color: new THREE.Color(preset.color || preset.base_color || '#2f7fb8'), transparent: true, opacity: preset.opacity != null ? preset.opacity : 0.72, roughness: preset.roughness != null ? preset.roughness : 0.18, metalness: 0.05, side: THREE.DoubleSide });
      add(wm, { material: wmat, id: 'TERR-05-water-' + feat });
      const needsSeabed = false;
      if (feat === 'coast') {
        // 显示水面时优先看到海岸地形：水面抬高 2 m 仅用于避免与地形共面闪烁（显示用途）
        currentMeshes[currentMeshes.length - 1].position.z += 2;
      }
      stats.validation = { ok: val.ok, errors: val.errors || [], summary: val.metrics || val.stats || null };
      stats.kind = 'water_' + feat;
      stats.water_material = { preset_key: matKey, color: preset.color || preset.base_color || null, opacity: preset.opacity || null, roughness: preset.roughness, transparency: preset.transparency != null ? preset.transparency : null, note: '教学形态表达；非真实水文/水力计算' };
      stats.notes.push('河流/湖泊/海岸为参数化教学形态，不代表真实水文流量、汇流或海岸动力过程');
      stats.z_range = zRangeOf([mesh, wm]); extentX = (grid.width - 1) * grid.cell_size_m; extentY = (grid.height - 1) * grid.cell_size_m; zCenter = (stats.z_range[0] + stats.z_range[1]) / 2;
    } else if (course === 'TERR-06') {
      const grid = talusScriptGrid;
      const mesh = terrainMeshFromGrid(grid, 1, 1);
      const mode = feat === 'triplanar' ? 'combined' : feat;
      const cls = SM.classifySurface(grid, mode);
      add(mesh, { grid, materialSamples: feat === 'triplanar' ? null : cls.samples, id: 'TERR-06-' + feat });
      stats.validation = { ok: true, errors: [], summary: { material_library: SM.validateMaterialLibrary().ok, counts: cls.counts } };
      stats.kind = 'surface_material';
      stats.material_counts = cls.counts;
      stats.notes.push('材质权重按高程/坡度/朝向/联合规则计算；仅参数与权重验证，不代表真实地表覆盖调查');
      stats.z_range = zRangeOf([mesh]); extentX = (grid.width - 1) * grid.cell_size_m; extentY = (grid.height - 1) * grid.cell_size_m; zCenter = (stats.z_range[0] + stats.z_range[1]) / 2;
    } else if (course === 'DEM') {
      const mesh = demBuilt.mesh;
      stats.validation = { ok: demValidation.ok && demBuilt.mesh_validation.ok, errors: demValidation.errors.concat(demBuilt.mesh_validation.errors || []), summary: { stats: demBuilt.stats } };
      stats.kind = 'real_dem_sampled_dsm';
      stats.dem = { source: demDataset.source, region: demDataset.region, retrieved_at: demDataset.retrieved_at, checksum_prefix: demDataset.checksum.slice(0, 16), validation_scope: demDataset.validation_scope, stats: demBuilt.stats, dx_m: demBuilt.grid.dx_m, dy_m: demBuilt.grid.dy_m, extent_x_m: demBuilt.grid.extent_x_m, extent_y_m: demBuilt.grid.extent_y_m, aspect_ratio_y_over_x: demBuilt.grid.georef.aspect_ratio_y_over_x, spacing_mode: demBuilt.grid.spacing_mode, non_uniform_grid: true, display_vertical_scale: 0.35, geometry_vertical_scale_unmodified: true, horizontal_scale_modified: false, geometry_report: demBuilt.geometry_report, display_note: '显示层仅将 Z 相对 minZ 平移后乘以 0.35× 显示缩放；X/Y 保持真实局部米制范围，资产与几何尺寸不含该显示缩放' };
      stats.notes.push('真实 DEM 采样数据（Copernicus DEM GLO-90 / Open-Meteo Elevation API）仅验证读取/坐标/可视化管线，不证明测绘精度');
      stats.notes.push('DEM-XY-01：X/Y 使用非等距局部米制 grid（x=i*dx, y=j*dy）；dx=' + demBuilt.grid.dx_m + ' m, dy=' + demBuilt.grid.dy_m + ' m；不再使用单一平均格距');
      // 显示时按数据实际局部米制坐标；DEM 高程为绝对高程（约 2882–4399m），这里减去 minZ 以避免相机/深度精度问题（仅显示平移+垂直显示缩放，统计/资产仍用原始值）
      const minZ = Math.min.apply(null, demBuilt.grid.data);
      const displayMesh = { positions: mesh.positions.slice(), normals: mesh.normals.slice(), uvs: mesh.uvs.slice(), indices: mesh.indices, metadata: mesh.metadata };
      for (let k = 2; k < displayMesh.positions.length; k += 3) displayMesh.positions[k] = (displayMesh.positions[k] - minZ) * 0.35;
      add(displayMesh, { grid: demBuilt.grid, id: 'TASK-A-real-dem-display' });
      stats.z_range = zRangeOf([displayMesh]); extentX = demBuilt.grid.extent_x_m; extentY = demBuilt.grid.extent_y_m; zCenter = (stats.z_range[0] + stats.z_range[1]) / 2;
    } else if (course === 'ADV') {
      if (feat === 'improved_normal') {
        const mesh = ADV.buildImprovedNormalMesh(karstGrid, { step: 1 });
        const report = ADV.normalContinuityReport(mesh);
        add(mesh, { grid: karstGrid, id: 'ADV-improved-normal' });
        stats.kind = 'advanced_improved_normal'; stats.advanced = { report, metadata: mesh.metadata, method: 'area-weighted vertex normals' };
        stats.validation = { ok: mesh && mesh.indices.length > 0, errors: [], summary: report };
        stats.z_range = zRangeOf([mesh]); extentX = (karstGrid.width - 1) * karstGrid.cell_size_m; extentY = (karstGrid.height - 1) * karstGrid.cell_size_m; zCenter = (stats.z_range[0] + stats.z_range[1]) / 2;
        stats.notes.push('法线连续性改善仅改变顶点法线计算方式，不修改三角拓扑；陡峰 3 个解析法线失配记录保留于 Stage 26');
      } else if (feat === 'breakline_tin') {
        const ext = (boxCanyonGrid.width - 1) * boxCanyonGrid.cell_size_m;
        const yLine = ((boxCanyonGrid.height - 1) * boxCanyonGrid.cell_size_m) * 0.45;
        const out = ADV.buildBreaklineTIN(boxCanyonGrid, [[[0, yLine], [ext, yLine]]], { sampleStep: 2, max_flip_iterations: 120 });
        add(out, { grid: boxCanyonGrid, id: 'ADV-breakline-tin' });
        stats.kind = 'advanced_breakline_tin'; stats.advanced = { breakline_report: out.breakline_report, metadata: out.metadata };
        stats.validation = { ok: out.breakline_report && out.breakline_report.ok !== false, errors: (out.breakline_report && out.breakline_report.errors) || [], summary: out.breakline_report };
        stats.z_range = zRangeOf([out]); extentX = ext; extentY = (boxCanyonGrid.height - 1) * boxCanyonGrid.cell_size_m; zCenter = (stats.z_range[0] + stats.z_range[1]) / 2;
        stats.notes.push('断裂线约束 TIN：特征线采样加密 + 约束边翻转恢复；边界共线点可能无法恢复是已知限制');
      } else if (feat === 'subdivide_steep') {
        const out = ADV.subdivideSteepMesh(talusScriptGrid, { max_level: 1 });
        const tj = ADV.tjunctionReport(out);
        add(out, { grid: talusScriptGrid, id: 'ADV-subdivide-steep' });
        stats.kind = 'advanced_subdivide_steep'; stats.advanced = { metadata: out.metadata, tjunction_report: tj };
        stats.validation = { ok: ADV.validateGeneralMesh(out).ok, errors: ADV.validateGeneralMesh(out).errors, summary: { tjunction: tj } };
        stats.z_range = zRangeOf([out]); extentX = (talusScriptGrid.width - 1) * talusScriptGrid.cell_size_m; extentY = (talusScriptGrid.height - 1) * talusScriptGrid.cell_size_m; zCenter = (stats.z_range[0] + stats.z_range[1]) / 2;
        stats.notes.push('陡坡红绿细分：避免 T-junction；细分级别有限（max_level=1），非四叉树/GPU 地形系统');
      } else {
        const wall = ADV.extractCliffWall(verticalCliffGrid);
        const baseMesh = terrainMeshFromGrid(verticalCliffGrid, 1, 1);
        add(baseMesh, { grid: verticalCliffGrid, id: 'ADV-cliff-base' });
        const wm = wall.mesh;
        add(wm, { grid: verticalCliffGrid, id: 'ADV-cliff-wall' });
        const conn = ADV.cliffConnectionReport(verticalCliffGrid, wall);
        stats.kind = 'advanced_cliff_wall'; stats.advanced = { connection: conn, segments: wall.segments ? wall.segments.length : undefined, metadata: wm.metadata };
        stats.validation = { ok: ADV.validateGeneralMesh(wm).ok && conn.ok, errors: (conn.errors || []), summary: conn };
        stats.z_range = zRangeOf([baseMesh, wm]); extentX = (verticalCliffGrid.width - 1) * verticalCliffGrid.cell_size_m; extentY = (verticalCliffGrid.height - 1) * verticalCliffGrid.cell_size_m; zCenter = (stats.z_range[0] + stats.z_range[1]) / 2;
        stats.notes.push('悬崖垂直面作为独立网格与高度场顶/脚衔接；高度场本身仍不能直接表达完全垂直的崖壁');
      }
    }
    stats.mesh_count = currentMeshes.length;
    lastStats = stats;
    renderInfo(); fitCamera();
  }

  // ---- 相机 ----
  let camAz = -0.85, camEl = 0.62, camRadius = 1800;
  const camTarget = new THREE.Vector3(0, 0, 0);
  function updateCamera() {
    camTarget.set(extentX / 2, extentY / 2, zCenter || 0);
    const ce = Math.cos(camEl), se = Math.sin(camEl);
    camera.position.set(camTarget.x + camRadius * ce * Math.cos(camAz), camTarget.y + camRadius * ce * Math.sin(camAz), camTarget.z + camRadius * se);
    camera.lookAt(camTarget); camera.updateProjectionMatrix();
  }
  function fitCamera() { const span = Math.max(extentX, extentY, 1); camTarget.set(extentX / 2, extentY / 2, zCenter || 0); if (!window.__userZoomed) camRadius = span * 1.55; updateCamera(); }
  function setView(view) {
    if (!['iso', 'top', 'front', 'side'].includes(view)) throw new Error('unknown view');
    state.view = view;
    if (view === 'top') { camAz = -Math.PI / 2; camEl = 1.48; }
    else if (view === 'front') { camAz = -Math.PI / 2; camEl = 0.12; }
    else if (view === 'side') { camAz = 0; camEl = 0.12; }
    else { camAz = -0.85; camEl = 0.62; }
    document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    updateCamera(); render();
  }
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, az: camAz, el: camEl }; });
  window.addEventListener('pointerup', () => { drag = null; });
  window.addEventListener('pointermove', e => { if (!drag) return; camAz = drag.az - (e.clientX - drag.x) * 0.008; camEl = Math.max(0.08, Math.min(1.5, drag.el + (e.clientY - drag.y) * 0.006)); updateCamera(); render(); });
  canvas.addEventListener('wheel', e => { e.preventDefault(); window.__userZoomed = true; camRadius = Math.max(200, Math.min(60000, camRadius * (1 + e.deltaY * 0.001))); updateCamera(); render(); }, { passive: false });

  function render() { renderer.render(scene, camera); }
  function renderInfo() {
    const s = lastStats;
    const lines = [];
    lines.push(`课程: ${state.course} | 案例: ${FEATURE_LABELS[state.feature] || state.feature} | 显示: ${state.displayMode}`);
    lines.push(`网格: 顶点 ${s.vertices || 0} / 三角形 ${s.triangles || 0} | 构建 ${Number(s.build_ms || 0).toFixed(2)} ms`);
    if (s.z_range) lines.push(`显示高程范围: ${s.z_range[0].toFixed(1)} – ${s.z_range[1].toFixed(1)} m`);
    if (s.validation) lines.push(`校验: ${s.validation.ok ? 'PASS' : 'FAIL'}${s.validation.errors && s.validation.errors.length ? ' — ' + s.validation.errors.join(',') : ''}`);
    if (s.material_counts) lines.push(`材质主导计数: ${JSON.stringify(s.material_counts)}`);
    if (s.water_material) lines.push(`水体材质: ${s.water_material.preset_key} · 透明 ${s.water_material.opacity}`);
    if (s.dem) { lines.push(`DEM: ${s.dem.source.underlying_dem} | CRS ${s.dem.source.crs} | ${s.dem.source.vertical_datum}`); lines.push(`区域: ${s.dem.region.nx}×${s.dem.region.ny} | 高程 ${s.dem.stats.min_m}–${s.dem.stats.max_m} m | 垂直显示缩放 ${s.dem.display_vertical_scale}×（仅显示，资产/几何不含）`); lines.push(`局部网格: dx ${s.dem.dx_m} m / dy ${s.dem.dy_m} m（非等距 X/Y）| 物理范围 ${s.dem.extent_x_m} × ${s.dem.extent_y_m} m | Y/X ${s.dem.aspect_ratio_y_over_x}`); lines.push(`范围: ${s.dem.validation_scope}`); }
    if (s.advanced) lines.push(`进阶: ${JSON.stringify(s.advanced).slice(0, 220)}…`);
    for (const n of (s.notes || [])) lines.push('注: ' + n);
    lines.push('真实性: GEOMETRY_VALIDATED（教学合成几何/材质；非 PHYSICS/ENGINEERING 验证）');
    infoEl.textContent = lines.join('\n');
  }
  function syncUI() {
    document.getElementById('course-select').value = state.course;
    const sel = document.getElementById('feature-select');
    sel.innerHTML = '';
    FEATURES[state.course].forEach(id => { const o = document.createElement('option'); o.value = id; o.textContent = FEATURE_LABELS[id] || id; sel.appendChild(o); });
    sel.value = state.feature;
    document.querySelectorAll('[data-display]').forEach(b => b.classList.toggle('active', b.dataset.display === state.displayMode));
  }
  const api = {
    ready: false,
    setCourse(course) {
      if (!FEATURES[course]) throw new Error('unknown course: ' + course);
      state.course = course; state.feature = FEATURES[course][0];
      syncUI(); rebuild(); render(); return api.getInfo();
    },
    setFeature(id) {
      if (!FEATURES[state.course].includes(id)) throw new Error('unknown feature for ' + state.course + ': ' + id);
      state.feature = id; syncUI(); rebuild(); render(); return api.getInfo();
    },
    setDisplayMode(mode) {
      if (!['elevation', 'slope', 'wireframe', 'normals'].includes(mode)) throw new Error('unknown display mode: ' + mode);
      state.displayMode = mode; syncUI(); rebuild(); render(); return api.getInfo();
    },
    setView,
    getInfo() {
      return {
        course: state.course, feature: state.feature, display_mode: state.displayMode, view: state.view,
        vertices: lastStats.vertices || 0, triangles: lastStats.triangles || 0, mesh_count: currentMeshes.length,
        build_ms: lastStats.build_ms || 0, z_range: lastStats.z_range || null, kind: lastStats.kind || null,
        validation: lastStats.validation || null, material_counts: lastStats.material_counts || null,
        water_material: lastStats.water_material || null, dem: lastStats.dem || null, advanced: lastStats.advanced || null,
        notes: lastStats.notes || [], truthfulness_level: 'GEOMETRY_VALIDATED', teaching_assumption: state.course !== 'DEM',
        data_provenance: state.course === 'DEM' ? 'real_dem_sampled_dsm_copernicus_glo90_via_open_meteo' : 'synthetic_parametric_teaching'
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
      return { nonBackgroundRatio: nonBg / Math.max(1, total), glError: gl.getError(), width: w, height: h, meshCount: currentMeshes.length, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls, course: state.course, feature: state.feature };
    }
  };

  function bindUI() {
    document.getElementById('course-select').addEventListener('change', e => api.setCourse(e.target.value));
    document.getElementById('feature-select').addEventListener('change', e => api.setFeature(e.target.value));
    document.querySelectorAll('[data-display]').forEach(b => b.addEventListener('click', () => api.setDisplayMode(b.dataset.display)));
    document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
    window.addEventListener('resize', () => { renderer.setSize(window.innerWidth, window.innerHeight, false); camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); render(); });
  }

  window.TERRAIN27 = api;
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