/* Stage 27 参数与真实性元数据（TERR-04～06 + DEM / 网格进阶 / 跨模块） */
(function (global) {
  'use strict';
  const P = {
    version: '1.0.0',
    meta: {
      stage: 27, code: 'TERRAIN-FOUNDATION-02', branch: 'learning/terrain-foundation-02',
      baseline_commit: 'bb775ff7ad267064d7d2550829d5de1f02264aad',
      previous_stage: 'Stage 26 (learning/terrain-foundation-01)',
      truthfulness_level: 'GEOMETRY_VALIDATED',
      teaching_assumption: true,
      real_world_validation: false,
      not_allowed_levels: ['PHYSICS_VALIDATED', 'ENGINEERING_VALIDATED'],
      coordinate_convention: 'X=East(m), Y=North(m), Z=Elevation(m); triangles CCW viewed from +Z',
      vertical_exaggeration_policy: 'display_only',
      data_kind_note: '除 TERR-DEM（真实 Copernicus DEM GLO-90 小块采样）外，其余地形为教学合成参数化模型；真实 DEM 仅验证数据管线与显示，不代表工程精度或水文/地质验证'
    },
    teaching: { seed: 2704 },
    canyon: {
      width: 49, height: 49, cell_size_m: 10,
      presets: {
        v_canyon: { type: 'V', zh: 'V 形峡谷', floor_half_width_m: 12, rim_half_width_m: 105, depth_m: 115, plateau_z_m: 130, meander_amplitude_m: 38, meander_wavelength_m: 360, exponent: 1.15, color: '#b08a6a' },
        u_canyon: { type: 'U', zh: 'U 形峡谷', floor_half_width_m: 38, rim_half_width_m: 125, depth_m: 105, plateau_z_m: 125, meander_amplitude_m: 26, meander_wavelength_m: 420, exponent: 1.0, color: '#a98f74' },
        box_canyon: { type: 'BOX', zh: '箱形峡谷', floor_half_width_m: 58, rim_half_width_m: 72, depth_m: 120, plateau_z_m: 135, meander_amplitude_m: 18, meander_wavelength_m: 480, exponent: 1.0, color: '#9c7f66' }
      }
    },
    cliff: {
      width: 49, height: 41, cell_size_m: 8,
      presets: {
        vertical_cliff: { zh: '近垂直岩壁', top_z_m: 150, foot_z_m: 45, valley_z_m: 20, cliff_x_frac: 0.52, cliff_width_m: 4, talus_width_m: 0, kind: 'vertical_cliff', color: '#8e857b' },
        steep_slope: { zh: '陡坡（约 50°）', top_z_m: 150, foot_z_m: 45, valley_z_m: 20, cliff_x_frac: 0.52, cliff_width_m: 88, talus_width_m: 0, kind: 'steep_slope', color: '#9a8d78' },
        talus_apron: { zh: '崖脚崩积坡与碎石堆', top_z_m: 150, foot_z_m: 52, valley_z_m: 15, cliff_x_frac: 0.42, cliff_width_m: 5, talus_width_m: 120, kind: 'talus_apron', color: '#a39076' }
      },
      zone_thresholds: { top_min_frac: 0.82, foot_max_frac: 0.18, cliff_min_slope_deg: 55, talus_slope_deg: [20, 55] }
    },
    water: {
      width: 49, height: 49, cell_size_m: 10,
      river: { water_level_m: 22, depth_m: 7, channel_half_width_m: 26, valley_half_width_m: 120, valley_z_m: 105, meander_amplitude_m: 34, meander_wavelength_m: 380, downstream_drop_m: 28, flow_direction: '+Y', color: '#2d7fa8' },
      lake: { water_level_m: 42, radius_m: 150, max_depth_m: 24, rim_z_m: 86, shoreline_radius_jitter: 0.08, color: '#2b86a6' },
      coast: { water_level_m: 0, land_z_m: 32, sea_z_m: -18, slope_width_m: 280, beach_width_m: 80, cliff_band_x_frac: 0.62, cliff_height_m: 38, beach_slope_deg_target: 4, color: '#2b8fb0' },
      materials: {
        river: { base_color: '#2f7fa3', roughness: 0.18, metalness: 0.0, transmission: 0.35, opacity: 0.84, normal_scale: 0.35, flow_speed_m_s: 1.6, ior: 1.333 },
        lake: { base_color: '#2a7895', roughness: 0.12, metalness: 0.0, transmission: 0.28, opacity: 0.88, normal_scale: 0.18, flow_speed_m_s: 0.05, ior: 1.333 },
        coast: { base_color: '#24789a', roughness: 0.22, metalness: 0.0, transmission: 0.20, opacity: 0.9, normal_scale: 0.4, flow_speed_m_s: 0.35, ior: 1.333 }
      }
    },
    material: {
      materials: {
        rock: { zh: '岩石/裸岩', base_color: '#7d7a72', roughness: 0.82, metalness: 0.0, normal_strength: 0.9, displacement_scale_m: 0.12, uv_scale_m: 8, triplanar_scale: 0.12 },
        soil: { zh: '裸土', base_color: '#7a5d42', roughness: 0.94, metalness: 0.0, normal_strength: 0.45, displacement_scale_m: 0.04, uv_scale_m: 6, triplanar_scale: 0.16 },
        grass: { zh: '草地', base_color: '#5e7f4a', roughness: 0.97, metalness: 0.0, normal_strength: 0.3, displacement_scale_m: 0.03, uv_scale_m: 5, triplanar_scale: 0.2 },
        sand: { zh: '沙地/沙滩', base_color: '#c9b88d', roughness: 0.9, metalness: 0.0, normal_strength: 0.25, displacement_scale_m: 0.02, uv_scale_m: 7, triplanar_scale: 0.14 },
        gravel: { zh: '碎石地表', base_color: '#8c877d', roughness: 0.93, metalness: 0.0, normal_strength: 0.6, displacement_scale_m: 0.05, uv_scale_m: 4, triplanar_scale: 0.2 }
      },
      blending: {
        elevation_grass_max_m: 160, elevation_rock_min_m: 260,
        slope_rock_min_deg: 38, slope_soil_max_deg: 26,
        aspect_south_bonus: 0.12, transition_sharpness: 3.2,
        height_slope_rock_bias: 0.35, gravel_slope_range_deg: [24, 42]
      }
    },
    dem: {
      dataset_path: 'data/real_dem_mount_rainier.json',
      official_source_note: 'Copernicus DEM GLO-90 via Open-Meteo Elevation API; 90m nominal / 3 arcsec, EPSG:4326, EGM2008, DSM',
      validation_scope: 'real_dem_sampling_pipeline_and_visualization_only'
    },
    advanced: { steep_slope_threshold_deg: 32, subdivision_max_level: 1, breakline_tolerance_m: 0.75 }
  };
  global.TERRAIN_PARAMS27 = P;
  if (typeof module !== 'undefined' && module.exports) module.exports = P;
})(typeof globalThis !== 'undefined' ? globalThis : this);