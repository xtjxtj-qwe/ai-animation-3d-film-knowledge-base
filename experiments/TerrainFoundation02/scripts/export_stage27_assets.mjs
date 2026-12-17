// 导出 Stage 27（TERR-04～06 + TASK-A DEM + TASK-B 网格进阶 + TASK-C 跨模块）资产与机器可读指标。
// 供 Blender 构建、文档证据与一致性测试使用。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const P27 = require('../config/terrain_params.js');
const P26 = require('../../TerrainFoundation01/config/terrain_params.js');
const T26Mesh = require('../../TerrainFoundation01/src/core/terrain_mesh.js');
const T26Land = require('../../TerrainFoundation01/src/core/landforms.js');
const CC = require('../src/core/canyon_cliff.js');
const WS = require('../src/core/water_system.js');
const SM = require('../src/core/surface_material.js');
const DEM = require('../src/core/dem_adapter.js');
const ADV = require('../src/core/mesh_advanced.js');
const CROSS = require('../src/generic/terrain27_cross_modules.js');

const assets = { schema: 'terrain-stage27-assets-v1', meta: P27.meta, config_version: P27.version, generated_at: new Date().toISOString(), terr04: {}, terr05: {}, terr06: {}, task_a_dem: {}, task_b_advanced: {}, task_c_cross: {}, gaps_note: 'GAP-182~190 状态见 00_Overview/GAPS.md；本阶段不关闭 GAP-186/189 等未满足关闭条件的项' };
const metrics = { generated_at: new Date().toISOString(), schema: 'terrain-stage27-metrics-v1', node_version: process.version, units: 'SI m', branch: P27.meta.branch, baseline_commit: P27.meta.baseline_commit, truthfulness_level: P27.meta.truthfulness_level, timings: {}, courses: {}, advanced: {}, cross_module: {}, dem: {} };
function timed(label, fn) { const t0 = performance.now(); const r = fn(); const ms = performance.now() - t0; metrics.timings[label] = Math.round(ms * 1000) / 1000; return r; }
function meshSummary(mesh, validation) {
  return { vertices: mesh.positions.length / 3, triangles: mesh.indices.length / 3, build_ms: (mesh.metadata && mesh.metadata.build_ms) || null, validation: validation ? { ok: validation.ok, errors: validation.errors || [], stats: validation.stats || null } : null, bounds: mesh.metadata ? mesh.metadata.bounds : null, normals_kind: mesh.metadata && mesh.metadata.normals ? mesh.metadata.normals : null };
}

// ---------- TERR-04 ----------
for (const id of ['v_canyon', 'u_canyon', 'box_canyon']) {
  const grid = CC.generateCanyon(id);
  const mesh = timed('terr04_' + id + '_mesh_ms', () => T26Mesh.buildRegularMesh(grid, { step: 1 }));
  const val = CC.validateCanyon(grid);
  const mv = T26Mesh.validateMesh(mesh);
  assets.terr04[id] = { grid, mesh, validation: val, mesh_validation: mv };
  metrics.courses.terr04 = metrics.courses.terr04 || {};
  metrics.courses.terr04[id] = Object.assign({ kind: 'canyon', mesh: meshSummary(mesh, mv), feature_validation_ok: val.ok, canyon_meta: grid.canyon_meta }, { max_slope_deg: val.metrics ? val.metrics.max_slope_deg : null, metrics: val.metrics || null });
}
for (const id of ['vertical_cliff', 'steep_slope', 'talus_apron']) {
  const grid = CC.generateCliff(id);
  const mesh = timed('terr04_' + id + '_mesh_ms', () => T26Mesh.buildRegularMesh(grid, { step: 1 }));
  const val = CC.validateCliff(grid);
  const mv = T26Mesh.validateMesh(mesh);
  const diag = CC.steepSlopeDiagnostics(grid, mesh);
  assets.terr04[id] = { grid, mesh, validation: val, mesh_validation: mv, steep_slope_diagnostics: diag };
  metrics.courses.terr04[id] = Object.assign({ kind: 'cliff', mesh: meshSummary(mesh, mv), feature_validation_ok: val.ok, cliff_meta: grid.cliff_meta, steep_slope_diagnostics: diag }, { metrics: val.metrics || null });
}

// ---------- TERR-05 ----------
const waterScenes = {};
for (const [id, fn, vfn, matKey] of [['river', WS.generateRiverScene, WS.validateRiverScene, 'river'], ['lake', WS.generateLakeScene, WS.validateLakeScene, 'lake'], ['coast', WS.generateCoastScene, WS.validateCoastScene, 'coast']]) {
  const sceneObj = fn();
  const terrainMesh = timed('terr05_' + id + '_terrain_ms', () => T26Mesh.buildRegularMesh(sceneObj.grid, { step: 1 }));
  const tm = T26Mesh.validateMesh(terrainMesh);
  const val = vfn(sceneObj);
  const mat = WS.waterMaterialPreset(matKey);
  const matCheck = WS.validateWaterMaterial(mat);
  assets.terr05[id] = { grid: sceneObj.grid, terrain_mesh: terrainMesh, terrain_mesh_validation: tm, water_mesh: sceneObj.water_mesh, validation: val, water_material: mat, water_material_validation: matCheck, centerline: sceneObj.centerline || null, lake: sceneObj.lake || null, coast: sceneObj.coast || null, water_level_m: sceneObj.water_level_m };
  waterScenes[id] = sceneObj;
  metrics.courses.terr05 = metrics.courses.terr05 || {};
  metrics.courses.terr05[id] = { validation_ok: val.ok, errors: val.errors || [], terrain_mesh: meshSummary(terrainMesh, tm), water_mesh: { vertices: sceneObj.water_mesh.positions.length / 3, triangles: sceneObj.water_mesh.indices.length / 3, kind: sceneObj.water_mesh.kind }, water_material: { preset_key: matKey, base_color: mat.base_color, roughness: mat.roughness, opacity: mat.opacity, transmission: mat.transmission, ior: mat.ior, validation_ok: matCheck.ok }, stats: val.stats || val.metrics || null };
}

// ---------- TERR-06 ----------
{
  const grid = CC.generateCliff('talus_apron');
  const mesh = timed('terr06_talus_material_mesh_ms', () => T26Mesh.buildRegularMesh(grid, { step: 1 }));
  const mv = T26Mesh.validateMesh(mesh);
  const combined = SM.materialBlendReport(grid, 'combined');
  const elevation = SM.materialBlendReport(grid, 'elevation');
  const slope = SM.materialBlendReport(grid, 'slope');
  const aspect = SM.materialBlendReport(grid, 'aspect');
  const heightSlope = SM.materialBlendReport(grid, 'height_slope');
  const seam = SM.seamConsistencyCheck('combined');
  const tri = SM.triplanarSample([grid.cell_size_m * 6, grid.cell_size_m * 3, 120], [0.2, 0.1, 0.97], 12);
  const triCheck = SM.triplanarContinuityCheck(12);
  const rock = SM.rockStructureSummary(grid);
  const lib = SM.validateMaterialLibrary();
  const pbr = Object.fromEntries(['rock', 'soil', 'grass', 'sand', 'gravel'].map(n => [n, SM.pbrParameters(n)]));
  assets.terr06 = { grid, mesh, mesh_validation: mv, materials: P27.material.materials, blend_rules: P27.material.blend_rules || P27.material.blending || null, reports: { combined, elevation, slope, aspect, height_slope: heightSlope }, seam_consistency: seam, triplanar_sample: tri, triplanar_continuity: triCheck, rock_structure: rock, material_library_validation: lib, pbr_parameters: pbr };
  metrics.courses.terr06 = { validation_ok: lib.ok && combined.ok && elevation.ok && slope.ok && aspect.ok && heightSlope.ok && seam.ok, mesh: meshSummary(mesh, mv), material_library_ok: lib.ok, checks: { combined: { ok: combined.ok, neighbor_transition_ok: combined.neighbor_transition_ok, counts: combined.counts, max_neighbor_weight_delta: combined.max_neighbor_weight_delta, weight_sum_max_error: combined.weight_sum_max_error }, elevation: { ok: elevation.ok, counts: elevation.counts }, slope: { ok: slope.ok, neighbor_transition_ok: slope.neighbor_transition_ok, counts: slope.counts, max_neighbor_weight_delta: slope.max_neighbor_weight_delta }, aspect: { ok: aspect.ok, counts: aspect.counts }, height_slope: { ok: heightSlope.ok, neighbor_transition_ok: heightSlope.neighbor_transition_ok, counts: heightSlope.counts, max_neighbor_weight_delta: heightSlope.max_neighbor_weight_delta } }, seam: { ok: seam.ok, summary: seam.summary || null }, triplanar: { sample: tri, continuity_ok: triCheck.ok }, rock_structure: rock.summary || rock, materials: Object.fromEntries(Object.entries(P27.material.materials).map(([k, m]) => [k, { zh: m.zh, base_color: m.base_color, roughness: m.roughness, metalness: m.metalness, normal_strength: m.normal_strength }])) };
}

// ---------- TASK-A DEM ----------
{
  const dataset = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'data', 'real_dem_mount_rainier.json'), 'utf8'));
  const val = timed('taskA_dem_validate_ms', () => DEM.validateDemDataset(dataset));
  const built = timed('taskA_dem_mesh_ms', () => DEM.buildDemMesh(dataset));
  const syntheticCmp = timed('taskA_dem_compare_ms', () => DEM.compareWithSynthetic(built.grid, waterScenes.river.grid));
  const prov = DEM.provenanceReport(dataset, built.grid, built.mesh_validation);
  assets.task_a_dem = { dataset_summary: { id: dataset.id, name: dataset.name, data_kind: dataset.data_kind, source: dataset.source, region: dataset.region, retrieved_at: dataset.retrieved_at, checksum_algorithm: dataset.checksum_algorithm, checksum_scope: dataset.checksum_scope, checksum: dataset.checksum, validation_scope: dataset.validation_scope, row_order: dataset.row_order, elevation_unit: dataset.elevation_unit, retrieval_note: dataset.retrieval && dataset.retrieval.note }, validation: val, grid: built.grid, mesh: built.mesh, mesh_validation: built.mesh_validation, stats: built.stats, compare_with_synthetic: syntheticCmp, provenance: prov, geometry_report: built.geometry_report, spacing_policy: { mode: built.grid.spacing_mode, dx_m: built.grid.dx_m, dy_m: built.grid.dy_m, extent_x_m: built.grid.extent_x_m, extent_y_m: built.grid.extent_y_m, cell_size_m: null, note: 'DEM-XY-01：X/Y 分别使用实际局部米制格距；不提供统一平均 cell_size_m' } };
  metrics.dem = {
    validation_ok: val.ok, errors: val.errors || [], stats: built.stats,
    grid: { width: built.grid.width, height: built.grid.height, dx_m: built.grid.dx_m, dy_m: built.grid.dy_m, extent_x_m: built.grid.extent_x_m, extent_y_m: built.grid.extent_y_m, aspect_ratio_y_over_x: built.grid.georef.aspect_ratio_y_over_x, spacing_ratio_x_over_y: built.geometry_report.grid.spacing_ratio_x_over_y, cell_size_m: null, non_uniform_grid: true, spacing_mode: built.grid.spacing_mode, crs: built.grid.georef.crs, grid_mapping: built.grid.georef.grid_mapping, validity_scope: built.grid.georef.validity_scope },
    mesh: Object.assign(meshSummary(built.mesh, built.mesh_validation), { mesh_mode: built.mesh.metadata.grid_mesh_mode, dx_m: built.mesh.metadata.dx_m, dy_m: built.mesh.metadata.dy_m, extent_x_m: built.mesh.metadata.extent_x_m, extent_y_m: built.mesh.metadata.extent_y_m, aspect_ratio_x_over_y: built.mesh.metadata.aspect_ratio_x_over_y, aspect_ratio_y_over_x: built.mesh.metadata.aspect_ratio_y_over_x }),
    geometry_report_ok: built.geometry_report.ok, geometry_report: built.geometry_report,
    source: { provider: dataset.source.provider, underlying_dem: dataset.source.underlying_dem, official_dataset_url: dataset.source.official_dataset_url, license: dataset.source.license, resolution_arcsec: dataset.source.resolution_arcsec, approx_resolution_m: dataset.source.approx_resolution_m, crs: dataset.source.crs, vertical_datum: dataset.source.vertical_datum, product_type: dataset.source.product_type },
    region: dataset.region, retrieved_at: dataset.retrieved_at, checksum_prefix: dataset.checksum.slice(0, 16), validation_scope: dataset.validation_scope, compare_with_synthetic: syntheticCmp
  };
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'dem_nonuniform_geometry_report.json'), JSON.stringify(built.geometry_report, null, 2) + '\n');
}

// ---------- TASK-B ADVANCED ----------
{
  const karstGrid = T26Land.generateLandform(P26.landforms.find(d => d.id === 'karst_peak_forest'));
  const improved = timed('taskB_improved_normal_ms', () => ADV.buildImprovedNormalMesh(karstGrid, { step: 1 }));
  const improvedReport = ADV.normalContinuityReport(improved);
  const baseKarstMesh = T26Mesh.buildRegularMesh(karstGrid, { step: 1 });
  const baseKarstReport = ADV.normalContinuityReport(baseKarstMesh);
  const boxGrid = CC.generateCanyon('box_canyon');
  const ext = (boxGrid.width - 1) * boxGrid.cell_size_m;
  const yLine = ((boxGrid.height - 1) * boxGrid.cell_size_m) * 0.45;
  const breakline = timed('taskB_breakline_tin_ms', () => ADV.buildBreaklineTIN(boxGrid, [[[0, yLine], [ext, yLine]]], { sampleStep: 1, max_flip_iterations: 200 }));
  const talusGrid = CC.generateCliff('talus_apron');
  const subdivided = timed('taskB_subdivide_steep_ms', () => ADV.subdivideSteepMesh(talusGrid, { max_level: 1 }));
  const tj = ADV.tjunctionReport(subdivided);
  const cliffGrid = CC.generateCliff('vertical_cliff');
  const wall = timed('taskB_extract_cliff_wall_ms', () => ADV.extractCliffWall(cliffGrid));
  const conn = ADV.cliffConnectionReport(cliffGrid, wall);
  const vals = { improved: ADV.validateGeneralMesh(improved), breakline: ADV.validateGeneralMesh(breakline), subdivided: ADV.validateGeneralMesh(subdivided), cliff_wall: ADV.validateGeneralMesh(wall.mesh) };
  assets.task_b_advanced = { improved_normal: { source_landform: 'karst_peak_forest', mesh: improved, report: improvedReport }, baseline_karst_report: baseKarstReport, breakline_tin: { source: 'box_canyon', breaklines: [[[0, yLine], [ext, yLine]]], mesh: breakline, report: breakline.breakline_report }, subdivide_steep: { source: 'talus_apron', mesh: subdivided, tjunction_report: tj }, cliff_wall: { source: 'vertical_cliff', wall_mesh: wall.mesh, segments: wall.segments, connection_report: conn }, validations: vals };
  metrics.advanced = { improved_normal: { triangles: improved.indices.length / 3, vertices: improved.positions.length / 3, baseline_mismatch: baseKarstReport.mismatch_triangles_dot_le_zero, improved_mismatch: improvedReport.mismatch_triangles_dot_le_zero, baseline_min_dot: baseKarstReport.min_dot, improved_min_dot: improvedReport.min_dot, validation_ok: vals.improved.ok }, breakline_tin: { vertices: breakline.positions.length / 3, triangles: breakline.indices.length / 3, report: breakline.breakline_report, validation_ok: vals.breakline.ok }, subdivide_steep: { baseline_triangles: T26Mesh.buildRegularMesh(talusGrid, { step: 1 }).indices.length / 3, triangles: subdivided.indices.length / 3, vertices: subdivided.positions.length / 3, tjunction_report: tj, validation_ok: vals.subdivided.ok, metadata: subdivided.metadata }, cliff_wall: { wall_triangles: wall.mesh.indices.length / 3, wall_vertices: wall.mesh.positions.length / 3, connection_report: conn, validation_ok: vals.cliff_wall.ok } };
}

// ---------- TASK-C CROSS MODULE ----------
{
  const scene = timed('taskC_cross_module_ms', () => CROSS.composeCrossModuleScene(waterScenes.river.grid));
  const summary = CROSS.crossModuleRegressionSummary(scene);
  assets.task_c_cross = { summary, finalize: scene.finalize, modules: scene.modules, component_counts: scene.component_counts, validations: scene.validations, road_terrain_contact: scene.road_terrain_contact, river_terrain_relation: scene.river_terrain_relation, profile_patches: scene.profile_terrain.profile.length, relations: scene.composer.relations };
  metrics.cross_module = { regression_summary: summary, finalize_ok: scene.finalize.ok, module_count: scene.finalize.summary.modules, component_counts: scene.component_counts, validations: scene.validations, road_terrain_contact: { ok: scene.road_terrain_contact.ok, max_vertical_gap_m: scene.road_terrain_contact.max_vertical_gap_m, tolerance_m: scene.road_terrain_contact.tolerance_m }, river_terrain_relation: scene.river_terrain_relation, relations: scene.composer.relations, profile_patches: scene.profile_terrain.profile.length };
}

// 性能汇总与资产写出
metrics.summary = { terr04_features: 6, terr05_features: 3, terr06_modes: 5, advanced_experiments: 4, dem_points: 289, cross_module_modules: metrics.cross_module.module_count || 0 };
metrics.assets = {};
for (const [key, file] of [['stage27_assets', 'assets/stage27_assets.json'], ['stage27_metrics', 'validation/stage27_mesh_metrics.json'], ['terrain03_perf_sync', 'validation/terr03_perf_sync.json']]) {
  fs.mkdirSync(path.join(EXP_DIR, path.dirname(file)), { recursive: true });
  const p = path.join(EXP_DIR, file);
  if (key === 'terrain03_perf_sync') {
    // DOC-11：从 Stage 26 唯一数据源 mesh_metrics.json 读取性能数字，供 TERR-03 第 7 节文档一致性测试比较
    const src = path.join(EXP_DIR, '..', 'TerrainFoundation01', 'validation', 'mesh_metrics.json');
    const st26 = JSON.parse(fs.readFileSync(src, 'utf8'));
    const sync = { generated_at: new Date().toISOString(), source_path: 'experiments/TerrainFoundation01/validation/mesh_metrics.json', source_schema: st26.schema, timings_ms: st26.timings, lod: st26.lod, tin_vs_regular: st26.tin_vs_regular, tiles: { tile_count: st26.tiles.tile_count, total_vertices: st26.tiles.total_vertices, total_triangles: st26.tiles.total_triangles, build_ms: st26.tiles.build_ms }, landforms: (st26.landforms || []).map(l => ({ id: l.id, vertices: l.vertices, triangles: l.triangles, build_ms: l.build_ms })), note: 'DOC-11: TERR-03 第7节性能与内存指标一致性校验基线；数值来源于 Stage 26 归档 mesh_metrics.json，未改动测试数据' };
    fs.writeFileSync(p, JSON.stringify(sync, null, 2) + '\n');
  } else if (key === 'stage27_assets') {
    fs.writeFileSync(p, JSON.stringify(assets));
  } else {
    fs.writeFileSync(p, JSON.stringify(metrics, null, 2) + '\n');
  }
}
const assetsPath = path.join(EXP_DIR, 'assets', 'stage27_assets.json');
const assetsSha = crypto.createHash('sha256').update(fs.readFileSync(assetsPath)).digest('hex');
metrics.assets.stage27_assets = { path: 'assets/stage27_assets.json', bytes: fs.statSync(assetsPath).size, sha256: assetsSha };
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage27_mesh_metrics.json'), JSON.stringify(metrics, null, 2) + '\n');
console.log('stage27_assets.json:', (fs.statSync(assetsPath).size / 1024).toFixed(1) + ' KB', 'sha256', assetsSha.slice(0, 16));
console.log('TERR04', Object.keys(metrics.courses.terr04).length, 'TERR05', Object.keys(metrics.courses.terr05).length, 'DEM', metrics.dem.stats.min_m + '-' + metrics.dem.stats.max_m, 'cross modules', metrics.cross_module.module_count, 'finalize', metrics.cross_module.finalize_ok);