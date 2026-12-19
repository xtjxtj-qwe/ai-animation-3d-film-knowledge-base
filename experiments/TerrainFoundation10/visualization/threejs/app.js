// Stage35 independent Three.js viewer.
// Read-only consumer of stage35-visualization-v1 payloads. It never runs a solver, never modifies
// channel values, and renders all geometry at true SI scale (display_scale = 1, vertical exaggeration
// from payload geometry, which is 1 for every Stage35 case). Display colours are view-only mappings.
import * as THREE from 'three';

const stageEl = document.getElementById('stage');
const errBox = document.getElementById('err');
const errors = [];
let renderer, scene, camera, payload = null, frameIdx = 0, playing = false, speed = 1, timer = null;
let sceneObjs = {};
let meshInfo = {};
let currentPayloadFile = 'stage32_payload.json';
let camTarget = new THREE.Vector3(0, 0, 0);
const DISPLAY_SCALE = 1;

function showErr(msg) {
  const text = String(msg);
  errors.push(text);
  errBox.style.display = 'block';
  errBox.textContent = '错误: ' + text;
  console.error(text);
}
window.addEventListener('error', (e) => { errors.push(String(e.message || e.error || e)); });
window.addEventListener('unhandledrejection', (e) => { errors.push(String(e.reason || e)); });

function setupControls() {
  let drag = false, px = 0, py = 0, pan = false;
  const el = renderer.domElement;
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('mousedown', (e) => { drag = true; pan = e.button === 2; px = e.clientX; py = e.clientY; });
  window.addEventListener('mouseup', () => { drag = false; });
  window.addEventListener('mousemove', (e) => {
    if (!drag) return;
    const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
    if (pan) {
      camera.position.x -= dx * 0.15; camera.position.y += dy * 0.15;
      camTarget.x -= dx * 0.15; camTarget.y += dy * 0.15;
    } else {
      const offset = camera.position.clone().sub(camTarget);
      const sph = new THREE.Spherical().setFromVector3(offset);
      sph.theta -= dx * 0.005;
      sph.phi = Math.max(0.08, Math.min(Math.PI - 0.08, sph.phi - dy * 0.005));
      camera.position.copy(camTarget).add(new THREE.Vector3().setFromSpherical(sph));
    }
    camera.lookAt(camTarget);
  });
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    const d = camera.position.clone().sub(camTarget).multiplyScalar(e.deltaY > 0 ? 1.08 : 0.92);
    camera.position.copy(camTarget).add(d);
    camera.lookAt(camTarget);
  }, { passive: false });
}

function onResize() {
  if (!renderer) return;
  const w = stageEl.clientWidth, h = stageEl.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
}

function clearScene() {
  for (const k of Object.keys(sceneObjs)) {
    const obj = sceneObjs[k];
    if (!obj) continue;
    scene.remove(obj);
    obj.traverse?.((o) => {
      if (o.geometry && o.geometry !== sharedBoxGeo) o.geometry.dispose?.();
      if (o.material && !Array.isArray(o.material) && o.material !== sharedEroMat && o.material !== sharedDepMat) o.material.dispose?.();
    });
  }
  sceneObjs = {};
  meshInfo = {};
}
let sharedBoxGeo = null, sharedEroMat = null, sharedDepMat = null;

function rampColors(values, min, max) {
  const colors = new Float32Array(values.length * 3);
  const c = new THREE.Color();
  const span = max - min || 1;
  for (let i = 0; i < values.length; i++) {
    const t = Math.max(0, Math.min(1, (values[i] - min) / span));
    c.setHSL(0.66 * (1 - t), 0.72, 0.40 + 0.16 * t);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  return colors;
}

function arrayMinMax(arr) {
  let min = Infinity, max = -Infinity;
  for (const v of arr) { if (v < min) min = v; if (v > max) max = v; }
  return { min, max };
}

function warmColors(values, min, max) {
  const colors = new Float32Array(values.length * 3);
  const c = new THREE.Color();
  const span = max - min || 1;
  for (let i = 0; i < values.length; i++) {
    const t = Math.max(0, Math.min(1, (values[i] - min) / span));
    c.setHSL(0.09 + 0.04 * t, 0.55 + 0.15 * t, 0.28 + 0.38 * t);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  return colors;
}

function buildGridGeometry(xs, ys, heights, colors) {
  const W = xs.length, H = ys.length;
  const pos = new Float32Array(W * H * 3);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      pos[k * 3] = xs[i]; pos[k * 3 + 1] = heights[k]; pos[k * 3 + 2] = ys[j];
    }
  }
  const idx = [];
  for (let j = 0; j < H - 1; j++) {
    for (let i = 0; i < W - 1; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (colors) geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function addLights() {
  const hemi = new THREE.HemisphereLight(0xbfe6ff, 0x33302a, 1.35);
  scene.add(hemi); sceneObjs.hemi = hemi;
  const dir = new THREE.DirectionalLight(0xffffff, 1.15);
  dir.position.set(300, 600, 500);
  scene.add(dir); sceneObjs.dir = dir;
}

function setCameraFit(center, radius, offsetDir) {
  camTarget.copy(center);
  const off = offsetDir.clone().normalize().multiplyScalar(radius);
  camera.position.copy(center).add(off);
  camera.lookAt(center);
  camera.near = Math.max(0.1, radius / 2000);
  camera.far = radius * 20;
  camera.updateProjectionMatrix();
}

function render2DGrid(p) {
  const g = p.geometry, ch = p.frames[frameIdx].channels;
  const useNodes = g.grid_layout === 'grid_nodes';
  const W = g.width, H = g.height;
  const xs = useNodes && Array.isArray(g.x_coordinates_m) ? g.x_coordinates_m : Array.from({ length: W }, (_, i) => g.origin.x_m + i * g.dx_m);
  const ys = useNodes && Array.isArray(g.y_coordinates_m) ? g.y_coordinates_m : Array.from({ length: H }, (_, j) => g.origin.y_m + j * g.dy_m);
  const selected = document.getElementById('channelSelect').value;
  const isStage32 = p.process_id === 'stage32';

  if (isStage32) {
    const bed = ch.bed_elevation_m;
    const sand = ch.sand_thickness_m;
    const surf = ch.surface_elevation_m;
    const bedGeo = buildGridGeometry(xs, ys, bed, null);
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x6b5b4a, roughness: 0.95, side: THREE.DoubleSide });
    const bedMesh = new THREE.Mesh(bedGeo, bedMat);
    scene.add(bedMesh); sceneObjs.bed = bedMesh;

    const colorVals = (selected && Array.isArray(ch[selected]) && ch[selected].length === W * H) ? ch[selected] : sand;
    const colorName = (selected && Array.isArray(ch[selected]) && ch[selected].length === W * H) ? selected : 'sand_thickness_m';
    const mm = arrayMinMax(colorVals);
    const sandColors = colorName === 'sand_thickness_m' ? warmColors(colorVals, mm.min, mm.max) : rampColors(colorVals, mm.min, mm.max);
    const sandGeo = buildGridGeometry(xs, ys, surf, sandColors);
    const sandMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02, side: THREE.DoubleSide, transparent: true, opacity: 0.94 });
    const sandMesh = new THREE.Mesh(sandGeo, sandMat);
    scene.add(sandMesh); sceneObjs.sand = sandMesh;

    // Erosion / deposition layer from real derived channels (per-snapshot thickness difference).
    let eroCells = 0, depCells = 0;
    if (document.getElementById('showDiff').checked) {
      const ero = ch.erosion_m, dep = ch.deposition_m;
      const group = new THREE.Group();
      sharedBoxGeo = sharedBoxGeo || new THREE.BoxGeometry(g.dx_m * 0.45, 0.12, g.dy_m * 0.45);
      sharedEroMat = sharedEroMat || new THREE.MeshBasicMaterial({ color: 0xe05a4d, transparent: true, opacity: 0.9 });
      sharedDepMat = sharedDepMat || new THREE.MeshBasicMaterial({ color: 0x46b98a, transparent: true, opacity: 0.9 });
      for (let j = 0; j < H; j++) {
        for (let i = 0; i < W; i++) {
          const k = j * W + i;
          if (ero[k] > 0) {
            const m = new THREE.Mesh(sharedBoxGeo, sharedEroMat);
            m.position.set(xs[i], surf[k] + 0.14, ys[j]);
            m.userData = { kind: 'erosion', cellIndex: k, x: xs[i], y: ys[j], value: ero[k] };
            group.add(m); eroCells++;
          } else if (dep[k] > 0) {
            const m = new THREE.Mesh(sharedBoxGeo, sharedDepMat);
            m.position.set(xs[i], surf[k] + 0.14, ys[j]);
            m.userData = { kind: 'deposition', cellIndex: k, x: xs[i], y: ys[j], value: dep[k] };
            group.add(m); depCells++;
          }
        }
      }
      scene.add(group); sceneObjs.diff = group;
    }

    // Wind arrow from real wind_from_deg / wind_toward_deg scalars.
    const sr = arrayMinMax(surf);
    let windInfo = null;
    if (document.getElementById('showWind').checked) {
      const toward = ch.wind_toward_deg;
      const rad = toward * Math.PI / 180;
      const dir = new THREE.Vector3(Math.sin(rad), 0, Math.cos(rad)).normalize();
      const origin = new THREE.Vector3(xs[0] + (xs[W - 1] - xs[0]) * 0.06, sr.max + 14, ys[0] + (ys[H - 1] - ys[0]) * 0.08);
      const len = Math.max(40, Math.min(g.dx_m, g.dy_m) * 6);
      const arrow = new THREE.ArrowHelper(dir, origin, len, 0x8fd3ff, len * 0.25, len * 0.11);
      scene.add(arrow); sceneObjs.wind = arrow;
      windInfo = { from_deg: ch.wind_from_deg, toward_deg: toward, dir: [dir.x, dir.y, dir.z], origin: [origin.x, origin.y, origin.z], length: len };
    }

    // Centroid marker from real centroid_x_m / centroid_y_m scalars.
    const cx = ch.centroid_x_m, cy = ch.centroid_y_m;
    const marker = new THREE.Mesh(new THREE.SphereGeometry(Math.max(g.dx_m, g.dy_m) * 0.18, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
    marker.position.set(cx, sr.max + 4, cy);
    scene.add(marker); sceneObjs.centroid = marker;

    // Profile line along j = floor(H/2) from real surface_elevation_m.
    let profileInfo = null;
    if (document.getElementById('showProfile').checked) {
      const j = Math.floor(H / 2);
      const pts = [];
      for (let i = 0; i < W; i++) pts.push(new THREE.Vector3(xs[i], surf[j * W + i] + 0.45, ys[j]));
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffd27f }));
      scene.add(line); sceneObjs.profile = line;
      profileInfo = { j, y_m: ys[j], points: pts.length, first: pts[0].toArray(), last: pts[pts.length - 1].toArray() };
    }

    meshInfo = {
      kind: '2d_cell_centered_stage32',
      layers: 2,
      bed_vertex_count: W * H,
      sand_vertex_count: W * H,
      vertex_count: W * H,
      x_range: [xs[0], xs[W - 1]],
      y_range: [ys[0], ys[H - 1]],
      height_range: [sr.min, sr.max],
      color_channel: colorName,
      erosion_cells: eroCells,
      deposition_cells: depCells,
      wind: windInfo,
      centroid: [cx, cy],
      profile: profileInfo,
      surface_equals_bed_plus_sand: surf.every((v, i) => Math.abs(v - (bed[i] + sand[i])) <= 1e-9),
    };

    const cxw = (xs[0] + xs[W - 1]) / 2, czw = (ys[0] + ys[H - 1]) / 2;
    const span = Math.max(xs[W - 1] - xs[0], ys[H - 1] - ys[0], sr.max - sr.min);
    setCameraFit(new THREE.Vector3(cxw, (sr.min + sr.max) / 2, czw), span * 1.15, new THREE.Vector3(0.48, 0.55, 0.72));
    return;
  }

  // Generic 2D grid: stage29 (grid_nodes, non-uniform) and stage31 (cell_centered single step).
  let heights, colorVals;
  if (useNodes) {
    heights = ch.elevation_m;
    colorVals = (selected && Array.isArray(ch[selected]) && ch[selected].length === W * H) ? ch[selected] : heights;
  } else {
    // stage31: elevation_before_m selects the before state; all other channels colour the after state.
    if (selected === 'elevation_before_m') {
      heights = ch.elevation_before_m; colorVals = ch.elevation_before_m;
    } else {
      heights = ch.elevation_after_m;
      colorVals = (selected && Array.isArray(ch[selected]) && ch[selected].length === W * H) ? ch[selected] : heights;
    }
  }
  const mm = arrayMinMax(colorVals);
  const geo = buildGridGeometry(xs, ys, heights, rampColors(colorVals, mm.min, mm.max));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  scene.add(mesh); sceneObjs.grid = mesh;

  const hr = arrayMinMax(heights);
  const xSpacingConstant = xs.every((v, i, a) => i < 2 || Math.abs((v - a[i - 1]) - (xs[1] - xs[0])) <= 1e-6);
  const ySpacingConstant = ys.every((v, i, a) => i < 2 || Math.abs((v - a[i - 1]) - (ys[1] - ys[0])) <= 1e-6);
  meshInfo = {
    kind: useNodes ? '2d_grid_nodes_nonuniform' : '2d_cell_centered_single_step',
    layers: 1,
    vertex_count: W * H,
    x_range: [xs[0], xs[W - 1]],
    y_range: [ys[0], ys[H - 1]],
    height_range: [hr.min, hr.max],
    color_channel: selected,
    height_channel: useNodes ? 'elevation_m' : (selected === 'elevation_before_m' ? 'elevation_before_m' : 'elevation_after_m'),
    anisotropic_spacing: Math.abs(g.dx_m - g.dy_m) > 1e-9,
    x_spacing_constant: xSpacingConstant,
    y_spacing_constant: ySpacingConstant,
    dx_m: g.dx_m,
    dy_m: g.dy_m,
    x_coords_equal_payload: useNodes && Array.isArray(g.x_coordinates_m) ? g.x_coordinates_m.every((v, i) => Math.abs(v - xs[i]) < 1e-12) : null,
    y_coords_equal_payload: useNodes && Array.isArray(g.y_coordinates_m) ? g.y_coordinates_m.every((v, i) => Math.abs(v - ys[i]) < 1e-12) : null,
  };
  const cxw = (xs[0] + xs[W - 1]) / 2, czw = (ys[0] + ys[H - 1]) / 2;
  const span = Math.max(xs[W - 1] - xs[0], ys[H - 1] - ys[0], (hr.max - hr.min) * 3);
  setCameraFit(new THREE.Vector3(cxw, (hr.min + hr.max) / 2, czw), span * 1.2, new THREE.Vector3(0.55, 0.55, 0.75));
}

function render1DProfile(p) {
  const g = p.geometry, ch = p.frames[frameIdx].channels;
  const n = g.width;
  const xs = Array.from({ length: n }, (_, i) => g.origin.x_m + i * g.dx_m);
  const zb = ch.z_b, s = ch.s, H = ch.H;
  const selected = document.getElementById('channelSelect').value;
  const cellChannels = p.channels.filter((c) => c.layout === 'cell').map((c) => c.name);
  const colorName = cellChannels.includes(selected) ? selected : 'H';
  const colorVals = ch[colorName];
  const mm = arrayMinMax(colorVals);

  // Vertical curtain between bed (z_b) and ice surface (s), coloured by the selected cell channel.
  const positions = [], colors = [], indices = [];
  const c = new THREE.Color();
  const span = mm.max - mm.min || 1;
  for (let i = 0; i < n; i++) {
    const t = Math.max(0, Math.min(1, (colorVals[i] - mm.min) / span));
    c.setHSL(0.66 * (1 - t), 0.72, 0.42 + 0.14 * t);
    positions.push(xs[i], zb[i], 0, xs[i], s[i], 0);
    colors.push(c.r, c.g, c.b, c.r, c.g, c.b);
  }
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2, b = a + 1, d = a + 2, e = a + 3;
    indices.push(a, b, d, b, e, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.05 }));
  scene.add(mesh); sceneObjs.curtain = mesh;

  const bedPts = xs.map((x, i) => new THREE.Vector3(x, zb[i] + 0.4, 0.5));
  const bedLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(bedPts), new THREE.LineBasicMaterial({ color: 0xc8a165 }));
  scene.add(bedLine); sceneObjs.bedLine = bedLine;
  const surfPts = xs.map((x, i) => new THREE.Vector3(x, s[i] + 0.4, 0.5));
  const surfLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(surfPts), new THREE.LineBasicMaterial({ color: 0x9ad8ee }));
  scene.add(surfLine); sceneObjs.surfLine = surfLine;

  // ELA line from real z_ELA scalar.
  const ela = ch.z_ELA;
  const elaLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(xs[0], ela, 0.6), new THREE.Vector3(xs[n - 1], ela, 0.6)]),
    new THREE.LineBasicMaterial({ color: 0xffd166 }),
  );
  scene.add(elaLine); sceneObjs.ela = elaLine;

  const hr = arrayMinMax(s);
  meshInfo = {
    kind: '1d_profile_curtain',
    layers: 1,
    columns: n,
    vertex_count: positions.length / 3,
    x_range: [xs[0], xs[n - 1]],
    height_range: [Math.min(...zb), hr.max],
    color_channel: colorName,
    bed_channel: 'z_b',
    surface_channel: 's',
    z_ELA_m: ela,
    V_ice_m3: ch.V_ice,
    V_transit_m3: ch.V_transit,
    V_export_m3: ch.V_export,
    V_deposit: ch.V_deposit,
  };
  const cx = (xs[0] + xs[n - 1]) / 2;
  const cy = (Math.min(...zb) + hr.max) / 2;
  setCameraFit(new THREE.Vector3(cx, cy, 0), 6200, new THREE.Vector3(0.02, 0.14, 0.99));
}

function renderShoreline(p) {
  const g = p.geometry, ch = p.frames[frameIdx].channels;
  const n = g.width;
  const dy = g.dx_m, y0 = g.origin.x_m;
  const xs = ch.shoreline_xs_m, ero = ch.shoreline_erosion_m, dep = ch.shoreline_deposition_m;
  const Q = ch.transport_q_bulk_m3_s;
  const maxAbs = Math.max(...xs.map((v) => Math.abs(v)));
  const band = Math.max(60, maxAbs * 1.8);
  const V = [], I = [], C = [];
  const pushQuad = (x0, y0v, x1, y1v, z0, z1, color) => {
    const base = V.length / 3;
    V.push(x0, y0v, z0, x1, y1v, z0, x1, y1v, z1, x0, y0v, z1);
    I.push(base, base + 1, base + 2, base, base + 2, base + 3);
    for (let k = 0; k < 4; k++) C.push(color.r, color.g, color.b);
  };
  const sea = new THREE.Color(0x1f6f8b), sand = new THREE.Color(0xd9c08a), land = new THREE.Color(0x7d8461);
  for (let i = 0; i < n - 1; i++) {
    const z0 = y0 + i * dy, z1 = y0 + (i + 1) * dy;
    const shore = -xs[i];
    pushQuad(-band, 0, shore, 0, z0, z1, sea);
    pushQuad(shore, 0, shore + 6, 0.6, z0, z1, sand);
    pushQuad(shore + 6, 0.6, band, 3, z0, z1, land);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(V, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  geo.setIndex(I);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
  scene.add(mesh); sceneObjs.shore = mesh;

  let eroCells = 0, depCells = 0;
  if (document.getElementById('showDiff').checked) {
    const gE = new THREE.Group(), gD = new THREE.Group();
    const matE = new THREE.MeshBasicMaterial({ color: 0xe05a4d });
    const matD = new THREE.MeshBasicMaterial({ color: 0x46b98a });
    for (let i = 0; i < n; i++) {
      if (ero[i] > 1e-9) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(Math.min(3, 0.6 + ero[i] * 4), 0.5, dy * 0.8), matE);
        m.position.set(-xs[i], 0.5, y0 + i * dy);
        gE.add(m); eroCells++;
      }
      if (dep[i] > 1e-9) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(Math.min(3, 0.6 + dep[i] * 4), 0.5, dy * 0.8), matD);
        m.position.set(-xs[i], 0.9, y0 + i * dy);
        gD.add(m); depCells++;
      }
    }
    scene.add(gE); scene.add(gD); sceneObjs.ero = gE; sceneObjs.dep = gD;
  }

  let waveInfo = null;
  if (document.getElementById('showWind').checked) {
    const theta = ch.wave_theta_wave_deg;
    const rad = theta * Math.PI / 180;
    const dir = new THREE.Vector3(-Math.cos(rad), 0, Math.sin(rad)).normalize();
    const wg = new THREE.Group();
    for (let k = 1; k <= 3; k++) {
      const origin = new THREE.Vector3(-band * 0.72, 2.4, y0 + (n - 1) * dy * k / 4);
      wg.add(new THREE.ArrowHelper(dir, origin, 14, 0x8fd3ff, 4, 2.4));
    }
    scene.add(wg); sceneObjs.waveArrow = wg;
    waveInfo = { theta_wave_deg: theta, dir: [dir.x, dir.y, dir.z] };
  }

  let qCount = 0;
  if (document.getElementById('showWind').checked) {
    const qg = new THREE.Group();
    const qMat = new THREE.MeshBasicMaterial({ color: 0xffc857 });
    for (let k = 2; k < Q.length - 1; k += 4) {
      const q = Q[k];
      if (Math.abs(q) < 1e-9) continue;
      const len = Math.min(18, Math.abs(q) * 60);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.2, len, 6), qMat);
      cone.rotation.x = Math.PI / 2;
      if (q < 0) cone.rotation.z = Math.PI;
      cone.position.set(-band * 0.6, 2, y0 + (k - 0.5) * dy);
      qg.add(cone); qCount++;
    }
    scene.add(qg); sceneObjs.transport = qg;
  }

  let profileInfo = null;
  if (document.getElementById('showProfile').checked) {
    const xc = ch.beach_profile_xc_m, z = ch.beach_profile_z_m;
    const pts = xc.map((x, i) => new THREE.Vector3(x, z[i], -70));
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffd27f }));
    scene.add(line); sceneObjs.profile = line;
    profileInfo = { points: pts.length, first: pts[0].toArray(), last: pts[pts.length - 1].toArray(), display_scale: 1 };
  }

  const xsr = arrayMinMax(xs);
  meshInfo = {
    kind: '1d_shoreline_band',
    layers: 1,
    columns: n,
    vertex_count: V.length / 3,
    xs_range_m: [xsr.min, xsr.max],
    y_range: [y0, y0 + (n - 1) * dy],
    erosion_cells: eroCells,
    deposition_cells: depCells,
    q_face_length: Q.length,
    q_arrows: qCount,
    wave: waveInfo,
    profile: profileInfo,
  };
  const centerZ = y0 + (n - 1) * dy / 2;
  setCameraFit(new THREE.Vector3(0, 12, centerZ), Math.max(420, (n - 1) * dy * 1.15), new THREE.Vector3(0.35, 0.55, 0.75));
}

function renderResearch(p) {
  addLights();
  const meta = p.process_metadata || {};
  meshInfo = {
    kind: 'research_only_no_geometry',
    layers: 0,
    vertex_count: 0,
    mesh_count: 0,
    research_documents: (meta.research_documents || []).length,
    gaps: (meta.gaps || []).length,
    tools: (meta.tools || []).length,
    algorithms: (meta.algorithms || []).length,
    capability: meta.capability_status || null,
  };
  setCameraFit(new THREE.Vector3(0, 0, 0), 120, new THREE.Vector3(0.4, 0.5, 0.8));
  const catalog = document.getElementById('catalog');
  const cap = meta.capability_status || {};
  const parts = [];
  parts.push(`<div class="catalog-item">solver_implemented=${cap.solver_implemented} · numeric_channels_emitted=${cap.numeric_channels_emitted} · tool_install_or_run=${cap.tool_install_or_run}</div>`);
  parts.push(`<div class="catalog-item">documents: ${(meta.research_documents || []).map((d) => d.path.split('/').pop()).join(', ')}</div>`);
  parts.push(`<div class="catalog-item">algorithms: ${(meta.algorithms || []).map((a) => a.name + (a.documented ? '' : ' (not found)')).join('; ')}</div>`);
  parts.push(`<div class="catalog-item">tools: ${(meta.tools || []).map((t) => t.name + ' [' + t.runtime_status + ']').join('; ')}</div>`);
  parts.push(`<div class="catalog-item">gaps: ${(meta.gaps || []).map((g) => g.id + ' ' + g.status).join(', ')}</div>`);
  catalog.innerHTML = parts.join('');
}

function renderFrame() {
  if (!payload) return;
  try {
    clearScene();
    addLights();
    document.getElementById('catalogSec').style.display = payload.status === 'research_only' ? 'block' : 'none';
    if (payload.status === 'research_only') {
      renderResearch(payload);
    } else if (payload.geometry.grid_layout === 'cell_centered' || payload.geometry.grid_layout === 'grid_nodes') {
      render2DGrid(payload);
    } else if (payload.geometry.grid_layout === '1d_profile') {
      render1DProfile(payload);
    } else if (payload.geometry.grid_layout === '1d_shoreline') {
      renderShoreline(payload);
    } else {
      renderResearch(payload);
    }
    updatePanel();
    onResize();
  } catch (e) {
    showErr(String(e && e.stack || e));
  }
}

function formatChannelValue(ch, v) {
  if (v === null || v === undefined) return 'null';
  if (ch.layout === 'scalar') return Number(v).toPrecision(6);
  if (ch.layout === 'categories') return Object.entries(v).map(([k, x]) => `${k}=${Number(x).toPrecision(4)}`).join(', ');
  if (Array.isArray(v)) {
    const mm = arrayMinMax(v);
    return `[${v.length}] min=${mm.min.toPrecision(5)} max=${mm.max.toPrecision(5)}`;
  }
  return String(v);
}

function updatePanel() {
  const p = payload;
  const f = p.frames[frameIdx] || null;
  const fmt = (x, d = 3) => (x === undefined || x === null ? '—' : Number(x).toFixed(d));
  document.getElementById('title').textContent = 'Stage35 · ' + p.process_name;
  document.getElementById('truthTag').textContent = p.authenticity.truth_label;
  document.getElementById('statusTag').textContent = p.status;
  document.getElementById('procId').textContent = p.process_id;
  document.getElementById('layoutV').textContent = p.geometry.grid_layout;
  document.getElementById('gridV').textContent = `${p.geometry.width}×${p.geometry.height} dx=${p.geometry.dx_m} dy=${p.geometry.dy_m}`;
  document.getElementById('frameN').textContent = p.frames.length ? `${frameIdx + 1} / ${p.frames.length}` : '0 / 0';
  document.getElementById('stepN').textContent = f ? String(f.source_step ?? '—') : '—';
  document.getElementById('physTime').textContent = f ? `${fmt(f.physical_time_s, 3)} s` : '—';
  document.getElementById('animTime').textContent = f ? `${fmt(f.animation_time_s, 4)} s` : '—';
  document.getElementById('interpV').textContent = f ? String(f.interpolated) : '—';
  document.getElementById('vexagV').textContent = String(p.geometry.vertical_exaggeration);

  const snap = f && f.ledger_snapshot ? f.ledger_snapshot : null;
  const L = snap || p.ledger;
  document.getElementById('ledgerStatus').textContent = `${p.ledger.status} / ${p.ledger.unit ?? '—'}${snap ? ' (frame snapshot)' : ' (top ledger)'}`;
  document.getElementById('l0').textContent = fmt(L.initial ?? L.V_initial, 4);
  document.getElementById('lIO').textContent = `${fmt(L.input ?? L.V_in_boundary, 4)} / ${fmt(L.output ?? L.V_out_boundary, 4)}`;
  document.getElementById('lED').textContent = `${fmt(L.erosion ?? L.V_erosion, 4)} / ${fmt(L.deposition ?? L.V_deposition, 4)}`;
  document.getElementById('lFinal').textContent = fmt(L.final ?? L.V_final, 4);
  document.getElementById('lResid').textContent = fmt(L.residual ?? L.V_error, 6);
  document.getElementById('ledgerNote').textContent = p.ledger.note || '';

  const s = p.source;
  document.getElementById('srcStage').textContent = `${s.stage} / ${s.branch}`;
  document.getElementById('srcCommit').textContent = s.commit_sha;
  document.getElementById('srcPath').textContent = s.source_path;
  document.getElementById('srcSchema').textContent = s.source_schema;
  document.getElementById('srcHash').textContent = s.source_data_hash;
  document.getElementById('payloadHash').textContent = p.provenance.payload_hash;
  document.getElementById('parentHash').textContent = p.provenance.parent_hash;
  document.getElementById('calibV').textContent = p.authenticity.calibration_status;
  document.getElementById('limits').textContent = p.authenticity.limitations.join(' · ');

  const cv = document.getElementById('channelValues');
  if (f) {
    cv.innerHTML = p.channels.map((ch) => `<div>${ch.name} (${ch.units}, ${ch.truth}): ${formatChannelValue(ch, f.channels[ch.name])}</div>`).join('');
  } else {
    cv.textContent = 'research_only：无数值通道、无帧数据。';
  }
  const scrub = document.getElementById('scrub');
  scrub.max = String(Math.max(0, p.frames.length - 1));
  scrub.value = String(frameIdx);

  updateQA();
}

function updateQA() {
  const p = payload;
  const f = p && p.frames[frameIdx] ? p.frames[frameIdx] : null;
  const gl = renderer ? renderer.getContext() : null;
  const isWebGL = !!gl && ((typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) || (typeof WebGLRenderingContext !== 'undefined' && gl instanceof WebGLRenderingContext));
  window.__STAGE35_QA__ = {
    ready: true,
    payload_file: currentPayloadFile,
    process_id: p ? p.process_id : null,
    status: p ? p.status : null,
    truth_label: p ? p.authenticity.truth_label : null,
    layout: p ? p.geometry.grid_layout : null,
    frame_index: frameIdx,
    frame_count: p ? p.frames.length : 0,
    physical_time_s: f ? f.physical_time_s : null,
    animation_time_s: f ? f.animation_time_s : null,
    source_step: f ? f.source_step : null,
    interpolated: f ? f.interpolated : null,
    channel_count: p ? p.channels.length : 0,
    display_scale: DISPLAY_SCALE,
    vertical_exaggeration: p ? p.geometry.vertical_exaggeration : null,
    webgl: isWebGL,
    renderer_type: gl ? (renderer.capabilities.isWebGL2 ? 'WebGL2' : 'WebGL1') : null,
    playing,
    mesh_info: meshInfo,
    ledger: p ? p.ledger : null,
    frame_ledger: f ? f.ledger_snapshot : null,
    payload_hash: p ? p.provenance.payload_hash : null,
    source_hash: p ? p.source.source_data_hash : null,
    errors: errors.slice(),
  };
}

// FIX-B1: read ALL per-vertex/per-cell values from the actually rendered Three.js scene.
// Values come from GPU-bound BufferGeometry / mesh.userData, NOT from a copy of payload arrays.
// bed_elevation_m: bed mesh position attribute y (Float32 after upload, read back from geometry).
// surface_elevation_m: sand mesh position attribute y; sand_thickness_m = surface - bed.
// erosion_m / deposition_m: diff group box mesh userData written at build time from the channel.
function getRuntimeElements() {
  const p = payload, f = p && p.frames[frameIdx];
  if (!p || !f || p.process_id !== 'stage32') return null;
  const g = p.geometry, ch = f.channels;
  const W = g.width, H = g.height, N = W * H;
  const readY = (obj) => {
    if (!obj || !obj.geometry || !obj.geometry.attributes || !obj.geometry.attributes.position) return null;
    const pos = obj.geometry.attributes.position;
    const out = new Array(pos.count);
    for (let k = 0; k < pos.count; k++) out[k] = pos.getY(k);
    return out;
  };
  const bedR = readY(sceneObjs.bed);
  const surfR = readY(sceneObjs.sand);
  const sandR = (bedR && surfR && bedR.length === surfR.length)
    ? bedR.map((v, k) => surfR[k] - v) : null;
  const ero = [], dep = [];
  if (sceneObjs.diff) {
    sceneObjs.diff.traverse((m) => {
      if (!m.userData || !m.userData.cellIndex && m.userData.cellIndex !== 0) return;
      const rec = { cell_index: m.userData.cellIndex, x_m: m.userData.x, y_m: m.userData.y, value_m: m.userData.value,
        mesh_position: [m.position.x, m.position.y, m.position.z] };
      if (m.userData.kind === 'erosion') ero.push(rec);
      else if (m.userData.kind === 'deposition') dep.push(rec);
    });
  }
  ero.sort((a, b) => a.cell_index - b.cell_index);
  dep.sort((a, b) => a.cell_index - b.cell_index);
  return {
    frame_index: frameIdx, source_step: f.source_step, physical_time_s: f.physical_time_s,
    animation_time_s: f.animation_time_s, interpolated: f.interpolated,
    payload_hash: p.provenance.payload_hash, source_hash: p.source.source_data_hash,
    grid: { width: W, height: H, dx_m: g.dx_m, dy_m: g.dy_m, origin: g.origin },
    vertex_count: bedR ? bedR.length : 0,
    bed_elevation_m: bedR, surface_elevation_m: surfR, sand_thickness_m: sandR,
    erosion_cells_rendered: ero, deposition_cells_rendered: dep,
    readback_source: 'THREE.BufferAttribute.getY + scene mesh.userData (rendered geometry)',
  };
}

function populateChannelSelect(p) {
  const sel = document.getElementById('channelSelect');
  sel.innerHTML = '';
  const opts = p.channels.filter((c) => c.layout === 'cell' || c.layout === 'node');
  if (!opts.length) {
    const o = document.createElement('option');
    o.value = ''; o.textContent = '(no numeric channel)';
    sel.appendChild(o);
    sel.disabled = true;
    return;
  }
  sel.disabled = false;
  for (const c of opts) {
    const o = document.createElement('option');
    o.value = c.name; o.textContent = `${c.name} (${c.units})`;
    sel.appendChild(o);
  }
  const defaults = { stage32: 'sand_thickness_m', stage31: 'elevation_after_m', stage29: 'elevation_m', stage33: 'H', stage34: 'shoreline_xs_m' };
  const want = defaults[p.process_id];
  sel.value = opts.some((c) => c.name === want) ? want : opts[0].name;
}

async function loadData(file, initialFrame = 0) {
  try {
    currentPayloadFile = file;
    const res = await fetch('../../outputs/payloads/' + file);
    if (!res.ok) throw new Error(`fetch ${file}: ${res.status}`);
    payload = await res.json();
    populateChannelSelect(payload);
    frameIdx = Math.max(0, Math.min(payload.frames.length - 1, initialFrame || 0));
    document.getElementById('dataset').value = file;
    renderFrame();
    return true;
  } catch (e) {
    showErr(String(e));
    return false;
  }
}

function setFrame(i) {
  if (!payload || !payload.frames.length) return;
  frameIdx = Math.max(0, Math.min(payload.frames.length - 1, i));
  renderFrame();
}
function stepFrame(delta) { setFrame(frameIdx + delta); }
function play() {
  if (!payload || payload.frames.length <= 1) return;
  playing = true;
  document.getElementById('play').textContent = '⏸ 暂停';
  restartTimer();
  updateQA();
}
function pause() {
  playing = false;
  document.getElementById('play').textContent = '▶ 播放';
  clearInterval(timer);
  updateQA();
}
function togglePlay() { if (playing) pause(); else play(); }
function restartTimer() {
  clearInterval(timer);
  timer = setInterval(() => {
    if (frameIdx >= payload.frames.length - 1) { pause(); return; }
    setFrame(frameIdx + 1);
  }, 800 / speed);
}

async function init() {
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    stageEl.appendChild(renderer.domElement);
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1620);
    camera = new THREE.PerspectiveCamera(48, 1, 0.1, 200000);
    setupControls();
    window.addEventListener('resize', onResize);
    document.getElementById('dataset').addEventListener('change', (e) => loadData(e.target.value, 0));
    document.getElementById('channelSelect').addEventListener('change', () => renderFrame());
    for (const id of ['showDiff', 'showProfile', 'showWind']) document.getElementById(id).addEventListener('change', () => renderFrame());
    document.getElementById('play').addEventListener('click', togglePlay);
    document.getElementById('prev').addEventListener('click', () => { pause(); stepFrame(-1); });
    document.getElementById('next').addEventListener('click', () => { pause(); stepFrame(1); });
    document.getElementById('scrub').addEventListener('input', (e) => { pause(); setFrame(Math.round(+e.target.value)); });
    document.getElementById('speed').addEventListener('change', (e) => { speed = +e.target.value; if (playing) restartTimer(); });

    window.__STAGE35_VIEWER__ = {
      load: (file, frame) => loadData(file, frame),
      setFrame,
      step: stepFrame,
      play,
      pause,
      togglePlay,
      getState: () => window.__STAGE35_QA__,
      getRuntimeElements: () => getRuntimeElements(),
      // FIX-C: programmatic camera for real 3D cinematography (camera time axis, independent of physics frames).
      setCamera: (pos, target, fov) => {
        camera.position.set(pos[0], pos[1], pos[2]);
        camTarget.set(target[0], target[1], target[2]);
        camera.lookAt(camTarget);
        if (fov && camera.isPerspectiveCamera && camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
        renderer.render(scene, camera);
        return { position: camera.position.toArray(), target: camTarget.toArray(), fov: camera.fov };
      },
      getCamera: () => ({ position: camera.position.toArray(), target: camTarget.toArray(), fov: camera.fov }),
      setChannel: (name) => { document.getElementById('channelSelect').value = name; renderFrame(); },
      setToggle: (id, val) => { document.getElementById(id).checked = !!val; renderFrame(); },
    };

    const params = new URLSearchParams(location.search);
    const file = params.get('payload') || 'stage32_payload.json';
    const frame = params.has('frame') ? parseInt(params.get('frame'), 10) : 0;
    await loadData(file, Number.isFinite(frame) ? frame : 0);
    onResize();
    animate();
    window.__STAGE35_READY__ = true;
  } catch (e) {
    showErr(String(e && e.stack || e));
  }
}

function animate() {
  requestAnimationFrame(animate);
  if (renderer) renderer.render(scene, camera);
}

init();
