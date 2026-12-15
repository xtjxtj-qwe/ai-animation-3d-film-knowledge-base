/* Minimal cross-engine benchmark for work package A3.
 *
 * Identical teaching scenario on Rapier 0.21 and cannon-es 0.20:
 *   - fixed ground (z=0, z-up gravity)
 *   - one dynamic box and one dynamic sphere dropped from z=2
 *   - one kinematic mover that sweeps into the box (collision + contact events)
 *   - fresh-world reset + repeat, compared by a state fingerprint
 *
 * The numbers are a smoke/comparison benchmark on one Windows machine, NOT a vendor
 * benchmark. Run: node src/experiments/engine_benchmark.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const OUT_DIR = path.resolve(__dirname, '../../validation');
const LOG_DIR = path.resolve(__dirname, '../../logs');
const DT = 1 / 120;
const FALL_STEPS = 240;   // 2.0 s
const PUSH_STEPS = 180;   // 1.5 s
const MOVER_SPEED = 1.2;  // m/s

function fingerprintRapier(world, bodies) {
  const parts = bodies.map(b => {
    const t = b.translation(), q = b.rotation(), v = b.linvel();
    return [t.x, t.y, t.z, q.x, q.y, q.z, q.w, v.x, v.y, v.z]
      .map(n => n.toFixed(6)).join(',');
  });
  return crypto.createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 16);
}

function fingerprintCannon(bodies) {
  const parts = bodies.map(b => {
    const p = b.position, q = b.quaternion, v = b.velocity;
    return [p.x, p.y, p.z, q.x, q.y, q.z, q.w, v.x, v.y, v.z]
      .map(n => n.toFixed(6)).join(',');
  });
  return crypto.createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 16);
}

async function benchRapier() {
  const R = require('@dimforge/rapier3d-compat');
  const rapierVersion = JSON.parse(fs.readFileSync(
    path.resolve(__dirname, '../../node_modules/@dimforge/rapier3d-compat/package.json'), 'utf8')).version;
  const tInit0 = process.hrtime.bigint();
  await R.init();
  const initMs = Number(process.hrtime.bigint() - tInit0) / 1e6;

  function build() {
    const world = new R.World({ x: 0, y: 0, z: -9.81 });
    world.timestep = DT;
    const eq = new R.EventQueue(true);
    const ground = world.createRigidBody(R.RigidBodyDesc.fixed());
    world.createCollider(R.ColliderDesc.cuboid(10, 10, 0.1).setFriction(0.8), ground);

    const box = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0, 0, 2).setCcdEnabled(true));
    world.createCollider(R.ColliderDesc.cuboid(0.25, 0.25, 0.25).setFriction(0.6)
      .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), box);

    const sphere = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(1.2, 0, 2));
    world.createCollider(R.ColliderDesc.ball(0.25).setFriction(0.4)
      .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), sphere);

    const mover = world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(-1.5, 0, 0.25));
    world.createCollider(R.ColliderDesc.cuboid(0.25, 0.4, 0.25).setFriction(0.5)
      .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), mover);

    let started = 0, ended = 0;
    const drain = () => eq.drainCollisionEvents((h1, h2, colliding) => {
      if (colliding) started++; else ended++;
    });
    return { R, world, eq, ground, box, sphere, mover, drain, events: () => ({ started, ended }),
      bump: (s, e) => { if (s) started += s; if (e) ended += e; } };
  }

  function scenario() {
    const s = build();
    const stepMs = [];
    // fall phase
    for (let i = 0; i < FALL_STEPS; i++) {
      const t0 = process.hrtime.bigint();
      s.world.step(s.eq);
      stepMs.push(Number(process.hrtime.bigint() - t0) / 1e6);
      s.drain();
    }
    const boxAfterFall = s.box.translation();
    // push phase: mover travels +x into the box
    let firstContactStep = null;
    for (let i = 0; i < PUSH_STEPS; i++) {
      const mx = -1.5 + MOVER_SPEED * (i * DT);
      s.mover.setNextKinematicTranslation({ x: mx, y: 0, z: 0.25 });
      const before = s.events().started;
      const t0 = process.hrtime.bigint();
      s.world.step(s.eq);
      stepMs.push(Number(process.hrtime.bigint() - t0) / 1e6);
      s.drain();
      if (firstContactStep === null && s.events().started > before) firstContactStep = FALL_STEPS + i;
    }
    const boxEnd = s.box.translation();
    const sphereEnd = s.sphere.translation();
    const fp = fingerprintRapier(s.world, [s.box, s.sphere, s.mover]);
    return {
      engine: 'rapier3d-compat', version: rapierVersion,
      init_ms: +initMs.toFixed(2),
      avg_step_ms: +(stepMs.reduce((a, b) => a + b, 0) / stepMs.length).toFixed(4),
      max_step_ms: +Math.max.apply(null, stepMs).toFixed(3),
      box_rest_z: +boxAfterFall.z.toFixed(4),
      box_end: [+boxEnd.x.toFixed(4), +boxEnd.y.toFixed(4), +boxEnd.z.toFixed(4)],
      sphere_end: [+sphereEnd.x.toFixed(4), +sphereEnd.y.toFixed(4), +sphereEnd.z.toFixed(4)],
      collision_events: s.events(),
      first_push_contact_step: firstContactStep,
      fingerprint: fp
    };
  }

  const run1 = scenario();
  const run2 = scenario(); // fresh world, same creation order
  run1.repeat_fingerprint_match = run1.fingerprint === run2.fingerprint;
  run1.repeat_fingerprint_run2 = run2.fingerprint;
  return run1;
}

function benchCannon() {
  const C = require('cannon-es');
  const tInit0 = process.hrtime.bigint();

  function build() {
    const world = new C.World({ gravity: new C.Vec3(0, 0, -9.81) });
    world.broadphase = new C.SAPBroadphase(world);
    world.solver.iterations = 12;
    const ground = new C.Body({ mass: 0, shape: new C.Plane(), material: new C.Material('ground') });
    // cannon Plane normal is +Z, matching z-up; no rotation needed.
    ground.position.set(0, 0, 0);
    world.addBody(ground);
    const boxMat = new C.Material('box');
    const box = new C.Body({
      mass: 1, shape: new C.Box(new C.Vec3(0.25, 0.25, 0.25)),
      position: new C.Vec3(0, 0, 2), material: boxMat
    });
    box.allowSleep = false;
    world.addBody(box);
    const sphere = new C.Body({
      mass: 1, shape: new C.Sphere(0.25),
      position: new C.Vec3(1.2, 0, 2), material: new C.Material('sphere')
    });
    world.addBody(sphere);
    const mover = new C.Body({
      mass: 0, type: C.Body.KINEMATIC,
      shape: new C.Box(new C.Vec3(0.25, 0.4, 0.25)),
      position: new C.Vec3(-1.5, 0, 0.25)
    });
    world.addBody(mover);

    world.addContactMaterial(new C.ContactMaterial(ground.material, boxMat,
      { friction: 0.6, restitution: 0.0 }));

    let started = 0, ended = 0;
    const pairs = new Set();
    [box, sphere, mover].forEach(body => {
      body.addEventListener('collide', (e) => {
        const other = e.body;
        const key = [body.id, other.id].sort().join('-');
        if (!pairs.has(key)) { pairs.add(key); started++; }
      });
    });
    // end events are not first-class in cannon-es collide; count separations via begin only.
    return { C, world, ground, box, sphere, mover, events: () => ({ started, ended: null }) };
  }

  function scenario() {
    const s = build();
    const stepMs = [];
    for (let i = 0; i < FALL_STEPS; i++) {
      const t0 = process.hrtime.bigint();
      s.world.step(DT);
      stepMs.push(Number(process.hrtime.bigint() - t0) / 1e6);
    }
    const boxAfterFall = s.box.position;
    let firstContactStep = null;
    let contactsBefore = s.events().started;
    for (let i = 0; i < PUSH_STEPS; i++) {
      // Kinematic velocity drive (proper cannon way); target sweep speed.
      s.mover.velocity.set(MOVER_SPEED, 0, 0);
      const t0 = process.hrtime.bigint();
      s.world.step(DT);
      stepMs.push(Number(process.hrtime.bigint() - t0) / 1e6);
      if (firstContactStep === null && s.events().started > contactsBefore) {
        firstContactStep = FALL_STEPS + i;
        contactsBefore = s.events().started;
      }
    }
    s.mover.velocity.set(0, 0, 0);
    const fp = fingerprintCannon([s.box, s.sphere, s.mover]);
    return {
      engine: 'cannon-es', version: require('cannon-es/package.json').version,
      init_ms: +(Number(process.hrtime.bigint() - tInit0) / 1e6).toFixed(2),
      avg_step_ms: +(stepMs.reduce((a, b) => a + b, 0) / stepMs.length).toFixed(4),
      max_step_ms: +Math.max.apply(null, stepMs).toFixed(3),
      box_rest_z: +boxAfterFall.z.toFixed(4),
      box_end: [+s.box.position.x.toFixed(4), +s.box.position.y.toFixed(4), +s.box.position.z.toFixed(4)],
      sphere_end: [+s.sphere.position.x.toFixed(4), +s.sphere.position.y.toFixed(4), +s.sphere.position.z.toFixed(4)],
      collision_events: s.events(),
      first_push_contact_step: firstContactStep,
      fingerprint: fp,
      notes: 'cannon-es emits collide (begin) events; no built-in collision-end event queue.'
    };
  }

  const run1 = scenario();
  const run2 = scenario();
  run1.repeat_fingerprint_match = run1.fingerprint === run2.fingerprint;
  run1.repeat_fingerprint_run2 = run2.fingerprint;
  return run1;
}

(async () => {
  const report = {
    stage: 14,
    benchmark: 'minimal cross-engine: fall + kinematic push + reset repeat',
    timing: { dt_s: DT, fall_steps: FALL_STEPS, push_steps: PUSH_STEPS, mover_speed_m_s: MOVER_SPEED },
    host: { node: process.version, platform: process.platform, arch: process.arch },
    engines: {}
  };
  const log = [];
  try {
    report.engines.rapier = await benchRapier();
    log.push('[Rapier] ' + JSON.stringify(report.engines.rapier));
  } catch (e) {
    report.engines.rapier = { error: e.message, stack: e.stack };
    log.push('[Rapier FAIL] ' + e.message);
  }
  try {
    report.engines.cannon = benchCannon();
    log.push('[cannon] ' + JSON.stringify(report.engines.cannon));
  } catch (e) {
    report.engines.cannon = { error: e.message, stack: e.stack };
    log.push('[cannon FAIL] ' + e.message);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(LOG_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, 'engine_benchmark.json'), JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(LOG_DIR, 'engine_benchmark.log'), log.join('\n') + '\n');
  console.log(log.join('\n'));
  console.log('\nWrote validation/engine_benchmark.json');
})();
