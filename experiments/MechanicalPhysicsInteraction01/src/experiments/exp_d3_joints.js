/* Experiment D3 (Stage 14): joint constraints.
 *
 * Two joint types verified with Rapier impulse joints:
 *   1. REVOLUTE (hinge about Y): a dynamic bar pendulum hanging from a static anchor.
 *      - anchor drift: distance between the two body-space anchor points in world.
 *      - DOF: rotation should be about the hinge axis; the bar swings under gravity.
 *   2. PRISMATIC (slider along Z, with limits): a dynamic block constrained to vertical
 *      travel; it falls to the lower limit; lateral drift (X/Y) should stay small.
 *
 * Reset/repeat: each scenario is rebuilt and re-simulated; trajectories are compared.
 * These are constraint-capability demos, NOT calibrated machine kinematics.
 *
 * Outputs validation/d3_joints.json and logs/d3_joints.log.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { PhysicsWorldManager } = require('../physics/physics_world_manager.js');

const OUT = path.resolve(__dirname, '../../validation/d3_joints.json');
const LOG = path.resolve(__dirname, '../../logs/d3_joints.log');
const STEPS = 240; // 2 s

function quatRotate(q, v) {
  // q=[x,y,z,w], rotate vector v.
  const [x, y, z, w] = q;
  const vx = v[0], vy = v[1], vz = v[2];
  // t = 2 * cross(q.xyz, v)
  const tx = 2 * (y * vz - z * vy);
  const ty = 2 * (z * vx - x * vz);
  const tz = 2 * (x * vy - y * vx);
  return [
    vx + w * tx + (y * tz - z * ty),
    vy + w * ty + (z * tx - x * tz),
    vz + w * tz + (x * ty - y * tx)
  ];
}
function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }

async function runRevolute() {
  const w = await new PhysicsWorldManager({ physicsHz: 120 }).init();
  // Anchor fixture is a sensor: it provides a visual/anchor body but must not generate
  // collision response against the overlapping bar (that would fight the joint).
  w.createBody({ id: 'mount', role: 'STATIC', translation: [0, 0, 0],
    shapes: [{ type: 'box', halfExtents: [0.05, 0.05, 0.05], sensor: true }] });
  w.createBody({ id: 'bar', role: 'DYNAMIC', translation: [0.3, 0, 0],
    angularDamping: 0.02,
    shapes: [{ type: 'box', halfExtents: [0.3, 0.03, 0.03], density: 500 }] });
  w.createJoint({ type: 'REVOLUTE', bodyA: 'mount', bodyB: 'bar',
    anchorA: [0, 0, 0], anchorB: [-0.3, 0, 0], axis: [0, 1, 0] });

  let maxAnchorErr = 0, maxOffAxisAngVel = 0;
  const traj = [];
  for (let i = 0; i <= STEPS; i++) {
    if (i > 0) w.step();
    const b = w.bodyState('bar');
    const anchorB = add(b.translation, quatRotate(b.rotation, [-0.3, 0, 0]));
    const err = dist([0, 0, 0], anchorB);
    if (err > maxAnchorErr) maxAnchorErr = err;
    // Hinge axis is Y; angular velocity should be dominated by Y.
    const av = b.angularVelocity;
    const off = Math.hypot(av[0], av[2]);
    if (off > maxOffAxisAngVel) maxOffAxisAngVel = off;
    if (i % 24 === 0) traj.push({ step: i, x: +b.translation[0].toFixed(4), z: +b.translation[2].toFixed(4), wy: +av[1].toFixed(3), anchor_err_mm: +(err * 1000).toFixed(3) });
  }
  const end = w.bodyState('bar');
  await w.destroy();
  return {
    type: 'REVOLUTE', axis: 'Y',
    max_anchor_error_mm: +(maxAnchorErr * 1000).toFixed(3),
    max_off_axis_angular_speed_rad_s: +maxOffAxisAngVel.toFixed(4),
    swung: Math.abs(end.translation[2]) > 0.05 || Math.abs(end.translation[0] - 0.3) > 0.05,
    trajectory: traj
  };
}

async function runPrismatic() {
  const w = await new PhysicsWorldManager({ physicsHz: 120 }).init();
  // Rail is a sensor anchor body (joint supplies the constraint; no collider fighting).
  w.createBody({ id: 'rail', role: 'STATIC', translation: [0, 0, 0],
    shapes: [{ type: 'box', halfExtents: [0.04, 0.04, 0.3], sensor: true }] });
  const zStart = 0.2;
  w.createBody({ id: 'carriage', role: 'DYNAMIC', translation: [0, 0, zStart],
    linearDamping: 0.0, angularDamping: 0.5,
    shapes: [{ type: 'box', halfExtents: [0.06, 0.06, 0.06], density: 800 }] });
  // Both anchors at their own body origins; Z prismatic axis with relative limits.
  const lo = -0.25, hi = 0.25; // relative z travel (m); start at +0.20, fall to -0.25
  w.createJoint({ type: 'PRISMATIC', bodyA: 'rail', bodyB: 'carriage',
    anchorA: [0, 0, 0], anchorB: [0, 0, 0], axis: [0, 0, 1], limits: [lo, hi] });

  let maxLateral = 0, maxAnchorErr = 0;
  let minZ = Infinity, maxZ = -Infinity;
  const zs = [];
  for (let i = 0; i <= STEPS; i++) {
    if (i > 0) w.step();
    const b = w.bodyState('carriage');
    const lateral = Math.hypot(b.translation[0], b.translation[1]);
    if (lateral > maxLateral) maxLateral = lateral;
    // Prismatic keeps the anchor points on the Z axis; perpendicular error is lateral xy.
    if (lateral > maxAnchorErr) maxAnchorErr = lateral;
    minZ = Math.min(minZ, b.translation[2]);
    maxZ = Math.max(maxZ, b.translation[2]);
    if (i % 24 === 0) zs.push({ step: i, z: +b.translation[2].toFixed(4), lateral_mm: +(lateral * 1000).toFixed(3) });
  }
  const endZ = w.bodyState('carriage').translation[2];
  await w.destroy();
  return {
    type: 'PRISMATIC', axis: 'Z', limits: [lo, hi], start_z_m: zStart,
    max_lateral_drift_mm: +(maxLateral * 1000).toFixed(3),
    z_range_m: [+minZ.toFixed(4), +maxZ.toFixed(4)],
    final_z_m: +endZ.toFixed(4),
    descended: endZ < zStart - 0.1,
    reached_lower_limit: endZ <= lo + 0.02,
    z_samples: zs
  };
}

function fingerprint(traj) {
  let h = 2166136261;
  const s = JSON.stringify(traj);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

(async () => {
  const rev1 = await runRevolute();
  const rev2 = await runRevolute();
  const pri1 = await runPrismatic();
  const pri2 = await runPrismatic();
  const result = {
    experiment: 'D3_joint_constraints',
    engine: 'rapier3d-compat@0.21.0',
    note: 'Impulse-joint capability demo; not a calibrated mechanism model.',
    revolute: rev1,
    prismatic: pri1,
    repeatability: {
      revolute_fingerprint_1: fingerprint(rev1.trajectory),
      revolute_fingerprint_2: fingerprint(rev2.trajectory),
      prismatic_fingerprint_1: fingerprint(pri1.z_samples),
      prismatic_fingerprint_2: fingerprint(pri2.z_samples),
      identical: fingerprint(rev1.trajectory) === fingerprint(rev2.trajectory) &&
                 fingerprint(pri1.z_samples) === fingerprint(pri2.z_samples)
    },
    acceptance: {
      revolute_swings: !!rev1.swung,
      revolute_anchor_drift_under_5mm: rev1.max_anchor_error_mm < 5,
      prismatic_lateral_drift_under_5mm: pri1.max_lateral_drift_mm < 5,
      prismatic_descends: !!pri1.descended,
      repeatable: false // filled below with tolerance comparison
    }
  };
  // Numeric tolerance repeatability (hashes of rounded samples should match).
  result.acceptance.repeatable = result.repeatability.identical;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
  const lines = [
    'D3 joints',
    `REVOLUTE anchorErr=${rev1.max_anchor_error_mm}mm offAxisW=${rev1.max_off_axis_angular_speed_rad_s} swung=${rev1.swung}`,
    `PRISMATIC lateral=${pri1.max_lateral_drift_mm}mm zRange=${JSON.stringify(pri1.z_range_m)} finalZ=${pri1.final_z_m} lower=${pri1.reached_lower_limit}`,
    `repeatable=${result.acceptance.repeatable} (${result.repeatability.revolute_fingerprint_1}, ${result.repeatability.prismatic_fingerprint_1})`
  ];
  fs.writeFileSync(LOG, lines.join('\n') + '\n');
  console.log(lines.join('\n'));
})().catch(e => { console.error('D3 FAIL', e); process.exit(1); });
