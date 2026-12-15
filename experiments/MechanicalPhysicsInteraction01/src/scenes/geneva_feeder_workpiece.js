/* E综合场景: Geneva + Feeder + Dynamic Workpiece (Stage 14).
 *
 * 分工 (work package E):
 *   Geneva / feeder kinematics : frozen Stage13 + Stage11 data, read-only
 *   pusher                    : KINEMATIC_POSITION Rapier body driven by FeederKinematicBridge
 *   workpiece                 : DYNAMIC Rapier body (gravity/contact/friction), never hand-keyed
 *   table                     : STATIC
 *   Three.js                  : one-way sync; mechanism meshes follow data, workpiece follows physics
 *
 * Deterministic random access: seekFrame(f) rebuilds+replays physics to f (no state residue).
 * URL: ?frame=40&view=contact   views: overview|contact|workpiece|top
 */
import * as R from '../../node_modules/@dimforge/rapier3d-compat/dist/rapier.mjs';

const C = window.PHYS_CONST;
const { PhysicsWorldManager } = window.PHYS_WORLD;
const { PhysicsFrameDriver } = window.PHYS_DRIVER;
const Geo = window.PHYS_CONTACT_GEO;
const { PhysicsThreeAdapter } = window.PHYS_THREE_ADAPTER;
const { FeederKinematicBridge } = window.PHYS_FEEDER_BRIDGE;

const params = new URLSearchParams(location.search);
const START_FRAME = Math.max(0, Math.min(143, parseInt(params.get('frame') || '40', 10)));
const VIEW = params.get('view') || 'overview';

const feederData = window.FEEDER_DATA;
const genevaData = window.GENEVA_DATA;
const config = window.MULTI_SCENE_CONFIG;
const feederInst = config.instances.find(i => i.id === 'feeder');
const indexerInst = config.instances.find(i => i.id === 'indexer');

const IDX_WINDOWS = [[0, 14], [58, 72], [116, 129]];
function indexerState(f) {
  return IDX_WINDOWS.some(([a, b]) => f >= a && f <= b) ? 'INDEXING' : 'DWELL';
}

// ---------- Three scene (z-up) ----------
const THREE = window.THREE;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0e1116);
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.01, 20);
camera.up.set(0, 0, 1);

const VIEWS = {
  overview: { pos: [0.62, -0.78, 0.62], look: [0.18, 0, 0.06] },
  contact: { pos: [0.30, -0.30, 0.20], look: [0.285, 0, 0.035] },
  workpiece: { pos: [0.235, -0.20, 0.11], look: [0.235, 0, 0.02] },
  top: { pos: [0.20, 0.001, 0.95], look: [0.20, 0, 0] }
};
function applyView(name) {
  const v = VIEWS[name] || VIEWS.overview;
  // Straight-down view cannot use z as screen-up (parallel to view dir); use +Y there.
  camera.up.set(...(name === 'top' ? [0, 1, 0] : [0, 0, 1]));
  camera.position.set(...v.pos);
  camera.lookAt(...v.look);
}
applyView(VIEW);

scene.add(new THREE.AmbientLight(0xffffff, 0.55));
const key = new THREE.DirectionalLight(0xffffff, 1.1);
key.position.set(0.4, -0.5, 0.9);
key.castShadow = true;
scene.add(key);
const fill = new THREE.DirectionalLight(0x88bbff, 0.35);
fill.position.set(-0.4, 0.4, 0.5);
scene.add(fill);

function boxMesh(size, color, pos, opts = {}) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(size[0], size[1], size[2]),
    new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.6, metalness: opts.metalness ?? 0.15 })
  );
  m.position.set(...pos);
  if (opts.rotZ) m.rotation.z = opts.rotZ;
  m.castShadow = true; m.receiveShadow = true;
  scene.add(m);
  return m;
}

// table + contextual guide rail (visual only)
boxMesh([1.2, 0.6, 0.04], 0x2a313c, [0.25, 0, -0.02], { roughness: 0.85 });
boxMesh([0.42, 0.05, 0.012], 0x1b212a, [0.30, -0.015, 0.006], { roughness: 0.9 });
// station marker at x=.2225
boxMesh([0.012, 0.10, 0.004], 0x3a6ea5, [0.2225, 0, 0.002], { roughness: 0.7 });

// workpiece (physics-owned)
const WP_SIZE = [0.09, 0.024, 0.014];
const workpieceMesh = boxMesh(WP_SIZE, 0xff9a3c, [0.26127, 0, WP_SIZE[2] / 2], { roughness: 0.45, metalness: 0.25 });

// pusher / slider (kinematic visual)
const PUSH_HALF = [0.0275, 0.021, 0.020];
const pusherMesh = boxMesh(PUSH_HALF.map(h => h * 2), 0xd64550, [0.3458, -0.015, 0.022], { roughness: 0.5, metalness: 0.3 });
boxMesh([0.06, 0.05, 0.03], 0x8a94a3, [0.495, 0, 0.022], { roughness: 0.6, metalness: 0.4 }); // mount bracket

// ---- Geneva visual group (data-driven) ----
const idxMount = indexerInst.mount;
const genevaGroup = new THREE.Group();
genevaGroup.position.set(...idxMount.position);
genevaGroup.rotation.z = C.degToRad(idxMount.rotation_z_deg);
scene.add(genevaGroup);

const gGeom = genevaData.geometry;
// wheelSpin separates the fixed axis orientation (cylinder Y -> world Z via child X tilt)
// from the indexed spin about world Z; slots are children so they rotate with the wheel.
const wheelSpin = new THREE.Group();
wheelSpin.position.set(gGeom.wheel_center_m[0], gGeom.wheel_center_m[1], gGeom.thickness_m / 2 + 0.004);
genevaGroup.add(wheelSpin);
const wheelMat = new THREE.MeshStandardMaterial({ color: 0x5b7fa6, roughness: 0.45, metalness: 0.5 });
const wheel = new THREE.Mesh(new THREE.CylinderGeometry(gGeom.wheel_radius_m, gGeom.wheel_radius_m, gGeom.thickness_m, 48), wheelMat);
wheel.rotation.x = Math.PI / 2; // cylinder Y axis -> Z
wheel.castShadow = true;
wheelSpin.add(wheel);
// slots
gGeom.slot_angles_rad.forEach(a => {
  const slot = new THREE.Mesh(new THREE.BoxGeometry(gGeom.wheel_radius_m * 0.82, 0.018, gGeom.thickness_m + 0.004),
    new THREE.MeshStandardMaterial({ color: 0x11161c, roughness: 0.9 }));
  const mid = gGeom.wheel_radius_m * 0.52;
  slot.position.set(Math.cos(a) * mid, Math.sin(a) * mid, 0.002);
  slot.rotation.z = a;
  wheelSpin.add(slot);
});
const crank = new THREE.Group();
crank.position.set(0, 0, gGeom.thickness_m / 2 + 0.01);
genevaGroup.add(crank);
const arm = new THREE.Mesh(new THREE.BoxGeometry(gGeom.pin_orbit_radius_m, 0.02, 0.014),
  new THREE.MeshStandardMaterial({ color: 0xd8b14a, roughness: 0.4, metalness: 0.4 }));
arm.position.x = gGeom.pin_orbit_radius_m / 2;
crank.add(arm);
const pin = new THREE.Mesh(new THREE.CylinderGeometry(gGeom.pin_radius_m, gGeom.pin_radius_m, 0.03, 20),
  new THREE.MeshStandardMaterial({ color: 0xffe08a, roughness: 0.3, metalness: 0.6 }));
pin.rotation.x = Math.PI / 2;
pin.position.set(gGeom.pin_orbit_radius_m, 0, 0.006);
crank.add(pin);

// ---------- physics ----------
const bridge = new FeederKinematicBridge({
  data: feederData,
  speed: feederInst.time_map.speed,
  offset: feederInst.time_map.offset_frames,
  mount: feederInst.mount,
  bodyId: 'pusher'
});

let manager, driver, adapter;
const hud = document.getElementById('hud');

async function initPhysics() {
  manager = await new PhysicsWorldManager({ rapier: R, physicsHz: 120, enableContactForces: false }).init(R);
  manager.createBody({
    id: 'table', role: 'STATIC', translation: [0.25, 0, -0.02],
    shapes: [{ type: 'box', halfExtents: [0.6, 0.3, 0.02], friction: 0.65 }]
  });
  const hx = WP_SIZE[0] / 2, hy = WP_SIZE[1] / 2, hz = WP_SIZE[2] / 2;
  manager.createBody({
    id: 'workpiece', role: 'DYNAMIC', translation: [0.26127, 0, hz],
    ccd: true, linearDamping: 0.05, angularDamping: 0.08,
    shapes: [{ type: 'box', halfExtents: [hx, hy, hz], density: 1000, friction: 0.45, restitution: 0.05 }]
  });
  manager.createBody({
    id: 'pusher', role: 'KINEMATIC_POSITION',
    translation: bridge.poseAt(0).translation, rotation: bridge.poseAt(0).rotation,
    shapes: [{ type: 'box', halfExtents: PUSH_HALF, friction: 0.55 }]
  });
  adapter = new PhysicsThreeAdapter({ registry: manager.registry, THREE });
  adapter.bind('workpiece', workpieceMesh);

  driver = new PhysicsFrameDriver({
    manager, fps: 24, substeps: 5, maxFrames: 143,
    kinematicProvider: bridge.provider()
  });
  driver.reset();
}

function updateMechanismVisuals(f) {
  // Geneva from frozen data (read-only)
  const gf = genevaData.frames[Math.min(143, Math.max(0, Math.round(f)))];
  const parts = gf.mechanism.parts;
  wheelSpin.rotation.z = parts.geneva_wheel.angle_rad;
  crank.rotation.z = parts.drive_crank.angle_rad;
  // Feeder pusher from bridge world pose (same values fed to the kinematic body)
  const pose = bridge.poseAt(f);
  pusherMesh.position.set(...pose.translation);
  const q = pose.rotation;
  pusherMesh.quaternion.set(q.x, q.y, q.z, q.w);
}

function renderHud(f, wpState, gap) {
  const state = indexerState(f);
  const contact = Geo.isNearContact(gap, 0.001);
  hud.innerHTML =
    `<b>Stage14</b> Geneva + Feeder + Dynamic Workpiece<br>` +
    `frame ${f} / 143 · ${(f / 24).toFixed(2)}s · indexer <b>${state}</b><br>` +
    `feeder data idx ${bridge.dataIndexAt(f).toFixed(1)} (offset 29)<br>` +
    `workpiece x ${wpState.translation[0].toFixed(4)} m · v ${Math.hypot(...wpState.linearVelocity).toFixed(3)} m/s<br>` +
    `signed gap ${(gap * 1000).toFixed(1)} mm · ` +
    (contact ? `<b style="color:#ff8a8a">CONTACT</b>` : `separated`);
}

async function seekFrame(target) {
  const f = Math.max(0, Math.min(143, Math.round(target)));
  const res = driver.gotoFrame(f, { replay: true }); // residue-free fresh replay
  adapter.sync(res.bodies, { onlyRoles: ['DYNAMIC'] });
  updateMechanismVisuals(f);
  const wp = res.bodies.workpiece;
  const pp = res.bodies.pusher;
  const yaw = Geo.yawFromQuatZ(wp.rotation);
  const gap = Geo.signedXGap(
    pp.translation[0], Geo.projectedHalfX(PUSH_HALF, 0),
    wp.translation[0], Geo.projectedHalfX([WP_SIZE[0] / 2, WP_SIZE[1] / 2], yaw));
  renderHud(f, wp, gap);
  renderer.render(scene, camera);
  window.__currentFrame = f;
  return { frame: f, workpiece_x: wp.translation[0], gap, rendered: true };
}

window.seekFrame = seekFrame;
window.setView = (name) => { applyView(name); renderer.render(scene, camera); return name; };
window.__sceneInfo = { views: Object.keys(VIEWS), startFrame: START_FRAME, view: VIEW };

(async () => {
  await R.init();
  await initPhysics();
  await seekFrame(START_FRAME);
  document.title = `READY ${START_FRAME} ${VIEW}`;
  window.__ready = true;
  window.dispatchEvent(new Event('stage14-ready'));
  // idle render loop (no physics advance; keeps camera resize responsive)
  function loop() { renderer.render(scene, camera); requestAnimationFrame(loop); }
  loop();
})();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
