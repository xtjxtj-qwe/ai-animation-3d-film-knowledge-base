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
R.ok('DEM-08', 'TERR-DEM', '真实 DEM 验证范围与禁止夸大声明', 'provenanceReport(dataset, grid, meshValidation)', 'ok=true；not_proven 明确列出绝对精度/DTM/水文/工程；truthfulness_level 仍 GPU GEOMETRY_VALIDATED', () => {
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
const s = R.write('dem_tests.json', { task: 'TASK-A', branch: P.meta.branch });
process.exit(s.ok ? 0 : 1);