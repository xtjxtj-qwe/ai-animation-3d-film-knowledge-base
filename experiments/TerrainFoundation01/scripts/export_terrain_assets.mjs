// 导出 TERR-01/02/03 网格资产与性能指标（供 Blender 构建、文档证据与测试使用）。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const P = require('../config/terrain_params.js');
const T = require('../src/core/teaching_data.js');
const G = require('../src/core/elevation_grid.js');
const A = require('../src/core/terrain_analysis.js');
const M = require('../src/core/terrain_mesh.js');
const L = require('../src/core/landforms.js');
const { applyVerticalExaggeration, resampleGrid } = G;

const raw = T.generateTeachingGrid();
const clean = G.cleanGrid(raw).grid;
const stats = G.stats(clean);
const metrics = { generated_at: new Date().toISOString(), schema: 'terrain-stage26-metrics-v1', node_version: process.version, units: 'SI m', timings: {}, teaching: {}, lod: [], tiles: {}, landforms: [] };

function timed(label, fn) { const t0 = performance.now(); const r = fn(); const ms = performance.now() - t0; metrics.timings[label] = Math.round(ms * 1000) / 1000; return r; }

// 垂直夸张与分辨率对比（TERR-01 实践 C/D）
const exag = P.teaching.vertical_exaggeration_options.map(s => { const g2 = applyVerticalExaggeration(clean, s); const st = G.stats(g2); return { scale: s, min_m: st.min_m, max_m: st.max_m, relief_m: st.relief_m, note: 'display_only' }; });
const resolutions = P.teaching.resolution_levels.map(r => { const g2 = resampleGrid(clean, r.factor); const st = G.stats(g2); const sa = A.slopeAspectGrid(g2); const rg = A.roughnessGrid(g2); return { id: r.id, factor: r.factor, width: g2.width, height: g2.height, cell_size_m: g2.cell_size_m, min_m: st.min_m, max_m: st.max_m, relief_m: st.relief_m, mean_slope_deg: sa.stats.mean_slope_deg, roughness_mean_m: rg.mean_range_m }; });
const sa = A.slopeAspectGrid(clean);
const con = A.contourSegments(clean, P.teaching.contour_interval_m);
const rough = A.roughnessGrid(clean);
metrics.teaching = { raw_stats: G.stats(raw), cleaning: G.cleanGrid(raw).summary, clean_stats: stats, terrain_analysis: sa.stats, roughness_mean_m: rough.mean_range_m, contour_summary: con.summary, vertical_exaggeration: exag, resolutions, georef: clean.georef, provenance: clean.source };

// TERR-03 网格：规则 / TIN / LOD / 分块
const reg0 = timed('regular_step1_ms', () => M.buildRegularMesh(clean, { step: 1 }));
const reg1 = timed('regular_step2_ms', () => M.buildRegularMesh(clean, { step: 2 }));
const reg2 = timed('regular_step4_ms', () => M.buildRegularMesh(clean, { step: 4 }));
const tin = timed('tin_step1_ms', () => M.buildTINMesh(clean, { sampleStep: 1 }));
const tin2 = timed('tin_step2_ms', () => M.buildTINMesh(clean, { sampleStep: 2 }));
const lods = [0, 1, 2].map(level => timed('lod' + level + '_ms', () => M.buildLODMesh(clean, level)));
const tileset = timed('tiles_2x2_ms', () => M.buildTiles(clean, { tilesX: 2, tilesY: 2, step: 1 }));
const seam = M.tileSeamReport(tileset);
const meshSummaries = { regular_step1: M.validateMesh(reg0), regular_step2: M.validateMesh(reg1), regular_step4: M.validateMesh(reg2), tin_step1: M.validateMesh(tin), tin_step2: M.validateMesh(tin2) };
for (const [k, v] of Object.entries(meshSummaries)) metrics.timings[k + '_ms'] = metrics.timings[k.replace('regular_step', 'regular_step') + '_ms'] || null;
metrics.lod = lods.map(m => ({ level: m.metadata.lod_level, step: m.metadata.step, vertices: m.metadata.vertex_count, triangles: m.metadata.triangle_count, build_ms: m.metadata.build_ms, validation_ok: M.validateMesh(m).ok, estimated_memory_bytes: M.validateMesh(m).stats.estimated_memory_bytes }));
metrics.tiles = { tiles_x: tileset.tiles_x, tiles_y: tileset.tiles_y, tile_count: tileset.tiles.length, tile_vertices: tileset.tiles.map(t => t.metadata.vertex_count), tile_triangles: tileset.tiles.map(t => t.metadata.triangle_count), total_vertices: tileset.tiles.reduce((s, t) => s + t.metadata.vertex_count, 0), total_triangles: tileset.tiles.reduce((s, t) => s + t.metadata.triangle_count, 0), seam_report: seam, build_ms: tileset.build_ms };
metrics.mesh_validation = Object.fromEntries(Object.entries(meshSummaries).map(([k, v]) => [k, { ok: v.ok, errors: v.errors, stats: v.stats }]));
metrics.tin_vs_regular = { regular_step1: { vertices: reg0.metadata.vertex_count, triangles: reg0.metadata.triangle_count }, tin_step1: { vertices: tin.metadata.vertex_count, triangles: tin.metadata.triangle_count }, note: '同一组 1089 高程点；规则网格与 Delaunay TIN 三角剖分不同（对角线方向/退化处理），拓扑统计应一致' };

// TERR-02 地貌模型
const landforms = L.generateAll();
const landformOut = [];
for (const { def, grid } of landforms) {
  const v = L.validateLandform(grid);
  const mesh = timed('landform_' + def.id + '_mesh_ms', () => M.buildRegularMesh(grid, { step: 1 }));
  const mv = M.validateMesh(mesh);
  const row = Math.floor(grid.height / 2);
  landformOut.push({
    id: def.id, zh: def.zh, en: def.en, color: def.color, mechanism: def.mechanism, section: def.section, params: def.params,
    metrics: v.metrics, feature_validation: { ok: v.ok, label: v.feature_label, rule: v.feature_rule, pass: v.feature_pass },
    profile_center_row: A.profileRow(grid, row), profile_center_col: A.profileCol(grid, Math.floor(grid.width / 2)),
    mesh, mesh_validation: { ok: mv.ok, errors: mv.errors, stats: mv.stats }, grid
  });
  metrics.landforms.push({ id: def.id, zh: def.zh, vertices: mesh.metadata.vertex_count, triangles: mesh.metadata.triangle_count, mesh_ok: mv.ok, build_ms: mesh.metadata.build_ms, metrics: v.metrics, feature_ok: v.ok });
}
metrics.mesh_performance = { teaching_lod: metrics.lod, tin_build_ms: tin.metadata.build_ms, seed: P.teaching.seed };

const assets = {
  schema: 'terrain-stage26-assets-v1', meta: P.meta, config_version: P.version, generated_at: new Date().toISOString(),
  teaching: { id: clean.id, stats, clean_grid_meta: { width: clean.width, height: clean.height, cell_size_m: clean.cell_size_m, georef: clean.georef }, lod: lods.map(m => ({ level: m.metadata.lod_level, step: m.metadata.step, mesh: m })), regular_step1: reg0, tin_step1: tin, tileset, seam_report: seam, contour_summary: con.summary },
  landforms: landformOut
};
fs.mkdirSync(path.join(EXP_DIR, 'assets'), { recursive: true });
fs.mkdirSync(path.join(EXP_DIR, 'validation'), { recursive: true });
const assetPath = path.join(EXP_DIR, 'assets', 'terrain_meshes.json');
fs.writeFileSync(assetPath, JSON.stringify(assets));
const sha = crypto.createHash('sha256').update(fs.readFileSync(assetPath)).digest('hex');
metrics.assets = { path: 'assets/terrain_meshes.json', bytes: fs.statSync(assetPath).size, sha256: sha };
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'mesh_metrics.json'), JSON.stringify(metrics, null, 2) + '\n');
fs.writeFileSync(path.join(EXP_DIR, 'data', 'landforms_metrics.json'), JSON.stringify(landformOut.map(l => ({ id: l.id, zh: l.zh, metrics: l.metrics, feature_validation: l.feature_validation })), null, 2) + '\n');
console.log('terrain_meshes.json:', (fs.statSync(assetPath).size / 1024).toFixed(1) + ' KB', 'sha256', sha.slice(0, 16));
console.log('LOD', metrics.lod.map(l => `L${l.level}:${l.vertices}v/${l.triangles}t`).join(' '), 'TIN', tin.metadata.vertex_count + 'v/' + tin.metadata.triangle_count + 't', 'seams', seam.seam_count, 'maxdiff', seam.max_position_diff_m);