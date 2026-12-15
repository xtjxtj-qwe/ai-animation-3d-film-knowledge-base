/* Experiment D2 (Stage 14): gravity, incline sliding and friction contrast.
 *
 * Two independent sub-experiments, teaching/demo parameters only:
 *   A. 20 degree incline, dynamic box under LOW (0.05) vs HIGH (0.80) friction.
 *      Expected: low friction slides/accelerates downhill; high friction holds or moves far less.
 *   B. Flat plane, box given the same initial horizontal speed, low vs high friction:
 *      compare stopping distance/time (Coulomb deceleration ~ mu*g, approximate).
 *
 * Outputs validation/d2_friction.json and logs/d2_friction.log.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { PhysicsWorldManager } = require('../physics/physics_world_manager.js');

const OUT = path.resolve(__dirname, '../../validation/d2_friction.json');
const LOG = path.resolve(__dirname, '../../logs/d2_friction.log');
const DT_STEPS = 120; // 1 s at 120 Hz

function quatY(rad) {
  // Rapier xyzw; rotation about Y.
  return [0, Math.sin(rad / 2), 0, Math.cos(rad / 2)];
}

async function runIncline(mu, withBall) {
  const angle = 20 * Math.PI / 180;
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const rampHalfLen = 0.6, rampHalfThick = 0.02;
  // Ramp descends toward +X; choose center so low end stays above z=0.
  const rampCenterZ = rampHalfLen * sin + rampHalfThick * cos + 0.005;
  const w = await new PhysicsWorldManager({ physicsHz: 120 }).init();
  w.createBody({
    id: 'ground', role: 'STATIC', translation: [0, 0, -0.05],
    shapes: [{ type: 'box', halfExtents: [2, 2, 0.05], friction: 0.8 }]
  });
  w.createBody({
    id: 'ramp', role: 'STATIC',
    translation: [0, 0, rampCenterZ], rotation: quatY(angle),
    shapes: [{ type: 'box', halfExtents: [rampHalfLen, 0.25, rampHalfThick], friction: mu }]
  });
  // High-side spawn x=-0.3; surface z = centerZ - sin*x + cos*thick.
  const spawnX = -0.3;
  const surfaceZ = rampCenterZ - sin * spawnX + cos * rampHalfThick;
  const h = 0.03;
  w.createBody({
    id: 'box', role: 'DYNAMIC',
    translation: [spawnX, 0, surfaceZ + h + 0.002],
    rotation: quatY(angle), // align with slope to avoid an initial corner impact
    linearDamping: 0.0, angularDamping: 0.05,
    shapes: [{ type: 'box', halfExtents: [h, h, h], density: 800, friction: mu, restitution: 0.0 }]
  });
  let ballId = null;
  if (withBall) {
    ballId = 'ball';
    w.createBody({
      id: ballId, role: 'DYNAMIC',
      translation: [spawnX, 0.12, surfaceZ + 0.03 + 0.002],
      shapes: [{ type: 'ball', radius: 0.03, density: 800, friction: 0.2, restitution: 0.0 }]
    });
  }
  const start = w.bodyState('box').translation.slice();
  const trace = [];
  for (let i = 0; i < 4 * DT_STEPS; i++) {
    w.step();
    if (i % 30 === 0) {
      const s = w.bodyState('box');
      trace.push({ t: +(i / 120).toFixed(2), x: +s.translation[0].toFixed(4), z: +s.translation[2].toFixed(4), speed: +Math.hypot(...s.linearVelocity).toFixed(3) });
    }
  }
  const end = w.bodyState('box');
  const dx = end.translation[0] - start[0];
  // Along-slope displacement (downhill +X): project (dx,dz) onto (cos,-sin).
  const dz = end.translation[2] - start[2];
  const along = dx * cos - dz * sin;
  let ball = null;
  if (ballId) {
    const b = w.bodyState(ballId);
    ball = { x: +b.translation[0].toFixed(4), z: +b.translation[2].toFixed(4), speed: +Math.hypot(...b.linearVelocity).toFixed(3) };
  }
  await w.destroy();
  return { mu, start: start.map(v => +v.toFixed(4)), end: end.translation.map(v => +v.toFixed(4)),
    horizontal_dx_m: +dx.toFixed(4), along_slope_m: +along.toFixed(4),
    final_speed_m_s: +Math.hypot(...end.linearVelocity).toFixed(3), trace, ball };
}

async function runFlatStop(mu) {
  const w = await new PhysicsWorldManager({ physicsHz: 120 }).init();
  w.createBody({
    id: 'floor', role: 'STATIC', translation: [0, 0, -0.02],
    shapes: [{ type: 'box', halfExtents: [5, 2, 0.02], friction: mu }]
  });
  const h = 0.03;
  w.createBody({
    id: 'box', role: 'DYNAMIC', translation: [0, 0, h],
    linearDamping: 0, angularDamping: 0.1,
    shapes: [{ type: 'box', halfExtents: [h, h, h], density: 800, friction: mu, restitution: 0 }]
  });
  const v0 = 1.0;
  // Apply initial velocity after creation via a velocity-based nudge: setLinvel through manager.
  const rec = w.registry.get('box');
  rec.body.setLinvel({ x: v0, y: 0, z: 0 }, true);
  let stopStep = null;
  let maxX = 0;
  const x0 = w.bodyState('box').translation[0];
  for (let i = 0; i < 5 * DT_STEPS; i++) {
    w.step();
    const s = w.bodyState('box');
    if (i % 12 === 0) maxX = Math.max(maxX, s.translation[0]);
    const speed = Math.hypot(s.linearVelocity[0], s.linearVelocity[1]);
    if (stopStep === null && i > 12 && speed < 0.01) stopStep = i;
  }
  const endX = w.bodyState('box').translation[0];
  await w.destroy();
  return {
    mu, initial_speed_m_s: v0,
    stopping_distance_m: +(endX - x0).toFixed(4),
    stop_time_s: stopStep === null ? null : +(stopStep / 120).toFixed(3),
    theoretical_mu_g_decel_m_s2: +(mu * 9.81).toFixed(3),
    theoretical_distance_v2_2mu_g_m: +(v0 * v0 / (2 * mu * 9.81)).toFixed(4)
  };
}

(async () => {
  const incline = [];
  for (const mu of [0.05, 0.8]) incline.push(await runIncline(mu, mu === 0.05));
  const flat = [];
  for (const mu of [0.05, 0.8]) flat.push(await runFlatStop(mu));

  const result = {
    experiment: 'D2_gravity_friction_collision',
    engine: 'rapier3d-compat@0.21.0',
    note: 'Demo Coulomb-friction parameters, not calibrated material coefficients.',
    incline_angle_deg: 20,
    incline: incline,
    flat_deceleration: flat,
    contrast: {
      low_mu_slides_more: incline[0].along_slope_m > incline[1].along_slope_m + 0.05,
      high_mu_holds_or_limited: incline[1].along_slope_m < 0.1,
      low_mu_longer_stopping_distance: flat[0].stopping_distance_m > flat[1].stopping_distance_m * 2
    }
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
  const lines = [
    'D2 friction experiment',
    ...incline.map(r => `incline mu=${r.mu}: along=${r.along_slope_m} m, final v=${r.final_speed_m_s} m/s`),
    ...flat.map(r => `flat mu=${r.mu}: stop dist=${r.stopping_distance_m} m, t=${r.stop_time_s} s (theory ${r.theoretical_distance_v2_2mu_g_m} m)`)
  ];
  fs.writeFileSync(LOG, lines.join('\n') + '\n');
  console.log(lines.join('\n'));
})().catch(e => { console.error('D2 FAIL', e); process.exit(1); });
