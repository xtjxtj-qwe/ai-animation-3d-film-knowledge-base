/* BRDG-02 桥梁总体布置生成器（纯函数，单位 mm，+Z 向上）。
 * 生成跨径/孔径布置、桥面横断面分带、引道衔接和标高关系；参数均为教学假设。
 *
 * 引道纵坡约定（教学几何表达，不是道路纵断面设计）：
 * - approach_grade_pct 为两侧统一坡度；可选 approach_grade_left_pct / approach_grade_right_pct 独立覆盖左右引道。
 * - 坡度百分比 = (引道远端顶标高 - 桥台连接端顶标高) / 引道水平长度 × 100。
 * - 正值表示远离桥台方向远端更高（向外上坡），负值表示远端更低（向外下坡），0 为平坡。
 * - 桥台连接端始终与桥面设计标高 deck_level_mm 连续；零坡度保持旧版字段结构不变。
 */
(function (global) {
  'use strict';
  const BRIDGE = (global.BRIDGEPARAMS = global.BRIDGEPARAMS || {});
  const isNode = typeof module !== 'undefined' && module.exports;
  const P = isNode ? require('../../config/bridge_params.js') : BRIDGE;
  const U = isNode ? require('../../../ArchitectureFoundation01/src/core/units.js') : (global.ARCHKB && global.ARCHKB.units);

  const GRADE_CONVENTION = '+ 表示引道远离桥台方向远端高于连接端；- 表示远端低于连接端；0 为平坡';

  function readGrade(value, label) {
    const n = Number(value);
    if (!Number.isFinite(n)) throw new Error(label + ' 必须为有限数值');
    if (Math.abs(n) > P.common.max_approach_grade_pct + 1e-9) throw new Error(`${label} 超过教学坡度上限 ${P.common.max_approach_grade_pct}%`);
    return n;
  }

  function makeApproachRoad(id, side, xMin, xMax, connectionX, farX, deckLevel, approachLength, grade) {
    const base = { id, side, x_min: xMin, x_max: xMax, top_level_mm: deckLevel, thickness_mm: 300 };
    if (Math.abs(grade) < 1e-12) return base;
    const rise = grade / 100 * approachLength;
    const farTop = deckLevel + rise;
    const zAtMin = side === 'left' ? farTop : deckLevel;
    const zAtMax = side === 'left' ? deckLevel : farTop;
    return Object.assign(base, {
      connection_x_mm: connectionX, far_x_mm: farX,
      connection_top_level_mm: deckLevel, far_top_level_mm: farTop,
      grade_pct: grade, horizontal_length_mm: approachLength, rise_mm: rise,
      slope_length_mm: Math.hypot(approachLength, rise),
      top_surface_ends_mm: [{ x: xMin, z: zAtMin }, { x: xMax, z: zAtMax }]
    });
  }

  function createLayout(input) {
    const c = Object.assign({}, P.common, input || {});
    const spans = (c.spans_mm || []).map(Number);
    if (!spans.length || spans.some(s => !(s > 0))) throw new Error('spans_mm 必须是非空正数数组');
    const abutmentT = Number(c.abutment_thickness_mm);
    if (!(abutmentT > 0)) throw new Error('abutment_thickness_mm 必须为正');
    const totalBridgeLengthMm = spans.reduce((a, b) => a + b, 0) + 2 * abutmentT;
    const supportStationsMm = [abutmentT];
    let x = abutmentT;
    const pierStationsMm = [];
    for (let i = 0; i < spans.length; i++) {
      x += spans[i];
      supportStationsMm.push(x);
      if (i < spans.length - 1) pierStationsMm.push(x);
    }
    const deckWidthMm = Number(c.deck_width_mm);
    if (!(deckWidthMm >= 6000)) throw new Error('deck_width_mm 过小');
    const laneCount = Math.max(2, Number(c.lane_count) || 4);
    if (laneCount % 2 !== 0) throw new Error('lane_count 必须为偶数，便于中央分隔带对称布置');
    const barrierW = Math.round(deckWidthMm * 0.03);
    const sidewalkW = Math.round(deckWidthMm * 0.085);
    const medianW = Math.round(deckWidthMm * 0.05);
    const laneTotal = deckWidthMm - 2 * barrierW - 2 * sidewalkW - medianW;
    if (!(laneTotal >= laneCount * 1800)) throw new Error('横断面分带后车道净宽不足');
    const baseLaneW = Math.floor(laneTotal / laneCount);
    const laneWidths = [];
    let used = 0;
    for (let i = 0; i < laneCount; i++) {
      const w = i === laneCount - 1 ? laneTotal - used : baseLaneW;
      laneWidths.push(w); used += w;
    }
    const half = deckWidthMm / 2;
    const segments = [];
    let y = -half;
    const pushSeg = (kind, idx, width, height) => {
      const seg = { id: kind.toUpperCase().replace(/_/g, '-') + '-' + String(idx).padStart(2, '0'), kind, index: idx, minY: y, maxY: y + width, width, height };
      segments.push(seg); y += width;
      return seg;
    };
    const barriers = [pushSeg('barrier', 1, barrierW, c.barrier_height_mm), null];
    const sidewalkL = pushSeg('sidewalk', 1, sidewalkW, c.sidewalk_height_mm);
    const lanes = [];
    for (let i = 0; i < laneCount / 2; i++) lanes.push(pushSeg('lane', i + 1, laneWidths[i], c.surface_thickness_mm));
    const median = pushSeg('median', 1, medianW, c.median_height_mm);
    for (let i = laneCount / 2; i < laneCount; i++) lanes.push(pushSeg('lane', i + 1, laneWidths[i], c.surface_thickness_mm));
    const sidewalkR = pushSeg('sidewalk', 2, sidewalkW, c.sidewalk_height_mm);
    barriers[1] = pushSeg('barrier', 2, barrierW, c.barrier_height_mm);
    const deckLevelMm = Number(c.deck_level_mm == null ? P.meta.deck_level_mm : c.deck_level_mm);
    const deckThicknessMm = Number(c.deck_thickness_mm);
    const surfaceT = Number(c.surface_thickness_mm);
    const soffitMm = deckLevelMm - surfaceT - deckThicknessMm;
    const approachLengthMm = Number(c.approach_length_mm);
    if (!(approachLengthMm > 0)) throw new Error('approach_length_mm 必须为正');
    const baseGrade = readGrade(c.approach_grade_pct == null ? 0 : c.approach_grade_pct, 'approach_grade_pct');
    const gradeLeft = c.approach_grade_left_pct == null ? baseGrade : readGrade(c.approach_grade_left_pct, 'approach_grade_left_pct');
    const gradeRight = c.approach_grade_right_pct == null ? baseGrade : readGrade(c.approach_grade_right_pct, 'approach_grade_right_pct');
    const leftRoad = makeApproachRoad('APPROACH-ROAD-LEFT', 'left', -approachLengthMm, 0, 0, -approachLengthMm, deckLevelMm, approachLengthMm, gradeLeft);
    const rightRoad = makeApproachRoad('APPROACH-ROAD-RIGHT', 'right', totalBridgeLengthMm, totalBridgeLengthMm + approachLengthMm, totalBridgeLengthMm, totalBridgeLengthMm + approachLengthMm, deckLevelMm, approachLengthMm, gradeRight);
    const layout = {
      deck_width_mm: deckWidthMm, deck_level_mm: deckLevelMm, deck_thickness_mm: deckThicknessMm,
      deck_soffit_level_mm: soffitMm, riverbed_level_mm: Number(c.riverbed_level_mm),
      total_bridge_length_mm: totalBridgeLengthMm, spans_mm: spans, support_stations_mm: supportStationsMm,
      pier_stations_mm: pierStationsMm, pier_stations: pierStationsMm, abutment_thickness_mm: abutmentT,
      lane_count: laneCount, lane_widths_mm: laneWidths, barriers, median, sidewalks: [sidewalkL, sidewalkR], lanes,
      cross_section_segments: segments, cross_section_total_mm: y - (-half), carriageway_width_mm: laneTotal + medianW,
      approach_length_mm: approachLengthMm, approach_grade_pct: baseGrade,
      approach_roads: [leftRoad, rightRoad],
      vertical_order: ['deck_level', 'deck_soffit', 'bearing_seat', 'arch_springing', 'riverbed']
    };
    /* 仅非零坡度时附加几何字段，保证零坡度场景的 layout 序列化和确定性哈希不变。 */
    if (Math.abs(gradeLeft) > 1e-12 || Math.abs(gradeRight) > 1e-12) {
      layout.approach_grade_left_pct = gradeLeft;
      layout.approach_grade_right_pct = gradeRight;
      layout.approach_grade_convention = GRADE_CONVENTION;
      layout.approach_grade_max_pct = P.common.max_approach_grade_pct;
    }
    if (Math.abs((y - (-half)) - deckWidthMm) > 1e-6) throw new Error('横断面分带宽度之和与桥宽不一致');
    return layout;
  }

  function validateLayout(layout) {
    const errors = [];
    const limit = P.common.max_approach_grade_pct;
    const sumSpans = layout.spans_mm.reduce((a, b) => a + b, 0);
    if (layout.total_bridge_length_mm !== sumSpans + 2 * layout.abutment_thickness_mm) errors.push('桥长不等于跨径之和加两端桥台厚度');
    if (Math.abs(layout.cross_section_total_mm - layout.deck_width_mm) > 1e-6) errors.push('横断面分带总宽不等于桥宽');
    if (layout.pier_stations_mm.length !== layout.spans_mm.length - 1) errors.push('桥墩站点数与多跨布置不一致');
    if (!(layout.deck_level_mm > layout.deck_soffit_level_mm)) errors.push('桥面标高必须高于梁底标高');
    if (!(layout.deck_soffit_level_mm > layout.riverbed_level_mm)) errors.push('梁底标高必须高于河床标高占位');
    const baseGrade = Number(layout.approach_grade_pct == null ? 0 : layout.approach_grade_pct);
    if (!Number.isFinite(baseGrade)) errors.push('approach_grade_pct 必须为有限数值');
    else if (Math.abs(baseGrade) > limit + 1e-9) errors.push('引道统一纵坡超过教学限值');
    const approachLen = Number(layout.approach_length_mm);
    if (!(approachLen > 0)) errors.push('approach_length_mm 必须为正');
    const total = Number(layout.total_bridge_length_mm);
    for (const side of ['left', 'right']) {
      const a = (layout.approach_roads || []).find(r => r.side === side);
      if (!a) { errors.push('缺少 ' + side + ' 侧引道布置'); continue; }
      const key = 'approach_grade_' + side + '_pct';
      const gradeRaw = layout[key] == null ? baseGrade : Number(layout[key]);
      if (!Number.isFinite(gradeRaw)) { errors.push(a.id + ' 纵坡配置不是有限数值'); continue; }
      if (Math.abs(gradeRaw) > limit + 1e-9) errors.push(a.id + ' 纵坡超过教学限值');
      const lenX = Number(a.x_max) - Number(a.x_min);
      if (!(lenX > 0)) { errors.push(a.id + ' 水平长度必须为正'); continue; }
      if (approacLenOk(lenX, approachLen) === false) errors.push(a.id + ' 水平长度与 approach_length_mm 不一致');
      if (side === 'left') {
        if (Math.abs(a.x_max - 0) > 0.5 || Math.abs(a.x_min + approachLen) > 0.5) errors.push(a.id + ' 平面位置应紧邻左桥台并向外延伸');
      } else {
        if (Math.abs(a.x_min - total) > 0.5 || Math.abs(a.x_max - (total + approachLen)) > 0.5) errors.push(a.id + ' 平面位置应紧邻右桥台并向外延伸');
      }
      const nearTop = a.connection_top_level_mm !== undefined ? Number(a.connection_top_level_mm) : Number(a.top_level_mm);
      if (!Number.isFinite(nearTop)) { errors.push(a.id + ' 连接端标高非数值'); continue; }
      if (Math.abs(nearTop - layout.deck_level_mm) > 0.5) errors.push(a.id + ' 连接端标高与桥面设计标高不连续');
      const farTop = a.far_top_level_mm !== undefined ? Number(a.far_top_level_mm) : Number(a.top_level_mm);
      if (!Number.isFinite(farTop)) { errors.push(a.id + ' 远端标高非数值'); continue; }
      const expectedRise = gradeRaw / 100 * approachLen;
      const actualRise = farTop - nearTop;
      const actualGrade = lenX > 0 ? actualRise / lenX * 100 : NaN;
      if (Math.abs(actualRise - expectedRise) > 0.5) errors.push(a.id + ' 实际高程差与坡度计算不一致');
      if (Math.abs(actualGrade - gradeRaw) > 0.01) errors.push(a.id + ' 实际计算坡度与配置不一致');
      if (a.grade_pct !== undefined && Math.abs(Number(a.grade_pct) - gradeRaw) > 1e-6) errors.push(a.id + ' 引道 grade_pct 与总布置配置不一致');
      if (a.rise_mm !== undefined && Math.abs(Number(a.rise_mm) - actualRise) > 0.5) errors.push(a.id + ' 引道 rise_mm 与实际高程差不一致');
      if (a.slope_length_mm !== undefined && Math.abs(Number(a.slope_length_mm) - Math.hypot(lenX, actualRise)) > 0.5) errors.push(a.id + ' 引道 slope_length_mm 与几何不一致');
      if (a.top_surface_ends_mm !== undefined) {
        const ends = a.top_surface_ends_mm;
        if (!Array.isArray(ends) || ends.length !== 2) errors.push(a.id + ' top_surface_ends_mm 必须为两个端点');
        else {
          const s = ends.slice().sort((p, q) => p.x - q.x);
          if (Math.abs(s[0].x - a.x_min) > 0.5 || Math.abs(s[1].x - a.x_max) > 0.5) errors.push(a.id + ' 顶面端点横坐标与引道范围不一致');
          const nearZ = side === 'left' ? s[1].z : s[0].z;
          const farZ = side === 'left' ? s[0].z : s[1].z;
          if (Math.abs(nearZ - nearTop) > 0.5) errors.push(a.id + ' 顶面连接端标高不连续');
          if (Math.abs(farZ - farTop) > 0.5) errors.push(a.id + ' 顶面远端标高与 far_top_level_mm 不一致');
        }
      }
    }
    if (layout.lanes.some(l => l.width < 1800)) errors.push('车道净宽少于教学下限');
    return { ok: errors.length === 0, errors };

    function approacLenOk(x, ref) { return Math.abs(x - ref) <= 0.5; }
  }

  const api = { createLayout, validateLayout, GRADE_CONVENTION };
  if (global.BRIDGEPARAMS) global.BRIDGEPARAMS.layout = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
