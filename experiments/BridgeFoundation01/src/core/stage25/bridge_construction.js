/* BRDG-11 桥梁施工阶段（Stage 25 桥梁专用模块 BRDG-M11）。
 * 使用 GEN-CON-01 多阶段序列系统，构建两种代表性桥梁的程序化施工演示：
 *   CONB 梁桥：基础 → 桥墩/桥台 → 支座 → 梁体运输吊装架设 → 横向连接 → 桥面系；
 *   CONC 斜拉桥：基础 → 索塔 → 主梁节段悬臂拼装 → 斜拉索安装 → 索力调整（概念）→ 合龙段。
 * 明确：程序化演示（procedural_construction_demonstration），不是真实施工过程模拟/仿真。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const B25 = (global.BRIDGEPARAMS25 = global.BRIDGEPARAMS25 || {});
  const Lib = isNode ? require('./component_library25.js') : B25.library;
  const Asm = isNode ? require('./bridge_assembly.js') : B25.bridge.bridge_assembly;
  const Seq = isNode ? require('./generic/construction_sequence.js') : B25.generic.construction_sequence;
  const Deck = isNode ? require('./bridge_deck.js') : B25.bridge.bridge_deck;

  function validateBeam(p) {
    return Asm.validate(p);
  }

  function validateCableStayed(p) {
    const errors = [];
    const n = (k) => { if (!Number.isFinite(Number(p[k]))) errors.push('param_invalid:' + k); };
    ['deck_length_mm', 'deck_width_mm', 'tower_height_mm', 'tower_leg_size_x_mm', 'tower_leg_size_y_mm', 'deck_segment_length_mm', 'deck_girder_width_mm', 'deck_girder_depth_mm', 'cable_diameter_mm', 'duration_s'].forEach(n);
    if (errors.length) return { ok: false, errors };
    if (!Array.isArray(p.tower_x_mm) || p.tower_x_mm.length < 1) errors.push('tower_x_invalid');
    if (!Array.isArray(p.spans_mm) || p.spans_mm.reduce((a, b) => a + b, 0) !== p.deck_length_mm) errors.push('spans_length_mismatch');
    if (p.deck_segment_length_mm * 10 !== p.deck_length_mm) errors.push('segment_length_grid_mismatch');
    if (p.cables_per_side !== p.cable_deck_offsets_mm.length || p.cables_per_side !== p.cable_tower_heights_mm.length) errors.push('cable_arrays_length_mismatch');
    if (!(p.cable_plane_y_mm < p.deck_girder_width_mm / 2)) errors.push('cable_plane_outside_girder');
    if (!(p.cable_plane_y_mm < p.deck_width_mm / 2)) errors.push('cable_plane_outside_deck');
    if (!(p.tower_height_mm > Math.max(...p.cable_tower_heights_mm) + 500)) errors.push('tower_too_low_for_anchor_heights');
    if (!(p.tower_height_mm > 0)) errors.push('tower_height_invalid');
    return { ok: errors.length === 0, errors };
  }

  /* ---------------- CONB：梁桥施工 ---------------- */
  function buildBeamConstruction(out, p) {
    const v = validateBeam(p);
    if (!v.ok) throw new Error('BRDG-11 梁桥施工参数无效: ' + v.errors.join('; '));
    const prefix = out.meta.short_id || 'CONB';
    const info = Asm.buildBridgeStructure(out, p, { prefix });
    /* 防撞护栏（桥面系施工阶段） */
    const layout = info.layout, L = layout.total;
    const barrierIds = [];
    for (const s of [-1, 1]) {
      const side = s < 0 ? 'L' : 'R';
      layout.spans.forEach((span, si) => {
        const id = `${prefix}-BARRIER-${side}-S${si + 1}`;
        const y0 = s < 0 ? -layout.half : layout.half - p.barrier_width_mm;
        const y1 = s < 0 ? -layout.half + p.barrier_width_mm : layout.half;
        Lib.box(out, { id, type: 'barrier', zone: out.sceneId, min_mm: [layout.supports[si], y0, 0], max_mm: [layout.supports[si + 1], y1, p.barrier_height_mm], attrs: { side, span_index: si + 1 } });
        barrierIds.push(id);
      });
    }
    const byId = new Map(out.components.map(c => [c.id, c]));
    const rest = (id) => byId.get(id).center.slice();
    const ys = Number(p.yard_y_offset_mm || 4200), yl = Number(p.yard_level_mm != null ? p.yard_level_mm : -1500), lift = Number(p.lift_height_mm || 6500);
    const stages = [];
    const addStage = (id, no, name, comps, initialPositions, trajectory, windows, start, end, pre, extraNote) => {
      const target = {};
      for (const cid of comps) target[cid] = rest(cid);
      stages.push(Object.assign({
        stage_id: id, stage_no: no, name, components: comps,
        initial_positions_mm: initialPositions, target_positions_mm: target,
        start_s: start, end_s: end, preconditions: pre, trajectory, component_windows: windows,
        transition: { type: 'time', condition: `t >= ${start}s` }, note: extraNote || ''
      }, {}));
    };
    const seqWin = (ids, u0, u1) => { const w = {}; ids.forEach((id, i) => { const a = u0 + (u1 - u0) * i / ids.length; w[id] = [a, u0 + (u1 - u0) * (i + 1) / ids.length]; }); return w; };
    /* S1 基础施工 */
    {
      const comps = info.ids.piles.concat(info.ids.pile_caps);
      const ini = {};
      info.ids.piles.forEach((id, i) => { const c = rest(id); ini[id] = [c[0], c[1], c[2] + 3000]; });
      info.ids.pile_caps.forEach((id) => { const c = rest(id); ini[id] = [c[0], c[1], c[2] + 2200]; });
      const win = seqWin(info.ids.piles, 0, 0.55); win[info.ids.pile_caps[0]] = [0.55, 1];
      addStage(`${prefix}-S1`, 1, '基础施工（桩基 + 承台）', comps, ini, { kind: 'linear', easing: 'smoothstep' }, win, 0, 2, [], '桩基与承台按程序化轨迹自上方就位；不含打桩工艺与土体相互作用。');
    }
    /* S2 桥墩与桥台施工 */
    {
      const comps = info.ids.columns.concat(info.ids.pier_caps, info.ids.abutments, info.ids.abutment_caps);
      const ini = {}; const win = {};
      info.ids.abutments.forEach((id, i) => { const c = rest(id); ini[id] = [c[0], c[1], c[2] + 2500]; win[id] = [0.0 + i * 0.15, 0.3 + i * 0.15]; });
      info.ids.columns.forEach((id, i) => { const c = rest(id); ini[id] = [c[0], c[1], c[2] + 1800]; win[id] = [0.2 + i * 0.1, 0.5 + i * 0.1]; });
      info.ids.abutment_caps.forEach((id) => { const c = rest(id); ini[id] = [c[0], c[1], c[2] + 2000]; win[id] = [0.5, 0.72]; });
      info.ids.pier_caps.forEach((id) => { const c = rest(id); ini[id] = [c[0], c[1], c[2] + 1800]; win[id] = [0.65, 1]; });
      addStage(`${prefix}-S2`, 2, '桥墩与桥台施工', comps, ini, { kind: 'linear', easing: 'smoothstep' }, win, 2, 4, [`${prefix}-S1`], '桥台、墩柱、台帽、盖梁依次就位。');
    }
    /* S3 支座安装 */
    {
      const comps = info.ids.bearings.slice();
      const ini = {}; const win = {};
      comps.forEach((id, i) => { const c = rest(id); ini[id] = [c[0], c[1], c[2] + 800]; win[id] = [0.9 * i / comps.length, 0.9 * (i + 1) / comps.length]; });
      addStage(`${prefix}-S3`, 3, '支座安装', comps, ini, { kind: 'linear', easing: 'smoothstep' }, win, 4, 5.5, [`${prefix}-S2`], '支座自上方落位至盖梁/台帽顶面。');
    }
    /* S4 梁体运输、吊装与架设 */
    {
      const comps = info.ids.girders.slice();
      const ini = {}; const win = {};
      comps.forEach((id, i) => {
        const c = rest(id), g = byId.get(id);
        const h = g.size[2];
        ini[id] = [c[0], c[1] + ys, yl + h / 2];
        win[id] = [0.86 * i / comps.length, 0.86 * (i + 1) / comps.length + 0.14];
      });
      addStage(`${prefix}-S4`, 4, '梁体运输、吊装与架设（预制场存放 → 起吊 → 横移 → 下落就位）', comps, ini, { kind: 'lift_travel_lower', lift_height_mm: lift, easing: 'smoothstep' }, win, 5.5, 10, [`${prefix}-S3`], '梁体由预制场存放位置（+Y 侧）起吊、横移至设计轴线、下落至支座。');
    }
    /* S5 横向连接 */
    {
      const comps = info.ids.diaphragms.slice();
      const ini = {}; const win = {};
      comps.forEach((id, i) => { const c = rest(id); ini[id] = [c[0], c[1], c[2] + 1200]; win[id] = [0.9 * i / comps.length, 0.9 * (i + 1) / comps.length]; });
      addStage(`${prefix}-S5`, 5, '横向连接（横隔板安装）', comps, ini, { kind: 'linear', easing: 'smoothstep' }, win, 10, 11.5, [`${prefix}-S4`], '横隔板落位连接纵梁。');
    }
    /* S6 桥面系施工 */
    {
      const comps = info.ids.slabs.concat(barrierIds);
      const ini = {}; const win = {};
      info.ids.slabs.forEach((id, i) => { const c = rest(id); ini[id] = [c[0], c[1], c[2] + 1500]; win[id] = [0.65 * i / info.ids.slabs.length, 0.65 * (i + 1) / info.ids.slabs.length]; });
      barrierIds.forEach((id, i) => { const c = rest(id); ini[id] = [c[0], c[1], c[2] + 2500]; win[id] = [0.55 + 0.45 * i / barrierIds.length, 0.55 + 0.45 * (i + 1) / barrierIds.length]; });
      addStage(`${prefix}-S6`, 6, '桥面系施工（桥面板 + 防撞护栏）', comps, ini, { kind: 'linear', easing: 'smoothstep' }, win, 11.5, 14, [`${prefix}-S5`], '桥面板与护栏落位；铺装/防水/照明等附属设施未纳入本演示阶段序列。');
    }
    const seq = Seq.createSequence({ sequence_id: `${prefix}-CONSTRUCTION-SEQUENCE`, name: '梁桥程序化施工演示', kind: 'bridge_beam_construction', duration_s: Number(p.duration_s || 14), stages, note: '梁桥施工阶段演示（6 阶段，程序化，非真实施工仿真）' });
    const sv = Seq.validateSequence(seq, out);
    if (!sv.ok) throw new Error('CONB 施工序列无效: ' + sv.errors.slice(0, 8).join('; '));
    out.construction = seq;
    out.construction_info = { prefix, bridge_kind: 'beam', stage_count: seq.stages.length, duration_s: seq.duration_s, moving_component_count: seq.stages.reduce((a, s) => a + s.components.length, 0), ids: { girders: info.ids.girders, slabs: info.ids.slabs, bearings: info.ids.bearings, barriers: barrierIds, foundations: info.ids.piles.concat(info.ids.pile_caps) } };
    return info;
  }

  /* ---------------- CONC：斜拉桥施工 ---------------- */
  function buildCableStayedConstruction(out, p) {
    const v = validateCableStayed(p);
    if (!v.ok) throw new Error('BRDG-11 斜拉桥施工参数无效: ' + v.errors.join('; '));
    const prefix = out.meta.short_id || 'CONC';
    const L = Number(p.deck_length_mm), W = Number(p.deck_width_mm), gw = Number(p.deck_girder_width_mm), gd = Number(p.deck_girder_depth_mm);
    const segLen = Number(p.deck_segment_length_mm), segCount = Math.round(L / segLen);
    const towerXs = p.tower_x_mm.map(Number);
    const pileCapTop = -4500, pileCapThk = 1400, pileBottom = pileCapTop - pileCapThk - 5000;
    const ids = { pile_caps: [], piles: [], tower_parts: [], bearings: [], segments: [], cables: [], closure_segment: null };
    /* 基础 */
    towerXs.forEach((tx, ti) => {
      const tag = `T${ti + 1}`;
      const pcId = `${prefix}-${tag}-PILECAP`;
      Lib.box(out, { id: pcId, type: 'pile_cap', zone: out.sceneId, min_mm: [tx - 2600, -2600, pileCapTop - pileCapThk], max_mm: [tx + 2600, 2600, pileCapTop], attrs: { tower_tag: tag } });
      ids.pile_caps.push(pcId);
      for (let ix = 0; ix < 2; ix++) for (let iy = 0; iy < 2; iy++) {
        const x = tx + (ix - 0.5) * 2600, y = (iy - 0.5) * 2600;
        const id = `${prefix}-${tag}-PILE-${ix + 1}${iy + 1}`;
        Lib.box(out, { id, type: 'pile', zone: out.sceneId, min_mm: [x - 450, y - 450, pileBottom], max_mm: [x + 450, y + 450, pileCapTop - pileCapThk], attrs: { tower_tag: tag } });
        ids.piles.push(id);
      }
    });
    /* 索塔：塔柱 + 下/中/上横梁 */
    const legY = 5600, legX = Number(p.tower_leg_size_x_mm), legYDim = Number(p.tower_leg_size_y_mm);
    const beamDepth = Number(p.tower_cross_beam_depth_mm), beamWidth = Number(p.tower_cross_beam_width_mm);
    const H = Number(p.tower_height_mm);
    const deckSegCenterZ = -gd / 2;
    const bearingH = 120, beamBottomTop = deckSegCenterZ - gd / 2 - bearingH; /* 下横梁顶 = 梁底 - 支座高 */
    towerXs.forEach((tx, ti) => {
      const tag = `T${ti + 1}`;
      for (const s of [-1, 1]) {
        const id = `${prefix}-${tag}-LEG-${s < 0 ? 'L' : 'R'}`;
        Lib.box(out, { id, type: 'pier_column', zone: out.sceneId, min_mm: [tx - legX / 2, s * legY - legYDim / 2, pileCapTop], max_mm: [tx + legX / 2, s * legY + legYDim / 2, H], attrs: { tower_tag: tag, part: 'tower_leg', side: s < 0 ? 'L' : 'R' } });
        ids.tower_parts.push(id);
      }
      const beams = [
        { tag: 'BOTTOM', z_top: beamBottomTop, z_bot: beamBottomTop - beamDepth },
        { tag: 'MID', z_top: H - Number(p.tower_mid_beam_offset_mm), z_bot: H - Number(p.tower_mid_beam_offset_mm) - beamDepth },
        { tag: 'TOP', z_top: H - Number(p.tower_top_beam_offset_mm), z_bot: H - Number(p.tower_top_beam_offset_mm) - beamDepth }
      ];
      for (const b of beams) {
        const id = `${prefix}-${tag}-BEAM-${b.tag}`;
        Lib.box(out, { id, type: 'pier_cap', zone: out.sceneId, min_mm: [tx - beamWidth / 2, -(legY + legYDim / 2), b.z_bot], max_mm: [tx + beamWidth / 2, legY + legYDim / 2, b.z_top], attrs: { tower_tag: tag, part: 'tower_beam', beam_tag: b.tag } });
        ids.tower_parts.push(id);
      }
      /* 支座：每塔 2 个（索面位置） */
      for (const s of [-1, 1]) {
        const yc = s * Number(p.cable_plane_y_mm);
        const id = `${prefix}-${tag}-BEARING-${s < 0 ? 'L' : 'R'}`;
        Lib.box(out, { id, type: 'bearing_elastomeric', zone: out.sceneId, min_mm: [tx - 300, yc - 300, beamBottomTop], max_mm: [tx + 300, yc + 300, beamBottomTop + bearingH], attrs: { tower_tag: tag, side: s < 0 ? 'L' : 'R' } });
        ids.bearings.push(id);
      }
    });
    /* 主梁节段 */
    for (let i = 0; i < segCount; i++) {
      const xc = segLen * i + segLen / 2;
      const id = `${prefix}-SEG-${String(i + 1).padStart(2, '0')}`;
      Lib.box(out, { id, type: 'deck_girder', zone: out.sceneId, min_mm: [xc - segLen / 2, -gw / 2, deckSegCenterZ - gd / 2], max_mm: [xc + segLen / 2, gw / 2, deckSegCenterZ + gd / 2], attrs: { segment_index: i + 1, segment_kind: (i === p.closure_segment_index) ? 'closure_segment' : 'cantilever_segment' } });
      ids.segments.push(id);
      if (i === p.closure_segment_index) ids.closure_segment = id;
    }
    /* 斜拉索 */
    const planeYs = Number(p.cable_planes) >= 2 ? [-Number(p.cable_plane_y_mm), Number(p.cable_plane_y_mm)] : [0];
    towerXs.forEach((tx, ti) => {
      const tag = `T${ti + 1}`;
      for (const side of [-1, 1]) {
        for (let k = 0; k < p.cables_per_side; k++) {
          const d = Number(p.cable_deck_offsets_mm[k]);
          const dx = tx + side * d;
          const hAnchor = Number(p.cable_tower_heights_mm[k]);
          planeYs.forEach((yc, pi) => {
            const id = `${prefix}-CABLE-${tag}-${side < 0 ? 'L' : 'R'}-C${k + 1}-P${pi + 1}`;
            const c = Lib.segment(out, {
              id, type: 'stay_cable', zone: out.sceneId,
              start_mm: [tx, yc, hAnchor], end_mm: [dx, yc, deckSegCenterZ + gd / 2 - 140],
              width_mm: Number(p.cable_diameter_mm), depth_mm: Number(p.cable_diameter_mm),
              attrs: { tower_tag: tag, side: side < 0 ? 'L' : 'R', cable_index: k + 1, plane_index: pi + 1, tower_anchor_mm: [tx, yc, hAnchor], deck_anchor_mm: [dx, yc, deckSegCenterZ + gd / 2 - 140], cable_role: 'stay_cable_teaching' }
            });
            ids.cables.push({ id, tower_anchor: [tx, yc, hAnchor] });
          });
        }
      }
    });
    /* 关系 */
    ids.piles.forEach((pid) => { const pc = ids.pile_caps[pid.includes('-T1-') ? 0 : 1]; Lib.addRelation(out, 'support', pid, pc, 'surface', '桩基与承台接触（教学）'); });
    towerXs.forEach((tx, ti) => {
      const tag = `T${ti + 1}`;
      const parts = ids.tower_parts.filter(id => id.includes(`-${tag}-`) && id.includes('-LEG-'));
      parts.forEach((legId) => Lib.addRelation(out, 'support', legId, ids.pile_caps[ti], 'fixed', '塔柱与承台固结（教学）'));
      ids.segments.forEach((sid, i) => {
        const c = out.components.find(x => x.id === sid);
        if (Math.abs(c.bbox.min[0] - tx) < 1 || Math.abs(c.bbox.max[0] - tx) < 1) {
          ids.bearings.filter(b => b.includes(`-${tag}-`)).forEach((bid) => Lib.addRelation(out, 'support', sid, bid, 'seat', '主梁节段支承于塔旁支座（教学）'));
        }
      });
    });

    /* 索塔横梁-塔柱、支座-下横梁、主梁节段相邻连接、拉索-锚固点（塔端横梁 + 梁端节段） */
    const compById = new Map(out.components.map(c => [c.id, c]));
    towerXs.forEach((tx, ti) => {
      const tag = `T${ti + 1}`;
      const legs = ids.tower_parts.filter(id => id.includes(`-${tag}-`) && id.includes('-LEG-'));
      ['BOTTOM', 'MID', 'TOP'].forEach((bt) => {
        const beamId = `${prefix}-${tag}-BEAM-${bt}`;
        legs.forEach((legId) => Lib.addRelation(out, 'connect', beamId, legId, 'fixed', '塔横梁与塔柱连接（教学）'));
      });
      ids.bearings.filter(b => b.includes(`-${tag}-`)).forEach((bid) => Lib.addRelation(out, 'support', bid, `${prefix}-${tag}-BEAM-BOTTOM`, 'bearing', '塔旁支座置于下横梁顶（教学）'));
    });
    ids.segments.forEach((sid, i) => { if (i > 0) Lib.addRelation(out, 'connect', sid, ids.segments[i - 1], 'joint', '相邻主梁节段连接（教学）'); });
    ids.cables.forEach((c) => {
      const comp = compById.get(c.id);
      const tag = comp.attrs.tower_tag;
      const zAnchor = comp.attrs.tower_anchor_mm[2];
      let bestBeam = null, bd = Infinity;
      for (const bt of ['BOTTOM', 'MID', 'TOP']) {
        const cand = compById.get(`${prefix}-${tag}-BEAM-${bt}`);
        if (!cand) continue;
        const d = Math.abs(cand.bbox.max[2] - zAnchor);
        if (d < bd) { bd = d; bestBeam = cand.id; }
      }
      if (bestBeam) Lib.addRelation(out, 'attach', c.id, bestBeam, 'anchor', '斜拉索塔端锚固于塔横梁附近（教学示意锚固点）');
      const dx = comp.attrs.deck_anchor_mm[0];
      const seg = ids.segments.map(s => compById.get(s)).find(sc => dx >= sc.bbox.min[0] - 1 && dx <= sc.bbox.max[0] + 1);
      if (seg) Lib.addRelation(out, 'attach', c.id, seg.id, 'anchor', '斜拉索梁端锚固于主梁节段（教学示意锚固点）');
    });

    const byId = new Map(out.components.map(c => [c.id, c]));
    const rest = (id) => byId.get(id).center.slice();
    const stages = [];
    const addStage = (id, no, name, comps, ini, trajectory, windows, start, end, pre, extraNote) => {
      const target = {}; for (const cid of comps) target[cid] = rest(cid);
      stages.push({ stage_id: id, stage_no: no, name, components: comps, initial_positions_mm: ini, target_positions_mm: target, start_s: start, end_s: end, preconditions: pre, trajectory, component_windows: windows, transition: { type: 'time', condition: `t >= ${start}s` }, note: extraNote || '' });
    };
    /* S1 基础 */
    {
      const comps = ids.piles.concat(ids.pile_caps); const ini = {};
      ids.piles.forEach((id) => { const c = rest(id); ini[id] = [c[0], c[1], c[2] + 3000]; });
      ids.pile_caps.forEach((id) => { const c = rest(id); ini[id] = [c[0], c[1], c[2] + 2200]; });
      const win = {}; ids.piles.forEach((id, i) => { win[id] = [0.5 * i / ids.piles.length, 0.5 * (i + 1) / ids.piles.length]; });
      ids.pile_caps.forEach((id, i) => { win[id] = [0.5 + 0.25 * i, 0.75 + 0.25 * i]; });
      addStage(`${prefix}-S1`, 1, '基础施工（桩基 + 承台）', comps, ini, { kind: 'linear', easing: 'smoothstep' }, win, 0, 2, [], '两塔承台与群桩就位。');
    }
    /* S2 索塔施工 + 支座 */
    {
      const comps = ids.tower_parts.concat(ids.bearings); const ini = {}; const win = {};
      ids.tower_parts.forEach((id, i) => { const c = rest(id); ini[id] = [c[0], c[1], c[2] + 2500]; });
      ids.bearings.forEach((id) => { const c = rest(id); ini[id] = [c[0], c[1], c[2] + 1200]; });
      towerXs.forEach((tx, ti) => {
        const tag = `T${ti + 1}`;
        const off = ti * 0.08;
        ids.tower_parts.filter(id => id.includes(`-${tag}-`) && id.includes('-LEG-')).forEach((id) => { win[id] = [off, 0.3 + off]; });
        ['BOTTOM', 'MID', 'TOP'].forEach((bt, k) => { const id = `${prefix}-${tag}-BEAM-${bt}`; win[id] = [0.22 + off + k * 0.16, 0.4 + off + k * 0.16]; });
        ids.bearings.filter(id => id.includes(`-${tag}-`)).forEach((id) => { win[id] = [0.85, 0.98]; });
      });
      addStage(`${prefix}-S2`, 2, '索塔施工（塔柱 + 下/中/上横梁）与支座安装', comps, ini, { kind: 'linear', easing: 'smoothstep' }, win, 2, 5, [`${prefix}-S1`], '塔柱、横梁自上方依次就位；支座安装于下横梁顶。');
    }
    /* S3 主梁节段悬臂施工（9 段，合龙段除外） */
    const closureIdx = p.closure_segment_index;
    const buildOrderIdx = [2, 3, 1, 4, 6, 0, 7, 8, 9].filter(i => i !== closureIdx && i < segCount);
    {
      const comps = buildOrderIdx.map(i => ids.segments[i]); const ini = {}; const win = {};
      const orderRank = new Map(buildOrderIdx.map((si, k) => [ids.segments[si], k]));
      comps.forEach((id) => {
        const c = rest(id);
        ini[id] = [c[0], Number(p.segment_yard_y_mm), Number(p.segment_yard_z_mm)];
        const k = orderRank.get(id);
        win[id] = [0.9 * k / comps.length, 0.9 * (k + 1) / comps.length];
      });
      addStage(`${prefix}-S3`, 3, '主梁节段悬臂施工（节段由拼装场起吊、横移、就位于塔旁）', comps, ini, { kind: 'lift_travel_lower', lift_height_mm: Number(p.segment_lift_mm), easing: 'smoothstep' }, win, 5, 10, [`${prefix}-S2`], '节段按“塔旁→远端”顺序由 +Y 侧拼装场起吊横移至设计位置；合龙段留待 S6。');
    }
    /* S4 斜拉索安装 */
    {
      const comps = ids.cables.map(c => c.id); const ini = {}; const win = {};
      const ratio = Number(p.cable_install_offset_ratio);
      ids.cables.forEach((c, i) => {
        const rc = rest(c.id);
        ini[c.id] = [c.tower_anchor[0] + (rc[0] - c.tower_anchor[0]) * ratio, c.tower_anchor[1] + (rc[1] - c.tower_anchor[1]) * ratio, c.tower_anchor[2] + (rc[2] - c.tower_anchor[2]) * ratio];
        win[c.id] = [0.92 * i / ids.cables.length, 0.92 * (i + 1) / ids.cables.length];
      });
      addStage(`${prefix}-S4`, 4, '斜拉索安装（拉索自塔端锚点向梁端锚点展开就位）', comps, ini, { kind: 'linear', easing: 'smoothstep' }, win, 10, 13, [`${prefix}-S3`], '拉索以刚体平移表达安装过程（教学简化），不代表索力或张拉工艺。');
    }
    /* S5 索力调整（概念阶段，无构件位移；同一构件只能归属一个阶段，故本阶段 components 为空） */
    addStage(`${prefix}-S5`, 5, '索力调整（概念阶段，仅阶段状态，无位移与受力计算）', [], {}, { kind: 'linear', easing: 'smoothstep' }, {}, 13, 14, [`${prefix}-S4`], '概念仅表达“存在索力调整工序”；未做索力优化/张拉/受力分析，本阶段无构件位移。');
    /* S6 合龙段安装 */
    {
      const comps = [ids.segments[closureIdx]]; const ini = {}; const win = {};
      const c = rest(comps[0]); ini[comps[0]] = [c[0], c[1], c[2] + 2500]; win[comps[0]] = [0, 1];
      addStage(`${prefix}-S6`, 6, '主梁合龙段安装', comps, ini, { kind: 'linear', easing: 'smoothstep' }, win, 14, 16, [`${prefix}-S5`], '合龙段（节段 ' + (closureIdx + 1) + '）自上方下落就位。');
    }
    const seq = Seq.createSequence({ sequence_id: `${prefix}-CONSTRUCTION-SEQUENCE`, name: '斜拉桥程序化施工演示', kind: 'bridge_cable_stayed_construction', duration_s: Number(p.duration_s || 16), stages, note: '斜拉桥施工阶段演示（6 阶段，程序化，非真实施工仿真）' });
    const sv = Seq.validateSequence(seq, out);
    if (!sv.ok) throw new Error('CONC 施工序列无效: ' + sv.errors.slice(0, 8).join('; '));
    out.construction = seq;
    out.construction_info = { prefix, bridge_kind: 'cable_stayed', stage_count: seq.stages.length, duration_s: seq.duration_s, moving_component_count: seq.stages.reduce((a, s) => a + s.components.length, 0), ids: { tower_parts: ids.tower_parts, bearings: ids.bearings, segments: ids.segments, cables: ids.cables.map(c => c.id), closure_segment: ids.closure_segment, foundations: ids.piles.concat(ids.pile_caps) } };
    return ids;
  }

  const api = { validateBeam, validateCableStayed, buildBeamConstruction, buildCableStayedConstruction };
  if (global.BRIDGEPARAMS25) global.BRIDGEPARAMS25.bridge = Object.assign(global.BRIDGEPARAMS25.bridge || {}, { bridge_construction: api });
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);