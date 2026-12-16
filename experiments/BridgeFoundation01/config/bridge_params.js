/* BRIDGE-FOUNDATION-01 / Stage 23 统一参数源（BRDG-01~04）。
 * 数据层：毫米 mm；场景层：米 m；右手系 +Z 向上；桥梁纵向 X、横向 Y。
 * 全部跨度、梁高、拱轴线和截面尺寸均为教学假设参数，不是规范取值或工程选型依据。
 */
(function (global) {
  'use strict';
  const BRIDGE = (global.BRIDGEPARAMS = global.BRIDGEPARAMS || {});

  const meta = {
    schema: 'bridge-foundation-v1',
    stage: 23,
    courses: ['BRDG-01', 'BRDG-02', 'BRDG-03', 'BRDG-04'],
    status: '开发完成 / 待独立审核',
    units: 'mm',
    scene_units: 'm',
    coordinate_system: 'right-handed-z-up',
    longitudinal_axis: 'X',
    transverse_axis: 'Y',
    vertical_axis: 'Z',
    deck_level_mm: 0,
    tolerance_mm: 0.5,
    grading_ceiling: 'STRUCTURE_VALIDATED',
    truthfulness_level: 'STRUCTURE_VALIDATED',
    teaching_assumption: true,
    engineering_boundary: '仅几何与空间/支承关系验证；未做承载力、抗震、抗风、疲劳、稳定、预应力、材料本构或施工安全验算。'
  };

  const variants = {
    standard: { label: 'standard 标准教学桥宽', deck_width_mm: 12000, lane_count: 4 },
    wide: { label: 'wide 加宽教学变体', deck_width_mm: 16000, lane_count: 4 }
  };

  const common = {
    abutment_thickness_mm: 1200,
    deck_thickness_mm: 220,
    surface_thickness_mm: 40,
    approach_length_mm: 6000,
    riverbed_level_mm: -8500,
    foundation_depth_mm: 1400,
    barrier_height_mm: 900,
    sidewalk_height_mm: 140,
    median_height_mm: 160,
    max_approach_grade_pct: 4.0,
    approach_grade_pct: 0.0
  };

  const scenes = {
    S: {
      name: '简支T梁桥', course: 'BRDG-03', family: 'beam', subtype: 'simple_support_t_beam', structural_system: 'simply_supported',
      spans_mm: [20000], abutment_thickness_mm: 1200, deck_thickness_mm: 220,
      girder_count: 4, girder_depth_mm: 1400, web_width_mm: 320, flange_width_mm: 1600, flange_thickness_mm: 140,
      bearing_height_mm: 120, cross_beams: 0
    },
    C: {
      name: '连续箱梁桥', course: 'BRDG-03', family: 'beam', subtype: 'continuous_box_girder', structural_system: 'continuous',
      spans_mm: [18000, 22000], abutment_thickness_mm: 1200, deck_thickness_mm: 220,
      box_depth_mm: 1980, box_top_thickness_mm: 280, box_bottom_thickness_mm: 220, web_thickness_mm: 400, web_lines: 4,
      diaphragm_thickness_mm: 260, bearing_height_mm: 120, pier_width_mm: 1800, pier_cap_depth_mm: 800
    },
    H: {
      name: '空心板梁桥', course: 'BRDG-03', family: 'beam', subtype: 'precast_hollow_slab', structural_system: 'simply_supported',
      spans_mm: [16000], abutment_thickness_mm: 1200, deck_thickness_mm: 220,
      hollow_slab_units: 6, hollow_slab_depth_mm: 800, hollow_void_width_mm: 520, hollow_void_height_mm: 320,
      wet_joint_width_mm: 120, bearing_height_mm: 120, cross_beams: 0
    },
    A: {
      name: '实腹式拱桥', course: 'BRDG-04', family: 'arch', subtype: 'solid_spandrel_arch', structural_system: 'arch',
      spans_mm: [24000], abutment_thickness_mm: 1400, deck_thickness_mm: 220,
      arch_axis: 'circle', rise_ratio: 0.20, arch_ring_thickness_mm: 800, arch_ring_width_mm: 1200, rib_count: 2,
      arch_segments: 16, spandrel_fill_slices: 8, crown_clearance_mm: 120
    },
    P: {
      name: '空腹式拱桥', course: 'BRDG-04', family: 'arch', subtype: 'open_spandrel_arch', structural_system: 'arch',
      spans_mm: [30000], abutment_thickness_mm: 1600, deck_thickness_mm: 260,
      arch_axis: 'parabola', rise_ratio: 0.16, arch_ring_thickness_mm: 1000, arch_ring_width_mm: 1400, rib_count: 2,
      arch_segments: 20, spandrel_column_fractions: [0.08, 0.20, 0.32, 0.44, 0.56, 0.68, 0.80, 0.92],
      spandrel_arch_segments: 4, crown_clearance_mm: 1500
    }
  };

  /* 跨领域总路线：14 个 BRDG 模块均保留，阶段编号已从冲突的 Stage 20~22 修正为 Stage 23~25。 */
  const bridgeModules = [
    ['BRDG-01', '桥梁类型与基本组成', 23], ['BRDG-02', '桥梁总体布置与孔径', 23], ['BRDG-03', '梁桥', 23], ['BRDG-04', '拱桥', 23],
    ['BRDG-05', '斜拉桥', 24], ['BRDG-06', '悬索桥', 24], ['BRDG-07', '桥墩、桥台、支座与基础', 24], ['BRDG-08', '主梁、横梁、索塔与拉索的构件表达', 24],
    ['BRDG-09', '桥面系与附属设施', 25], ['BRDG-10', '桥梁构件连接与空间装配', 25], ['BRDG-11', '桥梁施工阶段', 25], ['BRDG-12', '桥梁与道路、河流、山地的组合', 25],
    ['BRDG-13', '桥梁结构展示动画', 25], ['BRDG-14', '桥梁域综合验证', 25]
  ];

  /* 桥梁类型分类表（BRDG-01 教学判别；不给出工程选型结论）。 */
  const bridgeTypes = {
    beam: { label: '梁桥', stage: 23, main_features: ['girder', 'bearing'], deck_load_path: 'deck -> girder -> bearing -> pier/abutment', archetypes: ['简支梁桥', '连续梁桥', 'T梁桥', '箱梁桥', '空心板梁桥'] },
    arch: { label: '拱桥', stage: 23, main_features: ['arch_rib', 'springing'], deck_load_path: 'deck -> spandrel -> arch rib -> springing/abutment', archetypes: ['实腹式拱桥', '空腹式拱桥'] },
    rigid_frame: { label: '刚构桥', stage: 23, main_features: ['girder', 'rigid_pier_joint'], deck_load_path: 'deck -> girder/pier rigid frame -> foundation', archetypes: ['T形刚构', '连续刚构'] },
    cable_stayed: { label: '斜拉桥', stage: 23, main_features: ['tower', 'stay_cable', 'deck_anchor'], deck_load_path: 'deck -> stay cable -> tower -> foundation', archetypes: ['独柱塔', '倒Y塔', '门式塔'] },
    suspension: { label: '悬索桥', stage: 23, main_features: ['tower', 'main_cable', 'hanger', 'anchorage'], deck_load_path: 'deck -> hanger -> main cable -> tower/anchorage', archetypes: ['重力式锚碇悬索桥', '隧道式锚碇悬索桥'] },
    composite: { label: '组合体系桥', stage: 23, main_features: ['combined_systems'], deck_load_path: 'depends on combined primary systems', archetypes: ['斜拉-梁组合', '拱-梁组合', '刚构-梁组合'] }
  };

  BRIDGE.meta = meta;
  BRIDGE.variants = variants;
  BRIDGE.common = common;
  BRIDGE.scenes = scenes;
  BRIDGE.bridgeModules = bridgeModules;
  BRIDGE.bridgeTypes = bridgeTypes;
  BRIDGE.sceneIds = Object.keys(scenes);
  if (typeof module !== 'undefined' && module.exports) module.exports = BRIDGE;
})(typeof globalThis !== 'undefined' ? globalThis : this);