/* BRDG-09 桥面系与附属设施（Stage 25 桥梁专用模块 BRDG-M09）。
 * 分层：铺装层 / 防水层 / 桥面板 / 纵梁 / 横隔板 + 伸缩缝、防撞护栏（混凝土或金属栏杆）、人行道、路缘石、
 *       排水口与排水管、照明、标线、交通标志、检修通道、电缆管线、桥台/引道衔接。
 * 参数：桥面宽度、车道数、中央分隔带、护栏形式、桥面系所属桥型（superstructure_family）。
 * 所有尺寸为教学假设；不进行结构或规范验算。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const B25 = (global.BRIDGEPARAMS25 = global.BRIDGEPARAMS25 || {});
  const Lib = isNode ? require('./component_library25.js') : B25.library;

  function computeDeckLayout(p) {
    const W = Number(p.deck_width_mm), half = W / 2;
    const n = Number(p.lane_count), lw = Number(p.lane_width_mm), med = Number(p.median_width_mm || 0);
    const sh = Number(p.shoulder_width_mm), curb = Number(p.curb_width_mm), sw = Number(p.sidewalk_width_mm), bw = Number(p.barrier_width_mm);
    const laneSpan = n * lw;
    const lanes = [];
    for (let i = 0; i < n; i++) {
      const y0 = i < n / 2 ? (-med / 2 - laneSpan / 2 + i * lw) : (med / 2 + (i - n / 2) * lw);
      lanes.push({ index: i, y_min: y0, y_max: y0 + lw, center_y: y0 + lw / 2 });
    }
    const laneEdge = med / 2 + laneSpan / 2;
    const shoulderOuter = laneEdge + sh;
    const curbOuter = shoulderOuter + curb;
    const sidewalkOuter = curbOuter + sw;
    const barrierOuter = sidewalkOuter + bw;
    const zones = {
      half_width: half,
      median: med > 0 ? { y_min: -med / 2, y_max: med / 2 } : null,
      lanes,
      lane_Edge: laneEdge,
      shoulders: [{ side: 'L', y_min: -shoulderOuter, y_max: -laneEdge }, { side: 'R', y_min: laneEdge, y_max: shoulderOuter }],
      curbs: [{ side: 'L', y_min: -curbOuter, y_max: -shoulderOuter }, { side: 'R', y_min: shoulderOuter, y_max: curbOuter }],
      sidewalks: [{ side: 'L', y_min: -sidewalkOuter, y_max: -curbOuter }, { side: 'R', y_min: curbOuter, y_max: sidewalkOuter }],
      barriers: [{ side: 'L', y_min: -half, y_max: -sidewalkOuter }, { side: 'R', y_min: sidewalkOuter, y_max: half }],
      width_check: Math.abs(barrierOuter - half) <= 0.5
    };
    const spans = (p.spans_mm && p.spans_mm.length) ? p.spans_mm.map(Number) : [Number(p.deck_length_mm || 24000)];
    const total = spans.reduce((a, b) => a + b, 0);
    const supports = [0];
    for (const s of spans) supports.push(supports[supports.length - 1] + s);
    const gc = Number(p.girder_count), gw = Number(p.girder_width_mm), margin = Number(p.girder_edge_margin_mm);
    const girderCenters = [];
    if (gc === 1) girderCenters.push(0);
    else {
      const inner = 2 * (half - margin) - gw;
      for (let i = 0; i < gc; i++) girderCenters.push(-(half - margin) + gw / 2 + inner * i / (gc - 1));
    }
    const pt = Number(p.pavement_thickness_mm), wt = Number(p.waterproof_thickness_mm), st = Number(p.slab_thickness_mm), gd = Number(p.girder_depth_mm);
    const z = {
      pavement_top: 0, pavement_bottom: -pt,
      waterproof_bottom: -pt - wt,
      slab_top: -pt - wt, slab_bottom: -pt - wt - st,
      girder_top: -pt - wt - st, girder_bottom: -pt - wt - st - gd
    };
    return { half, laneSpan, spans, total, supports, girderCenters, z, zones, laneEdge };
  }

  function validateDeck(p) {
    const errors = [];
    const num = (k) => { if (!Number.isFinite(Number(p[k]))) errors.push('param_invalid:' + k); };
    ['deck_width_mm', 'lane_count', 'lane_width_mm', 'shoulder_width_mm', 'median_width_mm', 'curb_width_mm', 'sidewalk_width_mm', 'barrier_width_mm',
      'barrier_height_mm', 'pavement_thickness_mm', 'waterproof_thickness_mm', 'slab_thickness_mm', 'girder_count', 'girder_width_mm', 'girder_depth_mm',
      'girder_edge_margin_mm', 'diaphragm_count_per_span', 'diaphragm_thickness_mm', 'expansion_joint_width_mm', 'drain_spacing_mm', 'light_spacing_mm', 'light_height_mm', 'light_arm_mm'].forEach(num);
    if (errors.length) return { ok: false, errors };
    if (!(p.deck_width_mm >= B25.bounds.deck_width_mm[0] && p.deck_width_mm <= B25.bounds.deck_width_mm[1])) errors.push('deck_width_out_of_bounds');
    if (!(p.lane_count >= 2 && p.lane_count <= 8) || p.lane_count % 2 !== 0) errors.push('lane_count_invalid');
    if (!(p.lane_width_mm >= B25.bounds.lane_width_mm[0] && p.lane_width_mm <= B25.bounds.lane_width_mm[1])) errors.push('lane_width_out_of_bounds');
    if (!B25.bounds.barrier_forms.includes(p.barrier_form)) errors.push('barrier_form_invalid');
    if (!(p.girder_count >= 2 && p.girder_count <= 8)) errors.push('girder_count_invalid');
    if (!(p.slab_thickness_mm >= 150 && p.slab_thickness_mm <= 500)) errors.push('slab_thickness_out_of_bounds');
    if (!(p.pavement_thickness_mm >= 40 && p.pavement_thickness_mm <= 200)) errors.push('pavement_thickness_out_of_bounds');
    if (!(p.waterproof_thickness_mm >= 5 && p.waterproof_thickness_mm <= 60)) errors.push('waterproof_thickness_out_of_bounds');
    const need = p.lane_count * p.lane_width_mm + p.median_width_mm + 2 * p.shoulder_width_mm + 2 * p.curb_width_mm + 2 * p.sidewalk_width_mm + 2 * p.barrier_width_mm;
    if (Math.abs(need - p.deck_width_mm) > 0.5) errors.push('deck_width_decomposition_mismatch:' + need + '!=' + p.deck_width_mm);
    const spans = p.spans_mm || [];
    if (!Array.isArray(spans) || !spans.length || spans.some(s => !(s >= 6000 && s <= 80000))) errors.push('spans_invalid');
    const marginNeed = (p.girder_count - 1) * (p.girder_width_mm + 300) + 2 * p.girder_edge_margin_mm;
    if (marginNeed > p.deck_width_mm + 0.5) errors.push('girders_do_not_fit_deck_width');
    const fam = B25.deckFamilyComparison.find(r => r.family === p.superstructure_family);
    if (!fam) errors.push('superstructure_family_unknown');
    return { ok: errors.length === 0, errors };
  }

  function jointPositions(p, layout) {
    const fam = (B25.deckFamilyComparison.find(r => r.family === p.superstructure_family) || { expansion_joint_count: 2 });
    const L = layout.total, jw = Number(p.expansion_joint_width_mm);
    const xs = [];
    let interior = (fam.expansion_joint_count || 2) - 2;
    const mids = layout.supports.slice(1, -1);
    for (let i = 0; i < Math.min(interior, mids.length); i++) xs.push({ x_center: mids[i], kind: 'interior' });
    xs.push({ x_center: jw / 2, kind: 'end_left' });
    xs.push({ x_center: L - jw / 2, kind: 'end_right' });
    return xs;
  }

  /* 结构层：桥面板 + 纵梁 + 横隔板。 */
  function buildDeckStructure(out, p, opts) {
    opts = opts || {};
    const prefix = opts.prefix || out.sceneId;
    const layout = computeDeckLayout(p);
    const z = layout.z, L = layout.total, half = layout.half;
    const ids = { slab: [], girder: [], diaphragm: [] };
    const pps = Math.max(1, Math.floor(Number(p.deck_panel_count_per_span || 4)));
    let slabIdx = 0, girderIdx = 0, diaIdx = 0;
    layout.spans.forEach((span, si) => {
      const x0 = layout.supports[si], x1 = layout.supports[si + 1];
      /* 桥面板分块 */
      for (let k = 0; k < pps; k++) {
        slabIdx++;
        const id = `${prefix}-SLAB-${String(slabIdx).padStart(2, '0')}`;
        Lib.box(out, {
          id, type: 'deck_slab_panel', zone: out.sceneId,
          min_mm: [x0 + span * k / pps, -half, z.slab_bottom], max_mm: [x0 + span * (k + 1) / pps, half, z.slab_top],
          attrs: { span_index: si + 1, panel_index: k + 1, layer_role: 'deck_slab', thickness_mm: z.slab_top - z.slab_bottom }
        });
        ids.slab.push(id);
      }
      /* 纵梁 */
      layout.girderCenters.forEach((yc, gi) => {
        girderIdx++;
        const gw = Number(p.girder_width_mm);
        const id = `${prefix}-GIRDER-S${si + 1}-${String(gi + 1).padStart(2, '0')}`;
        Lib.box(out, {
          id, type: 'deck_girder', zone: out.sceneId,
          min_mm: [x0, yc - gw / 2, z.girder_bottom], max_mm: [x1, yc + gw / 2, z.girder_top],
          attrs: { span_index: si + 1, girder_index: gi + 1, depth_mm: z.girder_top - z.girder_bottom }
        });
        ids.girder.push(id);
      });
      /* 横隔板：位于相邻纵梁之间 */
      const dc = Math.max(1, Math.floor(Number(p.diaphragm_count_per_span || 3)));
      for (let k = 0; k < dc; k++) {
        const frac = dc === 1 ? 0.5 : (0.08 + 0.84 * k / (dc - 1));
        const xc = x0 + span * frac;
        for (let gi = 0; gi < layout.girderCenters.length - 1; gi++) {
          diaIdx++;
          const ya = layout.girderCenters[gi], yb = layout.girderCenters[gi + 1];
          const id = `${prefix}-DIAPH-S${si + 1}-${String(diaIdx).padStart(2, '0')}`;
          Lib.box(out, {
            id, type: 'deck_diaphragm', zone: out.sceneId,
            min_mm: [xc - p.diaphragm_thickness_mm / 2, ya, z.girder_bottom], max_mm: [xc + p.diaphragm_thickness_mm / 2, yb, z.girder_top],
            attrs: { span_index: si + 1, bay_index: gi + 1, between: gi }
          });
          ids.diaphragm.push(id);
          Lib.addRelation(out, 'connect', id, ids.girder[ids.girder.length - layout.girderCenters.length + gi], 'fixed', '横隔板与纵梁连接（教学）');
        }
      }
    });
    /* 桥面板支承于纵梁：每块桥面板与所在跨的全部纵梁建立支承关系（几何 x 区间重叠判定） */
    const byIdDeck = new Map(out.components.map(c => [c.id, c]));
    for (const sid of ids.slab) {
      const sb = byIdDeck.get(sid).bbox;
      for (const gid of ids.girder) {
        const gb = byIdDeck.get(gid).bbox;
        if (sb.max[0] < gb.min[0] - 1 || sb.min[0] > gb.max[0] + 1) continue;
        Lib.addRelation(out, 'support', sid, gid, 'surface', '桥面板支承于纵梁（教学：面支承关系，非结构计算）');
      }
    }
    return ids;
  }

  /* 附属设施 + 铺装层 + 防水层。opts.includePavement 默认 true。 */
  function buildDeckAccessories(out, p, opts) {
    opts = opts || {};
    const prefix = opts.prefix || out.sceneId;
    const layout = computeDeckLayout(p);
    const z = layout.z, half = layout.half, L = layout.total, spans = layout.spans;
    const outIds = { pavement: [], waterproof: [], joint: [], barrier: [], sidewalk: [], curb: [], drain: [], lighting: [], marking: [], sign: [], walkway: [], conduit: [], approach: [] };
    const family = p.superstructure_family || 'beam';
    const pps = Math.max(1, Math.floor(Number(p.deck_panel_count_per_span || 4)));

    /* 铺装层 / 防水层：与桥面板同分块 */
    let pv = 0;
    layout.spans.forEach((span, si) => {
      const x0 = layout.supports[si];
      for (let k = 0; k < pps; k++) {
        pv++;
        const xa = x0 + span * k / pps, xb = x0 + span * (k + 1) / pps;
        const pvId = `${prefix}-PAVE-${String(pv).padStart(2, '0')}`;
        Lib.box(out, { id: pvId, type: 'pavement_layer', zone: out.sceneId, min_mm: [xa, -half + p.barrier_width_mm, z.pavement_bottom], max_mm: [xb, half - p.barrier_width_mm, z.pavement_top], attrs: { span_index: si + 1, panel_index: k + 1, layer_role: 'pavement', thickness_mm: z.pavement_top - z.pavement_bottom } });
        outIds.pavement.push(pvId);
        const wpId = `${prefix}-WP-${String(pv).padStart(2, '0')}`;
        Lib.box(out, { id: wpId, type: 'waterproof_layer', zone: out.sceneId, min_mm: [xa, -half + p.barrier_width_mm, z.waterproof_bottom], max_mm: [xb, half - p.barrier_width_mm, z.pavement_bottom], attrs: { span_index: si + 1, panel_index: k + 1, layer_role: 'waterproof', thickness_mm: z.pavement_bottom - z.waterproof_bottom } });
        outIds.waterproof.push(wpId);
      }
    });

    /* 伸缩缝 */
    const joints = jointPositions(p, layout);
    joints.forEach((j, i) => {
      const jw = Number(p.expansion_joint_width_mm), jh = Number(p.expansion_joint_height_mm);
      const id = `${prefix}-JOINT-${String(i + 1).padStart(2, '0')}`;
      Lib.box(out, { id, type: 'expansion_joint', zone: out.sceneId, min_mm: [j.x_center - jw / 2, -layout.laneEdge - p.shoulder_width_mm, -jh], max_mm: [j.x_center + jw / 2, layout.laneEdge + p.shoulder_width_mm, 0], attrs: { joint_kind: j.kind, joint_width_mm: jw, superstructure_family: family } });
      outIds.joint.push(id);
    });

    /* 护栏 */
    layout.zones.barriers.forEach((bz) => {
      const side = bz.side;
      const yc = (bz.y_min + bz.y_max) / 2, bw = Number(p.barrier_width_mm), bh = Number(p.barrier_height_mm);
      if (p.barrier_form === 'concrete') {
        layout.spans.forEach((span, si) => {
          const id = `${prefix}-BARRIER-${side}-S${si + 1}`;
          Lib.box(out, { id, type: 'barrier', zone: out.sceneId, min_mm: [layout.supports[si], bz.y_min, 0], max_mm: [layout.supports[si + 1], bz.y_max, bh], attrs: { barrier_form: 'concrete', side, span_index: si + 1 } });
          outIds.barrier.push(id);
        });
      } else {
        /* 金属护栏：混凝土底座 + 立柱 + 两道横梁 */
        layout.spans.forEach((span, si) => {
          const x0 = layout.supports[si], x1 = layout.supports[si + 1];
          const baseId = `${prefix}-BARRIER-${side}-S${si + 1}-BASE`;
          Lib.box(out, { id: baseId, type: 'barrier', zone: out.sceneId, min_mm: [x0, bz.y_min, 0], max_mm: [x1, bz.y_max, 260], attrs: { barrier_form: 'metal_rail', part: 'base', side, span_index: si + 1 } });
          outIds.barrier.push(baseId);
          const postCount = Math.max(2, Math.round(span / 2000) + 1);
          for (let k = 0; k < postCount; k++) {
            const xc = x0 + span * k / (postCount - 1);
            const pid = `${prefix}-BARRIER-${side}-S${si + 1}-POST-${String(k + 1).padStart(2, '0')}`;
            Lib.box(out, { id: pid, type: 'barrier_post', zone: out.sceneId, min_mm: [xc - 60, yc - 60, 260], max_mm: [xc + 60, yc + 60, bh], attrs: { barrier_form: 'metal_rail', side } });
            outIds.barrier.push(pid);
          }
          for (let r = 0; r < 2; r++) {
            const zr = bh - 120 - r * 300;
            const rid = `${prefix}-BARRIER-${side}-S${si + 1}-RAIL-${r + 1}`;
            Lib.box(out, { id: rid, type: 'barrier_rail', zone: out.sceneId, min_mm: [x0, yc - 50, zr - 60], max_mm: [x1, yc + 50, zr + 60], attrs: { barrier_form: 'metal_rail', side, rail_index: r + 1 } });
            outIds.barrier.push(rid);
          }
        });
      }
    });

    /* 人行道 + 路缘石 */
    layout.zones.sidewalks.forEach((sz) => {
      const side = sz.side;
      layout.spans.forEach((span, si) => {
        const swId = `${prefix}-SIDEWALK-${side}-S${si + 1}`;
        Lib.box(out, { id: swId, type: 'sidewalk', zone: out.sceneId, min_mm: [layout.supports[si], sz.y_min, 0], max_mm: [layout.supports[si + 1], sz.y_max, p.sidewalk_thickness_mm], attrs: { side, span_index: si + 1 } });
        outIds.sidewalk.push(swId);
        Lib.addRelation(out, 'support', swId, out.components.find(c => c.id === `${prefix}-SLAB-01`) ? `${prefix}-SLAB-01` : swId, 'surface', '人行道支承于桥面板（教学）');
      });
    });
    layout.zones.curbs.forEach((cz) => {
      const side = cz.side;
      layout.spans.forEach((span, si) => {
        const id = `${prefix}-CURB-${side}-S${si + 1}`;
        Lib.box(out, { id, type: 'curb', zone: out.sceneId, min_mm: [layout.supports[si], cz.y_min, 0], max_mm: [layout.supports[si + 1], cz.y_max, p.curb_height_mm], attrs: { side, span_index: si + 1 } });
        outIds.curb.push(id);
      });
    });

    /* 排水口 + 排水管（集水管 + 立管） */
    const drainSpacing = Number(p.drain_spacing_mm);
    const inletCount = Math.max(1, Math.round(L / drainSpacing));
    const inletDims = p.drain_inlet_size_mm || [600, 400, 220];
    const pd = Number(p.drain_pipe_diameter_mm);
    let dIdx = 0, pipeIdx = 0;
    for (const s of [-1, 1]) {
      const side = s < 0 ? 'L' : 'R';
      const yEdge = s * (layout.laneEdge + p.shoulder_width_mm - inletDims[1] / 2 - 80);
      for (let k = 0; k < inletCount; k++) {
        const xc = -0.5 * L + (k + 0.5) * L / inletCount;
        dIdx++;
        const iid = `${prefix}-DRAIN-INLET-${side}-${String(dIdx).padStart(2, '0')}`;
        Lib.box(out, { id: iid, type: 'drainage_inlet', zone: out.sceneId, min_mm: [xc - inletDims[0] / 2, yEdge - inletDims[1] / 2, -inletDims[2]], max_mm: [xc + inletDims[0] / 2, yEdge + inletDims[1] / 2, 0], attrs: { side, inlet_index: k + 1 } });
        outIds.drain.push(iid);
        pipeIdx++;
        const vid = `${prefix}-DRAIN-PIPE-${side}-${String(pipeIdx).padStart(2, '0')}`;
        Lib.box(out, { id: vid, type: 'drainage_pipe', zone: out.sceneId, min_mm: [xc - pd / 2, yEdge - pd / 2, z.slab_bottom - 900], max_mm: [xc + pd / 2, yEdge + pd / 2, z.slab_bottom - 20], attrs: { side, pipe_role: 'downpipe' } });
        outIds.drain.push(vid);
      }
      const cid = `${prefix}-DRAIN-COLLECTOR-${side}-01`;
      Lib.box(out, { id: cid, type: 'drainage_pipe', zone: out.sceneId, min_mm: [0.5, yEdge - pd / 2, z.slab_bottom - 620], max_mm: [L - 0.5, yEdge + pd / 2, z.slab_bottom - 620 + pd], attrs: { side, pipe_role: 'collector' } });
      outIds.drain.push(cid);
    }

    /* 照明：灯杆 + 悬臂 + 灯具 */
    const lightSp = Number(p.light_spacing_mm), lh = Number(p.light_height_mm), arm = Number(p.light_arm_mm);
    let lIdx = 0;
    for (const s of [-1, 1]) {
      const side = s < 0 ? 'L' : 'R';
      const yPole = s * (half - p.barrier_width_mm - 220);
      for (let x = lightSp / 2; x < L - 1; x += lightSp) {
        lIdx++;
        const tag = `${prefix}-LIGHT-${side}-${String(lIdx).padStart(2, '0')}`;
        Lib.box(out, { id: `${tag}-POLE`, type: 'light_pole', zone: out.sceneId, min_mm: [x - 80, yPole - 80, p.sidewalk_thickness_mm], max_mm: [x + 80, yPole + 80, lh], attrs: { side, height_mm: lh } });
        Lib.box(out, { id: `${tag}-ARM`, type: 'light_pole', zone: out.sceneId, min_mm: [x - 60, s < 0 ? yPole : yPole - arm, lh - 140], max_mm: [x + 60, s < 0 ? yPole + arm : yPole, lh - 40], attrs: { side, part: 'arm' } });
        const yf = yPole - s * (arm - 500);
        Lib.box(out, { id: `${tag}-FIXTURE`, type: 'light_fixture', zone: out.sceneId, min_mm: [x - 260, yf - 140, lh - 220], max_mm: [x + 260, yf + 140, lh - 100], attrs: { side, part: 'fixture' } });
        outIds.lighting.push(`${tag}-POLE`, `${tag}-ARM`, `${tag}-FIXTURE`);
      }
    }

    /* 桥面标线 */
    const mk = Number(p.marking_width_mm), mkh = Number(p.marking_thickness_mm);
    const markYs = [];
    const n = Number(p.lane_count), lw = Number(p.lane_width_mm), med = Number(p.median_width_mm || 0);
    const laneSpan = n * lw;
    for (let i = 1; i < n / 2; i++) markYs.push({ kind: 'lane_divider', y: -med / 2 - laneSpan / 2 + i * lw });
    for (let i = 1; i < n / 2; i++) markYs.push({ kind: 'lane_divider', y: med / 2 + i * lw });
    if (med === 0) markYs.push({ kind: 'center_line', y: 0 });
    markYs.push({ kind: 'edge_line', y: -(layout.laneEdge - 250) });
    markYs.push({ kind: 'edge_line', y: layout.laneEdge - 250 });
    let mIdx = 0;
    layout.spans.forEach((span, si) => {
      markYs.forEach((m) => {
        mIdx++;
        const id = `${prefix}-MARK-${String(mIdx).padStart(2, '0')}`;
        Lib.box(out, { id, type: 'lane_marking', zone: out.sceneId, min_mm: [layout.supports[si] + 120, m.y - mk / 2, 0], max_mm: [layout.supports[si + 1] - 120, m.y + mk / 2, mkh], attrs: { marking_kind: m.kind, y_mm: m.y } });
        outIds.marking.push(id);
      });
    });

    /* 交通标志（两端人行道处） */
    const signW = p.sign_size_mm[0], signH = p.sign_size_mm[1], signT = p.sign_size_mm[2], postH = Number(p.sign_post_height_mm);
    [['L', 0, -1], ['R', 1, 1]].forEach(([side, endIdx, sgn]) => {
      const xc = endIdx === 0 ? 600 : L - 600;
      const yc = sgn * (half - p.barrier_width_mm - p.sidewalk_width_mm / 2);
      const tag = `${prefix}-SIGN-${side}-01`;
      Lib.box(out, { id: `${tag}-POST`, type: 'traffic_sign_post', zone: out.sceneId, min_mm: [xc - 70, yc - 70, p.sidewalk_thickness_mm], max_mm: [xc + 70, yc + 70, p.sidewalk_thickness_mm + postH], attrs: { side } });
      Lib.box(out, { id: `${tag}-PLATE`, type: 'traffic_sign_plate', zone: out.sceneId, min_mm: [xc - signT / 2, yc - signW / 2, p.sidewalk_thickness_mm + postH], max_mm: [xc + signT / 2, yc + signW / 2, p.sidewalk_thickness_mm + postH + signH], attrs: { side, sign_type: 'teaching_guide_sign' } });
      outIds.sign.push(`${tag}-POST`, `${tag}-PLATE`);
    });

    /* 桥下检修通道（两侧，位于桥面板底以下） */
    const ww = Number(p.walkway_width_mm), wt = Number(p.walkway_thickness_mm);
    layout.spans.forEach((span, si) => {
      for (const s of [-1, 1]) {
        const side = s < 0 ? 'L' : 'R';
        const yOuter = s * (half - 100), yInner = s * (half - 100 - ww);
        const id = `${prefix}-WALKWAY-${side}-S${si + 1}`;
        Lib.box(out, { id, type: 'inspection_walkway', zone: out.sceneId, min_mm: [layout.supports[si] + 400, Math.min(yOuter, yInner), z.slab_bottom - 140 - wt], max_mm: [layout.supports[si + 1] - 400, Math.max(yOuter, yInner), z.slab_bottom - 140], attrs: { side, span_index: si + 1 } });
        outIds.walkway.push(id);
      }
    });

    /* 电缆管线 + 接线箱（桥面板底以下） */
    const cd = Number(p.conduit_diameter_mm);
    let cIdx = 0;
    layout.spans.forEach((span, si) => {
      for (const yc of [-1400, 1400]) {
        cIdx++;
        const id = `${prefix}-CONDUIT-${String(cIdx).padStart(2, '0')}`;
        Lib.box(out, { id, type: 'cable_conduit', zone: out.sceneId, min_mm: [layout.supports[si] + 200, yc - cd / 2, z.slab_bottom - 40 - cd], max_mm: [layout.supports[si + 1] - 200, yc + cd / 2, z.slab_bottom - 40], attrs: { span_index: si + 1, conduit_index: cIdx } });
        outIds.conduit.push(id);
        const jid = `${prefix}-JUNCTION-${String(cIdx).padStart(2, '0')}`;
        Lib.box(out, { id: jid, type: 'conduit_junction', zone: out.sceneId, min_mm: [layout.supports[si] + 1000, yc - 200, z.slab_bottom - 40 - cd - 160], max_mm: [layout.supports[si] + 1400, yc + 200, z.slab_bottom - 40], attrs: { span_index: si + 1 } });
        outIds.conduit.push(jid);
      }
    });

    /* 桥台/引道衔接：两端搭板 */
    const al = 3000, at = Number(p.approach_thickness_mm || 300);
    Lib.box(out, { id: `${prefix}-APPROACH-L-01`, type: 'approach_slab', zone: out.sceneId, min_mm: [-al, -half, -at], max_mm: [0, half, 0], attrs: { end: 'left', interface: 'abutment_approach' } });
    Lib.box(out, { id: `${prefix}-APPROACH-R-01`, type: 'approach_slab', zone: out.sceneId, min_mm: [L, -half, -at], max_mm: [L + al, half, 0], attrs: { end: 'right', interface: 'abutment_approach' } });
    outIds.approach.push(`${prefix}-APPROACH-L-01`, `${prefix}-APPROACH-R-01`);

    /* 关系：铺装/防水/护栏/路缘/伸缩缝与桥面板 */
    const slabRef = `${prefix}-SLAB-01`;
    const hasSlab = out.components.some(c => c.id === slabRef);
    if (hasSlab) {
      for (const id of outIds.pavement) Lib.addRelation(out, 'support', id, slabRef, 'surface', '铺装层位于桥面板顶面（教学）');
      for (const id of outIds.waterproof) Lib.addRelation(out, 'support', id, slabRef, 'surface', '防水层位于铺装层与桥面板之间（教学）');
      for (const id of outIds.barrier) Lib.addRelation(out, 'support', id, slabRef, 'surface', '护栏位于桥面边缘（非结构）');
      for (const id of outIds.joint) Lib.addRelation(out, 'attach', id, slabRef, 'joint', '伸缩缝与桥面板端部衔接（教学）');
    }
    return outIds;
  }

  function buildDeckSystem(out, p, opts) {
    opts = opts || {};
    const v = validateDeck(p);
    if (!v.ok) throw new Error('BRDG-09 桥面系参数无效: ' + v.errors.join('; '));
    const prefix = opts.prefix || out.sceneId;
    const layout = computeDeckLayout(p);
    const structure = buildDeckStructure(out, p, opts);
    const accessories = buildDeckAccessories(out, p, opts);
    const layerCounts = {};
    for (const c of out.components) { if (c.id.startsWith(prefix + '-')) layerCounts[c.layer] = (layerCounts[c.layer] || 0) + 1; }
    const data = {
      deck_id: `${prefix}-DECK-SYSTEM`,
      superstructure_family: p.superstructure_family || 'beam',
      deck_width_mm: p.deck_width_mm, lane_count: p.lane_count, barrier_form: p.barrier_form,
      z_layout_mm: layout.z,
      width_decomposition: {
        lane_span_mm: layout.laneSpan, median_width_mm: p.median_width_mm, shoulder_each_mm: p.shoulder_width_mm,
        curb_each_mm: p.curb_width_mm, sidewalk_each_mm: p.sidewalk_width_mm, barrier_each_mm: p.barrier_width_mm, total_mm: p.deck_width_mm
      },
      layer_order: ['pavement', 'waterproof', 'deck_slab', 'girder', 'diaphragm', 'joint', 'barrier', 'sidewalk', 'curb', 'drain', 'lighting', 'marking', 'sign', 'walkway', 'conduit', 'approach'],
      layer_counts: layerCounts,
      layer_role_map: {
        pavement: '桥面铺装层', waterproof: '防水层', deck_slab: '桥面板', girder: '纵梁', diaphragm: '横隔板',
        joint: '桥面伸缩缝', barrier: '防撞护栏/金属护栏', sidewalk: '人行道', curb: '路缘石', drain: '排水口与排水管',
        lighting: '照明设施', marking: '桥面标线', sign: '交通标志', walkway: '检修通道', conduit: '电缆管线及预埋', approach: '桥台/引道衔接'
      },
      family_comparison: B25.deckFamilyComparison,
      ids: Object.assign({ slab: structure.slab, girder: structure.girder, diaphragm: structure.diaphragm }, accessories)
    };
    return data;
  }

  const api = { computeDeckLayout, validateDeck, jointPositions, buildDeckStructure, buildDeckAccessories, buildDeckSystem };
  if (global.BRIDGEPARAMS25) global.BRIDGEPARAMS25.bridge = Object.assign(global.BRIDGEPARAMS25.bridge || {}, { bridge_deck: api });
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);