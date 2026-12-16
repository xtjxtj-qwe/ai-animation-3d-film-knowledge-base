/* Stage 25 通用模块 GEN-WAT-01：河流与水域系统（跨自然 / 城市环境复用）。
 * 表达：河道形态（中心线垂直于桥轴、两岸对称）、河床、河岸/护坡、水面体与桥墩水面空间关系。
 * 仅几何占位：不做水流、冲刷、水位频率或防洪计算。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;

  function createRiver(spec) {
    const r = {
      schema: 'generic-water-river-v1',
      river_id: spec.river_id || 'RIVER-01',
      name: spec.name || spec.river_id || 'RIVER-01',
      flow_axis: 'Y',
      center_x_mm: Number(spec.center_x_mm),
      bed_width_mm: Number(spec.bed_width_mm),
      bank_slope_width_mm: Number(spec.bank_slope_width_mm),
      bank_top_level_mm: Number(spec.bank_top_level_mm),
      water_level_mm: Number(spec.water_level_mm),
      riverbed_level_mm: Number(spec.riverbed_level_mm),
      y_half_mm: Number(spec.y_half_mm),
      bed_thickness_mm: Number(spec.bed_thickness_mm || 600),
      bank_thickness_mm: Number(spec.bank_thickness_mm || 300),
      water_thickness_mm: Number(spec.water_thickness_mm || 150),
      teaching_assumption: true
    };
    r.total_top_width_mm = r.bed_width_mm + 2 * r.bank_slope_width_mm;
    r.water_fill_ratio = (r.water_level_mm - r.riverbed_level_mm) / (r.bank_top_level_mm - r.riverbed_level_mm);
    r.water_width_mm = r.bed_width_mm + 2 * r.bank_slope_width_mm * Math.max(0, Math.min(1, r.water_fill_ratio));
    r.x_min_mm = r.center_x_mm - r.total_top_width_mm / 2;
    r.x_max_mm = r.center_x_mm + r.total_top_width_mm / 2;
    return r;
  }

  function validateRiver(river, bounds) {
    const errors = [];
    if (!river || river.schema !== 'generic-water-river-v1') errors.push('river_schema_invalid');
    if (!errors.length) {
      if (!(river.bed_width_mm > 0)) errors.push('bed_width_invalid');
      if (!(river.bank_slope_width_mm >= 0)) errors.push('bank_width_invalid');
      if (!(river.y_half_mm > 0)) errors.push('y_half_invalid');
      if (!(river.water_level_mm > river.riverbed_level_mm)) errors.push('water_not_above_bed');
      if (!(river.water_level_mm < river.bank_top_level_mm)) errors.push('water_above_bank_top');
      if (!(river.bank_top_level_mm > river.riverbed_level_mm)) errors.push('bank_below_bed');
      const lo = bounds && bounds.river_water_level_range_mm ? bounds.river_water_level_range_mm[0] : -12000;
      if (river.water_level_mm < lo - 1e-6) errors.push('water_level_out_of_bounds');
      if (!(river.water_fill_ratio > 0 && river.water_fill_ratio < 1)) errors.push('water_fill_ratio_invalid');
      if (Math.abs(river.water_width_mm - (river.bed_width_mm + 2 * river.bank_slope_width_mm * river.water_fill_ratio)) > 1) errors.push('water_width_formula_mismatch');
    }
    return { ok: errors.length === 0, errors, stats: { total_top_width_mm: river ? river.total_top_width_mm : 0, water_width_mm: river ? river.water_width_mm : 0 } };
  }

  function buildRiver(out, Lib, river, prefix) {
    const ids = [];
    const zBedTop = river.riverbed_level_mm;
    const bedId = `${prefix}-RIVER-BED-01`;
    Lib.box(out, {
      id: bedId, type: 'riverbed', zone: out.sceneId,
      min_mm: [river.center_x_mm - river.bed_width_mm / 2, -river.y_half_mm, zBedTop - river.bed_thickness_mm],
      max_mm: [river.center_x_mm + river.bed_width_mm / 2, river.y_half_mm, zBedTop],
      attrs: { river_id: river.river_id, part: 'riverbed', riverbed_level_mm: zBedTop }
    });
    ids.push(bedId);
    for (const s of [-1, 1]) {
      const xOuter = river.center_x_mm + s * river.total_top_width_mm / 2;
      const xInner = river.center_x_mm + s * river.bed_width_mm / 2;
      const bankId = `${prefix}-RIVER-BANK-${s < 0 ? 'L' : 'R'}`;
      Lib.segment(out, {
        id: bankId, type: 'river_bank', zone: out.sceneId,
        start_mm: [xOuter, 0, river.bank_top_level_mm], end_mm: [xInner, 0, zBedTop],
        width_mm: river.y_half_mm * 2, depth_mm: river.bank_thickness_mm,
        attrs: { river_id: river.river_id, part: 'bank_slope', side: s < 0 ? 'L' : 'R', bank_slope_width_mm: river.bank_slope_width_mm }
      });
      ids.push(bankId);
    }
    const waterId = `${prefix}-RIVER-WATER-01`;
    Lib.box(out, {
      id: waterId, type: 'water_surface', zone: out.sceneId,
      min_mm: [river.center_x_mm - river.water_width_mm / 2, -river.y_half_mm, river.water_level_mm - river.water_thickness_mm],
      max_mm: [river.center_x_mm + river.water_width_mm / 2, river.y_half_mm, river.water_level_mm],
      display: { opacity: 0.55, color: '#2f86b8' },
      attrs: { river_id: river.river_id, part: 'water_surface', water_level_mm: river.water_level_mm, water_depth_mm: river.water_level_mm - zBedTop }
    });
    ids.push(waterId);
    return ids;
  }

  function riverClearance(river, deckBottomZmm) {
    const clearance = Number(deckBottomZmm) - river.water_level_mm;
    return { clearance_mm: clearance, ok: clearance > 0, note: '几何净空仅表示水面到梁底竖向距离，不代表通航/排洪净空验算' };
  }

  function pierInWater(river, pierXmm, pierHalfWidthMm) {
    const x0 = pierXmm - pierHalfWidthMm, x1 = pierXmm + pierHalfWidthMm;
    const w0 = river.center_x_mm - river.water_width_mm / 2, w1 = river.center_x_mm + river.water_width_mm / 2;
    return x1 > w0 && x0 < w1;
  }

  const api = { createRiver, validateRiver, buildRiver, riverClearance, pierInWater };
  if (global.BRIDGEPARAMS25) global.BRIDGEPARAMS25.generic = Object.assign(global.BRIDGEPARAMS25.generic || {}, { water_river: api });
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);