/* BRIDGE-FOUNDATION-01 / Stage 24 统一参数源（BRDG-05~08：斜拉桥、悬索桥、下部结构/支座/基础、构件库）。
 * 数据层：毫米 mm；场景层：米 m；右手系 +Z 向上；纵向 X、横向 Y。
 * 全部尺寸、跨径、索数、垂度、桩数与支座尺寸均为教学假设参数，不是规范取值或工程设计依据。
 * 本阶段只验证几何、构件注册、连接/锚固端点、参数化与空间关系，不进行任何承载力/稳定/抗风/抗震/疲劳验算。
 */
(function (global) {
  'use strict';
  const B24 = (global.BRIDGEPARAMS24 = global.BRIDGEPARAMS24 || {});
  B24.builders = B24.builders || {};

  const meta = {
    schema: 'bridge-foundation-stage24-v1',
    schema_version: 1,
    stage: 24,
    courses: ['BRDG-05', 'BRDG-06', 'BRDG-07', 'BRDG-08'],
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
    engineering_boundary: '仅验证几何、参数化、构件注册、端点/锚固、支承/连接空间关系与表达链一致性；未做索力、塔梁内力、主缆找形/受力、基础承载力、沉降、冲刷、支座力学、抗震/抗风/疲劳/稳定或规范符合性计算。'
  };

  const variants = {
    standard: { label: 'standard 标准教学桥宽', deck_width_mm: 12000, lane_count: 4 },
    wide: { label: 'wide 加宽教学变体', deck_width_mm: 16000, lane_count: 4 }
  };

  const common = {
    deck_level_mm: 0,
    deck_thickness_mm: 260,
    surface_thickness_mm: 40,
    barrier_height_mm: 900,
    barrier_width_mm: 350,
    sidewalk_width_mm: 900,
    material_concrete: 'reinforced_concrete_teaching',
    material_steel: 'structural_steel_teaching',
    material_cable: 'bridge_cable_teaching',
    material_bearing: 'bearing_elastomer_or_steel_teaching',
    teaching_note: '尺寸与布置为教学假设，未引用具体规范条文'
  };

  const scenes = {
    CS: {
      name: '双塔扇形斜拉桥', short_name: 'CS', course: 'BRDG-05', family: 'cable_stayed',
      subtype: 'twin_tower_fan_double_plane', structural_system: 'cable_stayed',
      tower_shape: 'h', tower_count: 2, tower_distance_mm: 18000, deck_length_mm: 36000,
      tower_height_mm: 22000, tower_leg_size_x_mm: 1400, tower_leg_size_y_mm: 1200,
      tower_cross_beam_depth_mm: 850, tower_cross_beam_width_mm: 900,
      tower_cross_beam_top_offset_mm: 400, tower_cross_beam_mid_offset_mm: 4200,
      cable_planes: 2, cable_plane_y_mm: null, cables_per_side: 6, cable_arrangement: 'fan',
      cable_diameter_mm: 140, anchor_block_size_mm: [560, 560, 620],
      tower_anchor_min_ratio: 0.42, tower_anchor_max_ratio: 0.95,
      tower_foundation_size_x_mm: 4200, tower_foundation_size_y_mm: 4200, tower_foundation_depth_mm: 1600,
      tower_pile_length_mm: 3600, tower_pile_diameter_mm: 800, tower_pile_grid: [2, 2], tower_pile_spacing_mm: 1900,
      riverbed_level_mm: -7000,
      note: '双塔双索面扇形斜拉索教学模型；拉索起点/终点与锚固块一一对应。'
    },
    CSH: {
      name: '双塔竖琴形斜拉桥（对比模型）', short_name: 'CSH', course: 'BRDG-05', family: 'cable_stayed',
      subtype: 'twin_tower_harp_double_plane_comparison', structural_system: 'cable_stayed',
      tower_shape: 'h', tower_count: 2, tower_distance_mm: 18000, deck_length_mm: 36000,
      tower_height_mm: 22000, tower_leg_size_x_mm: 1400, tower_leg_size_y_mm: 1200,
      tower_cross_beam_depth_mm: 850, tower_cross_beam_width_mm: 900,
      tower_cross_beam_top_offset_mm: 400, tower_cross_beam_mid_offset_mm: 4200,
      cable_planes: 2, cable_plane_y_mm: null, cables_per_side: 6, cable_arrangement: 'harp',
      cable_diameter_mm: 140, anchor_block_size_mm: [560, 560, 620],
      tower_anchor_min_ratio: 0.42, tower_anchor_max_ratio: 0.95,
      tower_foundation_size_x_mm: 4200, tower_foundation_size_y_mm: 4200, tower_foundation_depth_mm: 1600,
      tower_pile_length_mm: 3600, tower_pile_diameter_mm: 800, tower_pile_grid: [2, 2], tower_pile_spacing_mm: 1900,
      riverbed_level_mm: -7000,
      note: '与 CS 同跨径/同塔高/同桥宽，仅改变拉索布置为竖琴形（塔上等斜率平行索），用于布置对比。'
    },
    SB: {
      name: '双塔三跨悬索桥', short_name: 'SB', course: 'BRDG-06', family: 'suspension',
      subtype: 'twin_tower_three_span_suspension', structural_system: 'suspension',
      main_span_mm: 36000, side_span_mm: 12000, tower_height_mm: 26000,
      tower_leg_size_x_mm: 1500, tower_leg_size_y_mm: 1400,
      tower_cross_beam_depth_mm: 900, tower_cross_beam_width_mm: 1000,
      tower_cross_beam_top_offset_mm: 500, tower_cross_beam_mid_offset_mm: 4800,
      cable_planes: 2, cable_plane_y_ratio: 0.42,
      sag_ratio: 0.10, sag_mm: null, main_cable_segments: 20, side_cable_segments: 4,
      hanger_spacing_mm: 1800, hanger_count: null,
      main_cable_diameter_mm: 260, hanger_diameter_mm: 70, side_cable_diameter_mm: 260,
      stiffening_girder_depth_mm: 760, stiffening_girder_edge_margin_mm: 700,
      saddle_size_mm: [1500, 1100, 800],
      anchorage_size_mm: [1800, 1600, 2600],
      tower_foundation_size_x_mm: 4600, tower_foundation_size_y_mm: 4600, tower_foundation_depth_mm: 1600,
      tower_pile_length_mm: 3600, tower_pile_diameter_mm: 850, tower_pile_grid: [2, 2], tower_pile_spacing_mm: 2000,
      riverbed_level_mm: -7000,
      note: '双塔三跨悬索桥教学模型；主缆主跨采用悬链线教学近似，未做索力/找形/受力分析。'
    },
    SUB: {
      name: '梁桥下部结构、支座与基础装配', short_name: 'SUB', course: 'BRDG-07', family: 'substructure_assembly',
      subtype: 'beam_bridge_substructure_complete_assembly', structural_system: 'beam_substructure_assembly',
      spans_mm: [12000, 12000], abutment_thickness_mm: 1200,
      main_girder_depth_mm: 1300, girder_width_margin_mm: 900,
      bearing_height_mm: 120,
      bearing_elastomeric_size_mm: [520, 620, 120], bearing_pot_size_mm: [680, 680, 120],
      pier_cap_length_mm: 2600, pier_cap_depth_mm: 900, pier_cap_width_ratio: 0.78,
      pier_column_count: 2, pier_column_size_x_mm: 1200, pier_column_size_y_mm: 1400, pier_column_y_ratio: 0.15,
      pile_cap_top_level_mm: -5600, pile_cap_depth_mm: 1600,
      pile_diameter_mm: 900, pile_length_mm: 5400,
      pile_grid_x: 2, pile_grid_y: 3, pile_spacing_x_mm: 1900, pile_spacing_y_mm: 1900, pile_cap_edge_mm: 400,
      abutment_base_level_mm: -4500, abutment_cap_depth_mm: 600,
      spread_footing_depth_mm: 900, spread_footing_margin_mm: 700,
      wing_wall_thickness_mm: 400, wing_wall_height_mm: 2600, wing_wall_length_mm: 3000,
      backwall_thickness_mm: 350, backwall_height_mm: 900,
      approach_length_mm: 4000, approach_thickness_mm: 300,
      ground_stratum_thickness_mm: 1200,
      note: '包含连续主梁、板式橡胶支座/盆式支座教学模型、柱式桥墩+盖梁、实体式桥台+翼墙/背墙、承台+群桩、扩大基础与桥头引道。'
    },
    LIB: {
      name: '桥梁构件库目录（BRDG-08）', short_name: 'LIB', course: 'BRDG-08', family: 'component_library',
      subtype: 'semantic_component_catalog', structural_system: 'component_catalog',
      catalog_origin_mm: [0, -26000, 0],
      catalog_row_spacing_mm: 9500, catalog_col_spacing_mm: 12500,
      note: '按统一构件接口注册的语义构件目录：梁类、索塔类、拉索类和下部结构/支座补充构件；每个构件带 ID/分类/连接端点/材质显示/分组图层。'
    }
  };

  const towerShapes = {
    h: { label: 'H形索塔', description: '双竖塔柱 + 顶部与中部横梁，横梁连接两柱形成 H 形框架' },
    a: { label: 'A形索塔', description: '双斜塔柱由分离基础向上收拢 + 顶部横梁，呈 A 形' },
    portal: { label: '门形索塔', description: '双竖塔柱 + 仅顶部横梁，呈门形框架' },
    column_beam: { label: '塔柱与横梁组合', description: '单塔柱 + 上下横梁组合，用于索塔构件表达与复用' }
  };

  const libraryRequiredTypes = {
    beams: ['simply_supported_girder', 'continuous_girder', 'box_girder_section', 't_girder_section', 'cross_beam', 'diaphragm', 'stiffening_girder'],
    towers: ['h_tower', 'a_tower', 'portal_tower', 'tower_column_beam_combo'],
    cables: ['stay_cable', 'main_cable_segment', 'hanger', 'cable_anchor', 'cable_clamp'],
    substructure: ['pier_column', 'pier_cap', 'abutment', 'wing_wall', 'backwall', 'bearing_elastomeric', 'bearing_pot', 'bearing_spherical', 'pile_cap', 'pile', 'spread_footing', 'approach_road'],
    towerPartTypes: ['tower_column', 'tower_cross_beam'],
    classifications: ['beam', 'tower', 'cable', 'anchor', 'substructure', 'bearing', 'accessory']
  };

  const bounds = {
    deck_width_mm: [8000, 24000],
    cable_stayed: {
      tower_count: [1, 3], cables_per_side: [2, 10], cable_planes: [1, 2],
      tower_height_mm: [4000, 60000], tower_distance_mm: [4000, 80000],
      deck_length_mm: [12000, 160000], deck_edge_margin_mm: 2500,
      cable_plane_y_margin_mm: 300, cable_plane_y_max_extra_mm: 2500,
      arrangements: ['fan', 'radial', 'harp'], tower_shapes: ['h', 'a', 'portal', 'column_beam']
    },
    suspension: {
      main_span_mm: [8000, 120000], side_span_mm: [0, 60000], tower_height_mm: [6000, 80000],
      sag_ratio: [0.03, 0.25], main_cable_segments: [8, 48], side_cable_segments: [1, 12],
      hanger_spacing_mm: [500, 12000], hanger_count: [2, 80],
      cable_plane_y_ratio: [0.20, 0.48]
    },
    substructure: {
      spans_mm: [6000, 80000], pier_column_count: [1, 4], pile_grid_x: [1, 6], pile_grid_y: [1, 6],
      pile_spacing_mm: [900, 6000], pile_diameter_mm: [300, 2500], pile_length_mm: [1000, 40000],
      bearing_sizes: [200, 2500]
    }
  };

  const sources = [
    { topic: '桥梁工程基础概念', note: '通用桥梁工程教材概念：斜拉桥/悬索桥体系、桥墩/桥台/支座/基础分类；本轮仅作概念核对，未引用具体规范条款或数值。' },
    { topic: '公开机构资料（延伸阅读）', note: '美国联邦公路管理局 FHWA Bridge Inspector\u2019s Reference Manual（BIRM）与各国交通部门公开桥梁科普/检查资料可作为后续查阅入口；本轮未逐页摘录或校核设计条文。' },
    { topic: '教学假设参数', note: '本文件所有数值均为教学模型尺度，未经工程规范、设计图或实测校准（GAP-166～173）。' }
  ];

  B24.meta = meta;
  B24.variants = variants;
  B24.common = common;
  B24.scenes = scenes;
  B24.towerShapes = towerShapes;
  B24.libraryRequiredTypes = libraryRequiredTypes;
  B24.bounds = bounds;
  B24.sources = sources;
  if (typeof module !== 'undefined' && module.exports) module.exports = B24;
})(typeof globalThis !== 'undefined' ? globalThis : this);