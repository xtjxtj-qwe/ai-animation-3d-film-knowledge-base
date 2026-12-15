/* In-page Stage 15 browser QA checks.
 *
 * Loaded and evaluated by tests/run_browser_qa.mjs inside the real scene page
 * (src/scenes/multi_mechanism_physics.html) through the DevTools Protocol, so every assertion
 * runs against the same WebGL scene that produces the verification clip.
 *
 * `expected` is the Node baseline (validation/nominal_trace.json) handed in by the runner; the
 * hash comparisons below are the Node/browser parity evidence for this build and machine.
 */
window.__browserQA = async function (expected) {
  const results = [];
  const cfg = window.STAGE15_CONFIG;
  const S = window.__stage15;

  function check(group, name, fn) {
    try {
      const detail = fn();
      results.push({ group, name, ok: true, detail: detail === undefined ? null : detail });
    } catch (e) {
      results.push({ group, name, ok: false, error: String(e && e.message ? e.message : e) });
    }
  }
  const assert = (c, m) => { if (!c) throw new Error(m); };
  const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'neq') + ': ' + JSON.stringify(a) + ' !== ' + JSON.stringify(b)); };
  const near = (a, b, tol, m) => { if (!(Math.abs(a - b) <= tol)) throw new Error((m || 'not near') + ': ' + a + ' vs ' + b); };

  const runtime = S.runtime;

  check('B1-boot', 'runtime booted with the expected body set', () => {
    const ids = runtime.manager.registry.ids();
    assert(ids.length >= 7, 'body count ' + ids.length);
    const kin = ids.filter(id => runtime.manager.registry.get(id).role === 'KINEMATIC_POSITION');
    eq(kin.length, 2, 'kinematic bodies (feeder pusher + geneva wheel)');
    assert(ids.indexOf(cfg.WORKPIECE.id) >= 0, 'workpiece body');
    assert(ids.indexOf('pusher') >= 0 || ids.indexOf('feeder') >= 0, 'pusher body');
    return { ids, kinematic: kin };
  });

  check('B1-boot', 'timing constants are fixed at 1/120 s, 24 fps, 5 substeps', () => {
    eq(cfg.TIMING.output_fps, 24, 'fps');
    eq(cfg.TIMING.physics_hz, 120, 'hz');
    eq(cfg.TIMING.substeps_per_frame, 5, 'substeps');
    eq(cfg.TIMING.frames, 144, 'frames');
    near(1 / cfg.TIMING.physics_hz, 1 / 120, 1e-15, 'dt');
    eq(cfg.TIMING.output_fps * cfg.TIMING.substeps_per_frame, cfg.TIMING.physics_hz, 'fps*substeps=hz');
    near(cfg.TIMING.frames / cfg.TIMING.output_fps, 6.0, 1e-12, 'clip length s');
  });

  check('B2-parity', 'frame 0 state hash equals the Node baseline', () => {
    const rec = S.seekFrame(0);
    eq(rec.hash, expected.hashes[0], 'hash f0');
    return { hash: rec.hash, x: rec.workpiece_x };
  });

  check('B2-parity', 'contact frame 40 matches Node within 1e-9 m', () => {
    const rec = S.seekFrame(40);
    near(rec.workpiece_x, expected.x_at['40'], 1e-9, 'x f40');
    eq(rec.hash, expected.hashes[40], 'hash f40');
    return { x: rec.workpiece_x, gap_mm: rec.gap_mm, state: rec.state };
  });

  check('B2-parity', 'final frame 143 matches Node and is inside the receiver', () => {
    const rec = S.seekFrame(143);
    near(rec.workpiece_x, expected.x_at['143'], 1e-9, 'x f143');
    eq(rec.hash, expected.hashes[143], 'hash f143');
    eq(rec.in_zone, true, 'in zone');
    return { x: rec.workpiece_x, hash: rec.hash, delivered: rec.delivered };
  });

  check('B2-parity', 'physics advances exactly 5 substeps per output frame', () => {
    const rec = S.seekFrame(10);
    eq(rec.frame, 10, 'frame');
    const last = runtime.trace[runtime.trace.length - 1];
    eq(last.physics_step, 50, 'physics step at frame 10');
    return { frame: rec.frame, physics_step: last.physics_step, trace_len: runtime.trace.length };
  });

  check('B2-parity', 'rendered transform equals the physics body transform (no render-layer teleport)', () => {
    const rec = S.seekFrame(120);
    const s = runtime.manager.bodyState(cfg.WORKPIECE.id);
    // the trace quantises to 1e-6 m for readability; the body state is the raw float32 value
    near(s.translation[0], rec.workpiece_x, 1e-6, 'body vs trace x');
    return { body_x: s.translation[0], trace_x: rec.workpiece_x, quantisation_m: Math.abs(s.translation[0] - rec.workpiece_x) };
  });

  // the async runAll check has to live outside `check` because check() is synchronous
  let runAllOut = null;
  try {
    runAllOut = await S.runAll();
    const mismatch = [];
    for (let f = 0; f < 144; f++) if (runAllOut.hashes[f] !== expected.hashes[f]) mismatch.push(f);
    results.push({
      group: 'B3-determinism',
      name: 'browser sequential walk reproduces all 144 Node hashes',
      ok: mismatch.length === 0,
      detail: mismatch.length ? { mismatch: mismatch.slice(0, 5) } : { frames: 144 }
    });
  } catch (e) {
    results.push({ group: 'B3-determinism', name: 'browser sequential walk reproduces all 144 Node hashes', ok: false, error: String(e) });
  }

  check('B3-determinism', 'repeated access to the same frame is stable', () => {
    const h1 = S.seekFrame(100).hash;
    const h2 = S.seekFrame(100).hash;
    eq(h1, h2, 'repeat');
    eq(h1, expected.hashes[100], 'against node');
    return { hash: h1 };
  });

  // Browser-side interlock evidence: a SECOND runtime in the same page, abnormal feeder phase.
  try {
    const abn = await S.runScenario({ feeder_offset_override: 55 });
    results.push({
      group: 'B6-interlock',
      name: 'abnormal feeder phase is deferred to a legal window in the browser build too',
      ok: abn.overlap_frames === 0 && abn.violations.length === 0 && abn.mid_stroke_holds === 0 &&
        abn.deferrals.length >= 1 && abn.delay_frames >= 10,
      detail: abn
    });
  } catch (e) {
    results.push({ group: 'B6-interlock', name: 'abnormal feeder phase is deferred to a legal window in the browser build too', ok: false, error: String(e) });
  }
  try {
    const held = await S.runScenario({ feeder_offset_override: 40 });
    results.push({
      group: 'B6-interlock',
      name: 'feeder stroke is held at the stroke start while the wheel indexes (browser)',
      ok: held.feed_holds.length >= 1 && held.feed_holds[0].impact === 'STROKE_START' &&
        held.overlap_frames === 0 && held.delivered >= 1,
      detail: held
    });
  } catch (e) {
    results.push({ group: 'B6-interlock', name: 'feeder stroke is held at the stroke start while the wheel indexes (browser)', ok: false, error: String(e) });
  }

  check('B4-process', 'cycle verdicts are DELIVERED then BLOCKED_NO_WORKPIECE', () => {
    S.seekFrame(143);
    const cyc = runtime.fsm.cycles.map(c => c.verdict);
    eq(cyc, ['DELIVERED', 'BLOCKED_NO_WORKPIECE'], 'verdicts');
    eq(runtime.fsm.deliveredCount, 1, 'delivered count');
    return { cycles: runtime.fsm.cycles.map(c => ({ i: c.index, v: c.verdict, f: c.verdict_frame })) };
  });

  check('B4-process', 'no interlock violation and no clock hold in the nominal run', () => {
    eq(runtime.fsm.violations.map(v => v.code), [], 'violations');
    const lag = runtime.clockLag();
    eq(lag, { geneva: 0, feed: 0 }, 'clock lag');
    eq(runtime.scheduler.summary().mid_stroke_holds, 0, 'mid-stroke holds');
    return lag;
  });

  check('B4-process', 'validation verdict was SAFE on every frame', () => {
    const bad = (runAllOut ? runAllOut.validations : []).filter(v => v !== 'SAFE');
    eq(bad.length, 0, 'non-safe frames');
    return { frames: runAllOut ? runAllOut.validations.length : 0 };
  });

  check('B4-process', 'part is outside the zone before the push and inside after it', () => {
    eq(S.seekFrame(30).in_zone, false, 'f30');
    eq(S.seekFrame(120).in_zone, true, 'f120');
  });

  check('B5-camera', 'camera pose is byte-identical at f0 and f143 (motion cannot be a camera move)', () => {
    const p0 = window.__scene.probeAt(0);
    const p1 = window.__scene.probeAt(143);
    eq(p0.position, p1.position, 'position');
    eq(p0.quaternion, p1.quaternion, 'quaternion');
    eq(p0.fov, p1.fov, 'fov');
    eq(p0.view, 'overview', 'view');
    return p0;
  });

  check('B5-camera', 'all four inspection views switch and overview restores exactly', () => {
    const base = window.__scene.probe();
    ['contact', 'zone', 'geneva'].forEach(v => {
      window.__scene.setView(v);
      const p = window.__scene.probe();
      eq(p.view, v, v);
      assert(JSON.stringify(p.position) !== JSON.stringify(base.position), v + ' camera did not move');
    });
    window.__scene.setView('overview');
    eq(window.__scene.probe().position, base.position, 'restore');
  });

  check('B5-camera', 'renderer draws real geometry and a non-blank canvas', () => {
    S.seekFrame(45);
    const info = window.__scene.info();
    assert(info.triangles > 500, 'triangles ' + info.triangles);
    assert(info.calls > 5, 'calls ' + info.calls);
    const colors = window.__scene.pixelSample();
    assert(colors > 40, 'distinct color buckets ' + colors);
    return { triangles: info.triangles, calls: info.calls, colors };
  });

  check('B6-hud', 'HUD reports frame, state, substep and verdict', () => {
    S.seekFrame(60);
    const txt = document.getElementById('hud').textContent;
    const vd = document.getElementById('verdict').textContent;
    assert(txt.indexOf('Stage15') >= 0, 'title');
    assert(/frame \d+\/143/.test(txt), 'frame counter');
    assert(txt.indexOf('sub/frame') >= 0, 'substep note');
    assert(txt.indexOf('validator') >= 0, 'validator line');
    assert(vd.indexOf('verdict') >= 0, 'verdict line');
    return { hud: txt.replace(/\s+/g, ' ').slice(0, 220), verdict: vd };
  });

  const passed = results.filter(r => r.ok).length;
  return { total: results.length, passed, failed: results.length - passed, results };
};