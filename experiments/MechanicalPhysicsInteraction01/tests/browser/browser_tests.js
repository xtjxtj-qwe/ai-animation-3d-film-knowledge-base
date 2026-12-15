/* Stage14 browser test suite (>=20 assertions), runs against real Rapier WASM.
 * Results are serialized into #result as JSON for the headless runner.
 */
import * as R from '/experiments/MechanicalPhysicsInteraction01/node_modules/@dimforge/rapier3d-compat/dist/rapier.mjs';

const C = window.PHYS_CONST;
const { PhysicsWorldManager } = window.PHYS_WORLD;
const { PhysicsFrameDriver } = window.PHYS_DRIVER;
const G = window.PHYS_CONTACT_GEO;
const { PhysicsThreeAdapter } = window.PHYS_THREE_ADAPTER;
const { FeederKinematicBridge } = window.PHYS_FEEDER_BRIDGE;

const results = [];
function check(group, name, fn) {
  return Promise.resolve().then(fn)
    .then(() => results.push({ group, name, ok: true }))
    .catch(e => results.push({ group, name, ok: false, error: e.message || String(e) }));
}
function assert(c, m) { if (!c) throw new Error(m || 'assertion failed'); }

async function world() {
  const m = new PhysicsWorldManager({ rapier: R, physicsHz: 120 });
  await m.init(R);
  return m;
}

(async () => {
  await R.init();

  // 1. engine + gravity fall
  let w = await world();
  w.createBody({ id: 'floor', role: 'STATIC', translation: [0, 0, -.05], shapes: [{ type: 'box', halfExtents: [2, 2, .05] }] });
  w.createBody({ id: 'ball', role: 'DYNAMIC', translation: [0, 0, 1], shapes: [{ type: 'ball', radius: .1, density: 1000 }] });
  const z0 = w.bodyState('ball').translation[2];
  for (let i = 0; i < 60; i++) w.step();
  const z1 = w.bodyState('ball').translation[2];
  await check('browser_physics', 'gravity moves dynamic body down', () => assert(z1 < z0 - .3, z1));
  for (let i = 0; i < 240; i++) w.step();
  const zRest = w.bodyState('ball').translation[2];
  await check('browser_physics', 'ball comes to rest on floor near z=0.1', () => assert(Math.abs(zRest - .1) < .02, zRest));

  // 2. collision events on bounce
  const ev = { s: 0, e: 0 };
  const w2 = await world();
  w2.createBody({ id: 'floor', role: 'STATIC', translation: [0, 0, -.05], shapes: [{ type: 'box', halfExtents: [2, 2, .05], restitution: .9 }] });
  w2.createBody({ id: 'b', role: 'DYNAMIC', translation: [0, 0, 1], shapes: [{ type: 'ball', radius: .1, restitution: .9 }] });
  for (let i = 0; i < 360; i++) { const d = w2.step(); ev.s += d.started.length; ev.e += d.ended.length; }
  await check('browser_events', 'collision START delivered', () => assert(ev.s > 0));
  await check('browser_events', 'collision END delivered on bounce', () => assert(ev.e > 0));
  await w2.destroy();

  // 3. kinematic push
  const w3 = await world();
  w3.createBody({ id: 't', role: 'STATIC', translation: [.3, 0, -.02], shapes: [{ type: 'box', halfExtents: [.6, .2, .02] }] });
  w3.createBody({ id: 'box', role: 'DYNAMIC', translation: [.3, 0, .03], shapes: [{ type: 'box', halfExtents: [.03, .03, .03], density: 800 }] });
  w3.createBody({ id: 'push', role: 'KINEMATIC_POSITION', translation: [.15, 0, .03], shapes: [{ type: 'box', halfExtents: [.025, .04, .03] }] });
  let vmax = 0;
  for (let f = 0; f < 60; f++) for (let k = 0; k < 5; k++) {
    w3.setKinematicTarget('push', [.15 + Math.min(.22, .004 * (f * 5 + k)), 0, .03], [0, 0, 0, 1]);
    w3.step();
    vmax = Math.max(vmax, Math.hypot(...w3.bodyState('box').linearVelocity));
  }
  await check('browser_hybrid', 'kinematic pusher moves dynamic box (>30mm)', () => assert(w3.bodyState('box').translation[0] > .34));
  await check('browser_hybrid', 'dynamic box gains velocity', () => assert(vmax > .02));
  await w3.destroy();

  // 4. joint
  const w4 = await world();
  w4.createBody({ id: 'm', role: 'STATIC', shapes: [{ type: 'box', halfExtents: [.05, .05, .05], sensor: true }] });
  w4.createBody({ id: 'bar', role: 'DYNAMIC', translation: [.3, 0, 0], shapes: [{ type: 'box', halfExtents: [.3, .03, .03], density: 500 }] });
  w4.createJoint({ type: 'REVOLUTE', bodyA: 'm', bodyB: 'bar', anchorA: [0, 0, 0], anchorB: [-.3, 0, 0], axis: [0, 1, 0] });
  for (let i = 0; i < 120; i++) w4.step();
  const bt = w4.bodyState('bar').translation;
  await check('browser_joints', 'revolute pendulum swings', () => assert(Math.abs(bt[2]) > .03));
  await w4.destroy();

  // 5. fixed step + driver
  const w5 = await world();
  w5.createBody({ id: 'b', role: 'DYNAMIC', translation: [0, 0, 1], shapes: [{ type: 'ball', radius: .1 }] });
  let steps = 0;
  const drv = new PhysicsFrameDriver({ manager: w5, maxFrames: 50, onStep: () => steps++ });
  drv.reset(); drv.advanceOneFrame();
  await check('browser_timeline', '5 substeps per 24fps frame at 120Hz', () => assert(w5.stepIndex === 5 && steps === 5));
  await check('browser_timeline', 'frame index advances', () => assert(drv.currentFrame === 1));
  await w5.destroy();

  // 6. determinism: two independent runs same fingerprint
  async function dropFingerprint() {
    const m = await world();
    m.createBody({ id: 'f', role: 'STATIC', translation: [0, 0, -.05], shapes: [{ type: 'box', halfExtents: [2, 2, .05] }] });
    m.createBody({ id: 'a', role: 'DYNAMIC', translation: [.1, 0, 1], shapes: [{ type: 'box', halfExtents: [.04, .04, .04] }] });
    m.createBody({ id: 'c', role: 'DYNAMIC', translation: [-.1, .02, 1.4], shapes: [{ type: 'ball', radius: .04 }] });
    const d = new PhysicsFrameDriver({ manager: m, maxFrames: 143 });
    const frames = d.walk(143);
    const fp = JSON.stringify(frames[143].bodies);
    await m.destroy();
    return fp;
  }
  const fp1 = await dropFingerprint();
  const fp2 = await dropFingerprint();
  await check('browser_determinism', 'two fresh runs identical at frame 143', () => assert(fp1 === fp2));

  // 7. registry validation
  const w6 = await world();
  w6.createBody({ id: 'x', role: 'STATIC', shapes: [{ type: 'box', halfExtents: [1, 1, 1] }] });
  await check('browser_registry', 'duplicate id rejected', () => {
    let e = null; try { w6.createBody({ id: 'x', role: 'STATIC' }); } catch (err) { e = err; }
    assert(e && /DUPLICATE_BODY_ID/.test(e.message));
  });
  await check('browser_registry', 'unknown id throws', () => {
    let e = null; try { w6.registry.get('zzz'); } catch (err) { e = err; }
    assert(!!e);
  });
  await w6.destroy();

  // 8. geometry helpers
  await check('browser_geometry', 'signed gap/contact math', () => {
    assert(G.signedXGap(.5, .02, .3, .03) > .14 && G.isNearContact(.0005, .001));
  });
  await check('browser_geometry', 'contact interval extraction', () => {
    const iv = G.intervalsFromSamples([{ step: 0, contacting: false }, { step: 1, contacting: true }, { step: 2, contacting: false }], 5);
    assert(iv.length === 1 && iv[0].startStep === 1 && iv[0].endStep === 2);
  });

  // 9. three adapter with fake object
  const w7 = await world();
  w7.createBody({ id: 'd', role: 'DYNAMIC', translation: [1, 2, 3], shapes: [{ type: 'box', halfExtents: [.1, .1, .1] }] });
  const ad = new PhysicsThreeAdapter({ registry: w7.registry });
  const obj = { position: { set() { this.v = [...arguments]; } }, quaternion: { set() {} }, uuid: 'u1' };
  ad.bind('d', obj);
  ad.sync({ d: { role: 'DYNAMIC', translation: [1, 2, 3], rotation: [0, 0, 0, 1] } });
  await check('browser_adapter', 'sync writes position', () => assert(obj.position.v.join(',') === '1,2,3'));
  await w7.destroy();

  // 10. Stage13 bridge reuse in browser
  const feeder = window.FEEDER_DATA;
  const cfg = window.MULTI_SCENE_CONFIG;
  const inst = cfg.instances.find(i => i.id === 'feeder');
  const bridge = new FeederKinematicBridge({ data: feeder, speed: inst.time_map.speed, offset: inst.time_map.offset_frames, mount: inst.mount });
  await check('browser_stage13', 'offset=29 from real config', () => assert(inst.time_map.offset_frames === 29));
  await check('browser_stage13', '200 feeder frames loaded', () => assert(feeder.frames.length === 200));
  await check('browser_stage13', 'data mapping f+29', () => assert(Math.abs(bridge.dataIndexAt(15) - 44) < 1e-9));
  const pose = bridge.poseAt(34);
  await check('browser_stage13', 'pose has finite xyz and x in workspace', () => {
    assert(pose.translation.every(Number.isFinite) && pose.translation[0] > 0.2 && pose.translation[0] < 0.5);
  });
  await check('browser_stage13', 'provider keyed by body id', () => {
    const t = bridge.provider()(34);
    assert(t.pusher && Array.isArray(t.pusher.translation));
  });

  const passed = results.filter(r => r.ok).length;
  const out = {
    suite: 'stage14_browser_tests',
    userAgent: navigator.userAgent,
    engine: 'rapier3d-compat@0.21.0 (wasm)',
    total: results.length, passed, failed: results.length - passed,
    results
  };
  document.getElementById('status').textContent = `DONE ${passed}/${results.length}`;
  document.getElementById('result').textContent = JSON.stringify(out, null, 2);
  document.title = `DONE ${passed}/${results.length}`;
  window.__STAGE14_BROWSER_RESULT__ = out;
})().catch(e => {
  const fatal = { fatal: e.message, stack: e.stack };
  document.getElementById('status').textContent = 'FATAL';
  document.getElementById('result').textContent = JSON.stringify(fatal, null, 2);
  document.title = 'FATAL';
});
