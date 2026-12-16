/* Architecture Foundation 06 / ARCH-18 地下结构、防水与回填参数真值。
 * 单位 mm，+Z 向上，右手系；场景层只在 src/scenes/ 做 mm→m 转换。
 * 所有尺寸、土层、地下水位、防水层次厚度、回填与工期均为教学假设，
 * 不得作为勘察、设计、施工图、承载力、抗浮或规范符合性依据。
 * 概念核对资料（仅概念与术语，未做条文符合性验证）：
 *   GB 50108-2008《地下工程防水技术规范》— 防水设防与构造层次概念
 *   GB 50208-2011《地下防水工程质量验收规范》— 施工缝/后浇带/穿墙构造概念
 *   GB 50010-2010（2015 年版）《混凝土结构设计规范》— 结构自防水概念
 *   GB 50007-2011《建筑地基基础设计规范》— 埋深与地基关系概念
 *   JGJ 120-2012《建筑基坑支护技术规程》— 基坑与肥槽概念
 */
(function (global) {
  'use strict';

  const P = {
    meta: {
      name: 'STAGE18-ARCH18-BASEMENT-WATERPROOF-BACKFILL',
      revision: 'A1-R1',
      units: 'mm',
      purpose: 'ARCH-18 地下结构、防水与回填：八课统一参数真值（教学假设，非工程设计）',
      schema: 'arch18-full-v1',
      datum_level_mm: 0,
      grading_ceiling: 'STRUCTURE_VALIDATED',
      status: '开发完成 / 待独立审核',
      base_modules: [
        'ArchitectureFoundation01/src/core/units.js (units/tolerance/hash)',
        'ArchitectureFoundation05/src/core/simulation.js (施工状态机范式，不复制代码)',
        'ArchitectureFoundation05/src/scenes/scene.js (Three.js 表达范式)',
        'ArchitectureFoundation05/tests/browser_harness.mjs (浏览器 QA 范式)'
      ],
      assumptions_disclaimer: '全部尺寸、土层、水位、防水层次、节点构造与工期为教学示意参数，不是勘察/设计/施工/验收数据。'
    },

    site: {
      x0: 0, x1: 60000, y0: 0, y1: 44000,
      ground_z: 0, datum_level_mm: 0,
      CX: 30000, CY: 22000,
      note: '教学场地 60 m × 44 m；室外地坪标高 0。'
    },

    soil: {
      note: '土层边界沿用 ARCH-17 教学假设；颜色与厚度均为视觉参数，不代表真实勘察分层。',
      groundwater_z: -2000,
      groundwater_note: '地下水位 -2.0 m 为教学假设；未模拟降水、渗流、承压水、水土压力与抗浮。',
      layers: [
        { key: 'fill', label: '回填土（示意）', top: 0, bottom: -800, color: '#9b7b58', visual_only: true },
        { key: 'bearing_clay', label: '粉质黏土（示意）', top: -800, bottom: -3200, color: '#8a8a62', visual_only: true },
        { key: 'soft_clay', label: '软弱黏性土（示意）', top: -3200, bottom: -7000, color: '#63705a', visual_only: true },
        { key: 'bearing_sand', label: '密实砂砾（示意）', top: -7000, bottom: -13500, color: '#bca46f', visual_only: true },
        { key: 'weathered_rock', label: '风化岩（示意）', top: -13500, bottom: -22000, color: '#6d727a', visual_only: true }
      ]
    },

    basement: {
      x0: 12000, x1: 48000, y0: 10000, y1: 34000,
      levels: 1, level_h: 4100,
      slab_top: -5200, slab_bottom: -6042,
      roof_top: -600, roof_bottom: -1100,
      wall_t: 350, interior_wall_t: 200,
      col: { w: 600, d: 600 },
      beam: { w: 300, h: 600 },
      cushion: { t: 100, bottom: -6200 },
      col_grid_x: [16000, 30000, 44000],
      col_grid_y: [14000, 22000, 30000],
      superstructure: { z0: 0, level_h: 3600, slab_t: 180, col: { w: 500, d: 500 } },
      note: '一层地下室（教学参数 levels 可调整 1~2）；平面 36 m × 24 m。'
    },

    waterproof: {
      note: '两套体系均表达为“防水层 + 保护层”的独立几何层；结构自防水仅为属性标记，不增加工程等级。',
      systems: [
        { id: 'WP_A', label: '外贴卷材防水 + 细石混凝土保护层', method: 'membrane', source: '外防水' },
        { id: 'WP_B', label: '外墙涂料防水 + 结构自防水概念', method: 'coating', source: '外防水+自防水' }
      ],
      stack_total_mm: 58,
      WP_A: { membrane_t: 8, protection_t: 50, extra_t: 0 },
      WP_B: { coating_t: 4, protection_t: 30, extra_t: 24 },
      wall_top: -600, wall_bottom: -5200,
      corner_extra_w: 500, corner_extra_t: 6
    },

    nodes: {
      wall_slab: { plate_w: 300, plate_t: 3, extra_w: 500, extra_t: 6 },
      joint: { strip_w: 800, band_w: 300, band_t: 8, wall_len: 9000 },
      pipe: { sleeve_d: 300, sleeve_t: 10, pipe_d: 200, pipe_t: 8, ring_w: 80, ring_t: 8, wall_len: 9000,
        pen_len: 900, embed_len: 900, wp_patch: 1800, root_w: 220 }
    },

    pit: {
      x0: 11200, x1: 48800, y0: 9200, y1: 34800, bottom: -7200,
      fat_slot: 800,
      note: '肥槽宽 800 mm 为教学假设；未建模支护、降水、机械与施工荷载。'
    },

    backfill: {
      layers: 5, layer_h: 1440, top_soil_t: 500,
      note: '分层回填 5 × 1440 mm 至地坪；未模拟压实度、材料级配与沉降。'
    },

    stages: [
      { id: 'S00', label: '基坑开挖' },
      { id: 'S01', label: '坑底处理与验槽（概念）' },
      { id: 'S02', label: '垫层施工' },
      { id: 'S03', label: '底板防水及保护层施工' },
      { id: 'S04', label: '地下室底板结构施工' },
      { id: 'S05', label: '地下室外墙与内墙施工' },
      { id: 'S06', label: '地下室顶板施工' },
      { id: 'S07', label: '外墙防水及保护层施工' },
      { id: 'S08', label: '肥槽分层回填' },
      { id: 'S09', label: '地面恢复与顶板覆土' }
    ],

    timeline: [
      { id: 'CH-A', label: '基坑开挖与坑底处理', start: 0, end: 60, stage: 'S00', cut: 0.92 },
      { id: 'CH-B', label: '垫层与底板防水', start: 60, end: 120, stage: 'S03', cut: 0.86 },
      { id: 'CH-C', label: '底板与外墙结构', start: 120, end: 190, stage: 'S05', cut: 0.78 },
      { id: 'CH-D', label: '顶板与外墙防水', start: 190, end: 250, stage: 'S07', cut: 0.70 },
      { id: 'CH-E', label: '分层回填与地面恢复', start: 250, end: 330, stage: 'S09', cut: 0.62 },
      { id: 'CH-F', label: '节点与防水连续性', start: 330, end: 360, stage: 'S09', cut: 0.55 }
    ],
    fps: 30, total_frames: 360,

    assumptions: {
      geometry: '全部几何/标高为教学示意，未按荷载、地勘或施工图确定。',
      waterproof: '防水层次厚度与设防做法为教学表达，防水等级与规范适用性未验证。',
      groundwater: '水位为固定教学值，无渗流、压力与抗浮计算。',
      construction: '阶段顺序为教学时间轴，未建模工期、机械、支护、降水与安全。',
      grading: '上限 STRUCTURE_VALIDATED；不声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED。'
    }
  };

  function validateParams(override) {
    const e = [];
    const q = override || {};
    const b = P.basement;
    if (q.levels != null && (!Number.isInteger(q.levels) || q.levels < 1 || q.levels > 2)) e.push('地下室层数仅支持 1~2 层教学参数');
    if (q.slabThickness != null && q.slabThickness < 300) e.push('底板厚度过小（<300mm，教学下限）');
    if (q.embedDepth != null && q.embedDepth <= 0) e.push('埋深必须为正');
    if (q.groundwaterZ != null && q.groundwaterZ > P.site.ground_z) e.push('地下水位不能高于室外地坪');
    if (q.waterproofProtection != null && q.waterproofProtection < 20) e.push('防水保护层厚度过小（<20mm）');
    if (q.backfillLayers != null && q.backfillLayers < 2) e.push('回填至少 2 层');
    if (q.pitBottom != null && q.pitBottom >= b.slab_bottom) e.push('坑底必须低于底板底');
    return { ok: e.length === 0, errors: e };
  }

  const api = P;
  api.validateParams = validateParams;
  global.ARCHKB = global.ARCHKB || {};
  global.ARCHKB.basementParams = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
