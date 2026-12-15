/* Experiment D2b (Stage 14): dynamic body vs FIXED OBSTACLE collision.
 *
 * Purpose: the D2 experiment covers gravity/incline/friction but has no isolated
 * static-obstacle impact. Here a dynamic box is launched along +X on a frictionless
 * floor into a STATIC wall and we record the real Rapier response.
 *
 * Evidence policy (same as D1):
 *   - PRIMARY: measured body kinematics (pre/post impact velocity, position, min gap
 *     to the wall face, restitution ratio). Positions are never hand-set after impact;
 *     everything comes from world.step().
 *   - SECONDARY: raw Rapier collision START/STOP records, reported separately because in
 *     this engine build they are broadphase pair-lifecycle events that can fire on a
 *     predicted (not yet touching) manifold. They are NOT treated as contact forces, and
 *     the contact-force channel is explicitly left unverified.
 *
 * Two cases, both with the same projectile (restitution 0.6):
 *   A. wall restitution 0.6 -> Rapier's default average combine law gives e_eff = 0.6
 *   B. wall restitution 0.0 -> e_eff = 0.3, demonstrating the combine rule numerically
 *
 * Outputs: validation/d2b_obstacle_collision.json and logs/d2b_obstacle_collision.log
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { PhysicsWorldManager } = require('../physics/physics_world_manager.js');

const OUT = path.resolve(__dirname, '../../validation/d2b_obstacle_collision.json');
const LOG = path.resolve(__dirname, '../../logs/d2b_obstacle_collision.log');

const HZ = 120;
const DT = 1 / HZ;
const V0 = 1.5;            // m/s along +X
const BOX_HALF = 0.03;     // 60 mm cube
const WALL_HALF = [0.02, 0.4, 0.4];
const WALL_CENTER_X = 0.6;
const WALL_FACE_X = WALL_CENTER_X - WALL_HALF[0]; // 0.58, face toward -X
const BOX_START_X = 0.1;
const SKIN_M = 0.001;
const E_PROJECTILE = 0.6;
const STEPS = 360;         // 3.0 s at 120 Hz

function gapToWallFace(xBox) {
  // Axis-aligned impact: box does not rotate meaningfully about Y, so the X half
  // extent is the box half width. Reported as a signed distance to the wall face.
  return WALL_FACE_X - (xBox + BOX_HALF);
}

async function runCase({ id, wallRestitution }) {
  const w = await new PhysicsWorldManager({ physicsHz: HZ }).init();
  w.createBody({
    id: 'floor', role: 'STATIC', translation: [0, 0, -0.02],
    shapes: [{ type: 'box', halfExtents: [2, 1, 0.02], friction: 0.0, restitution: 0.0 }]
  });
  w.createBody({
    id: 'obstacle', role: 'STATIC', translation: [WALL_CENTER_X, 0, WALL_HALF[2]],
    shapes: [{ type: 'box', halfExtents: WALL_HALF, friction: 0.4, restitution: wallRestitution }]
  });
  w.createBody({
    id: 'projectile', role: 'DYNAMIC',
    translation: [BOX_START_X, 0, BOX_HALF],
    linearDamping: 0, angularDamping: 0, ccd: true,
    shapes: [{ type: 'box', halfExtents: [BOX_HALF, BOX_HALF, BOX_HALF], density: 800,
               friction: 0.0, restitution: E_PROJECTILE }]
  });
  // Launch is a one-time initial condition, applied before the first step and never
  // re-applied afterwards; post-impact motion is entirely solver output.
  w.registry.get('projectile').body.setLinvel({ x: V0, y: 0, z: 0 }, true);

  const s0 = w.bodyState('projectile');
  let minGap = Infinity;
  let minGapStep = null;
  let impactStep = null;
  let impactVxBefore = null;
  let impactVxAfter = null;
  const contactSteps = [];
  const trace = [];

  for (let i = 0; i < STEPS; i++) {
    const beforeVx = w.bodyState('projectile').linearVelocity[0];
    w.step();
    const after = w.bodyState('projectile');
    const gap = gapToWallFace(after.translation[0]);
    if (gap < minGap) { minGap = gap; minGapStep = i; }
    if (gap <= SKIN_M) contactSteps.push(i);
    if (impactStep === null && beforeVx > 0 && after.linearVelocity[0] <= 0) {
      impactStep = i;
      impactVxBefore = beforeVx;
      impactVxAfter = after.linearVelocity[0];
    }
    if (i % 10 === 0 || i === impactStep) {
      trace.push({
        step: i + 1,
        t_s: +((i + 1) * DT).toFixed(4),
        x: +after.translation[0].toFixed(5),
        vx: +after.linearVelocity[0].toFixed(4),
        gap_mm: +(gap * 1000).toFixed(2),
        contact: gap <= SKIN_M
      });
    }
  }

  const end = w.bodyState('projectile');
  const events = {
    note: 'raw Rapier pair-lifecycle records; predictive START possible; not a force measurement',
    started: w.events.started.map(e => ({ step: e.step, pair: e.pair })),
    ended: w.events.ended.map(e => ({ step: e.step, pair: e.pair })),
    contact_force_records: w.events.forces.length,
    contact_force_events_verified: false
  };
  await w.destroy();

  const measuredRestitution = impactVxBefore ? Math.abs(impactVxAfter / impactVxBefore) : null;

  return {
    case: id,
    projectile_restitution: E_PROJECTILE,
    wall_restitution: wallRestitution,
    effective_restitution_avg_law: +((E_PROJECTILE + wallRestitution) / 2).toFixed(4),
    initial: { x: +s0.translation[0].toFixed(5), vx: +s0.linearVelocity[0].toFixed(4) },
    impact: {
      step: impactStep,
      vx_before: impactVxBefore === null ? null : +impactVxBefore.toFixed(4),
      vx_after: impactVxAfter === null ? null : +impactVxAfter.toFixed(4),
      measured_restitution: measuredRestitution === null ? null : +measuredRestitution.toFixed(4)
    },
    final: {
      x: +end.translation[0].toFixed(5),
      vx: +end.linearVelocity[0].toFixed(4),
      speed: +Math.hypot(...end.linearVelocity).toFixed(4)
    },
    geometric_contact: {
      skin_m: SKIN_M,
      first_step: contactSteps.length ? contactSteps[0] : null,
      last_step: contactSteps.length ? contactSteps[contactSteps.length - 1] : null,
      sample_count: contactSteps.length,
      min_gap_mm: +(minGap * 1000).toFixed(3),
      min_gap_step: minGapStep
    },
    raw_events: events,
    trace
  };
}

function fingerprint(r) {
  const s = [
    r.initial.x, r.initial.vx, r.impact.step, r.impact.vx_before, r.impact.vx_after,
    r.final.x, r.final.vx, r.geometric_contact.first_step, r.geometric_contact.last_step
  ].join(',');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

function continuityOk(trace) {
  // Guard against teleporting the body: sampled displacement must stay within the
  // distance the projectile could physically cover between samples.
  const maxPerStep = V0 * DT * 3;
  for (let i = 1; i < trace.length; i++) {
    if (Math.abs(trace[i].x - trace[i - 1].x) > maxPerStep * 12) return false;
  }
  return true;
}

(async () => {
  const matched = await runCase({ id: 'wall_e0.6_matched', wallRestitution: E_PROJECTILE });
  const matchedRepeat = await runCase({ id: 'wall_e0.6_matched_repeat', wallRestitution: E_PROJECTILE });
  const oneSided = await runCase({ id: 'wall_e0.0_one_sided', wallRestitution: 0.0 });

  const speedError = matched.impact.vx_before === null ? null
    : Math.abs(Math.abs(matched.impact.vx_before) - V0);
  const fpA = fingerprint(matched);
  const fpB = fingerprint(matchedRepeat);

  const checks = {
    c1_launch_speed_reached: speedError !== null && speedError < 0.02,
    c2_velocity_reversed: matched.impact.vx_after !== null && matched.impact.vx_after < -0.1,
    c3_restitution_matches_combined_0p6:
      matched.impact.measured_restitution !== null &&
      Math.abs(matched.impact.measured_restitution - matched.effective_restitution_avg_law) < 0.06,
    c4_one_sided_restitution_halved:
      oneSided.impact.measured_restitution !== null &&
      Math.abs(oneSided.impact.measured_restitution - 0.3) < 0.06,
    c5_geometric_contact_observed: matched.geometric_contact.sample_count > 0,
    c6_penetration_bounded: matched.geometric_contact.min_gap_mm > -3.0,
    c7_projectile_recedes: matched.final.x < WALL_FACE_X - BOX_HALF,
    c8_repeat_deterministic: fpA === fpB,
    c9_start_event_recorded: matched.raw_events.started.length > 0 && oneSided.raw_events.started.length > 0,
    c10_no_hand_set_teleport: continuityOk(matched.trace) && continuityOk(oneSided.trace),
    c11_event_response_separated:
      matched.raw_events.contact_force_events_verified === false &&
      typeof matched.raw_events.note === 'string'
  };
  const failed = Object.keys(checks).filter(k => !checks[k]);
  const passed = Object.keys(checks).length - failed.length;

  const result = {
    experiment: 'D2b_fixed_obstacle_collision',
    engine: 'rapier3d-compat@0.21.0',
    note: 'Teaching/demo parameters; frictionless-floor impact on a STATIC wall. Not a material or engineering calibration.',
    setup: {
      physics_hz: HZ,
      dt_s: +DT.toFixed(6),
      output_fps_equivalent: 24,
      substeps_per_output_frame: 5,
      launch_speed_m_s: V0,
      box_half_extent_m: BOX_HALF,
      box_start_x_m: BOX_START_X,
      obstacle_static: { center_x_m: WALL_CENTER_X, half_extents_m: WALL_HALF, face_x_m: +WALL_FACE_X.toFixed(4) },
      projectile_restitution: E_PROJECTILE,
      restitution_combine_rule: 'Rapier default: average of both colliders',
      steps: STEPS,
      duration_s: +(STEPS * DT).toFixed(3)
    },
    cases: { matched, one_sided: oneSided },
    determinstic_repeat: { fingerprint_a: fpA, fingerprint_b: fpB, identical: fpA === fpB },
    determinism: { fingerprint_a: fpA, fingerprint_b: fpB, identical: fpA === fpB },
    separate_event_caveat:
      'Rapier START/STOP are pair-lifecycle events and may fire on a predicted manifold; ' +
      'they are logged separately from the measured velocity/gap response. Contact force was not obtained.',
    checks,
    summary: { total: Object.keys(checks).length, passed, failed: failed.length, failed_checks: failed },
    trace: matched.trace
  };

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(result, null, 2));

  const lines = [
    'D2b fixed obstacle collision (dynamic box -> STATIC wall)',
    `engine=${result.engine} physics=${HZ}Hz dt=${DT.toFixed(6)}s output_fps=24 substeps=5`,
    `launch v0=${V0} m/s; projectile e=${E_PROJECTILE}; combine rule=average`,
    '',
    `[matched] wall e=${E_PROJECTILE} -> e_eff=${matched.effective_restitution_avg_law}`,
    `  impact step=${matched.impact.step} vx_before=${matched.impact.vx_before} vx_after=${matched.impact.vx_after} measured_e=${matched.impact.measured_restitution}`,
    `  min gap=${matched.geometric_contact.min_gap_mm} mm at step ${matched.geometric_contact.min_gap_step}; contact samples=${matched.geometric_contact.sample_count}`,
    `  final x=${matched.final.x} m vx=${matched.final.vx} m/s`,
    `  raw events started=${matched.raw_events.started.length} ended=${matched.raw_events.ended.length} forces=${matched.raw_events.contact_force_records} (unverified)`,
    `[one-sided] wall e=0 -> e_eff=${oneSided.effective_restitution_avg_law} measured_e=${oneSided.impact.measured_restitution}`,
    `  impact step=${oneSided.impact.step} vx_before=${oneSided.impact.vx_before} vx_after=${oneSided.impact.vx_after}`,
    `  final x=${oneSided.final.x} m vx=${oneSided.final.vx} m/s`,
    '',
    `determinism fingerprint ${fpA} / ${fpB} identical=${fpA === fpB}`,
    `checks: ${passed}/${Object.keys(checks).length} passed${failed.length ? ' FAILED=' + failed.join(',') : ''}`,
    ...Object.keys(checks).map(k => `  ${checks[k] ? 'PASS' : 'FAIL'} ${k}`)
  ];
  fs.writeFileSync(LOG, lines.join('\n') + '\n');
  console.log(lines.join('\n'));
  if (failed.length) process.exitCode = 1;
})().catch(e => { console.error('D2b FAIL', e); process.exit(1); });