/* Generic animation QA runner (Stage 12 template).
 *
 * Runs the same deterministic checks for every mechanism:
 *   registry completeness, frame-data completeness, absolute-transform fidelity,
 *   144-frame sequential uniqueness, random access, repeat access, static parts,
 *   camera isolation, finite matrices.
 * Then it calls the mechanism's own `manifest.checks` for mechanism-specific laws.
 *
 * The generic part contains NO mechanism formulas; anything mechanism-specific must
 * live in the manifest check list.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MechanismQaRunner = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var root = globalThis;

  function run(ctx, opts) {
    opts = opts || {};
    var checks = [];
    function check(name, ok, detail) {
      checks.push({ name: name, verdict: ok ? 'PASS' : 'FAIL', detail: detail || '' });
    }
    var driver = ctx.driver, data = ctx.data, CA = ctx.CA;
    var manifest = ctx.manifest;
    var total = data.total_frames;

    var dynamicIds = Object.keys(manifest.roles).filter(function (id) {
      return manifest.roles[id] === 'REQUIRED_DYNAMIC';
    });
    var staticIds = Object.keys(manifest.roles).filter(function (id) {
      return manifest.roles[id] === 'REQUIRED_STATIC';
    });
    var ids = Object.keys(manifest.roles).filter(function (id) {
      return manifest.roles[id] !== 'CAMERA';
    });

    // 1. registry completeness
    var desc = ctx.registry.describe();
    var missingObjects = ids.filter(function (id) {
      var e = ctx.registry.entries[id];
      return e.role !== 'OPTIONAL' && !e.object;
    });
    check('registry_complete', missingObjects.length === 0,
      JSON.stringify({ roles: desc.role_counts, missing: missingObjects }));

    // 2. frame-data completeness (every frame declares every required part)
    var missingParts = {}, frameCount = 0;
    for (var f = 0; f < total; f++) {
      var parts = (data.frames[f].mechanism || {}).parts || {};
      dynamicIds.concat(staticIds).forEach(function (id) {
        if (!parts[id]) { missingParts[id] = (missingParts[id] || 0) + 1; }
      });
      if (data.frames[f].mechanism.mechanism_id !== manifest.id) frameCount++;
    }
    check('frame_data_complete', Object.keys(missingParts).length === 0,
      JSON.stringify({ missing: missingParts }));
    check('frame_mechanism_id_matches', frameCount === 0,
      frameCount === 0 ? 'all ' + total + ' frames carry ' + manifest.id : frameCount + ' mismatching frames');

    // 3. sequential 144 (or whatever the timeline length is)
    var sequential = [], seqHashes = [], applyErrors = [];
    for (var i = 0; i < total; i++) {
      try {
        driver.applyFrame(data.frames[i]);
      } catch (err) {
        applyErrors.push('f' + i + ':' + (err && err.message ? err.message : String(err)));
      }
      var snap = driver.snapshot(ids);
      sequential.push(snap);
      seqHashes.push(driver.hash(snap.parts));
    }
    check('all_frames_apply_without_integrity_error', applyErrors.length === 0,
      applyErrors.slice(0, 3).join(' | ') || total + ' frames applied');

    var unique = {};
    seqHashes.forEach(function (h) { unique[h] = true; });
    check('sequential_states_unique', Object.keys(unique).length === total,
      Object.keys(unique).length + ' unique / ' + total);

    // 4. absolute transform fidelity: sampled frames equal frame-data TRS.
    // Contract: applyFrame() drives REQUIRED_DYNAMIC (+ OPTIONAL parts present in the
    // frame). Static parts are positioned once by their geometry module and are verified
    // by the rest-pose / never-move checks instead, so they are NOT compared here.
    var trsOk = true, trsDetail = '';
    var drivenAt = function (fr) {
      var partsF = fr.mechanism.parts, out = [];
      Object.keys(partsF).forEach(function (pid) {
        var role = manifest.roles[pid];
        if (role === 'REQUIRED_DYNAMIC' || role === 'OPTIONAL') out.push(pid);
      });
      return out;
    };
    for (var s = 0; s < total; s += Math.max(1, Math.floor(total / 24))) {
      driver.applyFrame(data.frames[s]);
      var sn = driver.snapshot(ids).parts;
      var partsS = data.frames[s].mechanism.parts;
      drivenAt(data.frames[s]).forEach(function (pid) {
        if (!sn[pid]) return;
        var want = CA.partToTRS(partsS[pid], { basis: manifest.basis, from: manifest.unit, to: manifest.unit });
        if (!want.position.every(function (v, k) { return Math.abs(v - sn[pid].position[k]) < 1e-9; })) {
          trsOk = false; trsDetail = 'position mismatch ' + pid + ' @' + s;
        }
        if (!want.quaternion.every(function (v, k) {
          return Math.abs(Math.abs(v) - Math.abs(sn[pid].quaternion[k])) < 1e-9 ||
                 Math.abs(v - sn[pid].quaternion[k]) < 1e-9;
        })) {
          trsOk = false; trsDetail = 'quaternion mismatch ' + pid + ' @' + s;
        }
      });
    }
    check('transform_matches_frame_state', trsOk, trsDetail || 'sampled frames match exported TRS for driven parts');

    // 5. random access (30 for the shared harness, overridable; the same seeded sampler
    //    as validation/test_mechanism_determinism.js, so both harnesses use one list)
    var timeline = root.TimelineController.create({ fps: data.fps, total_frames: total });
    var randomFrames = opts.randomFrames || timeline.sampleFrames(30, opts.seed);
    var randomOk = true, randomDetail = '';
    randomFrames.forEach(function (fr) {
      driver.applyFrame(data.frames[fr]);
      var h = driver.hash(driver.snapshot(ids).parts);
      if (h !== seqHashes[fr]) { randomOk = false; randomDetail += fr + ' '; }
    });
    check('random_access_matches_sequential', randomOk, randomDetail || randomFrames.length + ' frames match');

    // 6. repeat access with interfering frames in between
    var repeatOk = true, repeatDetail = '', repeatList = opts.repeatFrames || randomFrames.slice(0, opts.repeatCount || 15);
    repeatList.forEach(function (fr) {
      driver.applyFrame(data.frames[fr]);
      var h0 = driver.hash(driver.snapshot(ids).parts);
      driver.applyFrame(data.frames[(fr + 37) % total]);
      driver.applyFrame(data.frames[fr]);
      var h1 = driver.hash(driver.snapshot(ids).parts);
      driver.applyFrame(data.frames[(fr + 91) % total]);
      driver.applyFrame(data.frames[fr]);
      var h2 = driver.hash(driver.snapshot(ids).parts);
      if (h0 !== h1 || h1 !== h2) { repeatOk = false; repeatDetail += fr + ' '; }
    });
    check('repeat_access_identical', repeatOk, repeatDetail || repeatList.length + ' frames x3 identical');

    // 7. static parts never move
    var restRef = {}, staticOk = true, staticDetail = '';
    staticIds.concat(['axis_reference']).forEach(function (sid) {
      for (var f2 = 0; f2 < total; f2++) {
        var p = sequential[f2].parts[sid];
        if (!p) continue;
        var key = JSON.stringify([p.position, p.quaternion]);
        if (!restRef[sid]) restRef[sid] = key;
        else if (restRef[sid] !== key) { staticOk = false; staticDetail = sid + ' changed @' + f2; break; }
      }
    });
    check('static_parts_never_move', staticOk, staticDetail || 'static ids constant in all frames');

    // 8. camera isolation
    driver.applyFrame(data.frames[Math.floor(total / 3)]);
    var mechBefore = driver.hash(driver.snapshot(ids).parts);
    driver.applyCamera(data.frames[Math.floor(2 * total / 3)], { enabled: true });
    var mechAfter = driver.hash(driver.snapshot(ids).parts);
    check('camera_independent_of_mechanism', mechBefore === mechAfter,
      'camera moved, mechanism hash ' + mechBefore);

    // 9. finite matrices
    var finiteOk = true;
    sequential[total - 1] && Object.keys(sequential[total - 1].parts).forEach(function (pid) {
      if (sequential[total - 1].parts[pid].matrixWorld.some(function (v) { return !isFinite(v); })) finiteOk = false;
    });
    check('matrix_world_finite', finiteOk, 'last frame all matrixWorld finite');

    // 10. mechanism-specific checks
    (manifest.checks || []).forEach(function (mc) {
      var res = mc.run({
        driver: driver, data: data, CA: CA, sequential: sequential,
        ids: ids, manifest: manifest, registry: ctx.registry
      });
      check(mc.name, !!res.ok, res.detail);
    });

    var pass = checks.filter(function (c) { return c.verdict === 'PASS'; }).length;
    return {
      mechanism_id: manifest.id,
      total_frames: total,
      fps: data.fps,
      total: checks.length,
      pass: pass,
      fail: checks.length - pass,
      checks: checks,
      sequential_hash_first: seqHashes[0],
      sequential_hash_last: seqHashes[total - 1],
      random_frames: randomFrames,
      repeat_frames: repeatList
    };
  }

  return { run: run };
});
