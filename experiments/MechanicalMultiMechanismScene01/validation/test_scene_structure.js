/* Stage 13 - scene structure / namespace / completeness suite.
 *
 * What it proves (requirements 3.1-3.10, 4.A):
 *   * both mechanisms live in ONE THREE.Scene, each with its own root and local frame;
 *   * every object is addressed by a unique global id, although 5 local ids collide;
 *   * the scene owns exactly one camera rig and one light rig - no mechanism creates any;
 *   * a frame that is missing a required part is refused BEFORE anything is written, so no
 *     mechanism can keep the previous frame's transform;
 *   * static parts are never written by a frame (their world matrix stays at rest);
 *
 * Run:  node validation/test_scene_structure.js
 * Out:  validation/scene_structure_results.json
 */
'use strict';

const H = require('./_harness');
const THREE = H.THREE;

const { manager, scene, camera, config } = H.buildScene({});
const idx = manager.registry.get('indexer');
const fed = manager.registry.get('feeder');

// ---------------------------------------------------------------- hierarchy
H.check('two_instances_registered', manager.registry.ids().length === 2,
        manager.registry.ids().join(','));
H.check('both_mounted_under_same_scene',
        idx.mountRoot.parent === scene && fed.mountRoot.parent === scene,
        'indexer.parent=' + (idx.mountRoot.parent && idx.mountRoot.parent.type) +
        ' feeder.parent=' + (fed.mountRoot.parent && fed.mountRoot.parent.type));
H.check('each_instance_has_own_root',
        idx.mountRoot !== fed.mountRoot && idx.geometryRoot !== fed.geometryRoot,
        'distinct Group objects');
H.check('instance_roots_carry_mount_transform',
        Math.abs(idx.mountRoot.rotation.z - Math.PI / 4) < 1e-12 &&
        Math.abs(fed.mountRoot.rotation.z - Math.PI) < 1e-12 &&
        Math.abs(fed.mountRoot.position.z - config.instances.find(i=>i.id==='feeder').mount.position[2]) < 1e-12,
        'indexer rotZ=' + (idx.mountRoot.rotation.z * 180 / Math.PI).toFixed(3) + ' deg, ' +
        'feeder rotZ=' + (fed.mountRoot.rotation.z * 180 / Math.PI).toFixed(3) + ' deg, ' +
        'feeder z=' + fed.mountRoot.position.z);

// ---------------------------------------------------------------- namespace
const ns = manager.namespace;
const nsd = ns.describe();
const gids = ns.ids();
H.check('global_ids_unique', new Set(gids).size === gids.length, gids.length + ' ids');
H.check('global_ids_namespaced', gids.every(g => g.indexOf('::') > 0));
H.check('shared_local_ids_disambiguated', nsd.shared_local_ids_disambiguated.length >= 4,
        nsd.shared_local_ids_disambiguated.join(','));
const baseIdx = ns.globalId('IDX', 'base_frame');
const baseFeed = ns.globalId('FEED', 'base_frame');
H.check('same_local_id_two_objects',
        ns.get(baseIdx).object !== ns.get(baseFeed).object &&
        ns.get(baseIdx).object.name === 'IDX::base_frame' &&
        ns.get(baseFeed).object.name === 'FEED::base_frame',
        'IDX::base_frame vs FEED::base_frame are distinct Object3D');

// duplicate namespace must be refused
let dupErr = null;
try {
  ns.registerInstance({ instance_id: 'clone', namespace: 'IDX', parts: {} });
} catch (e) { dupErr = e; }
H.check('duplicate_namespace_rejected', dupErr && dupErr.code === 'DUPLICATE_NAMESPACE',
        dupErr && dupErr.code);

// ---------------------------------------------------------------- roles
const roleCounts = manager.describe().instances.map(i => i.roles);
H.check('roles_from_stage12_manifests',
        roleCounts[0].REQUIRED_DYNAMIC === 3 && roleCounts[1].REQUIRED_DYNAMIC === 4,
        JSON.stringify(roleCounts));
H.check('camera_never_a_mechanism_part',
        gids.every(g => idx.registry.entries[g] ? idx.registry.entries[g].role !== 'CAMERA' : true) &&
        fed.registry.order.every(g => fed.registry.entries[g].role !== 'CAMERA'),
        'no CAMERA-role entry inside either mechanism registry');

// ---------------------------------------------------------------- one camera / one light rig
const lights = [];
scene.traverse(o => { if (o.isLight) lights.push(o); });
H.check('scene_level_lights_only', lights.length === config.scene.lights.length,
        lights.length + ' lights == config ' + config.scene.lights.length);
let instanceLights = 0;
[idx, fed].forEach(inst => inst.mountRoot.traverse(o => { if (o.isLight) instanceLights++; }));
H.check('no_mechanism_creates_lights', instanceLights === 0, instanceLights);

const camBefore = [camera.position.x, camera.position.y, camera.position.z,
                   camera.quaternion.x, camera.quaternion.y, camera.quaternion.z, camera.quaternion.w];
for (let f = 0; f < 12; f++) manager.applyMasterFrame(f, { cameraMode: 'off' });
const camAfter = [camera.position.x, camera.position.y, camera.position.z,
                  camera.quaternion.x, camera.quaternion.y, camera.quaternion.z, camera.quaternion.w];
H.check('frame_application_never_writes_camera',
        camBefore.every((v, i) => v === camAfter[i]), JSON.stringify(camAfter));

// ---------------------------------------------------------------- static parts stay at rest
const statics = ['IDX::base_frame', 'IDX::drive_axis', 'IDX::wheel_axis',
                 'FEED::base_frame', 'FEED::drive_axis'];
const restBefore = {};
statics.forEach(gid => {
  const inst = gid.indexOf('IDX::') === 0 ? idx : fed;
  restBefore[gid] = Array.from(inst.registry.entries[gid].object.matrixWorld.elements);
});
for (const f of [0, 20, 40, 60, 80, 100, 120, 143]) manager.applyMasterFrame(f, { cameraMode: 'off' });
let staticDrift = 0;
statics.forEach(gid => {
  const inst = gid.indexOf('IDX::') === 0 ? idx : fed;
  const now = inst.registry.entries[gid].object.matrixWorld.elements;
  for (let i = 0; i < 16; i++) staticDrift = Math.max(staticDrift, Math.abs(now[i] - restBefore[gid][i]));
});
H.check('static_parts_never_driven', staticDrift < 1e-12, 'max drift ' + staticDrift.toExponential(3));

// ---------------------------------------------------------------- per-frame coverage
const state = manager.timeline.evaluate(36);
state.payload = manager.carrier.poseAt(36);
const rep = manager.driver.validateAll(state, {});
H.check('all_required_parts_present',
        rep.ok && rep.per_instance.every(i => i.violations === 0),
        JSON.stringify(rep.per_instance.map(i => ({ id: i.instance_id, driven: i.driven.length,
                                                     static: i.static_checked }))));
H.check('driven_counts_match_roles',
        rep.per_instance[0].driven.length === 3 && rep.per_instance[1].driven.length === 5,
        'indexer 3 dynamic, feeder 4 dynamic + 1 optional reference');

// ---------------------------------------------------------------- all-or-nothing
function clone(o) { return JSON.parse(JSON.stringify(o)); }
manager.applyMasterFrame(36, { cameraMode: 'off' });
const before = manager.driver.hash(manager.driver.snapshot().parts);

function corruptAndApply(mutator) {
  const s = manager.timeline.evaluate(36);
  s.payload = manager.carrier.poseAt(36);
  const copy = clone({ instances: Object.keys(s.instances).reduce((acc, k) => {
    acc[k] = { instance_id: s.instances[k].instance_id,
               data_frame: s.instances[k].data_frame,
               time_s: s.instances[k].time_s,
               frame_state: s.instances[k].frame_state };
    return acc;
  }, {}) });
  const s2 = Object.assign({}, s, { instances: copy.instances });
  mutator(s2);
  try {
    manager.driver.applyFrame(s2, {});
    return { threw: false };
  } catch (e) {
    return { threw: true, code: e.code,
             violations: (e.report && e.report.violations) || [] };
  }
}

const missFeeder = corruptAndApply(s => { delete s.instances.feeder.frame_state.mechanism.parts.slider; });
const afterMiss = manager.driver.hash(manager.driver.snapshot().parts);
H.check('missing_feeder_part_rejected', missFeeder.threw && missFeeder.code === 'SCENE_FRAME_INTEGRITY' &&
        missFeeder.violations.some(v => v.instance_id === 'feeder' && v.code === 'MISSING_REQUIRED_DYNAMIC'),
        JSON.stringify(missFeeder.violations.map(v => v.instance_id + '/' + v.code + '@' + v.part_id)));
H.check('rejected_frame_writes_nothing', afterMiss === before,
        'hash before=' + before + ' after=' + afterMiss);

const missIdx = corruptAndApply(s => { delete s.instances.indexer.frame_state.mechanism.parts.geneva_wheel; });
H.check('missing_indexer_part_rejected', missIdx.threw &&
        missIdx.violations.some(v => v.instance_id === 'indexer' && v.code === 'MISSING_REQUIRED_DYNAMIC' &&
                                     v.part_id === 'IDX::geneva_wheel'),
        JSON.stringify(missIdx.violations.map(v => v.instance_id + '/' + v.code + '@' + v.part_id)));

const camInParts = corruptAndApply(s => {
  s.instances.indexer.frame_state.mechanism.parts.IDX__camera = { role: 'moving' };
});
H.check('camera_payload_in_parts_rejected', camInParts.threw &&
        camInParts.violations.some(v => v.code === 'UNKNOWN_FRAME_PART'),
        JSON.stringify(camInParts.violations.map(v => v.code + '@' + v.part_id)));

const badRotation = corruptAndApply(s => {
  s.instances.feeder.frame_state.mechanism.parts.drive_crank.rotation_axis = [0, 0, 0];
});
H.check('zero_rotation_axis_rejected', badRotation.threw &&
        badRotation.violations.some(v => v.code === 'INVALID_QUATERNION'),
        JSON.stringify(badRotation.violations.map(v => v.code + '@' + v.part_id)));

const badPayload = corruptAndApply(s => { s.payload = { position: [0, 0, NaN], angle_rad: 0 }; });
H.check('non_finite_payload_rejected', badPayload.threw &&
        badPayload.violations.some(v => v.code === 'INVALID_PAYLOAD_POSE'),
        JSON.stringify(badPayload.violations.map(v => v.code)));

const missingInstance = corruptAndApply(s => { delete s.instances.feeder; });
H.check('missing_instance_frame_rejected', missingInstance.threw &&
        missingInstance.violations.some(v => v.code === 'MISSING_INSTANCE_FRAME'),
        JSON.stringify(missingInstance.violations.map(v => v.code)));

// ---------------------------------------------------------------- distinct transforms for shared ids
manager.applyMasterFrame(72, { cameraMode: 'off' });
const pinIdx = idx.registry.entries['IDX::drive_pin'].object.position;
const pinFed = fed.registry.entries['FEED::drive_pin'].object.position;
H.check('shared_local_id_transforms_independent',
        Math.abs(pinIdx.x - pinFed.x) > 0.05 && Math.abs(pinIdx.y - pinFed.y) > 0.05,
        'IDX pin ' + [pinIdx.x, pinIdx.y, pinIdx.z].map(v => v.toFixed(3)) +
        ' vs FEED pin ' + [pinFed.x, pinFed.y, pinFed.z].map(v => v.toFixed(3)));

// ---------------------------------------------------------------- payload
H.check('payload_is_scene_object_not_mechanism_part',
        manager.payload.parent === scene && gids.every(g => ns.get(g).object !== manager.payload),
        manager.payload.name);
H.check('payload_registered_counts', manager.describe().counts.instances === 2 &&
        manager.describe().counts.required_dynamic === 7,
        JSON.stringify(manager.describe().counts));

const out = H.summary({
  scene_id: config.scene_id,
  namespace: nsd,
  instances: manager.describe().instances.map(i => ({ id: i.id, mechanism_id: i.mechanism_id,
                                                      namespace: i.namespace, mount: i.mount })),
  counts: manager.describe().counts,
  lights: lights.length,
  statics_checked: statics.length,
  payload: { name: manager.payload.name, carrier: manager.carrier.describe().mode_per_frame.join('') }
});
H.writeJson('scene_structure_results.json', out);
console.log(JSON.stringify({ checks: out.checks, pass: out.pass, fail: out.fail,
                             failures: out.checks_detail.filter(c => c.verdict === 'FAIL') }, null, 2));
