/* BRIDGE-FOUNDATION-01 / Stage 25 统一参数源（BRDG-09~14：桥面系、空间装配、施工阶段、环境组合、展示动画、综合验证）。
 * 数据层：毫米 mm；场景层：米 m；右手系 +Z 向上；纵向 X、横向 Y；桥面铺装顶面 = 0 mm 基准。
 * 全部尺寸、跨径、车道、坡度、时间与轨迹数值均为教学假设参数，不是规范取值或工程设计依据。
 * 本阶段验证几何、装配关系、施工阶段数据结构、程序化运动学（时间顺序/位姿/约束/轨迹）、环境空间关系与表达链一致性；
 * 不进行承载力、稳定、抗震、抗风、疲劳、施工安全、索力或规范符合性验算；程序化施工演示不等于真实施工仿真。
 */
(function (global) {
  'use strict';
  const B25 = (global.BRIDGEPARAMS25 = global.BRIDGEPARAMS25 || {});
  B25.builders = B25.builders || {};

  const meta = {
    schema: 'bridge-foundation-stage25-v1',
    schema_version: 1,
    stage: 25,
    courses: ['BRDG-09', 'BRDG-10', 'BRDG-11', 'BRDG-12', 'BRDG-13', 'BRDG-14'],
    status: '开发完成 / 待独立审核',
    units: 'mm',
    scene_units: 'm',
    coordinate_system: 'right-handed-z-up',
    longitudinal_axis: 'X',
    transverse_axis: 'Y',
    vertical_axis: 'Z',
    deck_level_mm: 0,
    tolerance_mm: 0.5,
    grading_ceiling: 'KINEMATICS_VALIDATED',
    truthfulness_level: 'STRUCTURE_VALIDATED',
    kinematics_scope: 'KINEMATICS_VALIDATED：仅限程序化演示中的时间顺序、位姿、约束与运动轨迹验证；不代表真实施工工艺仿真、结构受力或工程安全验证。',
    teaching_assumption: true,
    engineering_boundary: '仅验证几何、参数化、装配关系、施工阶段数据结构、程序化运动学（位姿/时间顺序/约束/轨迹）、环境空间关系与表达链一致性；未做承载力、地基、支座力学、索力、施工安全、交通组织或规范符合性验算。'
  };

  const variants = {
    standard: { label: 'standard 标准教学桥宽（双向4车道）', deck_width_mm: 16000, lane_count: 4, median_width_mm: 0, barrier_form: 'concrete' },
    wide: { label: 'wide 加宽教学变体（双向6车道+中央分隔带）', deck_width_mm: 23000, lane_count: 6, median_width_mm: 1000, barrier_form: 'concrete' }
  };

  /* 桥面横断面宽度组成（所有场景共用）：
   * deck_width = lane_count*lane_width + median_width + 2*shoulder_width + 2*curb_width + 2*sidewalk_width + 2*barrier_width
   * 标准：12000+0+1000+500+1800+700 = 16000；加宽：18000+1000+1000+500+1800+700 = 23000。 */
  const common = {
    deck_level_mm: 0,
    superstructure_family: 'beam',
    lane_width_mm: 3000,
    shoulder_width_mm: 500,
    median_width_mm: 0,
    curb_width_mm: 250,
    curb_height_mm: 180,
    sidewalk_width_mm: 900,
    sidewalk_thickness_mm: 120,
    barrier_width_mm: 350,
    barrier_height_mm: 1000,
    barrier_form: 'concrete',
    pavement_thickness_mm: 100,
    waterproof_thickness_mm: 20,
    slab_thickness_mm: 260,
    girder_count: 4,
    girder_width_mm: 900,
    girder_depth_mm: 1000,
    girder_edge_margin_mm: 600,
    diaphragm_count_per_span: 3,
    diaphragm_thickness_mm: 250,
    diaphragm_depth_mm: 850,
    expansion_joint_width_mm: 120,
    expansion_joint_height_mm: 80,
    drain_spacing_mm: 6000,
    drain_inlet_size_mm: [600, 400, 220],
    drain_pipe_diameter_mm: 160,
    light_spacing_mm: 12000,
    light_height_mm: 9000,
    light_arm_mm: 2200,
    marking_width_mm: 150,
    marking_thickness_mm: 8,
    sign_size_mm: [1800, 1400, 60],
    sign_post_height_mm: 2600,
    walkway_width_mm: 800,
    walkway_thickness_mm: 80,
    conduit_diameter_mm: 120,
    approach_length_mm: 20000,
    approach_thickness_mm: 300,
    bearing_height_mm: 120,
    bearing_size_mm: [520, 620, 120],
    abutment_thickness_mm: 900,
    abutment_cap_depth_mm: 500,
    abutment_base_level_mm: -4000,
    pier_column_count: 2,
    pier_column_size_x_mm: 1000,
    pier_column_size_y_mm: 1200,
    pier_cap_depth_mm: 800,
    pier_cap_width_mm: 1600,
    pier_cap_length_mm: null,
    pile_cap_top_level_mm: -4500,
    pile_cap_thickness_mm: 1200,
    pile_diameter_mm: 800,
    pile_length_mm: 5000,
    pile_grid: [2, 2],
    pile_spacing_mm: 1800,
    deck_panel_count_per_span: 4
  };

  const scenes = {
    DECK: {
      name: '桥面系与附属设施参数化模型', short_name: 'DECK', course: 'BRDG-09', family: 'deck_system',
      subtype: 'layered_deck_with_accessories', structural_system: 'beam_bridge_deck_system',
      superstructure_family: 'beam', spans_mm: [12000, 12000],
      note: '两层铺装（沥青混凝土铺装 + 防水层）+ 桥面板 + 纵梁 + 横隔板 + 伸缩缝 + 护栏 + 人行道 + 路缘石 + 排水 + 照明 + 标线 + 标志 + 检修通道 + 电缆管线 + 引道衔接。'
    },
    ASM: {
      name: '桥梁构件连接与空间装配模型', short_name: 'ASM', course: 'BRDG-10', family: 'assembly',
      subtype: 'two_span_girder_bridge_assembly', structural_system: 'beam_bridge_assembly',
      spans_mm: [12000, 12000],
      note: '两跨简支梁桥装配体系：桩基/承台/墩柱/盖梁/桥台/支座/纵梁/横隔板/桥面板/护栏，带父子层级、局部/世界坐标、连接端点、约束、装配与拆解顺序。'
    },
    CONB: {
      name: '梁桥施工阶段程序化演示', short_name: 'CONB', course: 'BRDG-11', family: 'construction_beam',
      subtype: 'precast_girder_bridge_construction', structural_system: 'beam_bridge_construction_demo',
      spans_mm: [12000, 12000],
      yard_y_offset_mm: 4200, lift_height_mm: 6500, yard_level_mm: -1500,
      duration_s: 14,
      note: '程序化施工演示（非真实施工仿真）：基础→桥墩/桥台→支座→梁体运输吊装架设→横向连接→桥面系。'
    },
    CONC: {
      name: '斜拉桥施工阶段程序化演示', short_name: 'CONC', course: 'BRDG-11', family: 'construction_cable_stayed',
      subtype: 'cable_stayed_bridge_construction', structural_system: 'cable_stayed_bridge_construction_demo',
      spans_mm: [9000, 12000, 9000], deck_length_mm: 30000, deck_width_mm: 14000,
      tower_x_mm: [9000, 21000], tower_height_mm: 17000,
      tower_leg_size_x_mm: 1200, tower_leg_size_y_mm: 1000,
      tower_cross_beam_depth_mm: 700, tower_cross_beam_width_mm: 900,
      tower_top_beam_offset_mm: 300, tower_mid_beam_offset_mm: 4500,
      deck_segment_length_mm: 3000, deck_girder_width_mm: 10000, deck_girder_depth_mm: 900,
      closure_segment_index: 5,
      cable_planes: 2, cable_plane_y_mm: 4600, cables_per_side: 3,
      cable_deck_offsets_mm: [2000, 4000, 5600],
      cable_tower_heights_mm: [8500, 12240, 15640],
      cable_diameter_mm: 140, cable_install_offset_ratio: 0.12,
      segment_lift_mm: 5000, segment_yard_y_mm: 13000, segment_yard_z_mm: -1200,
      duration_s: 16,
      note: '程序化施工演示（非真实施工仿真）：基础→索塔→主梁节段悬臂拼装→斜拉索安装→索力调整（概念）→合龙段。'
    },
    ENVP: {
      name: '平原河流桥梁环境组合场景', short_name: 'ENVP', course: 'BRDG-12', family: 'environment_plain_river',
      subtype: 'plain_river_bridge_scene', structural_system: 'beam_bridge_in_plain_river_environment',
      env_type: 'plain_river', spans_mm: [12000, 12000],
      terrain_top_level_mm: -1500, terrain_thickness_mm: 1500, terrain_y_half_mm: 24000,
      terrain_x_min_mm: -36000, terrain_x_max_mm: 60000, terrain_patch_count_per_side: 4,
      river_center_x_mm: 12000, river_bed_width_mm: 3200, bank_slope_width_mm: 1200,
      water_level_mm: -2600, riverbed_level_mm: -3600, river_y_half_mm: 24000,
      road_grade: 0.075, road_surface_offset_mm: 0,
      tree_count_per_side: 4, building_count: 3,
      note: '平原河流：两岸平坦地形（分段实体）+ 河道（河床/河岸/水面体）+ 桥头引道（纵坡/横坡/车道/路肩/标线）+ 河岸植被与小型建筑。'
    },
    ENVV: {
      name: '山谷跨越桥梁环境组合场景', short_name: 'ENVV', course: 'BRDG-12', family: 'environment_valley',
      subtype: 'valley_bridge_scene', structural_system: 'beam_bridge_in_valley_environment',
      env_type: 'valley', spans_mm: [12000, 12000, 12000],
      terrain_top_level_mm: -1500, terrain_thickness_mm: 1500, terrain_y_half_mm: 24000,
      terrain_x_min_mm: -36000, terrain_x_max_mm: 72000,
      abutment_ground_level_mm: -1500,
      pile_cap_top_level_mm: -9200, pile_length_mm: 6000,
      valley_profile_mm: [
        [-36000, -24000, 2000], [-24000, -16000, 500], [-16000, -4000, -900], [-4000, 0, -1500],
        [0, 4000, -3200], [4000, 8000, -5600], [8000, 12000, -7800],
        [12000, 15000, -8600], [15000, 18000, -9600], [18000, 21000, -8600],
        [21000, 24000, -7800], [24000, 28000, -5600], [28000, 32000, -3200],
        [32000, 36000, -1500], [36000, 48000, -900], [48000, 56000, 500], [56000, 72000, 2000]
      ],
      valley_floor_x_mm: 16500, river_center_x_mm: 16500, river_bed_width_mm: 3000, bank_slope_width_mm: 500,
      water_level_mm: -8800, riverbed_level_mm: -9600, river_y_half_mm: 22000,
      road_grade: 0.075, tunnel_portal_x_mm: -15000,
      tree_count_per_side: 5, slope_protection_count: 4,
      note: '山谷跨越：地形 17 段起伏实体（谷底 -9600，山顶 +2000）+ 谷底河流 + 三跨高墩梁桥（墩高约 6.9 m）+ 桥头引道/边坡防护/隧道洞门示意 + 植被。'
    },
    ENVU: {
      name: '城市道路与桥梁衔接环境组合场景', short_name: 'ENVU', course: 'BRDG-12', family: 'environment_urban',
      subtype: 'urban_road_bridge_scene', structural_system: 'beam_bridge_in_urban_environment',
      env_type: 'urban', spans_mm: [12000, 12000],
      terrain_top_level_mm: -1500, terrain_thickness_mm: 1500, terrain_y_half_mm: 24000,
      terrain_x_min_mm: -36000, terrain_x_max_mm: 60000, terrain_patch_count_per_side: 4,
      river_center_x_mm: 12000, river_bed_width_mm: 3200, bank_slope_width_mm: 1200,
      water_level_mm: -2600, riverbed_level_mm: -3600, river_y_half_mm: 24000,
      road_grade: 0.075, cross_street_x_mm: [-10000, 34000], cross_street_width_mm: 8000,
      building_count: 8, street_light_count: 6, tree_count_per_side: 5,
      note: '城市衔接：平原河道 + 两岸城市道路（主线引道 + 两条横向交叉道路）+ 街区建筑体块 + 路灯 + 滨河步道 + 行道树。'
    },
    ANIM: {
      name: '桥梁结构展示动画模型（含时间轴）', short_name: 'ANIM', course: 'BRDG-13', family: 'showcase_animation',
      subtype: 'bridge_structural_showcase_timeline', structural_system: 'beam_bridge_showcase',
      env_type: 'plain_river', spans_mm: [12000, 12000],
      terrain_top_level_mm: -1500, terrain_thickness_mm: 1500, terrain_y_half_mm: 24000,
      terrain_x_min_mm: -30000, terrain_x_max_mm: 54000, terrain_patch_count_per_side: 3,
      river_center_x_mm: 12000, river_bed_width_mm: 3200, bank_slope_width_mm: 1200,
      water_level_mm: -2600, riverbed_level_mm: -3600, river_y_half_mm: 24000,
      road_grade: 0.075, tree_count_per_side: 3, building_count: 2,
      duration_s: 15, fps: 30,
      note: '16:9 结构展示动画模型：相机轨道（kind=camera）与构件轨道（kind=object）分离；含单构件运动、多构件协同、桥面层拆解/回装、环境展示与约束跟随。'
    },
    CMP: {
      name: '桥梁域综合验证场景', short_name: 'CMP', course: 'BRDG-14', family: 'comprehensive',
      subtype: 'comprehensive_bridge_domain_scene', structural_system: 'beam_bridge_comprehensive_scene',
      env_type: 'plain_river', spans_mm: [12000, 12000],
      terrain_top_level_mm: -1500, terrain_thickness_mm: 1500, terrain_y_half_mm: 24000,
      terrain_x_min_mm: -36000, terrain_x_max_mm: 60000, terrain_patch_count_per_side: 4,
      river_center_x_mm: 12000, river_bed_width_mm: 3200, bank_slope_width_mm: 1200,
      water_level_mm: -2600, riverbed_level_mm: -3600, river_y_half_mm: 24000,
      road_grade: 0.075, tree_count_per_side: 4, building_count: 4,
      construction_duration_s: 7, animation_duration_s: 8, fps: 30,
      note: '综合场景：主体结构 + 桥面系 + 附属设施 + 桥墩/基础 + 支座 + 连接节点 + 道路 + 河流 + 地形 + 周边环境 + 施工阶段演示 + 动态结构展示。'
    }
  };

  /* 不同桥型桥面系比较（BRDG-09 教学对比表；非规范规定）。 */
  const deckFamilyComparison = [
    { family: 'beam', label: '梁桥', expansion_joint_count: 3, girder_system: '多片纵梁 + 端/中横隔板', deck_slab: '预制/现浇桥面板（分块）', accessory_focus: '伸缩缝按墩台设置；排水口沿桥面两侧布置', typical_span_mm: 12000 },
    { family: 'cable_stayed', label: '斜拉桥', expansion_joint_count: 2, girder_system: '箱梁或边主梁 + 横梁', deck_slab: '正交异性钢桥面板或混凝土板', accessory_focus: '拉索锚固区避让排水/检修通道；两端设大位移伸缩缝（仅概念）', typical_span_mm: 18000 },
    { family: 'suspension', label: '悬索桥', expansion_joint_count: 2, girder_system: '加劲梁（桁架/箱形）+ 吊索锚固点', deck_slab: '正交异性钢桥面板', accessory_focus: '吊索/索夹与检修通道关系；两端伸缩缝', typical_span_mm: 36000 },
    { family: 'arch', label: '拱桥', expansion_joint_count: 2, girder_system: '拱上立柱/纵梁 + 桥面板', deck_slab: '混凝土桥面板', accessory_focus: '拱上排水与桥面排水路径协调；两端伸缩缝', typical_span_mm: 24000 },
    { family: 'rigid_frame', label: '刚构桥', expansion_joint_count: 2, girder_system: '墩梁固结整体箱梁', deck_slab: '混凝土桥面板', accessory_focus: '仅两端设伸缩缝；墩顶无支座', typical_span_mm: 24000 }
  ];

  const bounds = {
    deck_width_mm: [10000, 32000],
    lane_count: [2, 8],
    lane_width_mm: [2500, 3750],
    pavement_thickness_mm: [40, 200],
    waterproof_thickness_mm: [5, 60],
    slab_thickness_mm: [150, 500],
    barrier_height_mm: [600, 1500],
    barrier_forms: ['concrete', 'metal_rail'],
    girder_count: [2, 8],
    spans_mm: [6000, 80000],
    road_grade: [0.0, 0.12],
    river_water_level_range_mm: [-12000, -500],
    expansion_joint_width_mm: [40, 300],
    drain_spacing_mm: [2000, 20000],
    river_bed_width_mm: [1000, 12000],
    girder_width_mm: [300, 2500],
    duration_s: [2, 120],
    fps: [24, 60]
  };

  /* 通用能力模块（跨桥梁/机械/建筑/城市/地形可复用；不依赖桥梁专用语义）。 */
  const genericModules = [
    { id: 'GEN-ASM-01', name: '构件装配系统', module: 'src/core/stage25/generic/assembly_system.js', api: ['createAssembly', 'deriveLocalPositions', 'validateAssembly', 'setAssemblyState', 'checkConstraints', 'nodeMap'], future_use: ['机械装配', '建筑装配', '桥梁构件装配'] },
    { id: 'GEN-CON-01', name: '多阶段施工/流程序列系统', module: 'src/core/stage25/generic/construction_sequence.js', api: ['createSequence', 'validateSequence', 'evaluateSequence', 'evaluateStageStatus', 'trajectoryPosition'], future_use: ['建筑施工', '工业设施安装', '桥梁施工演示'] },
    { id: 'GEN-ROAD-01', name: '道路生成系统', module: 'src/core/stage25/generic/road_generator.js', api: ['roadCrossSection', 'markingPositions', 'createRoad', 'validateRoad', 'buildRoad', 'roadZAtX'], future_use: ['城市道路', '地形道路', '交通场景'] },
    { id: 'GEN-WAT-01', name: '河流与水域系统', module: 'src/core/stage25/generic/water_river.js', api: ['createRiver', 'validateRiver', 'buildRiver', 'riverClearance', 'pierInWater'], future_use: ['自然环境', '城市滨水', '桥梁跨河'] },
    { id: 'GEN-TER-01', name: '地形生成与融合系统', module: 'src/core/stage25/generic/terrain.js', api: ['createTerrain', 'validateTerrain', 'terrainHeightAt', 'terrainZRange', 'buildTerrain', 'fitStructuresToTerrain'], future_use: ['山地', '峡谷', '城市地形', '综合场景'] },
    { id: 'GEN-KIN-01', name: '构件运动与动画时间轴系统', module: 'src/core/stage25/generic/kinematics.js', api: ['createTimeline', 'validateTimeline', 'evaluateTimeline', 'createPlayback', 'interpolate'], future_use: ['工程动画', '拆解动画', 'Remotion/Three.js/Blender 时间轴'] },
    { id: 'GEN-CMP-01', name: '场景组合系统', module: 'src/core/stage25/generic/scene_composer.js', api: ['createComposer', 'composeModule', 'finalizeComposer'], future_use: ['城市', '建筑', '自然环境综合场景'] }
  ];

  /* 桥梁专用模块（依赖桥梁语义，仅服务桥梁域；不得被其他领域直接复制调用）。 */
  const bridgeModules = [
    { id: 'BRDG-M09', name: '桥面系与附属设施生成器', module: 'src/core/stage25/bridge_deck.js', course: 'BRDG-09' },
    { id: 'BRDG-M10', name: '桥梁构件装配与连接定义', module: 'src/core/stage25/bridge_assembly.js', course: 'BRDG-10' },
    { id: 'BRDG-M11', name: '桥梁施工阶段演示定义', module: 'src/core/stage25/bridge_construction.js', course: 'BRDG-11' },
    { id: 'BRDG-M12', name: '桥-路-河-地形-周边环境组合', module: 'src/core/stage25/bridge_environment.js', course: 'BRDG-12' },
    { id: 'BRDG-M13', name: '桥梁结构展示动画时间轴', module: 'src/core/stage25/bridge_showcase.js', course: 'BRDG-13' },
    { id: 'BRDG-M14', name: '桥梁域综合场景与验证装配', module: 'src/core/stage25/bridge_comprehensive.js', course: 'BRDG-14' }
  ];

  const sources = [
    { topic: '桥梁工程基础概念', note: '桥面系组成（铺装/防水/桥面板/伸缩缝/护栏/排水/照明/标志）、装配关系、施工阶段划分、桥位环境等通用教材概念；本轮仅作概念核对，未引用具体规范条文或数值。' },
    { topic: '公开机构资料（延伸阅读）', note: 'FHWA Bridge Inspector\u2019s Reference Manual (BIRM) 等公开桥梁检查/科普资料可作为后续查阅入口；本轮未逐页摘录或校核设计条文。' },
    { topic: '教学假设参数', note: '本文件所有尺寸、坡度、时间、轨迹均为教学模型尺度，未经工程规范、设计图或实测校准。' }
  ];

  B25.meta = meta;
  B25.variants = variants;
  B25.common = common;
  B25.scenes = scenes;
  B25.deckFamilyComparison = deckFamilyComparison;
  B25.bounds = bounds;
  B25.genericModules = genericModules;
  B25.bridgeModules = bridgeModules;
  B25.sources = sources;
  if (typeof module !== 'undefined' && module.exports) module.exports = B25;
})(typeof globalThis !== 'undefined' ? globalThis : this);