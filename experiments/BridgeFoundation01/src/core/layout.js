/* BRDG-02 桥梁总体布置生成器（纯函数，单位 mm，+Z 向上）。
 * 生成跨径/孔径布置、桥面横断面分带、引道衔接和标高关系；参数均为教学假设。
 */
(function (global) {
  'use strict';
  const BRIDGE = (global.BRIDGEPARAMS = global.BRIDGEPARAMS || {});
  const isNode = typeof module !== 'undefined' && module.exports;
  const P = isNode ? require('../../config/bridge_params.js') : BRIDGE;
  const U = isNode ? require('../../../ArchitectureFoundation01/src/core/units.js') : (global.ARCHKB && global.ARCHKB.units);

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
    const grade = Number(c.approach_grade_pct || 0);
    const layout = {
      deck_width_mm: deckWidthMm, deck_level_mm: deckLevelMm, deck_thickness_mm: deckThicknessMm,
      deck_soffit_level_mm: soffitMm, riverbed_level_mm: Number(c.riverbed_level_mm),
      total_bridge_length_mm: totalBridgeLengthMm, spans_mm: spans, support_stations_mm: supportStationsMm,
      pier_stations_mm: pierStationsMm, pier_stations: pierStationsMm, abutment_thickness_mm: abutmentT,
      lane_count: laneCount, lane_widths_mm: laneWidths, barriers, median, sidewalks: [sidewalkL, sidewalkR], lanes,
      cross_section_segments: segments, cross_section_total_mm: y - (-half), carriageway_width_mm: laneTotal + medianW,
      approach_length_mm: approachLengthMm, approach_grade_pct: grade,
      approach_roads: [
        { id: 'APPROACH-ROAD-LEFT', side: 'left', x_min: -approachLengthMm, x_max: 0, top_level_mm: deckLevelMm, thickness_mm: 300 },
        { id: 'APPROACH-ROAD-RIGHT', side: 'right', x_min: totalBridgeLengthMm, x_max: totalBridgeLengthMm + approachLengthMm, top_level_mm: deckLevelMm, thickness_mm: 300 }
      ],
      vertical_order: ['deck_level', 'deck_soffit', 'bearing_seat', 'arch_springing', 'riverbed']
    };
    if (Math.abs((y - (-half)) - deckWidthMm) > 1e-6) throw new Error('横断面分带宽度之和与桥宽不一致');
    return layout;
  }

  function validateLayout(layout) {
    const errors = [];
    const sumSpans = layout.spans_mm.reduce((a, b) => a + b, 0);
    if (layout.total_bridge_length_mm !== sumSpans + 2 * layout.abutment_thickness_mm) errors.push('桥长不等于跨径之和加两端桥台厚度');
    if (Math.abs(layout.cross_section_total_mm - layout.deck_width_mm) > 1e-6) errors.push('横断面分带总宽不等于桥宽');
    if (layout.pier_stations_mm.length !== layout.spans_mm.length - 1) errors.push('桥墩站点数与多跨布置不一致');
    if (!(layout.deck_level_mm > layout.deck_soffit_level_mm)) errors.push('桥面标高必须高于梁底标高');
    if (!(layout.deck_soffit_level_mm > layout.riverbed_level_mm)) errors.push('梁底标高必须高于河床标高占位');
    for (const a of layout.approach_roads) {
      if (Math.abs(a.top_level_mm - layout.deck_level_mm) > 0.5) errors.push('引道与桥面标高不连续');
    }
    if (Math.abs(layout.approach_grade_pct) > P.common.max_approach_grade_pct) errors.push('引道纵坡超过教学限值');
    if (layout.lanes.some(l => l.width < 1800)) errors.push('车道净宽少于教学下限');
    return { ok: errors.length === 0, errors };
  }

  const api = { createLayout, validateLayout };
  if (global.BRIDGEPARAMS) global.BRIDGEPARAMS.layout = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);