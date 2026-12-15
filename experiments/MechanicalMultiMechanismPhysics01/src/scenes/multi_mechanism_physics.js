/* Stage 15 unified Three.js scene: Geneva indexer + crank-slider feeder + dynamic workpiece.
 *
 * Rendering contract (see knowledge/MULTI_MECHANISM_PHYSICS_ARCHITECTURE.md):
 *   Master timeline -> frozen mechanism data -> kinematic bodies -> Rapier -> dynamic workpiece
 *   -> physics states -> this file (one-way read).
 * The scene NEVER writes a dynamic body transform. Workpiece/staged meshes are copied from
 * `manager.bodyState()` after the step; mechanism meshes are copied from the same bridges that
 * feed the kinematic bodies. The camera is static for the whole verification clip: any apparent
 * part motion in the MP4 is therefore not a camera move.
 *
 * URL: ?frame=N&view=overview|contact|zone|geneva
 */
import * as R from '../../node_modules/@dimforge/rapier3d-compat/dist/rapier.mjs';

const cfg = window.STAGE15_CONFIG;
const RT = window.STAGE15_RUNTIME;
const C = window.PHYS_CONST;
const THREE = window.THREE;

const deps = {
  PhysicsWorldManager: window.PHYS_WORLD.PhysicsWorldManager,
  PhysicsFrameDriver: window.PHYS_DRIVER.PhysicsFrameDriver,
  FeederKinematicBridge: window.PHYS_FEEDER_BRIDGE.FeederKinematicBridge,
  ContactGeometry: window.PHYS_CONTACT_GEO
};

const params = new URLSearchParams(location.search);
const START_FRAME = Math.max(0, Math.min(cfg.TIMING.last_frame, parseInt(params.get('frame') || '0', 10)));
const VIEW = params.get('view') || 'overview';

/* ---------------------------------------------------------------- renderer / scene ------------ */
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0e1116);
const camera = new THREE.PerspectiveCamera(cfg.VIEWS.overview.fov, window.innerWidth / window.innerHeight, 0.005, 20);
camera.up.set(0, 0, 1);

let currentView = VIEW;
function applyView(name) {
  const v = cfg.VIEWS[name] || cfg.VIEWS.overview;
  camera.fov = v.fov;
  camera.updateProjectionMatrix();
  camera.position.set(v.pos[0], v.pos[1], v.pos[2]);
  camera.up.set(0, 0, 1);
  camera.lookAt(v.look[0], v.look[1], v.look[2]);
  camera.updateMatrixWorld(true);
  currentView = name;
}
applyView(VIEW);

scene.add(new THREE.AmbientLight(0xffffff, 0.68));
const key = new THREE.DirectionalLight(0xffffff, 1.25);
key.position.set(0.5, -0.6, 1.0);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
scene.add(key);
const fill = new THREE.DirectionalLight(0x88bbff, 0.35);
fill.position.set(-0.5, 0.5, 0.6);
scene.add(fill);
const rim = new THREE.DirectionalLight(0xffd9a0, 0.25);
rim.position.set(0.1, 0.9, 0.4);
scene.add(rim);

function box(size, color, pos, opts) {
  opts = opts || {};
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(size[0], size[1], size[2]),
    new THREE.MeshStandardMaterial({
      color: color,
      roughness: opts.roughness === undefined ? 0.6 : opts.roughness,
      metalness: opts.metalness === undefined ? 0.2 : opts.metalness,
      transparent: !!opts.opacity,
      opacity: opts.opacity === undefined ? 1 : opts.opacity
    })
  );
  m.position.set(pos[0], pos[1], pos[2]);
  if (opts.rotZ) m.rotation.z = opts.rotZ;
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
  return m;
}

/* ---------------------------------------------------------------- static station -------------- */
box([1.2, 0.6, 0.04], cfg.COLORS.table, [0.25, 0, -0.02], { roughness: 0.9 });
cfg.RAILS.forEach(r => box([r.half_m[0] * 2, r.half_m[1] * 2, r.half_m[2] * 2], cfg.COLORS.rail, r.center_m, { roughness: 0.75 }));

/* receiver zone: translucent volume + floor outline (visual only, never a collider) */
const zoneW = cfg.ZONE.x_m[1] - cfg.ZONE.x_m[0];
const zoneD = cfg.ZONE.y_m[1] - cfg.ZONE.y_m[0];
const zoneH = 0.016;
const zoneVol = box([zoneW, zoneD, zoneH], cfg.COLORS.zone, [(cfg.ZONE.x_m[0] + cfg.ZONE.x_m[1]) / 2, 0, zoneH / 2], { opacity: 0.13, roughness: 1 });
zoneVol.castShadow = false;
const zoneEdge = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(zoneW, zoneD, 0.001)),
  new THREE.LineBasicMaterial({ color: cfg.COLORS.zone })
);
zoneEdge.position.set((cfg.ZONE.x_m[0] + cfg.ZONE.x_m[1]) / 2, 0, 0.0015);
scene.add(zoneEdge);

/* ---------------------------------------------------------------- dynamic bodies -------------- */
const wpSize = cfg.WORKPIECE.size_m;
const workpieceMesh = box(wpSize, cfg.COLORS.workpiece, cfg.WORKPIECE.start_translation_m, { roughness: 0.45, metalness: 0.3 });
const stagedMesh = box(cfg.STAGED_WORKPIECE.size_m, cfg.COLORS.staged, cfg.STAGED_WORKPIECE.translation_m, { roughness: 0.6, metalness: 0.25 });

/* pusher (kinematic) + outboard slider guide */
const pusherMesh = box([cfg.PUSHER.half_m[0] * 2, cfg.PUSHER.half_m[1] * 2, cfg.PUSHER.half_m[2] * 2],
  cfg.COLORS.pusher, [0.3458, -0.015, 0.022], { roughness: 0.5, metalness: 0.35 });
box([0.05, 0.08, 0.06], 0x8a94a3, [0.50, -0.015, 0.022], { roughness: 0.7, metalness: 0.4 });

/* ---------------------------------------------------------------- Geneva (data driven) -------- */
const idxMount = window.MULTI_SCENE_CONFIG.instances.find(i => i.id === 'indexer').mount;
const genevaGroup = new THREE.Group();
genevaGroup.position.set(idxMount.position[0], idxMount.position[1], 0);
genevaGroup.rotation.z = C.degToRad(idxMount.rotation_z_deg);
scene.add(genevaGroup);

const geo = window.GENEVA_DATA.geometry;
const wheelCenterLocal = geo.wheel_center_m;
const wheelGroup = new THREE.Group();
wheelGroup.position.set(wheelCenterLocal[0], wheelCenterLocal[1], cfg.GENEVA.z_center_m);
genevaGroup.add(wheelGroup);

const wheelMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(geo.wheel_radius_m, geo.wheel_radius_m, geo.thickness_m, 64),
  new THREE.MeshStandardMaterial({ color: cfg.COLORS.wheel, roughness: 0.45, metalness: 0.45 })
);
wheelMesh.rotation.x = Math.PI / 2;   // cylinder Y axis -> world Z
wheelMesh.castShadow = true;
wheelGroup.add(wheelMesh);
// slot grooves (visual approximation of the frozen geometry; the collider is a sensor disc)
geo.slot_angles_rad.forEach(a => {
  const slot = new THREE.Mesh(
    new THREE.BoxGeometry(geo.wheel_radius_m * 0.86, 0.019, geo.thickness_m + 0.0015),
    new THREE.MeshStandardMaterial({ color: 0x101418, roughness: 0.95 })
  );
  slot.position.set(Math.cos(a) * geo.wheel_radius_m * 0.52, Math.sin(a) * geo.wheel_radius_m * 0.52, 0);
  slot.rotation.z = a;
  wheelGroup.add(slot);
});
const hub = new THREE.Mesh(
  new THREE.CylinderGeometry(geo.slot_inner_radius_m * 0.75, geo.slot_inner_radius_m * 0.75, geo.thickness_m * 1.4, 24),
  new THREE.MeshStandardMaterial({ color: 0x9fb3c6, roughness: 0.35, metalness: 0.7 })
);
hub.rotation.x = Math.PI / 2;
wheelGroup.add(hub);

const crankGroup = new THREE.Group();
crankGroup.position.set(0, 0, cfg.GENEVA.z_center_m + geo.thickness_m / 2 + 0.004);
genevaGroup.add(crankGroup);
const crankArm = new THREE.Mesh(
  new THREE.BoxGeometry(geo.pin_orbit_radius_m, 0.022, 0.012),
  new THREE.MeshStandardMaterial({ color: cfg.COLORS.crank, roughness: 0.4, metalness: 0.5 })
);
crankArm.position.x = geo.pin_orbit_radius_m / 2;
crankArm.castShadow = true;
crankGroup.add(crankArm);
const crankPin = new THREE.Mesh(
  new THREE.CylinderGeometry(geo.pin_radius_m, geo.pin_radius_m, 0.032, 18),
  new THREE.MeshStandardMaterial({ color: cfg.COLORS.pin, roughness: 0.3, metalness: 0.65 })
);
crankPin.rotation.x = Math.PI / 2;
crankPin.position.set(geo.pin_orbit_radius_m, 0, 0.006);
crankGroup.add(crankPin);
// pedestal
const pedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(geo.wheel_radius_m * 0.28, geo.wheel_radius_m * 0.34, 0.03, 28),
  new THREE.MeshStandardMaterial({ color: 0x39424f, roughness: 0.8 })
);
pedestal.rotation.x = Math.PI / 2;
pedestal.position.set(wheelCenterLocal[0], wheelCenterLocal[1], -0.004);
pedestal.castShadow = true;
genevaGroup.add(pedestal);

/* ---------------------------------------------------------------- grid + axes ----------------- */
const grid = new THREE.GridHelper(1.2, 48, 0x1c2430, 0x161c26);
grid.rotation.x = Math.PI / 2;
grid.position.set(0.25, 0, -0.021);
scene.add(grid);

/* ---------------------------------------------------------------- runtime --------------------- */
const hud = document.getElementById('hud');
const verdictEl = document.getElementById('verdict');
let runtime = null;
let lastRec = null;

async function makeRuntime(scenario) {
  const rt = new RT.MultiMechanismPhysicsRuntime({
    rapier: R,
    deps: deps,
    data: {
      feeder: window.FEEDER_DATA,
      geneva: window.GENEVA_DATA,
      sceneConfig: window.MULTI_SCENE_CONFIG
    },
    config: cfg,
    scenario: scenario || { id: 'browser' }
  });
  await rt.boot(window.STAGE15_GENEVA_BRIDGE.GenevaKinematicBridge);
  return rt;
}

async function init() {
  runtime = await makeRuntime({ id: 'browser' });
}

function syncDynamic(id, mesh) {
  const s = runtime.manager.bodyState(id);
  mesh.position.set(s.translation[0], s.translation[1], s.translation[2]);
  mesh.quaternion.set(s.rotation[0], s.rotation[1], s.rotation[2], s.rotation[3]);
}

function syncMechanisms(f) {
  /* The rendered feeder pose follows the SCHEDULED clock, not the raw master frame: a held feeder
   * must look held on screen too (never a render that agrees with the engine only by accident). */
  const pose = runtime.feederClock.poseAt(f);
  pusherMesh.position.set(pose.translation[0], pose.translation[1], pose.translation[2]);
  const q = pose.rotation;
  pusherMesh.quaternion.set(q.x, q.y, q.z, q.w);
  wheelGroup.rotation.z = runtime.genevaBridge.appliedAngleAt(f);
  crankGroup.rotation.z = runtime.genevaBridge.crankAngleAt(f);
}

function renderHud(rec) {
  const cyc = runtime.fsm.cycles;
  const lastCycle = cyc.length ? cyc[cyc.length - 1] : null;
  hud.innerHTML =
    `<b>Stage15</b> Geneva index + crank-slider feed + Rapier workpiece\n` +
    `frame ${rec.frame}/${cfg.TIMING.last_frame}  t=${rec.time_s.toFixed(3)}s  step ${rec.physics_step}  (5 sub/frame @120Hz)\n` +
    `state <b>${rec.state}</b>  cycle ${rec.cycle === null ? '-' : rec.cycle}  geneva ${rec.geneva.angle_deg.toFixed(1)}°  delay ${rec.geneva.delay_frames}\n` +
    `pusher face ${rec.pusher.face_x.toFixed(4)} m  rate ${(rec.pusher.rate_m_per_frame * 1000).toFixed(2)} mm/f\n` +
    `part x ${rec.workpiece.x.toFixed(4)} m  v ${rec.workpiece.speed.toFixed(3)} m/s  gap ${rec.pusher.gap_mm === null ? '-' : rec.pusher.gap_mm.toFixed(1)} mm\n` +
    `zone ${rec.workpiece.in_zone ? 'INSIDE' : 'outside'}  rest ${rec.workpiece.at_rest ? 'YES' : 'no'}  validator ${rec.validation.status}`;
  verdictEl.textContent = lastCycle
    ? `last verdict: cycle ${lastCycle.index} -> ${lastCycle.verdict} (frame ${lastCycle.verdict_frame}) · delivered ${runtime.fsm.deliveredCount}`
    : 'no completed cycle yet';
}

function render(f) {
  syncDynamic(cfg.WORKPIECE.id, workpieceMesh);
  syncDynamic(cfg.STAGED_WORKPIECE.id, stagedMesh);
  syncMechanisms(f);
  renderer.render(scene, camera);
}

/** Deterministic frame access: +1 advances the live world, anything else replays from spec. */
function seekFrame(target) {
  const f = Math.max(0, Math.min(cfg.TIMING.last_frame, Math.round(target)));
  let rec;
  if (f === runtime.frame + 1) rec = runtime.advanceOneFrame();
  else rec = runtime.gotoFrame(f, { replay: true });
  lastRec = rec;
  renderHud(rec);
  render(f);
  window.__currentFrame = f;
  return {
    frame: f,
    state: rec.state,
    cycle: rec.cycle,
    workpiece_x: rec.workpiece.x,
    workpiece_y: rec.workpiece.y,
    workpiece_speed: rec.workpiece.speed,
    gap: rec.pusher.gap_mm === null ? null : rec.pusher.gap_mm / 1000,
    gap_mm: rec.pusher.gap_mm,
    in_zone: rec.workpiece.in_zone,
    validation: rec.validation.status,
    hash: rec.hash,
    delivered: runtime.fsm.deliveredCount,
    cycles: runtime.fsm.cycles.map(c => ({ index: c.index, verdict: c.verdict }))
  };
}

window.seekFrame = seekFrame;
window.setView = (name) => { applyView(name); render(window.__currentFrame || 0); return name; };
window.__cameraProbe = () => ({
  view: currentView,
  position: camera.position.toArray().map(v => +v.toFixed(9)),
  quaternion: camera.quaternion.toArray().map(v => +v.toFixed(9)),
  fov: camera.fov
});
window.__scene = {
  probe: window.__cameraProbe,
  /** Camera pose observed AFTER rendering frame f (camera is static by design). */
  probeAt(f) { seekFrame(f); return window.__cameraProbe(); },
  setView: window.setView,
  info: () => ({ triangles: renderer.info.render.triangles, calls: renderer.info.render.calls }),
  pixelSample: () => {
    const c = document.createElement('canvas');
    c.width = 160; c.height = 90;
    const ctx = c.getContext('2d');
    ctx.drawImage(renderer.domElement, 0, 0, 160, 90);
    const d = ctx.getImageData(0, 0, 160, 90).data;
    const set = new Set();
    for (let i = 0; i < d.length; i += 4) set.add((d[i] >> 3) + '_' + (d[i + 1] >> 3) + '_' + (d[i + 2] >> 3));
    return set.size;
  }
};
window.__stage15 = {
  get runtime() { return runtime; },
  seekFrame,
  setView: window.setView,
  probe: window.__cameraProbe,
  config: cfg,
  /** Full sequential walk in the browser, for Node/browser parity checks. */
  async runAll() {
    runtime.reset();
    const out = [];
    for (let f = 0; f <= cfg.TIMING.last_frame; f++) {
      const rec = f === 0 ? runtime.trace[0] : runtime.advanceOneFrame();
      out.push({ frame: rec.frame, hash: rec.hash, x: +rec.workpiece.x.toFixed(6), state: rec.state, validation: rec.validation.status });
    }
    return {
      frames: out.length,
      hashes: out.map(o => o.hash),
      final_x: out[out.length - 1].x,
      states: out.map(o => o.state),
      validations: out.map(o => o.validation),
      delivered: runtime.fsm.deliveredCount,
      cycles: runtime.fsm.cycles.map(c => ({ index: c.index, verdict: c.verdict, verdict_frame: c.verdict_frame, zone_entry_frame: c.zone_entry_frame }))
    };
  },
  /**
   * Build a second, independent runtime in the browser and run it with scenario overrides.
   * Used by the browser QA to prove the interlock holds in the browser build too, not only in Node.
   */
  async runScenario(overrides) {
    const rt = await makeRuntime(Object.assign({ id: 'browser-scenario' }, overrides || {}));
    rt.walk(cfg.TIMING.last_frame);
    const s = rt.summary();
    const overlap = rt.trace.filter(r => r.geneva.moving &&
      r.pusher.rate_m_per_frame < -cfg.PROCESS.advance_rate_tol_m_per_frame &&
      r.pusher.face_x < cfg.PROCESS.lane_x_m[1]).length;
    const out = {
      scenario: s.scenario,
      index_starts: s.geneva.index_starts,
      delay_frames: s.geneva.delay_frames,
      delivered: s.process.delivered_count,
      violations: s.process.violations.map(v => v.code),
      deferrals: s.schedule.deferrals,
      feed_holds: s.schedule.feed_holds,
      requests: s.schedule.requests,
      mid_stroke_holds: s.schedule.mid_stroke_holds,
      overlap_frames: overlap,
      frames: rt.trace.length,
      final_hash: rt.trace[rt.trace.length - 1].hash
    };
    await rt.manager.destroy();
    return out;
  }
};

(async () => {
  await R.init();
  await init();
  await seekFrame(START_FRAME);
  document.title = `READY ${START_FRAME} ${VIEW}`;
  window.__ready = true;
  window.dispatchEvent(new Event('stage15-ready'));
  function loop() { renderer.render(scene, camera); requestAnimationFrame(loop); }
  loop();
})().catch(e => {
  hud.textContent = 'INIT FAILED: ' + (e && e.message ? e.message : e);
  document.title = 'FAILED';
  window.__initError = String(e && e.stack || e);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});