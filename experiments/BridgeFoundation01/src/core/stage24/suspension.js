/* BRDG-06 悬索桥参数化模型（Stage 24）。
 * 双塔单跨/三跨可调；主缆主跨采用悬链线教学近似（明确标注，不做找形/索力/受力分析），吊索连接主缆与加劲梁。
 * 纯函数、确定性；单位 mm；仅几何/连接关系验证。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const B24 = (global.BRIDGEPARAMS24 = global.BRIDGEPARAMS24 || {});
  const Lib = isNode ? require('./component_library.js') : B24.library;

  function effectiveParams(p) {
    const mainSpan = Number(p.main_span_mm);
    const sideSpan = Number(p.side_span_mm || 0);
    const L = mainSpan + 2 * sideSpan;
    const sag = p.sag_mm != null && p.sag_mm !== '' ? Number(p.sag_mm) : Number(p.sag_ratio) * mainSpan;
    const planes = Number(p.cable_planes || 2);
    const planeY = planes === 2 ? Number(p.cable_plane_y_ratio) * Number(p.deck_width_mm) : 0;
    let hangerCount, hangerSpacing;
    if (p.hanger_count != null && p.hanger_count !== '') {
      hangerCount = Number(p.hanger_count);
      hangerSpacing = mainSpan / (hangerCount + 1);
    } else {
      const target = Number(p.hanger_spacing_mm);
      hangerCount = Math.max(2, Math.round(mainSpan / target) - 1);
      hangerSpacing = mainSpan / (hangerCount + 1);
    }
    return Object.assign({}, p, {
      effective_deck_length_mm: L, effective_side_span_mm: sideSpan, effective_main_span_mm: mainSpan,
      effective_sag_mm: sag, effective_cable_planes: planes, effective_plane_y_mm: planeY,
      effective_hanger_count: hangerCount, effective_hanger_spacing_mm: hangerSpacing
    });
  }

  function validate(p) {
    const errors = [];
    const num = (v, name, min, max) => { const n = Number(v); if (!Number.isFinite(n) || n < min || n > max) errors.push(`${name} 超出教学范围 [${min}, ${max}]: ${v}`); return n; };
    const main = num(p.main_span_mm, 'main_span_mm', 8000, 120000);
    const side = num(p.side_span_mm == null ? 0 : p.side_span_mm, 'side_span_mm', 0, 60000);
    if (main + 2 * side > 220000) errors.push('deck_length（main+2*side）过大');
    num(p.tower_height_mm, 'tower_height_mm', 6000, 80000);
    num(p.deck_width_mm, 'deck_width_mm', 8000, 24000);
    const planes = Number(p.cable_planes || 2);
    if (![1, 2].includes(planes)) errors.push('cable_planes 必须为 1 或 2');
    if (planes === 2) num(p.cable_plane_y_ratio, 'cable_plane_y_ratio', 0.20, 0.48);
    else if (p.cable_plane_y_ratio != null && p.cable_plane_y_ratio !== '' && Number(p.cable_plane_y_ratio) !== 0) errors.push('单索面悬索桥 cable_plane_y_ratio 必须为 0 或不设置');
    const ratio = Number(p.sag_ratio); if (!Number.isFinite(ratio) || ratio < 0.03 || ratio > 0.25) errors.push('sag_ratio 必须为 0.03~0.25 教学范围');
    let sag = p.sag_mm != null && p.sag_mm !== '' ? Number(p.sag_mm) : ratio * main;
    if (!Number.isFinite(sag) || sag < Math.max(500, 0.02 * main) || sag > 0.35 * main) errors.push('sag_mm 必须介于 max(500, 0.02*main_span) 与 0.35*main_span 之间');
    const nSeg = Number(p.main_cable_segments); if (!Number.isInteger(nSeg) || nSeg < 8 || nSeg > 48) errors.push('main_cable_segments 必须为 8~48 整数');
    const sSeg = Number(p.side_cable_segments); if (!Number.isInteger(sSeg) || sSeg < 1 || sSeg > 12) errors.push('side_cable_segments 必须为 1~12 整数');
    if (p.hanger_count != null && p.hanger_count !== '') {
      const n = Number(p.hanger_count); if (!Number.isInteger(n) || n < 2 || n > 80) errors.push('hanger_count 必须为 2~80 整数');
    } else {
      const sp = Number(p.hanger_spacing_mm); if (!Number.isFinite(sp) || sp < 500 || sp > 12000) errors.push('hanger_spacing_mm 必须在 500~12000 之间');
      else if (main / sp < 2.5) errors.push('hanger_spacing_mm 过大，主跨内无法布置至少 2 根吊索');
    }
    if (!(Number(p.main_cable_diameter_mm) > 0) || !(Number(p.hanger_diameter_mm) > 0)) errors.push('主缆/吊索直径必须为正');
    if (!(Number(p.stiffening_girder_depth_mm) > 0)) errors.push('加劲梁高度必须为正');
    if (!Array.isArray(p.saddle_size_mm) || p.saddle_size_mm.length !== 3 || p.saddle_size_mm.some(v => !(Number(v) > 0))) errors.push('saddle_size_mm 必须为 3 个正数');
    if (!(Number(p.tower_leg_size_x_mm) > 0) || !(Number(p.tower_leg_size_y_mm) > 0)) errors.push('塔柱尺寸必须为正');
    if (!Array.isArray(p.tower_pile_grid) || p.tower_pile_grid.length !== 2 || p.tower_pile_grid.some(v => !Number.isInteger(v) || v < 1 || v > 5)) errors.push('tower_pile_grid 必须为 1~5 整数二元组');
    if (!(Number(p.tower_pile_spacing_mm) >= Number(p.tower_pile_diameter_mm) + 300)) errors.push('塔基桩间距必须大于桩径 + 300 mm');
    if (!Array.isArray(p.anchorage_size_mm) || p.anchorage_size_mm.length !== 3 || p.anchorage_size_mm.some(v => !(Number(v) > 0))) errors.push('anchorage_size_mm 必须为 3 个正数');
    return { ok: errors.length === 0, errors };
  }

  function solveCatenaryA(halfSpan, sag) {
    if (!(halfSpan > 0) || !(sag > 0)) throw new Error('悬链线参数无效');
    const f = a => a * (Math.cosh(halfSpan / a) - 1) - sag;
    let lo = halfSpan / 2000, hi = halfSpan * 10000;
    if (f(lo) <= 0) throw new Error('悬链线求解失败: low');
    if (f(hi) >= 0) throw new Error('悬链线求解失败: high');
    for (let i = 0; i < 120; i++) {
      const mid = (lo + hi) / 2;
      if (f(mid) > 0) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function catenaryZ(x, xMid, zLow, a) {
    return zLow + a * (Math.cosh((x - xMid) / a) - 1);
  }

  function build(out, pRaw) {
    const p = effectiveParams(pRaw);
    const v = validate(p);
    if (!v.ok) throw new Error('BRDG-06 悬索桥参数无效: ' + v.errors.join('; '));
    const W = Number(p.deck_width_mm), main = Number(p.main_span_mm), side = Number(p.side_span_mm || 0);
    const L = main + 2 * side;
    const H = Number(p.tower_height_mm);
    const deckTop = Number(p.deck_level_mm || 0);
    const surfaceT = Number(p.surface_thickness_mm);
    const deckTopStruct = deckTop - surfaceT;
    const girderDepth = Number(p.stiffening_girder_depth_mm);
    const girderBottom = deckTopStruct - girderDepth;
    const riverbed = Number(p.riverbed_level_mm);
    const fDepth = Number(p.tower_foundation_depth_mm);
    const fSizeX = Number(p.tower_foundation_size_x_mm), fSizeY = Number(p.tower_foundation_size_y_mm);
    const planes = Number(p.effective_cable_planes);
    const planeY = Number(p.effective_plane_y_mm);
    const legCenterY = W / 2 + 700;
    const planeYs = planes === 2 ? [-planeY, planeY] : [0];
    const towerXs = [side, side + main];
    const towerTopZ = deckTop + H;
    const saddleSize = p.saddle_size_mm.map(Number);
    const topBeamTopZ = towerTopZ - Number(p.tower_cross_beam_top_offset_mm);
    const saddleBottomZ = topBeamTopZ;
    const saddleTopZ = saddleBottomZ + saddleSize[2];
    const sag = Number(p.effective_sag_mm);
    const half = main / 2, xMid = side + half;
    const aCat = solveCatenaryA(half, sag);
    const zLow = saddleTopZ - sag;
    const nSeg = Number(p.main_cable_segments), sSeg = Number(p.side_cable_segments);
    const prefix = out.meta.short_id || out.sceneId;
    const zone = prefix;

    /* 加劲梁、桥面铺装、护栏 */
    const girderId = `${prefix}-STIFFENING-GIRDER-01`;
    Lib.box(out, {
      id: girderId, type: 'stiffening_girder', zone,
      min_mm: [0, -W / 2, girderBottom], max_mm: [L, W / 2, deckTopStruct],
      attrs: {
        section_family: 'teaching_box', longitudinal_role: 'stiffening_girder', depth_mm: girderDepth,
        deck_length_mm: L, deck_width_mm: W, supporting_system: 'suspension_teaching', hanger_attachment_z_mm: deckTopStruct
      }
    });
    const sw = Number(p.sidewalk_width_mm), barrierW = Number(p.barrier_width_mm), barrierH = Number(p.barrier_height_mm);
    Lib.box(out, {
      id: `${prefix}-LANE-SURFACE-01`, type: 'lane', category: 'non_structural', zone,
      min_mm: [0, -W / 2 + sw, deckTopStruct], max_mm: [L, W / 2 - sw, deckTop],
      attrs: { visual_only: true, note: '桥面铺装占位，非结构' }
    });
    for (const s of [-1, 1]) {
      Lib.box(out, {
        id: `${prefix}-BARRIER-${s < 0 ? 'LEFT-01' : 'RIGHT-02'}`, type: 'barrier', category: 'non_structural', zone,
        min_mm: [0, s < 0 ? -W / 2 : W / 2 - barrierW, deckTopStruct],
        max_mm: [L, s < 0 ? -W / 2 + barrierW : W / 2, deckTopStruct + barrierH],
        attrs: { visual_only: true, note: '护栏非结构占位' }
      });
    }

    /* 桥塔、塔基、塔顶鞍座 */
    const towerIds = [], saddleByTower = [], towerTopBeamIds = [];
    towerXs.forEach((tx, ti) => {
      const tTag = String(ti + 1).padStart(2, '0');
      const towerId = `${prefix}-TOWER-${tTag}`;
      const asm = Lib.buildTowerAssembly(out, {
        id: towerId, tower_shape: 'portal', zone, center_x_mm: tx, base_z_mm: riverbed, top_z_mm: towerTopZ,
        base_half_width_mm: legCenterY, top_half_width_mm: legCenterY,
        leg_size_x_mm: Number(p.tower_leg_size_x_mm), leg_size_y_mm: Number(p.tower_leg_size_y_mm),
        cross_beam_thickness_x_mm: Number(p.tower_cross_beam_depth_mm), cross_beam_depth_z_mm: Number(p.tower_cross_beam_width_mm),
        top_offset_mm: Number(p.tower_cross_beam_top_offset_mm), mid_offset_mm: Number(p.tower_cross_beam_mid_offset_mm)
      });
      towerIds.push(towerId);
      const topBeamId = asm.beams[0];
      towerTopBeamIds.push(topBeamId);
      const capId = `${prefix}-TOWER-${tTag}-PILE-CAP`;
      Lib.box(out, {
        id: capId, type: 'pile_cap', zone,
        min_mm: [tx - fSizeX / 2, -fSizeY / 2, riverbed - fDepth], max_mm: [tx + fSizeX / 2, fSizeY / 2, riverbed],
        attrs: { tower_id: towerId, foundation_type: 'pile_cap_teaching' }
      });
      const [gx, gy] = p.tower_pile_grid.map(Number);
      const sp = Number(p.tower_pile_spacing_mm), pd = Number(p.tower_pile_diameter_mm), pl = Number(p.tower_pile_length_mm);
      let pn = 0;
      for (let ix = 0; ix < gx; ix++) for (let iy = 0; iy < gy; iy++) {
        const px = tx + (ix - (gx - 1) / 2) * sp, py = (iy - (gy - 1) / 2) * sp;
        pn++;
        const pid = `${prefix}-TOWER-${tTag}-PILE-${String(pn).padStart(2, '0')}`;
        Lib.box(out, {
          id: pid, type: 'pile', zone,
          min_mm: [px - pd / 2, py - pd / 2, riverbed - fDepth - pl], max_mm: [px + pd / 2, py + pd / 2, riverbed - fDepth],
          attrs: { tower_id: towerId, pile_grid: [gx, gy], pile_index: pn, pile_diameter_mm: pd, pile_length_mm: pl }
        });
        Lib.addRelation(out, 'support', capId, pid, 'fixed', '承台由群桩支承（教学示意）');
      }
      for (const colId of asm.columns) Lib.addRelation(out, 'support', colId, capId, 'tower_foundation', '塔柱由承台支承（教学示意）');

      const sObj = {};
      planeYs.forEach((py, pi) => {
        const token = pi === 0 ? 'L' : 'R';
        const sid = `${prefix}-SADDLE-T${tTag}-${token}`;
        const scx = tx, scy = py, sczBottom = saddleBottomZ;
        Lib.box(out, {
          id: sid, type: 'cable_saddle', zone,
          min_mm: [scx - saddleSize[0] / 2, scy - saddleSize[1] / 2, sczBottom],
          max_mm: [scx + saddleSize[0] / 2, scy + saddleSize[1] / 2, saddleTopZ],
          attrs: {
            tower_id: towerId, plane_index: pi, saddle_point_mm: [tx, py, saddleTopZ],
            saddle_bottom_z_mm: sczBottom, top_beam_id: topBeamId, teaching_role: '主缆塔顶转向/支承外形'
          }
        });
        Lib.addRelation(out, 'support', sid, topBeamId, 'tower_beam', '鞍座由塔顶横梁支承');
        sObj[pi === 0 ? 'L' : 'R'] = sid;
      });
      saddleByTower.push(sObj);
    });

    /* 锚碇与地层占位（主缆锚固在锚碇顶面） */
    const anchSize = p.anchorage_size_mm.map(Number);
    const anchTopZ = -1200;
    const anchBottomZ = anchTopZ - anchSize[2];
    const anchStations = [
      { side: 'LEFT', centerX: -(anchSize[0] / 2 + 500) },
      { side: 'RIGHT', centerX: L + anchSize[0] / 2 + 500 }
    ];
    const anchorageBySide = { LEFT: {}, RIGHT: {} };
    for (const st of anchStations) {
      planeYs.forEach((py, pi) => {
        const token = pi === 0 ? 'L' : 'R';
        const aid = `${prefix}-ANCHORAGE-${st.side}-${token}`;
        const minX = st.centerX - anchSize[0] / 2, maxX = st.centerX + anchSize[0] / 2;
        const minY = py - anchSize[1] / 2, maxY = py + anchSize[1] / 2;
        Lib.box(out, {
          id: aid, type: 'anchorage', zone,
          min_mm: [minX, minY, anchBottomZ], max_mm: [maxX, maxY, anchTopZ],
          attrs: {
            anchorage_side: st.side, plane_index: pi, anchor_point_mm: [st.centerX, py, anchTopZ],
            anchorage_top_z_mm: anchTopZ, teaching_role: '主缆锚固块体外形，未做抗拔/抗滑稳定验算'
          }
        });
        anchorageBySide[st.side][token] = aid;
        const gid = `${prefix}-GROUND-STRATUM-${st.side}-${token}`;
        Lib.box(out, {
          id: gid, type: 'ground_stratum', category: 'non_structural', zone,
          min_mm: [minX - 300, minY - 300, anchBottomZ - 1000], max_mm: [maxX + 300, maxY + 300, anchBottomZ],
          attrs: { visual_only: true, note: '锚碇下方地层占位，非结构、非地质模型' }
        });
        Lib.addRelation(out, 'connect', aid, gid, 'stratum_interface', '锚碇与地层占位交界示意（非地基验算）');
      });
    }

    /* 主缆：主跨悬链线分段 + 两侧边跨直线分段 */
    const mainCableSegmentsByPlane = { L: [], R: [] };
    const sideCableSegmentsBySidePlane = { LEFT: { L: [], R: [] }, RIGHT: { L: [], R: [] } };
    const mainCablePointsByPlane = { L: [], R: [] };
    const cableDia = Number(p.main_cable_diameter_mm), hangerDia = Number(p.hanger_diameter_mm);
    planeYs.forEach((py, pi) => {
      const token = pi === 0 ? 'L' : 'R';
      const points = [];
      for (let i = 0; i <= nSeg; i++) {
        const x = side + main * i / nSeg;
        const z = i === 0 || i === nSeg ? saddleTopZ : catenaryZ(x, xMid, zLow, aCat);
        points.push([x, py, z]);
      }
      mainCablePointsByPlane[token] = points;
      for (let i = 0; i < nSeg; i++) {
        const p0 = points[i], p1 = points[i + 1];
        const id = `${prefix}-MAIN-CABLE-${token}-${String(i + 1).padStart(2, '0')}`;
        Lib.segment(out, {
          id, type: 'main_cable_segment', zone,
          start_mm: p0, end_mm: p1, width_mm: cableDia, depth_mm: cableDia,
          attrs: {
            cable_id: `MAIN-${token}`, span_role: 'main_span', plane_index: pi, segment_index: i + 1, segment_count: nSeg,
            curve_type: 'catenary_teaching_approximation', catenary_a_mm: aCat, sag_mm: sag,
            main_span_mm: main, saddle_left_id: saddleByTower[0][token], saddle_right_id: saddleByTower[1][token],
            note: '教学悬链线近似，未做索力/找形/温度/风致振动计算'
          }
        });
        mainCableSegmentsByPlane[token].push(id);
        if (i > 0) Lib.addRelation(out, 'connect', id, mainCableSegmentsByPlane[token][i - 1], 'joint', '主缆相邻分段端点连续');
      }
      const firstMain = mainCableSegmentsByPlane[token][0];
      const lastMain = mainCableSegmentsByPlane[token][mainCableSegmentsByPlane[token].length - 1];
      Lib.addRelation(out, 'attach', firstMain, saddleByTower[0][token], 'saddle', '主缆主跨左端与左塔鞍座连接');
      Lib.addRelation(out, 'attach', lastMain, saddleByTower[1][token], 'saddle', '主缆主跨右端与右塔鞍座连接');

      /* 左边跨：锚碇 -> 左塔鞍座 */
      const leftAnchorId = anchorageBySide.LEFT[token];
      const leftAnchorPoint = [-500 - anchSize[0], py, anchTopZ]; /* 左锚碇外侧？改用锚碇中心顶面点 */
      void leftAnchorPoint;
      const laPoint = [-(anchSize[0] / 2 + 500), py, anchTopZ];
      const lSaddlePoint = [towerXs[0], py, saddleTopZ];
      const leftIds = [];
      for (let i = 0; i < sSeg; i++) {
        const f0 = i / sSeg, f1 = (i + 1) / sSeg;
        const p0 = [laPoint[0] + (lSaddlePoint[0] - laPoint[0]) * f0, py, laPoint[2] + (lSaddlePoint[2] - laPoint[2]) * f0];
        const p1 = [laPoint[0] + (lSaddlePoint[0] - laPoint[0]) * f1, py, laPoint[2] + (lSaddlePoint[2] - laPoint[2]) * f1];
        const id = `${prefix}-SIDE-CABLE-LEFT-${token}-${String(i + 1).padStart(2, '0')}`;
        Lib.segment(out, {
          id, type: 'main_cable_segment', zone, start_mm: p0, end_mm: p1,
          width_mm: Number(p.side_cable_diameter_mm || cableDia), depth_mm: Number(p.side_cable_diameter_mm || cableDia),
          attrs: {
            cable_id: `SIDE-LEFT-${token}`, span_role: 'side_span_left', plane_index: pi,
            segment_index: i + 1, segment_count: sSeg, curve_type: 'linear_segmented_teaching',
            side_span_mm: side, anchorage_id: leftAnchorId, saddle_id: saddleByTower[0][token],
            note: '边跨主缆按直线分段教学表达（未做边跨垂度/索力计算）'
          }
        });
        leftIds.push(id);
        if (i > 0) Lib.addRelation(out, 'connect', id, leftIds[i - 1], 'joint', '左边跨主缆分段连续');
      }
      Lib.addRelation(out, 'attach', leftIds[0], leftAnchorId, 'anchor', '左边跨主缆锚固于左锚碇');
      Lib.addRelation(out, 'attach', leftIds[leftIds.length - 1], saddleByTower[0][token], 'saddle', '左边跨主缆与左塔鞍座连接');
      sideCableSegmentsBySidePlane.LEFT[token] = leftIds;

      /* 右边跨：右塔鞍座 -> 右锚碇 */
      const rightAnchorId = anchorageBySide.RIGHT[token];
      const raPoint = [L + anchSize[0] / 2 + 500, py, anchTopZ];
      const rSaddlePoint = [towerXs[1], py, saddleTopZ];
      const rightIds = [];
      for (let i = 0; i < sSeg; i++) {
        const f0 = i / sSeg, f1 = (i + 1) / sSeg;
        const p0 = [rSaddlePoint[0] + (raPoint[0] - rSaddlePoint[0]) * f0, py, rSaddlePoint[2] + (raPoint[2] - rSaddlePoint[2]) * f0];
        const p1 = [rSaddlePoint[0] + (raPoint[0] - rSaddlePoint[0]) * f1, py, rSaddlePoint[2] + (raPoint[2] - rSaddlePoint[2]) * f1];
        const id = `${prefix}-SIDE-CABLE-RIGHT-${token}-${String(i + 1).padStart(2, '0')}`;
        Lib.segment(out, {
          id, type: 'main_cable_segment', zone, start_mm: p0, end_mm: p1,
          width_mm: Number(p.side_cable_diameter_mm || cableDia), depth_mm: Number(p.side_cable_diameter_mm || cableDia),
          attrs: {
            cable_id: `SIDE-RIGHT-${token}`, span_role: 'side_span_right', plane_index: pi,
            segment_index: i + 1, segment_count: sSeg, curve_type: 'linear_segmented_teaching',
            side_span_mm: side, anchorage_id: rightAnchorId, saddle_id: saddleByTower[1][token],
            note: '边跨主缆按直线分段教学表达（未做边跨垂度/索力计算）'
          }
        });
        rightIds.push(id);
        if (i > 0) Lib.addRelation(out, 'connect', id, rightIds[i - 1], 'joint', '右边跨主缆分段连续');
      }
      Lib.addRelation(out, 'attach', rightIds[0], saddleByTower[1][token], 'saddle', '右边跨主缆与右塔鞍座连接');
      Lib.addRelation(out, 'attach', rightIds[rightIds.length - 1], rightAnchorId, 'anchor', '右边跨主缆锚固于右锚碇');
      sideCableSegmentsBySidePlane.RIGHT[token] = rightIds;
    });

    /* 吊索：仅主跨，按配置间距/数量，上端在主缆曲线，下端在加劲梁顶面 */
    const hangerCount = Number(p.effective_hanger_count), hangerSpacing = Number(p.effective_hanger_spacing_mm);
    const hangerIds = [], hangerSchedule = [];
    planeYs.forEach((py, pi) => {
      const token = pi === 0 ? 'L' : 'R';
      const segIds = mainCableSegmentsByPlane[token];
      for (let j = 1; j <= hangerCount; j++) {
        const x = side + hangerSpacing * j;
        const zCable = catenaryZ(x, xMid, zLow, aCat);
        const id = `${prefix}-HANGER-${token}-${String(j).padStart(2, '0')}`;
        Lib.segment(out, {
          id, type: 'hanger', zone,
          start_mm: [x, py, zCable], end_mm: [x, py, deckTopStruct],
          width_mm: hangerDia, depth_mm: hangerDia,
          attrs: {
            hanger_index: j, plane_index: pi, plane_y_mm: py, deck_attach_z_mm: deckTopStruct,
            top_x_mm: x, top_z_mm: zCable, hanger_spacing_mm: hangerSpacing, hanger_count: hangerCount,
            main_cable_curve_z_mm: zCable, main_cable_id: `MAIN-${token}`,
            note: '吊索竖向连接主缆与加劲梁；未计算索力/疲劳'
          }
        });
        hangerIds.push(id);
        const segIndex = Math.max(0, Math.min(nSeg - 1, Math.floor(((x - side) / main) * nSeg)));
        const cableSegId = segIds[segIndex];
        Lib.addRelation(out, 'support', girderId, id, 'hanger', '加劲梁由吊索悬吊支承（教学关系）');
        Lib.addRelation(out, 'attach', id, cableSegId, 'clamp', '吊索上端通过索夹与主缆分段连接（索夹视觉表达见构件库）');
        hangerSchedule.push({
          id, plane: token, index: j, x_mm: x, y_mm: py, top_z_mm: zCable, bottom_z_mm: deckTopStruct,
          spacing_mm: hangerSpacing, main_cable_segment_id: cableSegId
        });
      }
    });

    const zonesObj = {
      id: `${prefix}-ZONE-MAIN`, kind: 'suspension_bridge', course: 'BRDG-06',
      deck_length_mm: L, deck_width_mm: W, deck_level_mm: deckTop, stiffening_girder_bottom_z_mm: girderBottom,
      main_span_mm: main, side_span_mm: side, span_layout: side > 0 ? 'three_span' : 'single_span',
      tower_count: 2, tower_x_mm: towerXs, tower_top_z_mm: towerTopZ, tower_height_mm: H,
      tower_ids: towerIds, tower_top_beam_ids: towerTopBeamIds, saddle_ids: saddleByTower,
      main_cable_planes: planes, main_cable_plane_y_mm: planeY,
      main_cable_planes_y_list_mm: planeYs,
      main_cable_segments: nSeg, side_cable_segments: sSeg,
      main_cable_curve_type: 'catenary_teaching_approximation',
      catenary_a_mm: aCat, sag_mm: sag, sag_ratio_actual: sag / main,
      saddle_top_z_mm: saddleTopZ, main_cable_low_z_mm: zLow,
      main_cable_ids_by_plane: mainCableSegmentsByPlane,
      side_cable_ids_by_side_plane: sideCableSegmentsBySidePlane,
      main_cable_points_by_plane: mainCablePointsByPlane,
      hanger_count_per_plane: hangerCount, total_hangers: hangerIds.length,
      hanger_spacing_mm: hangerSpacing, hanger_config_mode: p.hanger_count != null && p.hanger_count !== '' ? 'explicit_count' : 'spacing_derived',
      target_hanger_spacing_mm: p.hanger_spacing_mm == null ? null : Number(p.hanger_spacing_mm),
      hanger_ids: hangerIds, hanger_schedule: hangerSchedule,
      anchorage_ids: anchorageBySide, anchorage_top_z_mm: anchTopZ,
      riverbed_level_mm: riverbed,
      layers: ['deck', 'tower', 'cable', 'tower', 'anchor', 'foundation', 'accessory'].filter((v, i, a) => a.indexOf(v) === i),
      explode_vectors_mm: Lib.LAYER_EXPLODE,
      decomposition_order: ['accessory', 'deck', 'tower', 'cable', 'anchor', 'foundation'],
      truthfulness_note: '主缆悬链线为教学近似曲线，仅验证连续性与吊索端点；不代表真实索力/线形或受力状态。'
    };
    out.zones.push(zonesObj);
    return { girderId, towerIds, saddleByTower, mainCableSegmentsByPlane, sideCableSegmentsBySidePlane, hangerIds, anchorageBySide };
  }

  const api = { validate, build, effectiveParams, solveCatenaryA, catenaryZ };
  if (B24.builders) B24.builders.suspension = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);