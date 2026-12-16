// TERR-03 自动化测试：规则网格 / TIN、网格质量、LOD、分块接缝、性能指标、Blender 与 Three.js 转换一致性。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { createRecorder, EXP_DIR } from './test_utils.mjs';
const require = createRequire(import.meta.url);
const M = require('../src/core/terrain_mesh.js');
const P = require('../config/terrain_params.js');
const T = require('../src/core/teaching_data.js');
const G = require('../src/core/elevation_grid.js');
const R = createRecorder('TERR-03 terrain mesh, topology, LOD & tiles');
const clean = G.cleanGrid(T.generateTeachingGrid()).grid;
const CANNOT_MESH = '只能证明数据结构、索引/法线/边界与教学网格算法一致性；不能证明生产级地形引擎性能、真实 DEM 几何精度或工程验算';

const reg1 = M.buildRegularMesh(clean, { step: 1 });
const reg2 = M.buildRegularMesh(clean, { step: 2 });
const reg4 = M.buildRegularMesh(clean, { step: 4 });
const tin1 = M.buildTINMesh(clean, { step: 1 });
const tin2 = M.buildTINMesh(clean, { step: 2 });
const tiles = M.buildTiles(clean, { tilesX: 2, tilesY: 2, step: 1 });
const seam = M.tileSeamReport(tiles);
const sizes = m => ({ v: m.metadata.vertex_count, t: m.metadata.triangle_count });

R.ok('MESH-01', 'TERR-03', '规则网格生成与密度梯度', 'buildRegularMesh step=1/2/4 + validateMesh', '尺寸 1089v/2048t、289v/512t、81v/128t；全部 ok、无越界索引/退化/重复三角形，边界边 128', () => {
  const v1 = M.validateMesh(reg1), v2 = M.validateMesh(reg2), v4 = M.validateMesh(reg4);
  return { ok: v1.ok && v2.ok && v4.ok && sizes(reg1).v === 1089 && sizes(reg1).t === 2048 && sizes(reg2).v === 289 && sizes(reg2).t === 512 && sizes(reg4).v === 81 && sizes(reg4).t === 128 && v1.stats.boundary_edges === 128 && v1.stats.index_out_of_range === 0 && v1.stats.degenerate_triangles === 0 && v1.stats.duplicate_triangles === 0, detail: { step1: { ...sizes(reg1), boundary_edges: v1.stats.boundary_edges, area_m2: v1.stats.area_m2 }, step2: sizes(reg2), step4: sizes(reg4), normal_invalid: v1.stats.normal_invalid, non_manifold_edges: v1.stats.non_manifold_edges } };
}, CANNOT_MESH);
R.ok('MESH-02', 'TERR-03', 'Delaunay TIN（Bowyer-Watson）生成与有效性', 'buildTINMesh step=1/2 + validateMesh；与规则网格同点集比较', 'TIN step1=1089v/2048t、step2=289v/512t；全部 ok；无重复/退化/越界；与规则网格顶点数、面数一致', () => {
  const v1 = M.validateMesh(tin1), v2 = M.validateMesh(tin2);
  const sameCounts = sizes(tin1).v === sizes(reg1).v && sizes(tin1).t === sizes(reg1).t && sizes(tin2).v === sizes(reg2).v && sizes(tin2).t === sizes(reg2).t;
  return { ok: v1.ok && v2.ok && sameCounts && v1.stats.duplicate_triangles === 0 && v1.stats.degenerate_triangles === 0 && v1.stats.boundary_edges === 128, detail: { tin1: { ...sizes(tin1), boundary_edges: v1.stats.boundary_edges, area_m2: v1.stats.area_m2, build_ms: tin1.metadata.build_ms }, tin2: sizes(tin2), regular_counts_match: sameCounts } };
}, '只验证 2D Delaunay 三角剖分拓扑；不能证明约束 Delaunay（断裂线/河道约束）或大规模点集的最坏性能');
R.ok('MESH-03', 'TERR-03', '顶点与面索引合法性（负例：越界索引 / NaN 顶点）', '篡改 reg1 的 indices[0]=99999、positions[0]=NaN 后 validateMesh', '越界索引报 index_out_of_range；NaN 报 position_non_finite 且 ok=false', () => {
  const a = JSON.parse(JSON.stringify(reg1)); a.indices[0] = 99999; const va = M.validateMesh(a);
  const b = JSON.parse(JSON.stringify(reg1)); b.positions[0] = NaN; const vb = M.validateMesh(b);
  const c = JSON.parse(JSON.stringify(reg1)); c.indices.splice(3, 0, c.indices[0], c.indices[0]); const vc = M.validateMesh({ ...reg1, indices: reg1.indices.slice(0, 3).concat(reg1.indices.slice(0, 3)) });
  return { ok: va.ok === false && va.errors.some(e => e.startsWith('index_out_of_range')) && vb.ok === false && vb.errors.includes('position_non_finite'), detail: { out_of_range_errors: va.errors, nan_errors: vb.errors, duplicate_tri_errors: vc.errors } };
}, CANNOT_MESH);
R.ok('MESH-04', 'TERR-03', '法线有效性（单位长度、向上、有限）', 'validateMesh normal_invalid + 逐顶点计算长度与 nz 分量', 'normal_invalid=0；所有法线有限、长度 1±1e-3、nz>0', () => {
  let minLen = Infinity, maxLen = -Infinity, minNz = Infinity; let finite = true;
  for (let k = 0; k < reg1.normals.length; k += 3) { const a = reg1.normals[k], b = reg1.normals[k + 1], c = reg1.normals[k + 2]; if (![a, b, c].every(Number.isFinite)) finite = false; const L = Math.hypot(a, b, c); minLen = Math.min(minLen, L); maxLen = Math.max(maxLen, L); minNz = Math.min(minNz, c); }
  const v = M.validateMesh(reg1);
  return { ok: finite && minLen > 0.999 && maxLen < 1.001 && minNz > 0 && v.stats.normal_invalid === 0, detail: { normal_count: reg1.normals.length / 3, min_length: minLen, max_length: maxLen, min_nz: minNz, normal_invalid: v.stats.normal_invalid, normals_source: reg1.metadata.normals } };
}, '仅验证几何法线数学有效性；不证明着色视觉效果/切线空间贴图正确性');
R.ok('MESH-05', 'TERR-03', '地形网格边界连续性（规则网格边界顶点均在域边界）', '检查 1089 个顶点中位于 x=0/960 或 y=0/960 的顶点数', '边界顶点数 = 4×32 = 128，与 validateMesh boundary_edges 一致', () => {
  let boundary = 0; const maxX = reg1.metadata.bounds.max[0], maxY = reg1.metadata.bounds.max[1];
  for (let k = 0; k < reg1.positions.length; k += 3) { const x = reg1.positions[k], y = reg1.positions[k + 1]; if (x === 0 || x === maxX || y === 0 || y === maxY) boundary++; }
  return { ok: boundary === 128, detail: { boundary_vertices: boundary, boundary_edges: M.validateMesh(reg1).stats.boundary_edges } };
}, CANNOT_MESH);
R.ok('MESH-06', 'TERR-03', 'LOD 分级与阈值选择', 'selectLOD(100/400/401/900/901) + buildLODMesh(0/1/2) 与 buildRegularMesh step 比较', '阈值→[0,0,1,1,2]；LOD0/1/2 = 1089/289/81 顶点、2048/512/128 三角形；LOD1=LOD2=step2，LOD3=step4', () => {
  const sel = [100, 400, 401, 900, 901].map(d => M.selectLOD(d));
  const lod0 = M.buildLODMesh(clean, 0), lod1 = M.buildLODMesh(clean, 1), lod2 = M.buildLODMesh(clean, 2);
  const ok = JSON.stringify(sel) === JSON.stringify([0, 0, 1, 1, 2]) && sizes(lod0).v === 1089 && sizes(lod1).v === 289 && sizes(lod2).v === 81 && sizes(lod1).t === 512 && sizes(lod2).t === 128 && JSON.stringify(lod1.positions) === JSON.stringify(reg2.positions) && JSON.stringify(lod2.positions) === JSON.stringify(reg4.positions) && [lod0, lod1, lod2].every(m => M.validateMesh(m).ok);
  return { ok, detail: { select: sel, thresholds_m: P.mesh.lod_levels.map(l => l.max_dist_m), lods: [sizes(lod0), sizes(lod1), sizes(lod2)] } };
}, CANNOT_MESH);
R.ok('MESH-07', 'TERR-03', '2×2 分块组织与接缝一致性（负例：移动顶点破坏接缝）', 'buildTiles(2×2) → tileSeamReport；篡改 T1_0 顶点 x/y 相邻处 z+5 m 后复查', '4 块 × 289v/512t，接缝 4 条，max_position_diff=0、max_normal_component_diff=0；篡改后 seam.ok=false', () => {
  const negTiles = JSON.parse(JSON.stringify(tiles)); const t = negTiles.tiles.find(x => x.tile_id === 'T1_0'); const seamVerts = []; for (let k = 0; k < t.positions.length; k += 3) if (Math.abs(t.positions[k]) < 1e-6) seamVerts.push(k); for (const k of seamVerts) t.positions[k + 2] = Math.round((t.positions[k + 2] + 5) * 100) / 100;
  const bad = M.tileSeamReport(negTiles);
  const coverX = Math.min(...tiles.tiles.map(t => t.metadata.bounds.min[0])) === 0 && Math.max(...tiles.tiles.map(t => t.metadata.bounds.max[0])) === 960 && Math.min(...tiles.tiles.map(t => t.metadata.bounds.min[1])) === 0 && Math.max(...tiles.tiles.map(t => t.metadata.bounds.max[1])) === 960;
  return { ok: tiles.tiles.length === 4 && tiles.tiles.every(t => t.metadata.vertex_count === 289 && t.metadata.triangle_count === 512 && M.validateMesh(t).ok) && seam.ok === true && seam.seam_count === 4 && seam.max_position_diff_m === 0 && seam.max_normal_component_diff === 0 && coverX && bad.ok === false, detail: { tile_count: tiles.tiles.length, tile_cells: tiles.tiles.map(t => [t.tile_id, t.metadata.vertex_count, t.metadata.triangle_count]), seam_summary: { seam_count: seam.seam_count, ok: seam.ok, max_position_diff_m: seam.max_position_diff_m, max_normal_component_diff: seam.max_normal_component_diff }, tampered_seam_ok: bad.ok, tampered_max_diff_m: bad.max_position_diff_m, tampered_vertices: seamVerts.length, full_extent_covered: coverX } };
}, '只验证 2×2 分块与顶点级接缝；不能证明更大规模流式分块/浮点原点偏移/LOD 跨块裂缝消除');
R.ok('MESH-08', 'TERR-03', 'Blender 资产转换与几何检查报告', '读取 validation/blender_geometry_report.json，与 assets/terrain_meshes.json 对比', 'Blender 报告 ok=true、reopen_verified=true、16 个对象全部 ok、顶点/三角形/边界与资产一致；.blend 文件存在且 SHA256 匹配', () => {
  const br = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'validation', 'blender_geometry_report.json'), 'utf8'));
  const assets = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'assets', 'terrain_meshes.json'), 'utf8'));
  const blendPath = path.join(EXP_DIR, br.blend_file); const sha = crypto.createHash('sha256').update(fs.readFileSync(blendPath)).digest('hex');
  const expObjects = 1 + 2 + 4 + 9;
  const regular = br.objects.find(o => o.object.includes('RegularStep1'));
  const lodNames = br.objects.filter(o => o.object.includes('Teaching_LOD')).map(o => o.object);
  const landCount = br.objects.filter(o => o.object.startsWith('TERR02_')).length;
  const tileCount = br.objects.filter(o => o.object.startsWith('TERR03_Tile_')).length;
  const expVertices = 1089 + 289 + 81 + 4 * 289 + 9 * 1089, expTriangles = 2048 + 512 + 128 + 4 * 512 + 9 * 2048;
  return { ok: br.ok === true && br.reopen_verified === true && br.objects.length === expObjects && br.totals.objects_ok === expObjects && br.totals.vertices === expVertices && br.totals.triangles === expTriangles && sha === br.blend_sha256 && regular && regular.asset_vertices === 1089 && regular.asset_triangles === 2048 && regular.bounds_match_asset_metadata === true && lodNames.length === 2 && landCount === 9 && tileCount === 4 && br.winding_negative_total === 3 && br.units.system === 'METRIC', detail: { blender_version: br.blender_version, blend_bytes: br.blend_bytes, blend_sha256: sha, objects: br.totals.objects, vertices: br.totals.vertices, triangles: br.totals.triangles, reopen_verified: br.reopen_verified, object_groups: { regular: !!regular, lod: lodNames, tiles: tileCount, landforms: landCount }, normal_winding_negative_total: br.winding_negative_total, normal_winding_limitation: br.normal_winding_limitation } };
}, 'Blender 后台验证只证明资产可打开/网格计数与边界一致；不证明材质节点、UV 展开、动画或渲染效果');
R.ok('MESH-09', 'TERR-03', 'Three.js 运行验证与 Blender/资产一致性', '读取 validation/browser_qa_report.json 与 assets/terrain_meshes.json 对比', '浏览器 QA ok=true；Three.js 规则网格/TIN/LOD 顶点三角形数与资产一致；分块 4 块接缝 ok；9 地貌逐一渲染 1089v/2048t', () => {
  const bq = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'validation', 'browser_qa_report.json'), 'utf8'));
  const byId = Object.fromEntries(bq.checks.map(c => [c.id, c]));
  const web07 = byId['WEB-07'].actual, web08 = byId['WEB-08'].actual, web06 = byId['WEB-06'].actual;
  const lodVerts = web08.map(x => x.vertices), lodTris = web08.map(x => x.triangles);
  const landOk = web06.length === 9 && web06.every(x => x.vertices === 1089 && x.triangles === 2048);
  return { ok: bq.ok === true && byId['WEB-07'].pass && byId['WEB-08'].pass && byId['WEB-06'].pass && web07.regular.vertices === 1089 && web07.regular.triangles === 2048 && web07.tin.vertices === 1089 && web07.tiles.tile_count === 4 && web07.tiles.seam_ok === true && web07.tiles.seam_max_pos === 0 && JSON.stringify(lodVerts) === JSON.stringify([1089, 289, 81]) && JSON.stringify(lodTris) === JSON.stringify([2048, 512, 128]) && landOk, detail: { browser_qa_ok: bq.ok, three_revision: 'three.min.js (Stage 17 asset reused)', regular: web07.regular, tin: web07.tin, tiles: { tile_count: web07.tiles.tile_count, seam_ok: web07.tiles.seam_ok, max_pos: web07.tiles.seam_max_pos }, lod: web08.map(x => ({ level: x.level, v: x.vertices, t: x.triangles })), landform_count: web06.length } };
}, 'Three.js 一致性仅基于单机 headless SwiftShader QA；不证明跨浏览器/GPU 兼容');
R.ok('PERF-01', 'TERR-03', '性能与网格规模指标记录', '读取 validation/mesh_metrics.json：timings、mesh_validation、assets 摘要', 'metrics schema 正确；regular/tin/lod/tiles/9 地貌均有构建耗时（ms）；assets.sha256 与当前 terrain_meshes.json 一致', () => {
  const mm = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'validation', 'mesh_metrics.json'), 'utf8'));
  const assetBuf = fs.readFileSync(path.join(EXP_DIR, 'assets', 'terrain_meshes.json')); const sha = crypto.createHash('sha256').update(assetBuf).digest('hex');
  const t = mm.timings; const keys = Object.keys(t); const allNum = keys.every(k => typeof t[k] === 'number' && t[k] >= 0);
  const landKeys = keys.filter(k => k.startsWith('landform_') && k.endsWith('_mesh_ms'));
  return { ok: mm.schema === 'terrain-stage26-metrics-v1' && keys.length >= 15 && allNum && landKeys.length === 9 && mm.assets.sha256 === sha && mm.assets.bytes === assetBuf.length && mm.teaching && mm.landforms.length === 9 && mm.landforms.every(l => l.mesh_ok === true), detail: { timings_ms: t, asset_bytes: assetBuf.length, asset_sha256: sha, landform_meshes: mm.landforms.map(l => ({ id: l.id, v: l.vertices, t: l.triangles, build_ms: l.build_ms })), tin_vs_regular: mm.tin_vs_regular } };
}, '单机 Node 计时只作同环境回归基线，不代表生产/移动端或真实大数据的绝对性能');
R.ok('ASSET-04', 'TERR-03', 'assets/terrain_meshes.json 结构完整性与资产可读性', '解析资产 JSON，检查 teaching 的 lod/regular/tin/tileset、9 landforms mesh、schema/meta', '资产 schema 正确、9 LOD/regular/tin/tiles 与 landform 网格均存在且 validateMesh 通过、meta 标注 GEOMETRY_VALIDATED 与 teaching_assumption=true', () => {
  const a = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'assets', 'terrain_meshes.json'), 'utf8'));
  const t = a.teaching; const lodsOk = t.lod.every(l => M.validateMesh(l.mesh).ok); const landOk = a.landforms.every(l => M.validateMesh(l.mesh).ok && l.grid && l.grid.landform_id === l.id);
  return { ok: a.meta.stage === 26 && a.meta.truthfulness_level === 'GEOMETRY_VALIDATED' && a.meta.teaching_assumption === true && M.validateMesh(t.regular_step1).ok && M.validateMesh(t.tin_step1).ok && lodsOk && t.tileset.tiles.length === 4 && t.tileset.tiles.every(x => M.validateMesh(x).ok) && landOk && t.seam_report.ok === true, detail: { asset_bytes: fs.statSync(path.join(EXP_DIR, 'assets', 'terrain_meshes.json')).size, teaching_lods: t.lod.map(l => [l.level, l.step, l.mesh.metadata.vertex_count, l.mesh.metadata.triangle_count]), tin_kind: t.tin_step1.kind, tile_count: t.tileset.tiles.length, landform_assets: a.landforms.length } };
}, CANNOT_MESH);
const summary = R.write('terrain03_tests.json', { course: 'TERR-03', grids: { regular: [sizes(reg1), sizes(reg2), sizes(reg4)], tin: [sizes(tin1), sizes(tin2)], tiles: tiles.tiles.length, seam_ok: seam.ok } });
process.exit(summary.ok ? 0 : 1);