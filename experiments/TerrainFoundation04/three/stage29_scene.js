/* Stage 29 Three.js 同源数据读取/可视化验证。
 * 数据源：data/stage29_visualization_payload.json（Stage27 真实 DEM 只读分析）与 data/compare_square_5x5.json（填洼差异 fixture）。
 * 科学坐标：Three.js 世界 X=x_m、Y=elevation_m（原始科学高程，display scale=1）、Z=y_m（正北方向）；不修改输入数组。
 */
(function () {
  'use strict';
  const statusEl = document.getElementById('status');
  const legendEl = document.getElementById('legend');
  window.__initError = null;
  let renderer, scene, camera, payload, pit, meshObj = null, flowLines = null, pitWire = null;
  let currentDataset = 'real', currentMode = 'elevation';
  const state = { ready: false };
  const COLORS = {
    background: new THREE.Color(0x0b1220),
    elevation: [new THREE.Color(0x1f4e8c), new THREE.Color(0x2d9c6a), new THREE.Color(0xd9c45a), new THREE.Color(0xf3f1e8)],
    slope: [new THREE.Color(0x2b1d5e), new THREE.Color(0x245c9c), new THREE.Color(0x2bb39a), new THREE.Color(0xe8d447), new THREE.Color(0xd63c2f)],
    accumulation: [new THREE.Color(0x14324f), new THREE.Color(0x1e78a8), new THREE.Color(0xf2d14b), new THREE.Color(0xf2f2f2)],
    flow: [new THREE.Color(0x4dd0e1), new THREE.Color(0xffffff), new THREE.Color(0xffd54f), new THREE.Color(0xff7043)],
    fill: [new THREE.Color(0x3b6fb6), new THREE.Color(0xf3d45a), new THREE.Color(0xe64a19), new THREE.Color(0xffffff)]
  };
  const DIRS = { 1: [1, 0], 2: [1, 1], 3: [0, 1], 4: [-1, 1], 5: [-1, 0], 6: [-1, -1], 7: [0, -1], 8: [1, -1] };

  function lerpColor(stops, t) {
    if (!Number.isFinite(t)) return stops[0];
    const x = Math.max(0, Math.min(1, t)) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(x));
    return stops[i].clone().lerp(stops[i + 1], x - i);
  }
  function colorBy(values, mode) {
    const valid = values.filter(v => v != null && Number.isFinite(v));
    let min = valid.length ? Math.min(...valid) : 0, max = valid.length ? Math.max(...valid) : 1;
    if (max === min) max = min + 1;
    const stops = COLORS[mode] || COLORS.elevation;
    return values.map(v => {
      if (v == null || !Number.isFinite(v)) return new THREE.Color(0x303846);
      if (mode === 'accumulation') return lerpColor(stops, Math.log10(1 + Math.max(0, v - min)) / Math.log10(1 + Math.max(1, max - min)));
      return lerpColor(stops, (v - min) / (max - min));
    });
  }

  function buildGeometry(width, height, dx, dy, elevation, colors) {
    const positions = [], colorsArr = [], indices = [];
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
      const k = j * width + i;
      positions.push(i * dx, elevation[k], j * dy);
      const c = colors[k] || new THREE.Color(0x808080);
      colorsArr.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < height - 1; j++) for (let i = 0; i < width - 1; i++) {
      const v00 = j * width + i, v10 = v00 + 1, v01 = v00 + width, v11 = v01 + 1;
      indices.push(v00, v01, v11, v00, v11, v10);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colorsArr, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }

  function disposeCurrent() {
    if (meshObj) { scene.remove(meshObj); meshObj.geometry.dispose(); meshObj.material.dispose(); meshObj = null; }
    if (flowLines) { scene.remove(flowLines); flowLines.geometry.dispose(); flowLines.material.dispose(); flowLines = null; }
    if (pitWire) { scene.remove(pitWire); pitWire.geometry.dispose(); pitWire.material.dispose(); pitWire = null; }
  }

  function buildRealMesh(mode) {
    const g = payload.grid, W = g.width, H = g.height, dx = g.dx_m, dy = g.dy_m;
    const sf = payload.scalar_fields;
    let values, colorMode;
    if (mode === 'slope') { values = sf.slope_deg; colorMode = 'slope'; }
    else if (mode === 'accumulation') { values = sf.contributing_area_m2; colorMode = 'accumulation'; }
    else if (mode === 'flow') { values = sf.d8_direction_code.map(v => v >= 1 && v <= 8 ? v : null); colorMode = 'flow'; }
    else { values = payload.elevation_m; colorMode = 'elevation'; }
    const colors = colorBy(values, colorMode);
    const geo = buildGeometry(W, H, dx, dy, payload.elevation_m, colors);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02, side: THREE.DoubleSide });
    meshObj = new THREE.Mesh(geo, mat);
    meshObj.name = 'Stage29_RealDEM_Scientific';
    scene.add(meshObj);

    if (mode === 'flow') {
      const linePos = [], lineCol = [];
      const palette = [new THREE.Color(0x4dd0e1), new THREE.Color(0xffffff), new THREE.Color(0xffd54f), new THREE.Color(0xff7043)];
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const k = j * W + i, code = sf.d8_direction_code[k];
        if (!(code >= 1 && code <= 8)) continue;
        const d = DIRS[code], ni = i + d[0], nj = j + d[1];
        if (ni < 0 || ni >= W || nj < 0 || nj >= H) continue;
        const kk = nj * W + ni;
        const z0 = payload.elevation_m[k] + 12, z1 = payload.elevation_m[kk] + 12;
        linePos.push(i * dx, z0, j * dy, ni * dx, z1, nj * dy);
        const c = palette[(code - 1) % palette.length];
        lineCol.push(c.r, c.g, c.b, c.r, c.g, c.b);
      }
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3));
      lg.setAttribute('color', new THREE.Float32BufferAttribute(lineCol, 3));
      flowLines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, linewidth: 1 }));
      flowLines.name = 'Stage29_D8_FlowLines';
      scene.add(flowLines);
    }
  }

  function buildPitMesh(mode) {
    const W = pit.width, H = pit.height, dx = pit.dx_m, dy = pit.dy_m;
    const orig = pit.elevation_south_to_north, filled = pit.our_results.priority_flood_filled, depth = pit.our_results.fill_depth;
    const elev = (mode === 'fill-before') ? orig : filled;
    const values = (mode === 'fill-diff') ? depth : elev;
    const colors = colorBy(values, mode === 'fill-diff' ? 'fill' : 'elevation');
    if (mode === 'fill-diff') {
      // emphasize center cell depth
      for (let k = 0; k < colors.length; k++) if (depth[k] > 0) colors[k] = new THREE.Color(0xe64a19);
    }
    const geo = buildGeometry(W, H, dx, dy, elev, colors);
    meshObj = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide }));
    meshObj.name = 'Stage29_FillDemo_' + mode;
    scene.add(meshObj);

    if (mode === 'fill-diff') {
      const pts = [];
      for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
        const v00 = j * W + i, v10 = v00 + 1, v01 = v00 + W, v11 = v01 + 1;
        const p = k => [ (k % W) * dx, orig[k] + 0.02, Math.floor(k / W) * dy ];
        for (const [a, b] of [[v00, v10], [v10, v11], [v11, v01], [v01, v00]]) {
          const pa = p(a), pb = p(b);
          pts.push(pa[0], pa[1], pa[2], pb[0], pb[1], pb[2]);
        }
      }
      // draw original pit wireframe slightly above filled surface for comparison
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      pitWire = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x9db8ff, transparent: true, opacity: 0.85 }));
      pitWire.name = 'Stage29_PitBeforeWireframe';
      scene.add(pitWire);
    }
  }

  function fitCamera(dataset) {
    if (dataset === 'real') {
      const g = payload.grid;
      const zs = payload.elevation_m;
      const cx = ((g.width - 1) * g.dx_m) / 2, cz = ((g.height - 1) * g.dy_m) / 2;
      const cy = (Math.min(...zs) + Math.max(...zs)) / 2;
      const radius = Math.max((g.width - 1) * g.dx_m, (g.height - 1) * g.dy_m) * 0.95;
      camera.position.set(cx + radius * 0.95, cy + radius * 0.72, cz + radius * 1.15);
      camera.lookAt(cx, cy, cz);
      camera.near = 10; camera.far = 40000; camera.updateProjectionMatrix();
    } else {
      camera.position.set(52, 42, 62);
      camera.lookAt(20, 4, 20);
      camera.near = 0.5; camera.far = 500; camera.updateProjectionMatrix();
    }
  }

  function rebuild(dataset, mode) {
    currentDataset = dataset; currentMode = mode;
    disposeCurrent();
    if (dataset === 'real') buildRealMesh(mode); else buildPitMesh(mode);
    fitCamera(dataset);
    renderer.render(scene, camera);
    const desc = dataset === 'real'
      ? `Stage 29 · 真实 DEM（17×17 采样点，Stage27 只读） · 模式 ${mode} · dx=190.332348 m, dy=276.35 m · 科学尺度 1:1`
      : `Stage 29 · 5×5 填洼差异 fixture · 模式 ${mode} · 中心 z: 0→4 m · 填高体积 400 m³`;
    statusEl.textContent = desc;
    legendEl.textContent = dataset === 'real'
      ? '真实 DEM：坡度/流向(D8)/汇流面积；填洼深度=0（该窗口无内部洼地），不伪造差异'
      : '填洼 fixture：before=原始洼地，after=填后，diff=深度着色 + 原始 wireframe';
  }

  function probe() {
    renderer.render(scene, camera);
    const gl = renderer.getContext();
    const w = renderer.domElement.width, h = renderer.domElement.height;
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let nonBg = 0, total = 0;
    const step = 12;
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
      const p = (y * w + x) * 4;
      const r = px[p], g = px[p + 1], b = px[p + 2];
      total++;
      if (r > 28 || g > 36 || b > 50) nonBg++;
    }
    return { ready: state.ready, nonBackgroundRatio: total ? nonBg / total : 0, glError: gl.getError(), dataset: currentDataset, mode: currentMode };
  }

  function getInfo() {
    if (currentDataset === 'real') {
      const g = payload.grid, sf = payload.scalar_fields, elev = payload.elevation_m;
      return {
        dataset: 'real', mode: currentMode, threeRevision: THREE.REVISION,
        width: g.width, height: g.height, dx_m: g.dx_m, dy_m: g.dy_m,
        vertices: meshObj ? meshObj.geometry.attributes.position.count : 0,
        triangles: meshObj && meshObj.geometry.index ? meshObj.geometry.index.count / 3 : 0,
        extent_x_m: (g.width - 1) * g.dx_m, extent_y_m: (g.height - 1) * g.dy_m,
        z_min_m: Math.min(...elev), z_max_m: Math.max(...elev),
        source_hash: payload.source.data_hash_sha256,
        scientific_data_modified: payload.scientific_data_modified_by_display,
        display_vertical_scale: 1.0,
        scientific_vertical_scale: 1.0,
        horizontal_scale: 1.0,
        scientific_bounds: { x: [0, (g.width - 1) * g.dx_m], y: [Math.min(...elev), Math.max(...elev)], z: [0, (g.height - 1) * g.dy_m] },
        scalar_ranges: {
          slope_deg: [Math.min(...sf.slope_deg.filter(v => v != null)), Math.max(...sf.slope_deg.filter(v => v != null))],
          contributing_area_m2: [Math.min(...sf.contributing_area_m2.filter(v => v != null)), Math.max(...sf.contributing_area_m2.filter(v => v != null))],
          fill_depth_max_m: Math.max(...sf.fill_depth_m.filter(v => v != null))
        },
        flow_line_object: flowLines ? { name: flowLines.name, vertexCount: flowLines.geometry.attributes.position.count } : null,
        has_pit_mesh: false,
        fill_demo: { before_center_z: pit.elevation_south_to_north[12], after_center_z: pit.our_results.priority_flood_filled[12], center_depth_m: pit.our_results.fill_depth[12], filled_volume_m3: pit.our_results.fill_volume_m3 }
      };
    }
    const g = pit, orig = g.elevation_south_to_north, filled = g.our_results.priority_flood_filled;
    return {
      dataset: 'pit', mode: currentMode, threeRevision: THREE.REVISION,
      width: g.width, height: g.height, dx_m: g.dx_m, dy_m: g.dy_m,
      vertices: meshObj ? meshObj.geometry.attributes.position.count : 0,
      triangles: meshObj && meshObj.geometry.index ? meshObj.geometry.index.count / 3 : 0,
      extent_x_m: (g.width - 1) * g.dx_m, extent_y_m: (g.height - 1) * g.dy_m,
      z_min_m: Math.min(...orig), z_max_m: Math.max(...filled),
      source_hash: null,
      scientific_data_modified: false,
      display_vertical_scale: 1.0,
      scientific_vertical_scale: 1.0,
      horizontal_scale: 1.0,
      scientific_bounds: { x: [0, (g.width - 1) * g.dx_m], y: [Math.min(...orig), Math.max(...filled)], z: [0, (g.height - 1) * g.dy_m] },
      flow_line_object: null,
      has_pit_mesh: true,
      pit_wireframe_present: !!pitWire,
      fill_demo: {
        before_center_z: orig[12], after_center_z: filled[12],
        fixture_center_depth_m: g.our_results.fill_depth[12], filled_volume_m3: g.our_results.filled_volume_m3,
        displayed_center_z: currentMode === 'fill-before' ? orig[12] : filled[12],
        displayed_fill_depth_m: currentMode === 'fill-before' ? 0 : g.our_results.fill_depth[12]
      }
    };
  }

  function setDataset(name) {
    if (!['real', 'pit'].includes(name)) throw new Error('unknown dataset: ' + name);
    const mode = name === 'real' ? 'elevation' : 'fill-before';
    rebuild(name, mode);
    return getInfo();
  }
  function setMode(mode) {
    const validReal = ['elevation', 'slope', 'flow', 'accumulation'];
    const validPit = ['fill-before', 'fill-after', 'fill-diff'];
    if (currentDataset === 'real' && !validReal.includes(mode)) throw new Error('unknown real mode: ' + mode);
    if (currentDataset === 'pit' && !validPit.includes(mode)) throw new Error('unknown pit mode: ' + mode);
    rebuild(currentDataset, mode);
    return getInfo();
  }

  async function init() {
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(renderer.domElement);
    scene = new THREE.Scene();
    scene.background = COLORS.background;
    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 40000);
    scene.add(new THREE.AmbientLight(0xffffff, 1.4));
    const dl = new THREE.DirectionalLight(0xffffff, 1.8); dl.position.set(1, 2, 1); scene.add(dl);
    const dl2 = new THREE.DirectionalLight(0xaaccff, 0.7); dl2.position.set(-1, 0.5, -1); scene.add(dl2);
    const [r1, r2] = await Promise.all([
      fetch('../data/stage29_visualization_payload.json'),
      fetch('../data/compare_square_5x5.json')
    ]);
    if (!r1.ok || !r2.ok) throw new Error('payload fetch failed: ' + r1.status + '/' + r2.status);
    payload = await r1.json(); pit = await r2.json();
    rebuild('real', 'elevation');
    state.ready = true;
    window.STAGE29 = { setDataset, setMode, getInfo, probe };
    window.addEventListener('resize', () => { renderer.setSize(window.innerWidth, window.innerHeight); camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.render(scene, camera); });
  }

  init().catch(err => { window.__initError = String(err && err.stack || err); statusEl.textContent = '初始化错误: ' + window.__initError; });
})();