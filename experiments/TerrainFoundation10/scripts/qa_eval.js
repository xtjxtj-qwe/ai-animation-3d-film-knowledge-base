async () => {
  const out = { checks: [], state: {} };
  const check = (id, cond, detail) => out.checks.push({ id, status: cond ? 'PASS' : 'FAIL', detail: String(detail) });
  const V = window.__STAGE35_VIEWER__;
  const Q = () => window.__STAGE35_QA__;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const payloadCache = {};
  async function getPayload(file) {
    if (!payloadCache[file]) payloadCache[file] = await (await fetch('../../outputs/payloads/' + file)).json();
    return payloadCache[file];
  }
  function close(a, b, tol = 1e-9) { return Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b)); }

  // 1. initial stage32 state / WebGL
  await V.load('stage32_payload.json', 0);
  const q0 = Q();
  check('QA-01', q0.ready === true && q0.webgl === true && q0.renderer_type === 'WebGL2', `ready=${q0.ready} webgl=${q0.webgl} renderer=${q0.renderer_type}`);
  check('QA-02', q0.process_id === 'stage32' && q0.status === 'available' && q0.truth_label === 'P2_EMPIRICAL_PROCESS', `${q0.process_id}/${q0.status}/${q0.truth_label}`);
  check('QA-03', q0.display_scale === 1 && q0.vertical_exaggeration === 1, `display_scale=${q0.display_scale} vexag=${q0.vertical_exaggeration}`);
  check('QA-04', q0.errors.length === 0, `errors=${q0.errors.length}`);

  // 2. stage32 real snapshot structure at frame 0
  const p32 = await getPayload('stage32_payload.json');
  const q32_0 = Q();
  check('QA-05', q32_0.frame_count === 7 && q32_0.frame_index === 0 && q32_0.physical_time_s === 0 && q32_0.animation_time_s === 0, `frames=${q32_0.frame_count} frame=${q32_0.frame_index} phys=${q32_0.physical_time_s} anim=${q32_0.animation_time_s}`);
  check('QA-06', q32_0.mesh_info.layers === 2 && q32_0.mesh_info.bed_vertex_count === 400 && q32_0.mesh_info.sand_vertex_count === 400, JSON.stringify({ layers: q32_0.mesh_info.layers, bed: q32_0.mesh_info.bed_vertex_count, sand: q32_0.mesh_info.sand_vertex_count }));
  check('QA-07', q32_0.mesh_info.surface_equals_bed_plus_sand === true, 'surface = bed + sand');
  check('QA-08', q32_0.mesh_info.x_range[0] === 0 && q32_0.mesh_info.x_range[1] === 190 && q32_0.mesh_info.y_range[1] === 570, `x=${q32_0.mesh_info.x_range} y=${q32_0.mesh_info.y_range}`);
  check('QA-09', q32_0.mesh_info.erosion_cells === 0 && q32_0.mesh_info.deposition_cells === 0, `frame0 ero=${q32_0.mesh_info.erosion_cells} dep=${q32_0.mesh_info.deposition_cells}`);

  // 3. random access frame 4
  V.setFrame(4);
  const q32_4 = Q();
  const f4 = p32.frames[4];
  check('QA-10', q32_4.frame_index === 4 && q32_4.source_step === 80 && close(q32_4.physical_time_s, 24000) && close(q32_4.animation_time_s, 2), `frame=${q32_4.frame_index} step=${q32_4.source_step} phys=${q32_4.physical_time_s} anim=${q32_4.animation_time_s}`);
  check('QA-11', q32_4.interpolated === false && close(q32_4.frame_ledger.final, f4.ledger_snapshot.final), `interp=${q32_4.interpolated} ledger final=${q32_4.frame_ledger.final} payload=${f4.ledger_snapshot.final}`);
  check('QA-12', q32_4.mesh_info.erosion_cells > 0 && q32_4.mesh_info.deposition_cells > 0, `ero=${q32_4.mesh_info.erosion_cells} dep=${q32_4.mesh_info.deposition_cells}`);
  check('QA-13', q32_4.mesh_info.wind && q32_4.mesh_info.wind.from_deg === 270 && q32_4.mesh_info.wind.toward_deg === 90 && Math.abs(q32_4.mesh_info.wind.dir[0] - 1) < 1e-9, JSON.stringify(q32_4.mesh_info.wind));
  check('QA-14', close(q32_4.mesh_info.centroid[0], f4.channels.centroid_x_m) && close(q32_4.mesh_info.centroid[1], f4.channels.centroid_y_m), `centroid=${q32_4.mesh_info.centroid}`);

  // 4. frame 6 (last) + ledger
  V.setFrame(6);
  const q32_6 = Q();
  const f6 = p32.frames[6];
  check('QA-15', q32_6.frame_index === 6 && q32_6.source_step === 120 && close(q32_6.physical_time_s, 36000) && close(q32_6.animation_time_s, 3), `frame=${q32_6.frame_index} phys=${q32_6.physical_time_s} anim=${q32_6.animation_time_s}`);
  check('QA-16', close(q32_6.frame_ledger.final, p32.ledger.final) && close(q32_6.frame_ledger.final, f6.ledger_snapshot.final) && q32_6.ledger.status === 'available', `ledger final=${q32_6.frame_ledger.final} top=${p32.ledger.final}`);
  check('QA-17', q32_6.mesh_info.erosion_cells === f6.channels.erosion_m.filter((v) => v > 0).length && q32_6.mesh_info.deposition_cells === f6.channels.deposition_m.filter((v) => v > 0).length, `ero=${q32_6.mesh_info.erosion_cells}/${f6.channels.erosion_m.filter((v) => v > 0).length} dep=${q32_6.mesh_info.deposition_cells}/${f6.channels.deposition_m.filter((v) => v > 0).length}`);

  // 5. profile toggle
  V.setToggle('showProfile', true);
  const qp = Q();
  const prof = qp.mesh_info.profile;
  const surfRow = Array.from({ length: 20 }, (_, i) => f6.channels.surface_elevation_m[10 * 20 + i]);
  check('QA-18', prof && prof.points === 20 && prof.j === 10 && prof.y_m === 300, JSON.stringify(prof && { points: prof.points, j: prof.j, y_m: prof.y_m }));
  check('QA-19', prof && close(prof.first[1], surfRow[0] + 0.45, 1e-6) && close(prof.last[1], surfRow[19] + 0.45, 1e-6) && prof.last[0] === 190, `first=${prof && prof.first} last=${prof && prof.last}`);
  V.setToggle('showProfile', false);

  // 6. play / pause / step
  V.setFrame(0);
  V.play();
  await sleep(950);
  const afterPlay = Q();
  V.pause();
  const paused = Q();
  check('QA-20', afterPlay.playing === true && afterPlay.frame_index >= 1, `playing=${afterPlay.playing} frame=${afterPlay.frame_index}`);
  check('QA-21', paused.playing === false, `playing=${paused.playing}`);
  const beforeStep = Q().frame_index;
  V.step(1);
  const afterStep = Q().frame_index;
  V.step(-1);
  const afterBack = Q().frame_index;
  check('QA-22', afterStep === beforeStep + 1 && afterBack === beforeStep, `before=${beforeStep} afterStep=${afterStep} afterBack=${afterBack}`);

  // 7. stage29 non-uniform grid_nodes
  await V.load('stage29_payload.json', 0);
  const q29 = Q();
  const p29 = await getPayload('stage29_payload.json');
  check('QA-23', q29.process_id === 'stage29' && q29.layout === 'grid_nodes' && q29.mesh_info.vertex_count === 289 && q29.mesh_info.anisotropic_spacing === true && q29.mesh_info.x_spacing_constant === true && q29.mesh_info.y_spacing_constant === true, JSON.stringify({ layout: q29.layout, v: q29.mesh_info.vertex_count, anisotropic: q29.mesh_info.anisotropic_spacing, xconst: q29.mesh_info.x_spacing_constant, yconst: q29.mesh_info.y_spacing_constant }));
  check('QA-24', q29.mesh_info.dx_m === 190.332348 && q29.mesh_info.dy_m === 276.35 && q29.mesh_info.x_coords_equal_payload === true && q29.mesh_info.y_coords_equal_payload === true, `dx=${q29.mesh_info.dx_m} dy=${q29.mesh_info.dy_m} xeq=${q29.mesh_info.x_coords_equal_payload}`);
  check('QA-25', close(q29.mesh_info.x_range[1], p29.geometry.x_coordinates_m[16]) && close(q29.mesh_info.y_range[1], p29.geometry.y_coordinates_m[16]), `x_range=${q29.mesh_info.x_range} y_range=${q29.mesh_info.y_range}`);

  // 8. stage31 single step
  await V.load('stage31_payload.json', 0);
  const q31 = Q();
  check('QA-26', q31.process_id === 'stage31' && q31.frame_count === 1 && q31.mesh_info.vertex_count === 30 && q31.frame_ledger.final === 19000, JSON.stringify({ frames: q31.frame_count, v: q31.mesh_info.vertex_count, final: q31.frame_ledger.final }));

  // 9. stage33 1D profile random access frame 59
  await V.load('stage33_payload.json', 59);
  const q33 = Q();
  const p33 = await getPayload('stage33_payload.json');
  check('QA-27', q33.process_id === 'stage33' && q33.frame_count === 60 && q33.frame_index === 59 && q33.channel_count === 14, JSON.stringify({ frames: q33.frame_count, frame: q33.frame_index, ch: q33.channel_count }));
  check('QA-28', close(q33.physical_time_s, 12000) && close(q33.animation_time_s, 59 / 12) && q33.interpolated === false, `phys=${q33.physical_time_s} anim=${q33.animation_time_s}`);
  check('QA-29', q33.mesh_info.kind === '1d_profile_curtain' && q33.mesh_info.columns === 61 && close(q33.mesh_info.V_ice_m3, p33.frames[59].channels.V_ice), `kind=${q33.mesh_info.kind} cols=${q33.mesh_info.columns} V_ice=${q33.mesh_info.V_ice_m3}`);
  check('QA-30', q33.ledger.status === 'conceptual' && q33.frame_ledger && q33.frame_ledger.conceptual === true, `ledger=${q33.ledger.status} snapshot=${!!q33.frame_ledger}`);

  // 10. stage34 shoreline random access frame 19
  await V.load('stage34_payload.json', 19);
  const q34 = Q();
  const p34 = await getPayload('stage34_payload.json');
  check('QA-31', q34.process_id === 'stage34' && q34.frame_count === 20 && q34.frame_index === 19 && q34.channel_count === 10, JSON.stringify({ frames: q34.frame_count, frame: q34.frame_index, ch: q34.channel_count }));
  check('QA-32', close(q34.physical_time_s, p34.frames[19].physical_time_s) && close(q34.animation_time_s, 19 / 4), `phys=${q34.physical_time_s} anim=${q34.animation_time_s}`);
  check('QA-33', q34.mesh_info.kind === '1d_shoreline_band' && q34.mesh_info.columns === 41 && q34.mesh_info.q_face_length === 42, JSON.stringify({ kind: q34.mesh_info.kind, cols: q34.mesh_info.columns, q: q34.mesh_info.q_face_length }));
  check('QA-34', close(q34.frame_ledger.final, p34.ledger.final) && close(q34.frame_ledger.erosion, p34.frames[19].ledger_snapshot.erosion), `final=${q34.frame_ledger.final} ero=${q34.frame_ledger.erosion}`);
  V.setToggle('showProfile', true);
  const q34p = Q();
  check('QA-35', q34p.mesh_info.profile && q34p.mesh_info.profile.points === 17 && q34p.mesh_info.profile.first[0] === -120, JSON.stringify(q34p.mesh_info.profile));
  V.setToggle('showProfile', false);

  // 11. stage30 research_only
  await V.load('stage30_research_payload.json', 0);
  const q30 = Q();
  check('QA-36', q30.process_id === 'stage30' && q30.status === 'research_only' && q30.frame_count === 0 && q30.channel_count === 0, JSON.stringify({ proc: q30.process_id, status: q30.status, frames: q30.frame_count, ch: q30.channel_count }));
  check('QA-37', q30.mesh_info.kind === 'research_only_no_geometry' && q30.mesh_info.mesh_count === 0 && q30.mesh_info.gaps === 7, JSON.stringify(q30.mesh_info));
  check('QA-38', document.getElementById('catalogSec').style.display === 'block' && document.getElementById('catalog').textContent.includes('GAP-208'), 'catalog visible with GAP-208');

  // 12. return to stage32 for final state (profile line enabled so final_state carries profile key points)
  V.setToggle('showProfile', true);
  await V.load('stage32_payload.json', 6);
  const qf = Q();
  check('QA-39', qf.process_id === 'stage32' && qf.errors.length === 0, `final errors=${qf.errors.length}`);

  // 13. capture every stage32 frame state for cross-engine comparison with Blender (WP-05)
  const frameStates = [];
  for (let k = 0; k < 7; k++) {
    V.setFrame(k);
    const qk = Q();
    frameStates.push({
      frame_index: qk.frame_index, source_step: qk.source_step,
      physical_time_s: qk.physical_time_s, animation_time_s: qk.animation_time_s,
      interpolated: qk.interpolated,
      bed_vertex_count: qk.mesh_info.bed_vertex_count, sand_vertex_count: qk.mesh_info.sand_vertex_count,
      x_range: qk.mesh_info.x_range, y_range: qk.mesh_info.y_range, height_range: qk.mesh_info.height_range,
      erosion_cells: qk.mesh_info.erosion_cells, deposition_cells: qk.mesh_info.deposition_cells,
      centroid: qk.mesh_info.centroid, wind: qk.mesh_info.wind,
      profile: qk.mesh_info.profile,
      frame_ledger: qk.frame_ledger, payload_hash: qk.payload_hash, source_hash: qk.source_hash,
      truth_label: qk.truth_label, display_scale: qk.display_scale, vertical_exaggeration: qk.vertical_exaggeration,
      errors: qk.errors.length,
    });
  }
  out.stage32_frame_states = frameStates;
  V.setFrame(6);
  const qf2 = Q();
  out.summary = { total: out.checks.length, passed: out.checks.filter((c) => c.status === 'PASS').length, failed: out.checks.filter((c) => c.status === 'FAIL').length };
  out.final_state = qf2;
  return JSON.stringify(out);
}
