/* Stage 15 scenario runner: executes every entry of scenario_defs.js through the same runtime and
 * writes machine-readable evidence.
 *
 *   validation/scenario_results.json   one block per scenario (summary + key frames + intervals)
 *   validation/nominal_trace.json      full 144-frame nominal trace (per frame) + state hashes
 *   validation/process_cycles.json     per-cycle verdicts and state transitions (nominal)
 *   logs/scenarios.log                 human-readable log (force-added to git: *.log is ignored)
 *
 * Nothing here fabricates a result: every number is read from the physics world after the step.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const reuse = require('../util/reuse.js');
const cfg = require('../../config/scene_config.js');
const scenarios = require('./scenario_defs.js');
const { MultiMechanismPhysicsRuntime } = require('../runtime/multi_mechanism_physics_runtime.js');

const OUT_DIR = path.resolve(__dirname, '../../validation');
const LOG_DIR = path.resolve(__dirname, '../../logs');

function contactIntervals(stepSamples, skin, substeps) {
  const out = [];
  let start = null;
  stepSamples.forEach(s => {
    const hit = s.gap_m !== null && s.gap_m <= skin;
    if (hit && start === null) start = s.step;
    if (!hit && start !== null) {
      out.push({ startStep: start, endStep: s.step - 1, startFrame: +(start / substeps).toFixed(3), endFrame: +((s.step - 1) / substeps).toFixed(3) });
      start = null;
    }
  });
  if (start !== null) {
    const last = stepSamples[stepSamples.length - 1];
    out.push({ startStep: start, endStep: last.step, startFrame: +(start / substeps).toFixed(3), endFrame: +(last.step / substeps).toFixed(3) });
  }
  return out;
}

function keyFrames(rt, frames) {
  const byFrame = new Map(rt.trace.map(r => [r.frame, r]));
  return frames.map(f => {
    const r = byFrame.get(f);
    if (!r) return { frame: f, missing: true };
    return {
      frame: f, time_s: r.time_s, state: r.state, cycle: r.cycle,
      geneva_deg: r.geneva.angle_deg, pusher_face_x: r.pusher.face_x,
      workpiece: r.workpiece, validation: r.validation.status, hash: r.hash
    };
  });
}

async function runOne(def) {
  const rt = new MultiMechanismPhysicsRuntime({
    rapier: reuse.rapier(),
    deps: reuse.deps(),
    data: reuse.data(),
    config: cfg,
    scenario: Object.assign({ id: def.id }, def.overrides)
  });
  await rt.boot(reuse.deps().GenevaKinematicBridge);
  const until = def.frames === undefined ? cfg.TIMING.last_frame : def.frames;
  rt.walk(until);
  const summary = rt.summary();
  const intervals = contactIntervals(rt.stepSamples, cfg.PROCESS.contact_skin_m, cfg.TIMING.substeps_per_frame);
  const frames = [0, 10, 20, 34, 38, 46, 55, 59, 74, 104, 117, 130, until]
    .filter((v, i, a) => a.indexOf(v) === i && v <= until);
  const block = {
    scenario: def.id,
    description: def.description,
    probe: !!def.probe,
    frames_simulated: until + 1,
    overrides: def.overrides,
    summary,
    contact_intervals_120hz: intervals,
    key_frames: keyFrames(rt, frames)
  };
  const trace = rt.trace.slice();
  const stepSamples = rt.stepSamples.slice();
  await rt.manager.destroy();
  return { block, trace, stepSamples };
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(LOG_DIR, { recursive: true });
  const results = [];
  const log = [];
  let nominal = null;

  for (const def of scenarios) {
    process.stdout.write('scenario ' + def.id + ' ... ');
    const { block, trace, stepSamples } = await runOne(def);
    results.push(block);
    if (def.id === 'nominal') nominal = { block, trace, stepSamples };
    const s = block.summary;
    const line = [
      def.id,
      'frames=' + block.frames_simulated,
      'verdicts=' + s.process.cycles.map(c => '#' + c.index + ':' + c.verdict).join(','),
      'delivered=' + s.process.delivered_count,
      'wp_x=' + s.workpiece.end_x_m,
      'disp_mm=' + s.workpiece.displacement_mm,
      'zones=' + s.workpiece.zone_frames.length,
      'delay=' + s.geneva.delay_frames,
      'validation=' + s.validation.worst_status,
      'violations=' + (s.process.violations.map(v => v.code).join('|') || 'none')
    ].join(' ');
    log.push(line);
    console.log(line);
  }

  const out = {
    stage: 15,
    generated_at: new Date().toISOString(),
    engine: 'rapier3d-compat@0.21.0',
    timing: {
      output_fps: cfg.TIMING.output_fps,
      physics_hz: cfg.TIMING.physics_hz,
      substeps_per_frame: cfg.TIMING.substeps_per_frame,
      frames: cfg.TIMING.frames
    },
    provenance: reuse.provenance(),
    scenarios: results
  };
  fs.writeFileSync(path.join(OUT_DIR, 'scenario_results.json'), JSON.stringify(out, null, 2));

  if (nominal) {
    fs.writeFileSync(path.join(OUT_DIR, 'nominal_trace.json'), JSON.stringify({
      stage: 15,
      scenario: 'nominal',
      config: {
        workpiece: cfg.WORKPIECE,
        pusher: cfg.PUSHER,
        zone: cfg.ZONE,
        process: cfg.PROCESS,
        rails: cfg.RAILS
      },
      trace: nominal.trace,
      step_samples_120hz: nominal.stepSamples
    }, null, 2));
    fs.writeFileSync(path.join(OUT_DIR, 'process_cycles.json'), JSON.stringify({
      stage: 15,
      scenario: 'nominal',
      cycles: nominal.block.summary.process.cycles,
      transitions: nominal.block.summary.process.transitions,
      violations: nominal.block.summary.process.violations,
      index_starts: nominal.block.summary.geneva.index_starts,
      delivered_count: nominal.block.summary.process.delivered_count
    }, null, 2));
  }

  fs.writeFileSync(path.join(LOG_DIR, 'scenarios.log'),
    'Stage 15 scenario runs (' + results.length + ')\n' + log.join('\n') + '\n');
  console.log('\nwrote validation/scenario_results.json, nominal_trace.json, process_cycles.json');
})().catch(e => { console.error('SCENARIO RUN FAILED', e); process.exit(1); });