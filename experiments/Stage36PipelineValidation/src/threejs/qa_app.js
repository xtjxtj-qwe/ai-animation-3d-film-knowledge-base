// Stage36 pipeline validation: real GLB import via GLTFLoader + browser QA API.
// This page is a technical validation harness, NOT Stage36 course material.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const state = {
  phase: 'loading',
  error: null,
  gltf: null,
  blenderSpec: null,
  metrics: null,
  fixedCamera: null,
  modelRoot: null,
  captures: [],
  timing: {},
  fixedCameraCheck: null,
};
window.__qaState = state;

function nowMs() { return performance.now(); }
function round(n) { return Math.round(n * 1e9) / 1e9; }
function vec3(v) { return [round(v.x), round(v.y), round(v.z)]; }
function mapBlenderToThree([x, y, z]) { return new THREE.Vector3(x, z, -y); }

function fail(err) {
  const msg = String(err && err.stack ? err.stack : err);
  state.phase = 'error';
  state.error = msg;
  document.getElementById('result').textContent = JSON.stringify({ ok: false, error: msg });
  console.error('[QA] FAILED:', msg);
}

async function main() {
  const t0 = nowMs();
  const loader = new GLTFLoader();

  // Read the actual Blender export record so camera / FOV / coordinate rules are
  // derived from the same evidence that the Blender script produced.
  const [blenderRes, gltf] = await Promise.all([
    fetch('/evidence/blender_export.json', { cache: 'no-store' }),
    loader.loadAsync('/assets/test_scene.glb'),
  ]);
  if (!blenderRes.ok) throw new Error('failed to fetch blender_export.json: HTTP ' + blenderRes.status);
  const blenderSpec = await blenderRes.json();
  state.blenderSpec = blenderSpec;
  state.gltf = gltf;
  state.timing.glb_and_spec_load_ms = Math.round((nowMs() - t0) * 10) / 10;
  state.phase = 'loaded';

  const camSpec = blenderSpec.camera;
  const width = camSpec.resolution[0];
  const height = camSpec.resolution[1];
  const aspect = width / height;

  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);
  state.renderer = renderer;

  const gl = renderer.getContext();
  const glInfo = {
    version: gl.getParameter(gl.VERSION),
    shading_language_version: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
    vendor: gl.getParameter(gl.VENDOR),
    renderer: gl.getParameter(gl.RENDERER),
    max_texture_size: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    antialias: gl.getContextAttributes() ? gl.getContextAttributes().antialias : null,
    drawing_buffer_width: renderer.domElement.width,
    drawing_buffer_height: renderer.domElement.height,
  };

  const scene = new THREE.Scene();
  const bg = blenderSpec.scene.world_background_color_linear;
  scene.background = new THREE.Color().setRGB(bg[0], bg[1], bg[2], THREE.LinearSRGBColorSpace);
  scene.fog = null;
  state.scene = scene;

  // GLTFLoader imported model. We keep this root as-is for metrics; rotation
  // actions only change a separate wrapper? We rotate the root itself in QA
  // after baseline metrics have already been collected.
  const modelRoot = gltf.scene;
  modelRoot.name = modelRoot.name || 'GLTF_Root';
  state.modelRoot = modelRoot;
  modelRoot.updateMatrixWorld(true);
  modelRoot.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  scene.add(modelRoot);
  state.timing.gltf_scene_added_ms = Math.round((nowMs() - t0) * 10) / 10;

  // Deterministic lighting reproducing the .blend light positions/directions.
  // The mapping C is the documented Blender Z-up -> glTF/Three Y-up conversion.
  const sunSpec = blenderSpec.lights.find((l) => l.name === 'Light_Key_Sun');
  const fillSpec = blenderSpec.lights.find((l) => l.name === 'Light_Fill_Point');
  const rimSpec = blenderSpec.lights.find((l) => l.name === 'Light_Rim_Point');
  const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x18202a, 0.75);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2df, 3.2);
  sun.position.copy(mapBlenderToThree(sunSpec.location_world));
  sun.target.position.copy(new THREE.Vector3(0.0, 0.5, 0.0));
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 25;
  sun.shadow.camera.left = -5.5;
  sun.shadow.camera.right = 5.5;
  sun.shadow.camera.top = 5.5;
  sun.shadow.camera.bottom = -5.5;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.PointLight(0xcce6ff, 95, 0, 2);
  fill.position.copy(mapBlenderToThree(fillSpec.location_world));
  scene.add(fill);
  const rim = new THREE.PointLight(0xffd9b3, 55, 0, 2);
  rim.position.copy(mapBlenderToThree(rimSpec.location_world));
  scene.add(rim);
  state.lights = { hemi, sun, fill, rim };

  // Fixed camera derived from Blender camera record.
  const fixedPos = mapBlenderToThree(camSpec.location_world);
  const fixedTarget = mapBlenderToThree(camSpec.target_world);
  const camera = new THREE.PerspectiveCamera(camSpec.vertical_fov_deg, aspect, camSpec.clip_start, camSpec.clip_end);
  function setCamera(pos, target) {
    camera.position.copy(pos);
    camera.up.set(0, 1, 0);
    camera.lookAt(target);
    camera.updateMatrixWorld(true);
    camera.updateProjectionMatrix();
  }
  setCamera(fixedPos, fixedTarget);
  state.camera = camera;
  state.fixedCamera = { position: fixedPos.clone(), target: fixedTarget.clone() };

  // Verify camera relation numerically in the browser.
  const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
  const expectedDir = fixedTarget.clone().sub(fixedPos).normalize();
  const dirAngle = Math.acos(Math.max(-1, Math.min(1, camDir.dot(expectedDir))));
  const expectedHFov = 2 * Math.atan((camSpec.sensor_width_mm / 2) / camSpec.lens_mm) * 180 / Math.PI;
  const expectedVFov = camSpec.vertical_fov_deg;
  state.fixedCameraCheck = {
    expected_position: vec3(fixedPos),
    actual_position: vec3(camera.position),
    expected_target: vec3(fixedTarget),
    position_error_m: camera.position.distanceTo(fixedPos),
    look_direction_angle_error_rad: Math.abs(dirAngle),
    expected_vertical_fov_deg: expectedVFov,
    actual_vertical_fov_deg: camera.fov,
    vertical_fov_error_deg: Math.abs(camera.fov - expectedVFov),
    expected_horizontal_fov_deg: expectedHFov,
    aspect_expected: aspect,
    aspect_actual: camera.aspect,
    aspect_error: Math.abs(camera.aspect - aspect),
    distance_camera_to_target_m: camera.position.distanceTo(fixedTarget),
    pass: camera.position.distanceTo(fixedPos) < 1e-6 && Math.abs(dirAngle) < 1e-6 && Math.abs(camera.fov - expectedVFov) < 1e-6,
  };

  // Collect world-space metrics for every imported mesh (before QA rotation).
  scene.updateMatrixWorld(true);
  const meshes = [];
  modelRoot.traverse((o) => {
    if (!o.isMesh) return;
    o.updateWorldMatrix(true, true);
    const worldPos = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
    const worldQuat = new THREE.Quaternion().setFromRotationMatrix(o.matrixWorld);
    const worldScale = new THREE.Vector3().setFromMatrixScale(o.matrixWorld);
    const box = new THREE.Box3().setFromObject(o, true);
    const size = new THREE.Vector3();
    box.getSize(size);
    const geom = o.geometry;
    geom.computeBoundingBox();
    const lb = geom.boundingBox;
    const mats = (Array.isArray(o.material) ? o.material : [o.material]).map((m) => ({
      name: m.name,
      color_linear_rgb: [round(m.color.r), round(m.color.g), round(m.color.b)],
      roughness: round(m.roughness),
      metalness: round(m.metalness),
      type: m.type,
    }));
    meshes.push({
      name: o.name,
      type: o.type,
      world_position: vec3(worldPos),
      world_quaternion_xyzw: [round(worldQuat.x), round(worldQuat.y), round(worldQuat.z), round(worldQuat.w)],
      world_scale: vec3(worldScale),
      world_aabb_min: vec3(box.min),
      world_aabb_max: vec3(box.max),
      world_aabb_dimensions: vec3(size),
      local_aabb_min: lb ? vec3(lb.min) : null,
      local_aabb_max: lb ? vec3(lb.max) : null,
      vertex_count: geom.attributes.position.count,
      normal_count: geom.attributes.normal ? geom.attributes.normal.count : 0,
      uv_count: geom.attributes.uv ? geom.attributes.uv.count : 0,
      index_count: geom.index ? geom.index.count : null,
      triangles: (geom.index ? geom.index.count : geom.attributes.position.count) / 3,
      materials: mats,
      material_names: mats.map((m) => m.name),
    });
  });
  meshes.sort((a, b) => a.name.localeCompare(b.name));

  state.metrics = {
    ok: true,
    three_revision: THREE.REVISION,
    loader: 'three/addons/loaders/GLTFLoader.js',
    glb_url: '/assets/test_scene.glb',
    gltf_asset: gltf.asset || null,
    gltf_scene_name: gltf.scene.name || null,
    gltf_scene_children: gltf.scene.children.map((c) => ({ name: c.name, type: c.type })),
    mesh_count: meshes.length,
    meshes,
    unique_material_names: [...new Set(meshes.flatMap((m) => m.material_names))].sort(),
    camera_fixed: state.fixedCameraCheck,
    webgl: glInfo,
    browser: {
      user_agent: navigator.userAgent,
      device_pixel_ratio: window.devicePixelRatio,
      canvas_client_width: renderer.domElement.clientWidth,
      canvas_client_height: renderer.domElement.clientHeight,
    },
    timing: { ...state.timing },
  };

  // Capture & pixel-difference machinery.
  let baselinePixels = null;
  let previousPixels = null;
  function capturePixels() {
    const w = renderer.domElement.width, h = renderer.domElement.height;
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let hash = 2166136261 >>> 0;
    let sumR = 0, sumG = 0, sumB = 0, nonDark = 0;
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i], g = px[i + 1], b = px[i + 2];
      hash ^= r; hash = Math.imul(hash, 16777619);
      hash ^= g; hash = Math.imul(hash, 16777619);
      hash ^= b; hash = Math.imul(hash, 16777619);
      sumR += r; sumG += g; sumB += b;
      if ((r + g + b) > 45) nonDark++;
    }
    const n = w * h;
    return { px, w, h, checksum: hash >>> 0, mean_rgb: [sumR / n, sumG / n, sumB / n], non_dark_ratio: nonDark / n };
  }
  function diff(a, b) {
    if (!a || !b || a.length !== b.length) return { changed_ratio: 1, mean_abs_diff: 255 };
    let changed = 0, absSum = 0;
    const n = a.length / 4;
    for (let i = 0; i < a.length; i += 4) {
      const dr = Math.abs(a[i] - b[i]), dg = Math.abs(a[i + 1] - b[i + 1]), db = Math.abs(a[i + 2] - b[i + 2]);
      if (Math.max(dr, dg, db) > 8) changed++;
      absSum += dr + dg + db;
    }
    return { changed_ratio: changed / n, mean_abs_diff: absSum / (n * 3) };
  }

  function renderAndCapture(label) {
    renderer.render(scene, camera);
    const pix = capturePixels();
    const rec = {
      label,
      canvas_width: pix.w,
      canvas_height: pix.h,
      rgba_fnv1a_checksum: pix.checksum,
      mean_rgb: pix.mean_rgb.map((v) => Math.round(v * 1e4) / 1e4),
      non_dark_ratio: Math.round(pix.non_dark_ratio * 1e6) / 1e6,
      camera_position: vec3(camera.position),
      camera_target: vec3(camera.lookAt ? state.lastTarget || fixedTarget : fixedTarget),
      model_root_rotation_y_rad: round(modelRoot.rotation.y),
      changed_ratio_vs_baseline: baselinePixels ? diff(baselinePixels, pix.px) : null,
      changed_ratio_vs_previous: previousPixels ? diff(previousPixels, pix.px) : null,
    };
    if (!baselinePixels) baselinePixels = pix.px.slice();
    previousPixels = pix.px.slice();
    state.captures.push(rec);
    return rec;
  }

  function snapshotPixelsData() {
    // No-op: screenshots are captured by the CDP driver with Page.captureScreenshot.
    return true;
  }

  window.__qaStep = async function (step) {
    try {
      if (step === 'baseline') {
        setCamera(fixedPos, fixedTarget);
        state.lastTarget = fixedTarget.clone();
        modelRoot.rotation.set(0, 0, 0);
        modelRoot.updateMatrixWorld(true);
        return { ok: true, step, record: renderAndCapture('baseline') };
      }
      if (step === 'camera_orbit_a' || step === 'camera_orbit_b') {
        const angleDeg = step === 'camera_orbit_a' ? 18 : -24;
        const lift = step === 'camera_orbit_a' ? 0.45 : -0.15;
        const rel = fixedPos.clone().sub(fixedTarget);
        const a = angleDeg * Math.PI / 180;
        const x = rel.x * Math.cos(a) + rel.z * Math.sin(a);
        const z = -rel.x * Math.sin(a) + rel.z * Math.cos(a);
        const y = rel.y + lift;
        const pos = new THREE.Vector3(fixedTarget.x + x, fixedTarget.y + y, fixedTarget.z + z);
        setCamera(pos, fixedTarget);
        state.lastTarget = fixedTarget.clone();
        modelRoot.rotation.set(0, 0, 0);
        modelRoot.updateMatrixWorld(true);
        return { ok: true, step, record: renderAndCapture(step) };
      }
      if (step === 'model_rotated') {
        setCamera(fixedPos, fixedTarget);
        state.lastTarget = fixedTarget.clone();
        modelRoot.rotation.set(0, 0.60, 0);
        modelRoot.updateMatrixWorld(true);
        return { ok: true, step, record: renderAndCapture(step) };
      }
      if (step === 'restore_baseline') {
        setCamera(fixedPos, fixedTarget);
        state.lastTarget = fixedTarget.clone();
        modelRoot.rotation.set(0, 0, 0);
        modelRoot.updateMatrixWorld(true);
        const rec = renderAndCapture('restore_baseline');
        return { ok: true, step, record: rec };
      }
      return { ok: false, error: 'unknown step: ' + step };
    } catch (e) {
      return { ok: false, step, error: String(e && e.stack || e) };
    }
  };
  window.__qaGetMetrics = () => state.metrics;
  window.__qaGetState = () => ({ phase: state.phase, error: state.error, timing: state.timing, captures: state.captures });

  state.phase = 'ready';
  document.getElementById('result').textContent = JSON.stringify({ ok: true, phase: 'ready' });
}

main().catch(fail);