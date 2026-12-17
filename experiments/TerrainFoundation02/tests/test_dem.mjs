// TASK-A 真实 DEM 数据源适配与验证测试
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createRecorder, EXP_DIR } from './test_utils.mjs';
const require = createRequire(import.meta.url);
const D = require('../src/core/dem_adapter.js');
const T = require('../../TerrainFoundation01/src/core/teaching_data.js');
const G = require('../../TerrainFoundation01/src/core/elevation_grid.js');
const P = require('../config/terrain_params.js');
const R = createRecorder('TERR DEM real data adapter');
const dsText = fs.readFileSync(path.join(EXP_DIR, 'data', 'real_dem_mount_rainier.json'), 'utf8');
const dataset = JSON.parse(dsText);
const ascText = fs.readFileSync(path.join(EXP_DIR, 'data', 'real_dem_mount_rainier.asc'), 'utf8');
let grid, meshResult;
R.ok('DEM-01', 'TERR-DEM', '真实 DEM 数据源元数据完整（官方来源/访问/许可/分辨率/CRS/垂直基准/版本/日期）', '读取 data/real_dem_mount_rainier.json 并 validateDemDataset', 'source 字段齐全；retrieved_at 有效；Gemini 任务要求字段均存在', () => {
  const v = D.validateDemDataset(dataset);
  const s = dataset.source;
  const req = ['provider', 'provider_url', 'underlying_dem', 'official_dataset_url', 'access_method', 'license', 'crs', 'vertical_datum'];
  return { ok: v.ok && req.every(k => !!s[k]) && s.resolution_arcsec === 3 && s.approx_resolution_m === 90 && /EPSG:4326/.test(s.crs) && /EGM2008/.test(s.vertical_datum) && !!dataset.retrieved_at && !!dataset.checksum, detail: { errors: v.errors, source: s, retrieved_at: dataset.retrieved_at, data_kind: dataset.data_kind } };
}, '只证明记录的数据源元数据字段完整；不证明已取得 Copernicus 官方原始瓦片或独立测绘精度');
R.ok('DEM-02', 'TERR-DEM', '真实 DEM 采样校验和与请求记录可复算', '按 checksum_scope 对 elevations 重算 SHA256；检查 retrieval 请求数/URL', 'SHA256 与记录一致；289 点；5 个 Open-Meteo HTTPS 请求 URL', () => {
  const { createHash } = require('node:crypto');
  const h = createHash('sha256').update(JSON.stringify(dataset.elevations)).digest('hex');
  const urls = dataset.retrieval.request_urls;
  return { ok: h === dataset.checksum && dataset.elevations.length === 289 && dataset.retrieval.request_count === urls.length && urls.every(u => u.startsWith('https://api.open-meteo.com/v1/elevation?')), detail: { checksum: dataset.checksum, recomputed: h, points: dataset.elevations.length, requests: urls.length } };
}, '仅证明本地数据文件与摘要一致；不证明远端数据未被服务方更新或采样误差');
R.ok('DEM-03', 'TERR-DEM', 'ESRI ASCII Grid 解析与 JSON 高程一致（且拒绝损坏长度）', 'parseEsriAsciiGrid + 按 south_to_north 重排对比 elevations；构造短行文本', '17×17 网格值逐点一致；长度不匹配抛错', () => {
  const asc = D.parseEsriAsciiGrid(ascText);
  const vals = [];
  for (let j = 0; j < asc.height; j++) for (let i = 0; i < asc.width; i++) vals.push(asc.values_north_to_south[(asc.height - 1 - j) * asc.width + i]);
  const match = vals.length === dataset.elevations.length && vals.every((v, k) => v === dataset.elevations[k]);
  let badThrew = false;
  try { D.parseEsriAsciiGrid('ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\n1 2 3\n'); } catch (e) { badThrew = true; }
  return { ok: match && badThrew && asc.width === 17 && asc.height === 17, detail: { asc_shape: [asc.width, asc.height], match, bad_length_rejected: badThrew } };
}, '只证明 ASCII 解析器行为；不代表 GeoTIFF/COG/DTED 全格式解析能力');
R.ok('DEM-04', 'TERR-DEM', '真实 DEM 转 terrain-grid-v1：局部米制坐标、CRS/基准与统计', 'buildRealDemGrid(dataset) + statsOf', '17×17 栅格、无 nodata、relief>1000m、crs/vertical_datum 保留、real_dem_validation_only=true', () => {
  grid = D.buildRealDemGrid(dataset); const st = D.statsOf(grid);
  return { ok: grid.width === 17 && grid.height === 17 && grid.data.length === 289 && st.nodata_count === 0 && st.relief_m > 1000 && grid.georef.vertical_datum === 'EGM2008' && /EPSG:4326/.test(grid.source.original_crs) && grid.real_dem_validation_only === true && grid.teaching_assumption === false, detail: { stats: st, georef: grid.georef, source: { provider: grid.source.provider, underlying_dem: grid.source.underlying_dem, validation_scope: grid.source.validation_scope }, truthfulness_level: grid.truthfulness_level } };
}, '仅证明采样数据接入后的统计与元数据；真实高程绝对精度、基准转换精度未验证');
R.ok('DEM-05', 'TERR-DEM', 'WGS84 经纬度→局部切平面米制近似转换', 'localMetersFromLatLon 对 0.01° 经/纬偏移计算', '经向约 760m、纬向约 1105m（教学等距矩形近似）且 x/y 有限', () => {
  const dx = D.localMetersFromLatLon(46.84, -121.77, 46.84, -121.78);
  const dy = D.localMetersFromLatLon(46.85, -121.78, 46.84, -121.78);
  return { ok: dx.x_m > 700 && dx.x_m < 820 && Math.abs(dx.y_m) < 1e-6 && dy.y_m > 1050 && dy.y_m < 1160 && Math.abs(dy.x_m) < 1e-6, detail: { lon_0p01: dx, lat_0p01: dy, approx_spacing_m: dataset.region.approx_cell_size_m } };
}, '只证明教学局部近似坐标换算；不证明严格 UTM/地理投影或基准转换精度');
R.ok('DEM-06', 'TERR-DEM', '真实 DEM 三维网格生成与网格质量验证', 'buildDemMesh(dataset) + validateMesh', '289 顶点/512 三角形、mesh_validation ok、bounds.z 与统计 min/max 一致', () => {
  meshResult = D.buildDemMesh(dataset); const m = meshResult.mesh, v = meshResult.mesh_validation;
  const b = m.metadata.bounds;
  return { ok: v.ok && m.metadata.vertex_count === 289 && m.metadata.triangle_count === 512 && Math.abs(b.min[2] - meshResult.stats.min_m) < 0.1 && Math.abs(b.max[2] - meshResult.stats.max_m) < 0.1, detail: { validation: { ok: v.ok, errors: v.errors, stats: v.stats }, bounds: b, stats: meshResult.stats } };
}, '仅证明网格完整可验证；不证明真实地形渲染视觉保真或 DEM 采样精度');
R.ok('DEM-07', 'TERR-DEM', '与 Stage 26 合成教学地形对照', 'compareWithSynthetic(realGrid, Stage26 clean grid)', '真实/合成来源字段可区分、真实 relief 明显更大、分辨率与 stats 对照写入', () => {
  const synthetic = G.cleanGrid(T.generateTeachingGrid()).grid;
  const cmp = D.compareWithSynthetic(grid, synthetic);
  return { ok: cmp.real.data_kind === 'real_dem_sampled_dsm' && cmp.real.source_type !== cmp.synthesis.source_type && cmp.real.stats.relief_m > 1000 && cmp.synthesis.stats.relief_m < 500 && cmp.differences.real_minus_synthetic_relief_m > 500, detail: { real: cmp.real, synthesis: cmp.synthesis, differences: cmp.differences } };
}, '只证明真实采样与合成教学地形在来源/尺度/起伏上可区分；不对比绝对精度或地貌真实性');
R.ok('DEM-08', 'TERR-DEM', '真实 DEM 验证范围与禁止夸大声明', 'provenanceReport(dataset, grid, meshValidation)', 'ok=true；not_proven 明确列出绝对精度/DTM/水文/工程；truthfulness_level 仍为 GEOMETRY_VALIDATED', () => {
  const rep = D.provenanceReport(dataset, grid, meshResult.mesh_validation);
  const txt = JSON.stringify(rep);
  return { ok: rep.ok && rep.truthfulness_level === 'GEOMETRY_VALIDATED' && rep.not_proven.length >= 5 && /not.*survey|not_proven|engineering/i.test(txt) && !/PHYSICS_VALIDATED|ENGINEERING_VALIDATED/.test(rep.truthfulness_level), detail: { ok: rep.ok, source: rep.source.underlying_dem, validation_scope: rep.validation_scope, not_proven: rep.not_proven, truthfulness_level: rep.truthfulness_level, mesh_ok: rep.mesh_ok } };
}, '仅证明报告如实追踪验证边界；不代表已实现真实测绘级 DEM 处理');
R.check('DEM-09', 'TERR-DEM', '非法 DEM 数据集与 nodata 明确拒绝', '删除许可/篡改 checksum/插入 null/ASC 含 NODATA 值', 'validateDemDataset 失败；buildRealDemGrid 抛错；parseAscToDataset 遇 nodata 拒绝', (() => {
  const bad1 = JSON.parse(dsText); delete bad1.source.license;
  const bad2 = JSON.parse(dsText); bad2.elevations = bad2.elevations.slice(); bad2.elevations[0] = null;
  const bad3 = JSON.parse(dsText); bad3.checksum = '0'.repeat(64);
  const v1 = D.validateDemDataset(bad1), v2 = D.validateDemDataset(bad2), v3 = D.validateDemDataset(bad3);
  let threw = false; try { D.buildRealDemGrid(bad2); } catch (e) { threw = true; }
  let nodataThrew = false; try { D.parseAscToDataset('ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\nNODATA_value -9999\n1 -9999\n3 4\n', dataset); } catch (e) { nodataThrew = true; }
  return { bad1: v1.errors, bad2: v2.errors, bad3: v3.errors, buildThrew: threw, nodataRejected: nodataThrew };
})(), (() => { const bad2 = JSON.parse(dsText); bad2.elevations = bad2.elevations.slice(); bad2.elevations[0] = null; let threw = false; try { D.buildRealDemGrid(bad2); } catch (e) { threw = true; } let nodataThrew = false; try { D.parseAscToDataset('ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 1\nNODATA_value -9999\n1 -9999\n3 4\n', dataset); } catch (e) { nodataThrew = true; } const bad1 = JSON.parse(dsText); delete bad1.source.license; return !D.validateDemDataset(bad1).ok && !D.validateDemDataset(bad2).ok && threw && nodataThrew; })(), '只证明本地输入校验；不证明任意未知 DEM 格式和异常策略');
// DEM-XY-01 非等距 X/Y 网格专项检查
const crypto = require('node:crypto');
const fsx = fs; const pathx = path;
const r3 = v => Math.round(v * 1e3) / 1000;
const r6 = v => Math.round(v * 1e6) / 1e6;
const r4 = v => Math.round(v * 1e4) / 1e4;
const centerLat = (dataset.region.lat_min + dataset.region.lat_max) / 2;
const expectedDx = r6(dataset.region.spacing_lon_deg * 111320 * Math.cos(centerLat * Math.PI / 180));
const expectedDy = r6(dataset.region.spacing_lat_deg * 110540);
const expectedExtentX = r6((dataset.region.nx - 1) * expectedDx);
const expectedExtentY = r6((dataset.region.ny - 1) * expectedDy);
let demBuilt = null;
function getBuilt() { if (!demBuilt) demBuilt = D.buildDemMesh(dataset); return demBuilt; }
const sha256File = rel => crypto.createHash('sha256').update(fsx.readFileSync(pathx.join(EXP_DIR, rel))).digest('hex');

R.ok('DEM-10', 'TERR-DEM', 'X 方向间距与预期局部米制 dx 一致（非统一平均值）', '检查 grid.dx_m、mesh 顶点 X 列间距、gridSpacingMeters 与经纬度公式', 'dx=spacing_lon*111320*cos(中心纬度)；17 列每列 x=i*dx，最大误差 <1e-4 m；dx≠(dx+dy)/2', () => {
  const b = getBuilt(); const dx = expectedDx, avg = (expectedDx + expectedDy) / 2;
  const xs = Array.from(new Set(b.mesh.positions.filter((_, k) => k % 3 === 0))).sort((a, c) => a - c);
  const steps = xs.slice(1).map((v, k) => r6(v - xs[k]));
  const maxErr = Math.max(...steps.map(s => Math.abs(s - dx)));
  const lastErr = Math.abs(xs[xs.length - 1] - expectedExtentX);
  const sp = D.gridSpacingMeters(dataset.region);
  const notAvg = Math.max(...steps.map(s => Math.abs(s - avg))) > 40;
  return { ok: b.grid.dx_m === dx && sp.dx_m === dx && xs.length === 17 && maxErr < 1e-4 && lastErr < 1e-3 && notAvg && Math.abs(b.grid.dx_m - avg) > 40, detail: { expected_dx_m: dx, grid_dx_m: b.grid.dx_m, steps_minus_expected_max: maxErr, last_x_m: xs[xs.length - 1], expected_last_x_m: expectedExtentX, average_if_wrong_m: r6(avg), differs_from_average: notAvg } };
}, '仅证明局部等距圆柱近似下的 dx 计算与顶点 X 间距一致；不证明严格投影/GIS 坐标精度');

R.ok('DEM-11', 'TERR-DEM', 'Y 方向间距与预期局部米制 dy 一致（非统一平均值）', '检查 grid.dy_m、mesh 顶点 Y 行间距、gridSpacingMeters 与经纬度公式', 'dy=spacing_lat*110540；17 行每行 y=j*dy，最大误差 <1e-4 m；dy≠平均值', () => {
  const b = getBuilt(); const dy = expectedDy, avg = (expectedDx + expectedDy) / 2;
  const ys = Array.from(new Set(b.mesh.positions.filter((_, k) => k % 3 === 1))).sort((a, c) => a - c);
  const steps = ys.slice(1).map((v, k) => r6(v - ys[k]));
  const maxErr = Math.max(...steps.map(s => Math.abs(s - dy)));
  const lastErr = Math.abs(ys[ys.length - 1] - expectedExtentY);
  const sp = D.gridSpacingMeters(dataset.region);
  const notAvg = Math.max(...steps.map(s => Math.abs(s - avg))) > 40;
  return { ok: b.grid.dy_m === dy && sp.dy_m === dy && ys.length === 17 && maxErr < 1e-4 && lastErr < 1e-3 && notAvg && Math.abs(b.grid.dy_m - avg) > 40, detail: { expected_dy_m: dy, grid_dy_m: b.grid.dy_m, steps_minus_expected_max: maxErr, last_y_m: ys[ys.length - 1], expected_last_y_m: expectedExtentY, average_if_wrong_m: r6(avg), differs_from_average: notAvg } };
}, '仅证明局部等距圆柱近似下的 dy 计算与顶点 Y 间距一致；不证明严格投影/GIS 坐标精度');

R.ok('DEM-12', 'TERR-DEM', 'X/Y 间距不等时不得用统一平均格距；首末行列物理范围与经纬度换算一致', '比对 grid 范围、mesh bounds 与经纬度窗口换算；检查旧平均格距造成的边界误差', 'extent_x=(lon_max-lon_min)*111320*cos(lat_c)=3045.317568 m；extent_y=(lat_max-lat_min)*110540=4421.6 m；不含单一 cell_size_m；平均方案误差 ±688.141 m 被记录', () => {
  const b = getBuilt(); const g = b.geometry_report;
  const spanLon = dataset.region.lon_max - dataset.region.lon_min, spanLat = dataset.region.lat_max - dataset.region.lat_min;
  const exLonLat = r6(spanLon * 111320 * Math.cos(centerLat * Math.PI / 180));
  const eyLonLat = r6(spanLat * 110540);
  const avg = (expectedDx + expectedDy) / 2;
  const wrong = Math.abs((dataset.region.nx - 1) * avg - exLonLat) > 100;
  const mb = b.mesh.metadata.bounds;
  const cond = b.grid.cell_size_m === null && b.grid.non_uniform_grid === true && b.mesh.metadata.cell_size_m === null && Math.abs(b.grid.extent_x_m - exLonLat) < 1e-3 && Math.abs(b.grid.extent_y_m - eyLonLat) < 1e-3 && Math.abs(mb.max[0] - exLonLat) < 1e-3 && Math.abs(mb.max[1] - eyLonLat) < 1e-3 && Math.abs(g.actual.first_last_x_m[1] - exLonLat) < 1e-3 && Math.abs(g.actual.first_last_y_m[1] - eyLonLat) < 1e-3 && Math.abs(expectedDx - expectedDy) > 50 && wrong && Math.abs(g.grid.extent_aspect_y_over_x - eyLonLat / exLonLat) < 1e-4;
  return { ok: cond, detail: { expected_extent_x_from_lonlat_m: exLonLat, expected_extent_y_from_lonlat_m: eyLonLat, grid_extent_m: [b.grid.extent_x_m, b.grid.extent_y_m], mesh_bounds_max: mb.max, extent_aspect_y_over_x: g.grid.extent_aspect_y_over_x, dx_dy_ratio: g.grid.spacing_ratio_x_over_y, if_average_x_error_m: g.spacing_not_average.if_x_used_average_error_at_last_col_m, if_average_y_error_m: g.spacing_not_average.if_y_used_average_error_at_last_row_m } };
}, '仅证明局部教学窗口范围换算一致；不代表投影变形评估或 GIS 交叉验证');

R.ok('DEM-13', 'TERR-DEM', '非等距 DEM 网格三角形拓扑有效', 'validateMesh + 几何报告 CCW/边统计', '289 顶点/512 三角形；全部三角形 XY 有向面积为正（统一朝上 CCW）；validateMesh ok；无退化/非流形/重复', () => {
  const b = getBuilt(); const v = b.mesh_validation; const g = b.geometry_report;
  let ccw = 0, bad = 0, minArea2 = Infinity, maxArea2 = -Infinity, sumArea = 0;
  for (let t = 0; t < b.mesh.indices.length / 3; t++) {
    const ia = b.mesh.indices[t * 3], ib = b.mesh.indices[t * 3 + 1], ic = b.mesh.indices[t * 3 + 2];
    const ax = b.mesh.positions[ia * 3], ay = b.mesh.positions[ia * 3 + 1], bx = b.mesh.positions[ib * 3], by = b.mesh.positions[ib * 3 + 1], cx = b.mesh.positions[ic * 3], cy = b.mesh.positions[ic * 3 + 1];
    const a2 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (a2 > 0) { ccw++; sumArea += a2 / 2; minArea2 = Math.min(minArea2, a2); maxArea2 = Math.max(maxArea2, a2); } else bad++;
  }
  const expTriArea = expectedDx * expectedDy / 2;
  const cond = v.ok && b.mesh.schema === 'terrain-mesh-v1' && b.mesh.kind === 'nonuniform_dem_grid' && b.mesh.positions.length / 3 === 289 && b.mesh.indices.length / 3 === 512 && ccw === 512 && bad === 0 && v.stats.non_manifold_edges === 0 && v.stats.duplicate_triangles === 0 && v.stats.degenerate_triangles === 0 && g.topology.validate_mesh_ok === true && Math.abs((sumArea / 512) - expTriArea) < 1e-2;
  return { ok: cond, detail: { validation_ok: v.ok, errors: v.errors, vertices: 289, triangles: 512, ccw_triangles: ccw, non_ccw: bad, non_manifold_edges: v.stats.non_manifold_edges, boundary_edges: v.stats.boundary_edges, mean_triangle_xy_area_m2: r4(sumArea / 512), expected_half_dx_times_dy_m2: r4(expTriArea) } };
}, '仅证明网格拓扑与三角形绕序有效；不代表渲染质量或测绘成果');

R.ok('DEM-14', 'TERR-DEM', '网格法线有效且梯度法线分别使用 dx 与 dy', 'validateMesh 法线检查 + 独立按 dx/dy 重算参考法线 + 对比错误平均格距法线', '全部法线有限、单位长度、nz>0；与按 dx/dy 独立重算法线最大分量差 <1e-5；若误用平均格距则差异 >1e-3', () => {
  const b = getBuilt(); const g = b.grid; const W = g.width, H = g.height, dx = g.dx_m, dy = g.dy_m;
  const avg = (dx + dy) / 2; let maxDiff = 0, maxDiffWrong = 0, unitBad = 0;
  function refNorm(i, j, sx, sy) {
    const ip = Math.min(W - 1, i + 1), im = Math.max(0, i - 1), jp = Math.min(H - 1, j + 1), jm = Math.max(0, j - 1);
    const dzdx = (ip - im) > 0 ? (g.data[j * W + ip] - g.data[j * W + im]) / ((ip - im) * sx) : 0;
    const dzdy = (jp - jm) > 0 ? (g.data[jp * W + i] - g.data[jm * W + i]) / ((jp - jm) * sy) : 0;
    const len = Math.hypot(-dzdx, -dzdy, 1); return [-dzdx / len, -dzdy / len, 1 / len];
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = (j * W + i) * 3; const n = [b.mesh.normals[k], b.mesh.normals[k + 1], b.mesh.normals[k + 2]];
    if (Math.abs(Math.hypot(n[0], n[1], n[2]) - 1) > 1e-3 || n[2] <= 0) unitBad++;
    const r = refNorm(i, j, dx, dy), rw = refNorm(i, j, avg, avg);
    maxDiff = Math.max(maxDiff, Math.abs(r[0] - n[0]), Math.abs(r[1] - n[1]), Math.abs(r[2] - n[2]));
    maxDiffWrong = Math.max(maxDiffWrong, Math.abs(rw[0] - n[0]), Math.abs(rw[1] - n[1]), Math.abs(rw[2] - n[2]));
  }
  const cond = unitBad === 0 && b.mesh_validation.ok && b.mesh_validation.stats.normal_invalid === 0 && maxDiff < 1e-5 && maxDiffWrong > 1e-3 && b.geometry_report.normals.invalid === 0 && b.geometry_report.normals.valid_unit_up === 289;
  return { ok: cond, detail: { normals_checked: 289, invalid_unit: unitBad, max_component_diff_vs_dx_dy_reference: r6(maxDiff), max_component_diff_vs_average_spacing_reference: r6(maxDiffWrong), reference_uses: 'dx for dz/dx and dy for dz/dy', average_diff_gt_1e_3: maxDiffWrong > 1e-3 } };
}, '仅证明法线数学计算与 dx/dy 一致且有效；不证明光照/阴影视觉效果或法线贴图');

R.ok('DEM-15', 'TERR-DEM', '修正前后原始高程数据与统计一致', '比对 grid.data、原始 elevations、stats 与 checksum', 'grid.data 逐点等于原始 elevations（south_to_north 顺序）；min 2882/max 4399/relief 1517/mean 3688.315 不变；checksum 与修正前一致', () => {
  const b = getBuilt(); const st = b.stats; const vals = dataset.elevations;
  const sameOrder = b.grid.data.length === 289 && b.grid.data.every((v, k) => v === vals[k]);
  const min = Math.min(...vals), max = Math.max(...vals), mean = vals.reduce((a, c) => a + c, 0) / vals.length;
  const cond = sameOrder && st.valid_count === 289 && st.nodata_count === 0 && st.min_m === min && st.max_m === max && st.relief_m === r3(max - min) && st.mean_m === r3(mean) && dataset.checksum === '75db08811f2b4005bc058d3eecfc04dbad01f530bd300200dfce2245dd2903b3';
  return { ok: cond, detail: { data_identical_to_raw: sameOrder, stats: st, min_m: min, max_m: max, relief_m: r3(max - min), mean_m: r3(mean), checksum_prefix: dataset.checksum.slice(0, 16) } };
}, '仅证明高程数组与统计未被修正改变；不代表高程绝对精度或基准正确性');

R.ok('DEM-16', '证据', '可读的非等距网格几何检查报告与修正前证据存在', '检查 validation/dem_nonuniform_geometry_report.json、pre_fix_dem_geometry_snapshot.json 与旧 TASK_A 报告档案', '几何报告 ok=true 且 dx/dy/拓扑/法线/平均误差字段齐全；修正前快照保留旧 bounds 3732.8/233.3；旧报告副本存在', () => {
  const b = getBuilt(); const snapPath = pathx.join(EXP_DIR, 'validation', 'pre_fix_dem_geometry_snapshot.json');
  const repPath = pathx.join(EXP_DIR, 'validation', 'dem_nonuniform_geometry_report.json');
  const archPath = pathx.join(EXP_DIR, 'reports', 'archive', 'TASK_A_REAL_DEM_REPORT_pre_DEM-XY-01.md');
  const rep = fsx.existsSync(repPath) ? JSON.parse(fsx.readFileSync(repPath, 'utf8')) : null;
  const snap = fsx.existsSync(snapPath) ? JSON.parse(fsx.readFileSync(snapPath, 'utf8')) : null;
  const cond = !!rep && rep.ok === true && rep.grid.dx_m === expectedDx && rep.grid.dy_m === expectedDy && rep.spacing_not_average.unequal_xy === true && Math.abs(rep.actual.max_dx_error_m) < 1e-4 && Math.abs(rep.actual.max_dy_error_m) < 1e-4 && rep.topology.ccw_up_triangles === 512 && rep.normals.invalid === 0 && !!snap && snap.old_asset_task_a_dem.mesh_metadata.cell_size_m === 233.3 && Math.abs(snap.old_asset_task_a_dem.mesh_bounds.max[0] - 3732.8) < 0.1 && Math.abs(snap.old_asset_task_a_dem.mesh_bounds.max[1] - 3732.8) < 0.1 && fsx.existsSync(archPath) && fsx.readFileSync(archPath, 'utf8').includes('cell_size_m=233.3');
  return { ok: cond, detail: { geometry_report_exists: fsx.existsSync(repPath), report_ok: rep && rep.ok, report_matches_built: !!rep && b.geometry_report.ok === true, pre_fix_snapshot_exists: !!snap, old_bounds_m: snap && snap.old_asset_task_a_dem.mesh_bounds, old_cell_size_m: snap && snap.old_asset_task_a_dem.mesh_metadata.cell_size_m, archived_pre_fix_report: fsx.existsSync(archPath) } };
}, '仅证明报告/快照文件存在并与当前构建一致；不替代人工审核');

R.ok('DEM-17', 'TERR-DEM', '非等距网格构建拒绝非法参数与统一平均格距回退', 'buildNonUniformDemMesh 非法 heightScale/dx/dy/缺失声明；尝试用 Stage26 buildRegularMesh 处理该 grid', '非法 heightScale=0/-1 抛错；缺失 non_uniform_grid 抛错；Stage26 buildRegularMesh 因 cell_size_m=null 明确抛错（不静默按平均值）', () => {
  const b = getBuilt(); const g = b.grid; let e1 = false, e2 = false, e3 = false, e4 = false;
  try { D.buildNonUniformDemMesh(g, { heightScale: 0 }); } catch { e1 = true; }
  try { D.buildNonUniformDemMesh(g, { heightScale: -2 }); } catch { e2 = true; }
  const badDx = Object.assign({}, g, { dx_m: null, georef: Object.assign({}, g.georef, { dx_m: null }) });
  try { D.buildNonUniformDemMesh(badDx); } catch { e3 = true; }
  try { D.buildNonUniformDemMesh(Object.assign({}, g, { non_uniform_grid: false })); } catch { e4 = true; }
  let regularThrew = false; try { G.buildRegularMesh(g, { step: 1 }); } catch { regularThrew = true; }
  return { ok: e1 && e2 && e3 && e4 && regularThrew && g.cell_size_m === null, detail: { heightScale_zero_rejected: e1, heightScale_negative_rejected: e2, dx_missing_rejected: e3, non_uniform_flag_missing_rejected: e4, stage26_buildRegularMesh_rejected_null_cell: regularThrew } };
}, '仅证明入口拒绝非法参数与错误统一格距回退；不证明任意异常输入覆盖');

R.ok('DEM-18', '保护', '原始 EPSG:4326 数据文件与 ASCII 未修改', '比对 data/real_dem_mount_rainier.json / .asc SHA256 与修正前哈希；检查原始经纬度/EPSG:4326/高程校验', 'JSON SHA256 3a7199f5… 与 .asc SHA256 d301d2b9… 保持修正前值；region 经纬度/步长/elevations 未改；grid.source.original_crs 保留 EPSG:4326', () => {
  const jsonSha = sha256File('data/real_dem_mount_rainier.json'), ascSha = sha256File('data/real_dem_mount_rainier.asc');
  const b = getBuilt();
  const cond = jsonSha === '3a7199f57f3c48b73048310f46c713a1e0a91c1483ef24c29040a849dd62c194' && ascSha === 'd301d2b987bd518358bd936f9efd619df82bb02c460f040997b4bff5ce89c9f0' && dataset.region.lat_min === 46.83 && dataset.region.lat_max === 46.87 && dataset.region.lon_min === -121.78 && dataset.region.lon_max === -121.74 && dataset.region.spacing_lat_deg === 0.0025 && dataset.region.spacing_lon_deg === 0.0025 && dataset.region.approx_cell_size_m === 233.3 && /EPSG:4326/.test(b.grid.source.original_crs) && /EGM2008/.test(b.grid.source.vertical_datum) && b.grid.elevations === undefined && b.mesh.data === undefined;
  return { ok: cond, detail: { json_sha256: jsonSha, asc_sha256: ascSha, region: dataset.region, original_crs: dataset.source.crs, grid_original_crs: b.grid.source.original_crs, approx_cell_size_m_metadata_retained: dataset.region.approx_cell_size_m } };
}, '仅证明本地原始数据文件未改动；不证明数据来源本身精度或合规');

R.ok('DEM-19', '保护', 'Stage 26 原始源码与资产哈希不变', '计算 Stage 26 terrain_mesh/elevation_grid/teaching_data/gen_terrain_02/Blender 资产/terrain_meshes.json/mesh_metrics.json SHA256 并比对基线', '7 个 Stage 26 原始源码/资产哈希与基线完全相同；未直接修改 Stage 26 核心源码', () => {
  const expected = {
    'TerrainFoundation01/src/core/terrain_mesh.js': '9a9827347a91f7573bf687cb5678e4bca346d7b720b641ffaa2f27eb32c8f881',
    'TerrainFoundation01/src/core/elevation_grid.js': 'ad3d0cfe525551a0f40fe2290f4ca400c577035f7cc9fecb2608eba67a5a7409',
    'TerrainFoundation01/src/core/teaching_data.js': '7ea1a9772d9b139a779bd7b772f2ffb02c7f1612aafbc7584fd7b7dab2e0aa8c',
    'TerrainFoundation01/src/generic/gen_terrain_02.js': '91406eba211418fea342e2820b17df62f6e097a8c787c19f407583303d070059',
    'TerrainFoundation01/assets/TERRAIN01_stage26_library.blend': '9311e192301e631f9f7d986c237229d517f80a53fb4827ea7467094613f070e4',
    'TerrainFoundation01/assets/terrain_meshes.json': 'df651134697e1dadd2ccef4c986d67de86ed36e2eb0db799910675bd1f375516',
    'TerrainFoundation01/validation/mesh_metrics.json': 'f109f9683753b5d78c73c1f666783fe9fe8d322cd3121a9ff4edfcf400c9ba6f'
  };
  const actual = {}; let all = true;
  for (const [rel, exp] of Object.entries(expected)) {
    const p = pathx.join(EXP_DIR, '..', '..', 'experiments', rel);
    const h = fsx.existsSync(p) ? crypto.createHash('sha256').update(fsx.readFileSync(p)).digest('hex') : null;
    actual[rel] = h ? h.slice(0, 16) : null; if (h !== exp) all = false;
  }
  return { ok: all, detail: { all_match: all, actual_prefixes: actual } };
}, '仅证明列出的 Stage 26 文件哈希未变；不能替代完整仓库历史审计');

const s = R.write('dem_tests.json', { task: 'TASK-A', branch: P.meta.branch });
process.exit(s.ok ? 0 : 1);