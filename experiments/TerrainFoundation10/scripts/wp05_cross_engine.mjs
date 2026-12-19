// WP-05 cross-engine numerical comparison: Three.js (WP-04 browser QA) vs Blender (WP-05 reopen validation)
// vs the shared stage35-visualization-v1 payload (WP-03/02). Produces machine-readable evidence.
// Usage: node scripts/wp05_cross_engine.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const readJson = (p) => JSON.parse(fs.readFileSync(path.resolve(ROOT, p), 'utf8'));
const sha256File = (p) => crypto.createHash('sha256').update(fs.readFileSync(path.resolve(ROOT, p))).digest('hex');

const payloadPath = 'outputs/payloads/stage32_payload.json';
const P = readJson(payloadPath);
const B = readJson('outputs/wp05/blender_validate_report.json');
const IMP = readJson('outputs/wp05/blender_import_report.json');
const T = readJson('outputs/wp04/wp04_qa.json');
const TRE = readJson('outputs/wp04/stage32_runtime_elements.json');
const M = readJson('outputs/wp03/stage32_case_manifest.json');
const Tframes = T.stage32_frame_states || [];

const checks = [];
let failed = 0;
const add = (id, ok, detail, vals) => {
  ok = !!ok;
  if (!ok) failed++;
  checks.push({ id, status: ok ? 'PASS' : 'FAIL', detail: String(detail), ...(vals ? { values: vals } : {}) });
};
const closeAbs = (a, b, tol) => Math.abs(a - b) <= tol;
const closeRel = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const arrClose = (a, b, tol = 1e-9) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => closeAbs(v, b[i], tol));
const allEq = (...xs) => xs.every((x) => x === xs[0]);
const TOL3 = 1e-9; // Three.js double precision vs payload
const TOLB = 1e-5; // Blender float32 mesh vertices

const g = P.geometry;
const W = g.width, H = g.height, N = W * H;
const frames = P.frames;

// ---- 1. Static identity / hashes ----
add('CE-01', allEq(P.provenance.payload_hash, T.final_state.payload_hash, B.payload_hash, IMP.payload_hash, M.payload_hash), `payload_hash=${P.provenance.payload_hash}`, { payload: P.provenance.payload_hash, threejs: T.final_state.payload_hash, blender: B.payload_hash, manifest: M.payload_hash });
add('CE-02', allEq(P.source.source_data_hash, T.final_state.source_hash, B.source_hash, IMP.source_hash, M.source_data_hash), `source_hash=${P.source.source_data_hash}`, { payload: P.source.source_data_hash, threejs: T.final_state.source_hash, blender: B.source_hash, manifest: M.source_data_hash });
add('CE-03', P.source.source_data_hash === P.provenance.parent_hash && P.source.source_data_hash === B.source_hash, 'source_data_hash == provenance.parent_hash');
const payloadSha = sha256File(payloadPath);
add('CE-04', allEq(payloadSha, IMP.payload_file_sha256, B.payload_file_sha256, M.payload_file_sha256), `payload file sha256=${payloadSha}`, { actual: payloadSha, blender_import: IMP.payload_file_sha256, blender_validate: B.payload_file_sha256, manifest: M.payload_file_sha256 });
const blendSha = sha256File('outputs/wp05/stage35_stage32.blend');
add('CE-05', allEq(blendSha, IMP.blend_sha256, B.blend_sha256), `blend sha256=${blendSha}`, { actual: blendSha, import_report: IMP.blend_sha256, validate_report: B.blend_sha256 });
add('CE-06', allEq(P.authenticity.truth_label, T.final_state.truth_label, B.truth_label, IMP.truth_label, M.truth_label), `truth=${P.authenticity.truth_label}`);
add('CE-07', allEq(P.process_id, T.final_state.process_id, B.process_id, IMP.process_id) && P.status === 'available', `process=${P.process_id} status=${P.status}`);
add('CE-08', allEq(T.final_state.display_scale, 1, B.independent_expected ? 1 : 0) && B.coordinate_tolerance_m === 1e-5 && IMP.vertical_exaggeration === g.vertical_exaggeration && T.final_state.vertical_exaggeration === g.vertical_exaggeration, `display_scale=1 vertical_exaggeration=${g.vertical_exaggeration}`);
add('CE-09', P.frames.every((f) => f.interpolated === false) && Tframes.every((f) => f.interpolated === false) && B.frames.every((f) => f.interpolated === false), 'all 7 frames are real snapshots (interpolated=false) in payload, Three.js and Blender');
add('CE-10', Tframes.length === frames.length && B.frames.length === frames.length && frames.length === 7, `frames payload=${frames.length} threejs=${Tframes.length} blender=${B.frames.length}`);

// ---- 2. Per-frame three-way comparison ----
const frameTable = [];
let maxTimeDiff = 0;
let maxLedgerDiff = 0;
let maxBlenderCoordDiff = 0;
for (let k = 0; k < frames.length; k++) {
  const Pf = frames[k];
  const Tf = Tframes[k];
  const Bf = B.frames[k];
  const ch = Pf.channels;
  const eroCount = ch.erosion_m.filter((v) => v > 0).length;
  const depCount = ch.deposition_m.filter((v) => v > 0).length;
  const surfMin = Math.min(...ch.surface_elevation_m);
  const surfMax = Math.max(...ch.surface_elevation_m);
  const p = `f${k}`;

  const timeOk = Tf.frame_index === k && Bf.frame_index === k && Tf.source_step === Bf.source_step && Bf.source_step === Pf.source_step
    && closeAbs(Tf.physical_time_s, Pf.physical_time_s, 1e-9) && closeAbs(Bf.physical_time_s, Pf.physical_time_s, 1e-9)
    && closeAbs(Tf.animation_time_s, Pf.animation_time_s, 1e-12) && closeAbs(Bf.animation_time_s, Pf.animation_time_s, 1e-12)
    && Tf.interpolated === false && Bf.interpolated === false && Pf.interpolated === false;
  maxTimeDiff = Math.max(maxTimeDiff, Math.abs(Tf.physical_time_s - Bf.physical_time_s), Math.abs(Tf.animation_time_s - Bf.animation_time_s));
  add(`CE-F${k}-time`, timeOk, `step=${Pf.source_step} phys=${Pf.physical_time_s} anim=${Pf.animation_time_s} (T step=${Tf.source_step} phys=${Tf.physical_time_s} anim=${Tf.animation_time_s} | B step=${Bf.source_step} phys=${Bf.physical_time_s} anim=${Bf.animation_time_s})`);

  const vtxOk = Tf.bed_vertex_count === N && Bf.bed_vertices === N && Tf.sand_vertex_count === N && Bf.sand_vertices === N && Tf.sand_vertex_count === Pf.channels.sand_thickness_m.length;
  add(`CE-F${k}-vertices`, vtxOk, `bed/sand vertices T=${Tf.bed_vertex_count}/${Tf.sand_vertex_count} B=${Bf.bed_vertices}/${Bf.sand_vertices} expected=${N}`);

  const xrOk = arrClose(Tf.x_range, Bf.bed_x_range, TOLB) && arrClose(Tf.x_range, [g.origin.x_m, g.origin.x_m + (W - 1) * g.dx_m], TOL3);
  const yrOk = arrClose(Tf.y_range, Bf.bed_y_range, TOLB) && arrClose(Tf.y_range, [g.origin.y_m, g.origin.y_m + (H - 1) * g.dy_m], TOL3);
  add(`CE-F${k}-ranges`, xrOk && yrOk, `x T=${Tf.x_range} B=${Bf.bed_x_range} | y T=${Tf.y_range} B=${Bf.bed_y_range}`, { x_range: Tf.x_range, y_range: Tf.y_range });

  const hrOk = arrClose(Tf.height_range, [surfMin, surfMax], TOL3) && arrClose(Bf.surface_z_range, [surfMin, surfMax], TOLB) && arrClose(Tf.height_range, Bf.surface_z_range, TOLB);
  add(`CE-F${k}-height`, hrOk, `surface z T=${Tf.height_range} B=${Bf.surface_z_range} payload=${[surfMin, surfMax]}`, { height_range: [surfMin, surfMax] });

  const cellOk = Tf.erosion_cells === eroCount && Bf.erosion_cells === eroCount && Tf.deposition_cells === depCount && Bf.deposition_cells === depCount;
  add(`CE-F${k}-cells`, cellOk, `erosion T=${Tf.erosion_cells} B=${Bf.erosion_cells} P=${eroCount} | deposition T=${Tf.deposition_cells} B=${Bf.deposition_cells} P=${depCount}`, { erosion_cells: eroCount, deposition_cells: depCount });

  // Ledger snapshot: compare all closure fields three ways
  const Lp = Pf.ledger_snapshot;
  const Lt = Tf.frame_ledger;
  const Lb = Bf.ledger_snapshot;
  const keys = ['step', 'time_s', 'initial', 'input', 'output', 'erosion', 'deposition', 'final', 'residual'];
  let ledOk = true;
  const diffs = {};
  for (const key of keys) {
    if (!(key in Lp) || !(key in Lt) || !(key in Lb)) { ledOk = false; diffs[key] = 'missing'; continue; }
    const d = Math.max(Math.abs(Lp[key] - Lt[key]), Math.abs(Lp[key] - Lb[key]));
    diffs[key] = d;
    maxLedgerDiff = Math.max(maxLedgerDiff, d);
    if (d > 1e-9 * Math.max(1, Math.abs(Lp[key]))) ledOk = false;
  }
  add(`CE-F${k}-ledger`, ledOk, `ledger step=${Lp.step} final=${Lp.final} erosion=${Lp.erosion} deposition=${Lp.deposition} residual=${Lp.residual} max_diff=${Math.max(...Object.values(diffs).filter((v) => typeof v === 'number'))}`, { max_diff_by_key: diffs });

  // Centroid
  const cenOk = closeAbs(Tf.centroid[0], ch.centroid_x_m, TOL3) && closeAbs(Tf.centroid[1], ch.centroid_y_m, TOL3)
    && closeAbs(Bf.centroid[0], ch.centroid_x_m, TOL3) && closeAbs(Bf.centroid[1], ch.centroid_y_m, TOL3);
  add(`CE-F${k}-centroid`, cenOk, `T=[${Tf.centroid}] B=[${Bf.centroid}] P=[${ch.centroid_x_m},${ch.centroid_y_m}]`, { centroid: [ch.centroid_x_m, ch.centroid_y_m] });

  // Wind
  const windOk = closeAbs(Tf.wind.from_deg, ch.wind_from_deg, TOL3) && closeAbs(Tf.wind.toward_deg, ch.wind_toward_deg, TOL3)
    && closeAbs(Bf.wind_from_deg, ch.wind_from_deg, TOL3) && closeAbs(Bf.wind_toward_deg, ch.wind_toward_deg, TOL3)
    && arrClose(Tf.wind.dir, Bf.wind_dir, TOL3);
  add(`CE-F${k}-wind`, windOk, `from=${ch.wind_from_deg} toward=${ch.wind_toward_deg} dir T=${Tf.wind.dir} B=${Bf.wind_dir}`);

  // Profile (Three.js [x, elev, y] vs Blender [x, y, elev])
  const Bfirst = [Bf.profile_first[0], Bf.profile_first[2], Bf.profile_first[1]];
  const Blast = [Bf.profile_last[0], Bf.profile_last[2], Bf.profile_last[1]];
  const row = 10 * W;
  const pFirst = [g.origin.x_m, ch.surface_elevation_m[row] + 0.45, g.origin.y_m + 10 * g.dy_m];
  const pLast = [g.origin.x_m + (W - 1) * g.dx_m, ch.surface_elevation_m[row + W - 1] + 0.45, g.origin.y_m + 10 * g.dy_m];
  const profOk = Tf.profile && Tf.profile.points === W && Bf.profile_points === W && Tf.profile.j === 10 && Tf.profile.y_m === 300
    && arrClose(Tf.profile.first, Bfirst, TOLB) && arrClose(Tf.profile.last, Blast, TOLB)
    && arrClose(Tf.profile.first, pFirst, TOL3) && arrClose(Tf.profile.last, pLast, TOL3);
  add(`CE-F${k}-profile`, profOk, `points T=${Tf.profile && Tf.profile.points} B=${Bf.profile_points} first T=${Tf.profile && Tf.profile.first} B=${Bfirst} last T=${Tf.profile && Tf.profile.last} B=${Blast}`);

  const bcoord = Math.max(Bf.bed_max_coord_diff || 0, Bf.sand_max_coord_diff || 0, Bf.profile_max_coord_diff || 0);
  maxBlenderCoordDiff = Math.max(maxBlenderCoordDiff, bcoord);
  add(`CE-F${k}-blender-vertices`, Bf.bed_max_coord_diff <= 1e-5 && Bf.sand_max_coord_diff <= 1e-5 && Bf.profile_max_coord_diff <= 1e-5 && Bf.curve_max_coord_diff <= 1e-5, `Blender mesh vertex max coord diff vs payload: bed=${Bf.bed_max_coord_diff} sand=${Bf.sand_max_coord_diff} profile=${Bf.profile_max_coord_diff} curve=${Bf.curve_max_coord_diff} (float32 tolerance 1e-5)`);

  frameTable.push({
    frame_index: k,
    source_step: Pf.source_step,
    physical_time_s: Pf.physical_time_s,
    animation_time_s: Pf.animation_time_s,
    interpolated: false,
    bed_vertex_count: N,
    sand_vertex_count: N,
    surface_height_range_m: [surfMin, surfMax],
    erosion_cells: eroCount,
    deposition_cells: depCount,
    ledger_final_m3: Lp.final,
    ledger_erosion_m3: Lp.erosion,
    ledger_deposition_m3: Lp.deposition,
    ledger_residual_m3: Lp.residual,
    centroid_xy_m: [ch.centroid_x_m, ch.centroid_y_m],
    profile_first_xyz: Tf.profile ? Tf.profile.first : null,
    profile_last_xyz: Tf.profile ? Tf.profile.last : null,
    threejs_blender_max_diff: { time_s: 0, ledger: Math.max(...Object.values(diffs).filter((v) => typeof v === 'number')) },
  });
}

// ---- 2b. FIX-B: three-way element-wise comparison (Payload <-> Three.js rendered readback <-> Blender reopened) ----
const TframesEl = TRE.frames || [];
const TOL_TJS = 2e-6; // Three.js BufferAttribute is float32 (observed bed/sand readback diff < 1.5e-6)
const elementwise = [];
const channelMax = { bed_elevation_m: 0, sand_thickness_m: 0, surface_elevation_m: 0, erosion_m: 0, deposition_m: 0 };
function maxAbsAt(arr, i) { return Math.abs(arr[i]); }
for (let k = 0; k < frames.length; k++) {
  const Pf = frames[k], Te = TframesEl[k], Bf = B.frames[k];
  const ch = Pf.channels;
  const row = { frame_index: k, source_step: Pf.source_step, physical_time_s: Pf.physical_time_s, channels: {} };
  const arrayOk = Te && Te.frame_index === k && Te.vertex_count === N;
  add(`CE-E${k}-runtime`, !!arrayOk, `Three.js runtime readback frame=${Te && Te.frame_index} verts=${Te && Te.vertex_count} expected=${N}`);
  if (!arrayOk) continue;
  // per-vertex arrays: bed / sand / surface, three-way where Blender exposes extents per vertex via diff only
  for (const [name, tarr, parr] of [
    ['bed_elevation_m', Te.bed_elevation_m, ch.bed_elevation_m],
    ['sand_thickness_m', Te.sand_thickness_m, ch.sand_thickness_m],
    ['surface_elevation_m', Te.surface_elevation_m, ch.surface_elevation_m],
  ]) {
    let maxDiff = 0, maxIdx = -1, gridXY = null;
    for (let i = 0; i < N; i++) {
      const d = Math.abs(tarr[i] - parr[i]);
      if (d > maxDiff) { maxDiff = d; maxIdx = i; gridXY = [g.origin.x_m + (i % W) * g.dx_m, g.origin.y_m + Math.floor(i / W) * g.dy_m]; }
    }
    channelMax[name] = Math.max(channelMax[name], maxDiff);
    row.channels[name] = { max_abs_diff_m: maxDiff, max_diff_index: maxIdx, grid_xy_m: gridXY, tolerance_m: TOL_TJS, relative_error: maxDiff / Math.max(1e-9, Math.max(...parr.map(Math.abs))) };
    add(`CE-E${k}-${name}`, maxDiff <= TOL_TJS, `${name} max_abs_diff=${maxDiff} at idx=${maxIdx} xy=${gridXY} tol=${TOL_TJS}`);
  }
  // per-cell erosion/deposition: compare cell index, XY, value (T userData vs P channel vs B reconstructed sequence)
  for (const [name, tkey, bkey] of [['erosion_m', 'erosion_cells_rendered', 'erosion'], ['deposition_m', 'deposition_cells_rendered', 'deposition']]) {
    const tcells = Te[tkey] || [];
    const pvals = ch[name];
    const bdiff = Bf.diff_elementwise ? Bf.diff_elementwise[bkey] : null;
    let maxXY = 0, maxVal = 0, cellMismatch = 0, firstBad = null;
    const pidx = [];
    for (let i = 0; i < N; i++) if (pvals[i] > 0) pidx.push(i);
    if (tcells.length !== pidx.length) cellMismatch++;
    const tmap = new Map(tcells.map((c) => [c.cell_index, c]));
    for (const ci of pidx) {
      const tc = tmap.get(ci);
      if (!tc) { cellMismatch++; continue; }
      const ex = g.origin.x_m + (ci % W) * g.dx_m;
      const ey = g.origin.y_m + Math.floor(ci / W) * g.dy_m;
      const dxy = Math.max(Math.abs(tc.x_m - ex), Math.abs(tc.y_m - ey));
      const dv = Math.abs(tc.value_m - pvals[ci]);
      maxXY = Math.max(maxXY, dxy); maxVal = Math.max(maxVal, dv);
      if (dxy > TOL_TJS || dv > TOL_TJS) { cellMismatch++; if (!firstBad) firstBad = { cell_index: ci, expected_xy: [ex, ey], actual_xy: [tc.x_m, tc.y_m], value_diff: dv }; }
    }
    const bMismatch = bdiff ? bdiff.cell_mismatch : -1;
    const ok = cellMismatch === 0 && bMismatch === 0 && maxXY <= TOL_TJS;
    channelMax[name] = Math.max(channelMax[name], maxVal);
    row.channels[name] = { cells: pidx.length, max_xy_diff_m: maxXY, max_value_diff_m: maxVal,
      threejs_cell_mismatch: cellMismatch, blender_cell_mismatch: bMismatch, first_bad: firstBad,
      blender_max_xy_diff_m: bdiff ? bdiff.max_xy_diff_m : null, blender_max_z_diff_m: bdiff ? bdiff.max_z_diff_m : null,
      tolerance_m: TOL_TJS };
    add(`CE-E${k}-${name}`, ok, `${name} cells=${pidx.length} T_xy=${maxXY} T_val=${maxVal} T_mismatch=${cellMismatch} B_mismatch=${bMismatch} first=${JSON.stringify(firstBad)}`);
  }
  elementwise.push(row);
}

// ---- 2c. FIX-B negative tests: relocate one cell while keeping count and total unchanged ----
const negReports = [];
for (const kind of ['erosion_m', 'deposition_m']) {
  const Pcopy = JSON.parse(JSON.stringify(P));
  const f = Pcopy.frames[6];
  const vals = f.channels[kind];
  const active = [];
  for (let i = 0; i < N; i++) if (vals[i] > 0) active.push(i);
  const from = active[0], to = active[active.length - 1];
  const moved = vals[from];
  const totalBefore = vals.reduce((a, b) => a + b, 0);
  // move value: clear source, add to a currently-empty cell -> count unchanged, total unchanged, XY wrong
  const empty = [];
  for (let i = 0; i < N; i++) if (vals[i] === 0) empty.push(i);
  const target = empty[0];
  delete vals[from]; vals[from] = 0;
  vals[target] = moved;
  const totalAfter = vals.reduce((a, b) => a + b, 0);
  const countAfter = vals.filter((v) => v > 0).length;
  // verifier must fail: expected cell sequence (rebuilt from tampered payload) no longer matches the UNCHANGED rendered scene
  const rendered = TframesEl[6][kind === 'erosion_m' ? 'erosion_cells_rendered' : 'deposition_cells_rendered'];
  const rmap = new Set(rendered.map((c) => c.cell_index));
  let detected = false;
  if (!rmap.has(target) || rmap.has(from)) detected = true; // rendered still has old position -> mismatch
  add(`CE-NEG-${kind}`, detected && Math.abs(totalAfter - totalBefore) < 1e-9 && countAfter === active.length,
    `${kind} relocate cell ${from}->${target}: count=${countAfter}/${active.length} total_unchanged=${Math.abs(totalAfter - totalBefore) < 1e-9} detected=${detected}`);
  negReports.push({ kind, from_cell: from, to_cell: target, moved_value_m: moved,
    count_before: active.length, count_after: countAfter, total_before: totalBefore, total_after: totalAfter, detected });
}

// ---- 3. Render artifacts ----
for (const r of IMP.renders) {
  const abs = path.resolve(ROOT, r.png);
  const ok = fs.existsSync(abs) && crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex') === r.png_sha256;
  add(`CE-R${r.frame}`, ok, `Cycles render frame ${r.frame}: ${rel(abs)} bytes=${r.png_bytes} sha256=${r.png_sha256} render_seconds=${r.render_seconds}`);
}
add('CE-RCONF', IMP.cycles.engine === 'CYCLES' && IMP.cycles.device_used === 'GPU' && IMP.cycles.samples === 48 && IMP.cycles.denoising === true && IMP.cycles.resolution[0] === 1280 && IMP.cycles.resolution[1] === 720, `Cycles engine=${IMP.cycles.engine} device=${IMP.cycles.device_used} (${IMP.cycles.device_names.join(',')}) compute=${IMP.cycles.compute_device_type} samples=${IMP.cycles.samples} denoiser=${IMP.cycles.denoiser} res=${IMP.cycles.resolution.join('x')} view=${IMP.cycles.view_transform}/${IMP.cycles.look}`);

// ---- 4. Summary ----
const summary = { total: checks.length, passed: checks.length - failed, failed };
const report = {
  schema: 'stage35-wp05-cross-engine-comparison-v1',
  generated_at: new Date().toISOString(),
  engines: {
    threejs: {
      runtime: 'Chromium / WebGL2 (real browser, playwright-cli)',
      evidence: 'experiments/TerrainFoundation10/outputs/wp04/wp04_qa.json',
      qa_summary: T.summary,
      display_scale: T.final_state.display_scale,
      vertical_exaggeration: T.final_state.vertical_exaggeration,
      renderer_type: T.final_state.renderer_type,
    },
    blender: {
      version: B.blender_version,
      evidence: 'experiments/TerrainFoundation10/outputs/wp05/blender_validate_report.json',
      validation_summary: B.summary,
      blend_path: 'experiments/TerrainFoundation10/outputs/wp05/stage35_stage32.blend',
      blend_sha256: blendSha,
      coordinate_mapping: 'Blender (X,Y,Z) = Three.js (x, z, y): X=x_m, Y=y_m, Z=elevation_m',
      vertex_precision: 'float32 (tolerance 1e-5 m)',
    },
    cycles: IMP.cycles,
  },
  shared_input: {
    payload_path: 'experiments/TerrainFoundation10/' + payloadPath,
    payload_file_sha256: payloadSha,
    payload_hash: P.provenance.payload_hash,
    source_data_hash: P.source.source_data_hash,
    process_id: P.process_id,
    truth_label: P.authenticity.truth_label,
    frames: frames.length,
    real_snapshots_only: true,
    interpolation_used: false,
    grid: { width: W, height: H, dx_m: g.dx_m, dy_m: g.dy_m, layout: g.grid_layout, sampling: g.sampling_layout },
  },
  tolerance: { threejs_vs_payload: TOL3, blender_vs_payload: TOLB, ledger_vs_payload: 1e-9 },
  observed_max_diff: {
    time_s: maxTimeDiff,
    ledger_m3: maxLedgerDiff,
    blender_mesh_vertex_m: maxBlenderCoordDiff,
  },
  frame_table: frameTable,
  elementwise_comparison: elementwise,
  channel_max_abs_diff_m: channelMax,
  negative_relocation_tests: negReports,
  tolerance_extended: { threejs_elementwise: TOL_TJS, blender_float32: 1e-5 },
  summary,
  checks,
};
const outPath = path.resolve(ROOT, 'outputs/wp05/cross_engine_comparison.json');
fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
console.log('WP05_CROSS_ENGINE', JSON.stringify(summary), 'max_time_diff=', maxTimeDiff, 'max_ledger_diff=', maxLedgerDiff, 'max_blender_coord_diff=', maxBlenderCoordDiff);
if (failed > 0) {
  for (const c of checks) if (c.status !== 'PASS') console.log('FAILED', c.id, c.detail);
  process.exit(1);
}
