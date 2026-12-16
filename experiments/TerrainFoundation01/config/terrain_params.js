/* Stage 26 地形基础与空间表达 · 唯一参数源（TERR-01 / TERR-02 / TERR-03）。
 * 数据单位约定：水平坐标 m（局部东/北），高程 m，网格 cell_size_m=30；经纬度仅用于数据地理定位（EPSG:4326）。
 * 真实性：教学样例数据（synthetic_teaching_sample），非真实测绘/DEM；真实性等级 GEOMETRY_VALIDATED。
 */
(function (global) {
  'use strict';
  const T26 = {
    meta: {
      stage: 26,
      name: 'Terrain Foundation 01 · 地形基础与空间表达',
      branch: 'learning/terrain-foundation-01',
      baseline_commit: '03b745f1b84bd53221c5451332bc27abe4ed5219',
      courses: ['TERR-01', 'TERR-02', 'TERR-03'],
      truthfulness_level: 'GEOMETRY_VALIDATED',
      grading_ceiling: 'GEOMETRY_VALIDATED',
      real_world_validation: false,
      teaching_assumption: true,
      not_allowed_levels: ['PHYSICS_VALIDATED', 'ENGINEERING_VALIDATED'],
      data_kind_note: '教学用合成高程样例（DTM 概念表达）；不是实测 DEM，不代表任何真实地点。',
      coordinate_convention: '局部工程坐标：X=东，Y=北，Z=高程向上（m）；经纬度 WGS84 EPSG:4326（度），Grid 行序自南向北。',
      vertical_exaggeration_policy: '仅用于视觉展示的高度缩放；不得改变坡度/面积/体积计算或作为真实地形结论。'
    },
    teaching: {
      id: 'TERR-TEACH-01',
      name: '教学地形样例（合成）',
      width: 33, height: 33, cell_size_m: 30,
      origin_lon_deg: 118.10, origin_lat_deg: 24.45,
      seed: 2601,
      vertical_exaggeration_options: [1, 1.5, 2, 3],
      contour_interval_m: 50,
      resolution_levels: [
        { id: 'R33', factor: 1, width: 33, label: '30 m（33×33）' },
        { id: 'R17', factor: 2, width: 17, label: '60 m（17×17）' },
        { id: 'R9', factor: 4, width: 9, label: '120 m（9×9）' },
        { id: 'R5', factor: 8, width: 5, label: '240 m（5×5）' }
      ]
    },
    mesh: {
      lod_levels: [
        { level: 0, step: 1, label: 'LOD0（30 m）', max_distance_m: 400 },
        { level: 1, step: 2, label: 'LOD1（60 m）', max_distance_m: 900 },
        { level: 2, step: 4, label: 'LOD2（120 m）', max_distance_m: null }
      ],
      tiles: { tiles_x: 2, tiles_y: 2 },
      normals: 'from_grid_gradient', uv: 'normalized_local_xy', seam_tolerance_m: 1e-6
    },
    landforms: [
      { id: 'mountain', zh: '山地', en: 'Mountain', color: '#8a7a66', mechanism: '构造抬升为主，伴随河流下切与坡面侵蚀；山脊、陡坡与较大相对高差共存。', params: { base_m: 480, peak1_m: 340, peak2_m: 300, peak3_m: 190, ridge_m: 85, roughness_m: 22 }, section: '中—陡坡山脊剖面，多峰与连续起伏' },
      { id: 'hills', zh: '丘陵', en: 'Hills', color: '#8fa06b', mechanism: '长期风化与流水侵蚀使山体降低、坡度变缓，顶部浑圆、相对高差较小。', params: { base_m: 110, amp1_m: 45, amp2_m: 35, bump1_m: 25, bump2_m: 18 }, section: '浑圆波状起伏，无陡峭山脊' },
      { id: 'plain', zh: '平原', en: 'Plain', color: '#a8b37a', mechanism: '河流、湖泊或海相沉积填平低地，地表起伏很小、坡度低，浅河道可切穿。', params: { base_m: 12, tilt_x_m: 4, tilt_y_m: 3, wave_m: 2, channel_depth_m: 3 }, section: '近水平微起伏，浅河道' },
      { id: 'plateau', zh: '高原', en: 'Plateau', color: '#b09a78', mechanism: '大范围地壳抬升或熔岩堆积形成高海拔宽平面，边缘被侵蚀切割形成陡崖/陡坡。', params: { base_m: 220, top_m: 600, half_width_u: 0.72, half_width_v: 0.65, edge_start: 0.82, edge_end: 1.0 }, section: '顶部平坦、边缘陡降的桌状剖面' },
      { id: 'basin', zh: '盆地', en: 'Basin', color: '#93a58e', mechanism: '构造沉降或断陷形成四周高、中部低的地形，周围山地/高原环绕，中部沉积填平。', params: { floor_m: 160, rim_rise_m: 460, floor_radius: 0.25, rim_radius: 0.95 }, section: '四周高、中部低的盆状剖面' },
      { id: 'river_valley', zh: '河谷', en: 'River Valley', color: '#7fa07d', mechanism: '河流长期侵蚀、搬运与堆积：谷底有河道与河漫滩，两侧谷坡向上展开，可呈 V 形/宽谷。', params: { floor_m: 90, wall_rise_m: 330, meander_amp: 0.12, floor_halfwidth: 0.16, channel_depth_m: 20 }, section: 'V 形谷：窄河床与两侧对称谷坡' },
      { id: 'canyon', zh: '峡谷', en: 'Canyon / Gorge', color: '#b08a6a', mechanism: '地壳抬升叠加河流强烈下切，形成窄而深、谷坡陡峻的谷地；峡壁近直立。', params: { floor_m: 120, wall_rise_m: 380, meander_amp: 0.06, floor_halfwidth: 0.055, wall_width: 0.045 }, section: '窄深谷底 + 近垂直峡壁' },
      { id: 'karst_peak_forest', zh: '喀斯特峰林', en: 'Karst Peak Forest', color: '#7fa3a0', mechanism: '可溶性碳酸盐岩经长期溶蚀、崩塌与残积，平原上残留陡峭孤峰/峰林（峰丛）。', params: { base_m: 60, peak_count: 12, peak_height_min_m: 280, peak_height_max_m: 460, peak_radius_u: 0.115 }, section: '平坦基面 + 多个孤立陡峰' },
      { id: 'glacier_valley', zh: '冰川谷（U 形谷）', en: 'Glacial Valley', color: '#9fb4c4', mechanism: '冰川刨蚀与侧蚀改造原有河谷：谷底宽平、谷壁陡直，横剖面呈 U 形，可有过深槽。', params: { floor_m: 120, wall_rise_m: 360, floor_halfwidth: 0.26, wall_end: 0.82, downslope_m: 30 }, section: '宽平谷底 + 陡峭 U 形谷壁' }
    ],
    modules: {
      existing: [
        { id: 'GEN-TER-01', path: 'experiments/BridgeFoundation01/src/core/stage25/generic/terrain.js', role: '分段矩形剖面地形（桥梁 Stage 25 场景用）' },
        { id: 'GEN-ROAD-01', path: 'experiments/BridgeFoundation01/src/core/stage25/generic/road_generator.js', role: '道路生成（本阶段仅评估，不改动）' },
        { id: 'GEN-WAT-01', path: 'experiments/BridgeFoundation01/src/core/stage25/generic/water_river.js', role: '河流水域（本阶段仅评估，不改动）' },
        { id: 'GEN-CMP-01', path: 'experiments/BridgeFoundation01/src/core/stage25/generic/scene_composer.js', role: '场景组合（本阶段仅评估，不改动）' },
        { id: 'GEN-ASM-01', path: 'experiments/BridgeFoundation01/src/core/stage25/generic/assembly_system.js', role: '装配系统（本阶段仅评估，不改动）' },
        { id: 'GEN-KIN-01', path: 'experiments/BridgeFoundation01/src/core/stage25/generic/kinematics.js', role: '运动时间轴（本阶段仅评估，不改动）' }
      ],
      added: {
        id: 'GEN-TER-02',
        name: '高程栅格与地形网格扩展（Heightfield & Terrain Mesh Extension）',
        path: 'experiments/TerrainFoundation01/src/generic/gen_terrain_02.js',
        backward_compatible_with: 'GEN-TER-01（不修改原文件；提供 profile <-> grid 适配与原有 API 回归测试）',
        status: 'experimental_not_formally_archived'
      }
    },
    version: '26.0.0'
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = T26;
  global.TERRAIN_PARAMS26 = T26;
})(typeof globalThis !== 'undefined' ? globalThis : this);