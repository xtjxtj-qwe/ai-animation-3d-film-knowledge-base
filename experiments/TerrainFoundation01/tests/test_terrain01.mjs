// TERR-01 自动化测试：坐标/单位转换、高程读取、缺失/异常值、重采样、坡度/坡向、等高线、垂直夸张。
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createRecorder, EXP_DIR } from './test_utils.mjs';
const require = createRequire(import.meta.url);
require('../config/terrain_params.js');
const P = require('../config/terrain_params.js');
const Geo = require('../src/core/geo_reference.js');
const T = require('../src/core/teaching_data.js');
const G = require('../src/core/elevation_grid.js');
const A = require('../src/core/terrain_analysis.js');
const R = createRecorder('TERR-01 terrain data & coordinates');
const RAD = Math.PI / 180;

function makeGrid(W, H, cell, fn) {
  const data = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) data.push(Math.round(fn(i * cell, j * cell) * 1000) / 1000);
  return { schema: 'terrain-grid-v1', id: 'TEST-GRID', width: W, height: H, cell_size_m: cell, row_order: 'south_to_north', georef: { crs: 'EPSG:4326', origin_lon_deg: 118.1, origin_lat_deg: 24.45, cell_size_m: cell, vertical_datum: 'test' }, source: { type: 'test' }, data };
}
function near(a, b, tol) { return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol; }
const CANNOT_GEO = '只能证明教学级公式与样例一致；不能证明基准转换精度、测绘合规或真实地理精度';

R.ok('GEO-01', 'TERR-01', 'Web Mercator 正反算往返一致', 'lonLatToWebMercator → webMercatorToLonLat（118.10E,24.45N; -73.9,40.7）', '往返误差 < 1e-6°', () => {
  let maxErr = 0;
  for (const [lon, lat] of [[118.10, 24.45], [-73.9, 40.7], [0, 0]]) { const m = Geo.lonLatToWebMercator(lon, lat); const back = Geo.webMercatorToLonLat(m.x, m.y); maxErr = Math.max(maxErr, Math.abs(back.lon - lon), Math.abs(back.lat - lat)); }
  return { ok: maxErr < 1e-6, detail: { max_err_deg: maxErr } };
}, CANNOT_GEO);
R.ok('GEO-02', 'TERR-01', 'WGS84 经纬度→UTM 50N 正反算往返', 'lonLatToUTM / utmToLonLat（118.10E,24.45N）', 'zone=50N，往返误差 < 1e-5°（约 1 m 内）', () => {
  const u = Geo.lonLatToUTM(118.10, 24.45); const b = Geo.utmToLonLat(u.zone, u.hemisphere, u.x, u.y);
  const err = Math.hypot((b.lon - 118.10) * Math.cos(24.45 * RAD), b.lat - 24.45);
  return { ok: u.zone === 50 && u.hemisphere === 'N' && err < 1e-5, detail: { zone: u.zone, hemisphere: u.hemisphere, easting_m: Math.round(u.x * 1000) / 1000, northing_m: Math.round(u.y * 1000) / 1000, roundtrip_err_deg: err } };
}, CANNOT_GEO);
R.ok('GEO-03', 'TERR-01', '局部切平面 EN 与地理坐标互转', 'lonLatToLocalEN / localENToLonLat（原点 118.10,24.45；测试点 118.101,24.4505）', '往返误差 < 1e-9°，东向/北向为正', () => {
  const o = { lon: 118.10, lat: 24.45 }; const p = Geo.lonLatToLocalEN(118.101, 24.4505, o); const b = Geo.localENToLonLat(p.x, p.y, o);
  const err = Math.max(Math.abs(b.lon - 118.101), Math.abs(b.lat - 24.4505));
  return { ok: p.x > 0 && p.y > 0 && err < 1e-9, detail: { east_m: p.x, north_m: p.y, roundtrip_err_deg: err } };
}, CANNOT_GEO);
R.ok('GEO-04', 'TERR-01', '球面距离与局部 30 m 网格间距一致', 'haversineDistanceM（原点与 30 m 东向局部点）', '与 30 m 网格格距误差 < 0.2 m（局部切平面近似与球面距离差异）', () => {
  const o = { lon: 118.10, lat: 24.45 }; const p = Geo.lonLatToLocalEN(o.lon + 1e-5, o.lat, o) ; const p30 = Geo.localENToLonLat(30, 0, o); const d = Geo.haversineDistanceM(o.lon, o.lat, p30.lon, p30.lat);
  return { ok: near(d, 30, 0.2), detail: { haversine_m: d, local_east_m: p.x } };
}, CANNOT_GEO);
R.ok('GEO-05', 'TERR-01', '度分秒与十进制度、米/英尺单位换算', 'dmsToDecimal / decimalToDMS / metersToFeet / feetToMeters', '118°06′00″=118.1°；1000 m=3280.84 ft', () => {
  const d = Geo.dmsToDecimal(118, 6, 0, 'E'); const dms = Geo.decimalToDMS(118.1); const ft = Geo.metersToFeet(1000); const m = Geo.feetToMeters(1000);
  const dmsOk = (Math.abs(dms.min - 6) < 1e-9) || (dms.min === 5 && Math.abs(dms.sec - 60) < 1e-6);
  return { ok: near(d, 118.1, 1e-12) && dmsOk && near(ft, 3280.839895, 1e-5) && near(m, 304.8, 1e-9), detail: { dms_deg: d, back_dms: dms, feet_per_1000m: ft } };
}, '不能证明测量仪器精度或投影变形');
R.ok('GEO-06', 'TERR-01', '坐标参考元数据校验与非法输入拒绝', 'validateGeoref + Web Mercator 越界 lat=90 / UTM lat=-85 抛错', '缺垂直基准/非 EPSG:4326 判不合格；越界抛错', () => {
  const bad = Geo.validateGeoref({ crs: 'EPSG:3857', origin_lon_deg: 118, origin_lat_deg: 24, cell_size_m: 30 });
  let threw1 = false, threw2 = false;
  try { Geo.lonLatToWebMercator(118, 90); } catch (e) { threw1 = true; }
  try { Geo.lonLatToUTM(118, -85); } catch (e) { threw2 = true; }
  return { ok: bad.ok === false && threw1 && threw2, detail: { bad_errors: bad.errors, web_mercator_lat90_throws: threw1, utm_lat85_throws: threw2 } };
}, CANNOT_GEO);

const raw = T.generateTeachingGrid(); const cleanRes = G.cleanGrid(raw); const clean = cleanRes.grid; const stats = G.stats(clean);
R.ok('DATA-01', 'TERR-01', '教学高程数据样例结构、来源与单位元数据', 'generateTeachingGrid + validateGrid + source/georef 检查', '33×33、格距 30 m、EPSG:4326、垂直单位 m、来源标注 synthetic_teaching_sample、真实验证 none', () => {
  const v = G.validateGrid(raw);
  return { ok: v.ok && raw.width === 33 && raw.height === 33 && raw.cell_size_m === 30 && raw.georef.crs === 'EPSG:4326' && raw.source.type === 'synthetic_teaching_sample' && raw.source.real_world_accuracy.startsWith('none') && raw.georef.vertical_datum.includes('synthetic'), detail: { valid: v.ok, width: raw.width, height: raw.height, cell_size_m: raw.cell_size_m, crs: raw.georef.crs, source_type: raw.source.type, vertical_datum: raw.georef.vertical_datum } };
}, '不代表任何真实地点；无真实测绘精度');
R.ok('DATA-02', 'TERR-01', '原始样例包含注入的缺失值与异常值', '检查 raw.data 中 null=3、9999=1', 'nodata=3，异常值=1', () => {
  const nulls = raw.data.filter(v => v === null).length; const outliers = raw.data.filter(v => v === 9999).length;
  return { ok: nulls === 3 && outliers === 1, detail: { nulls, outliers_9999: outliers, raw_max: Math.max(...raw.data.filter(v => v !== null)) } };
});
R.ok('DATA-03', 'TERR-01', '缺失值填充与异常值剔除', 'cleanGrid(raw) 后统计清洗报告与结果', 'outliers_removed=1，nodata_initial=4，cells_filled=4，无 null，最大高程 < 1000 m', () => {
  const nullAfter = clean.data.filter(v => v === null).length;
  return { ok: cleanRes.ok && cleanRes.summary.outliers_removed === 1 && cleanRes.summary.nodata_initial === 4 && cleanRes.summary.cells_filled === 4 && nullAfter === 0 && stats.max_m < 1000, detail: cleanRes.summary };
});
R.ok('DATA-04', 'TERR-01', '清洗后网格高程读取与双线性插值', 'elevationAt：节点值、网格中点均值、越界返回 null', '节点值精确相等；中点 = 四角均值；越界 null', () => {
  const W = clean.width, c = clean.cell_size_m; const v0 = clean.data[10 * W + 12]; const e0 = G.elevationAt(clean, 12 * c, 10 * c);
  const mid = G.elevationAt(clean, 12.5 * c, 10.5 * c); const avg = (clean.data[10 * W + 12] + clean.data[10 * W + 13] + clean.data[11 * W + 12] + clean.data[11 * W + 13]) / 4;
  const out = G.elevationAt(clean, -1, 10) === null && G.elevationAt(clean, 99999, 10) === null;
  return { ok: near(e0, v0, 1e-9) && near(mid, avg, 1e-9) && out, detail: { node_m: e0, bilinear_mid_m: mid, corner_avg_m: avg, out_of_range_null: out } };
});
R.ok('DATA-05', 'TERR-01', '非法网格数据校验与全空网格处理', 'validateGrid(data 长度不匹配) / cleanGrid(全 null 网格)', 'validateGrid ok=false 含 data_length_mismatch；全空网格 cleanGrid ok=false 不崩溃', () => {
  const bad = Object.assign({}, clean, { data: clean.data.slice(0, 10) }); const vb = G.validateGrid(bad);
  const empty = Object.assign({}, clean, { data: clean.data.map(() => null) }); const ce = G.cleanGrid(empty);
  return { ok: vb.ok === false && vb.errors.some(e => e.startsWith('data_length_mismatch')) && ce.ok === false && ce.error === 'no_valid_values', detail: { bad_errors: vb.errors, empty_clean: ce.error } };
});
R.ok('DATA-06', 'TERR-01', '不同数据分辨率重采样（33→17→9→5）', 'resampleGrid factor=2/4/8：尺寸、格距、角点保持、起伏被平滑', '尺寸 17/9/5，格距 60/120/240 m，四角高程不变，平均坡度与高程标准差随降采样下降（局部极值/起伏被平滑）', () => {
  const r2 = G.resampleGrid(clean, 2), r4 = G.resampleGrid(clean, 4), r8 = G.resampleGrid(clean, 8);
  const cornerOk = (a, b) => near(a.data[0], b.data[0], 1e-9) && near(a.data[a.width - 1], b.data[b.width - 1], 1e-9) && near(a.data[(a.height - 1) * a.width], b.data[(b.height - 1) * b.width], 1e-9) && near(a.data[a.data.length - 1], b.data[b.data.length - 1], 1e-9);
  const sl0 = A.slopeAspectGrid(clean).stats.mean_slope_deg, sl4 = A.slopeAspectGrid(r4).stats.mean_slope_deg;
  const std0 = G.stats(clean).std_m, std4 = G.stats(r4).std_m;
  return { ok: r2.width === 17 && r2.height === 17 && r2.cell_size_m === 60 && r4.width === 9 && r4.cell_size_m === 120 && r8.width === 5 && r8.cell_size_m === 240 && cornerOk(clean, r2) && cornerOk(clean, r4) && sl4 < sl0 && std4 < std0, detail: { r2: [r2.width, r2.height, r2.cell_size_m], r4: [r4.width, r4.height, r4.cell_size_m], r8: [r8.width, r8.height, r8.cell_size_m], mean_slope_deg: { fine: sl0, coarse120m: sl4 }, std_m: { fine: std0, coarse120m: std4 } } };
}, '不能证明重采样算法对真实 DEM 的保真度（未用第三方 GIS 交叉验证）');
R.ok('DATA-07', 'TERR-01', '垂直夸张仅改变显示高程（1×/1.5×/2×/3×）', 'applyVerticalExaggeration 后比较 Z 范围与 XY/元数据', 'Z 线性放大、min/max×scale、display_only=true、原网格不变', () => {
  const e2 = G.applyVerticalExaggeration(clean, 2), e3 = G.applyVerticalExaggeration(clean, 3);
  const s0 = G.stats(clean), s2 = G.stats(e2);
  return { ok: e2.display_only === true && near(s2.max_m, s0.max_m * 2, 0.01) && near(s2.min_m, s0.min_m * 2, 0.01) && G.stats(clean).max_m === s0.max_m && G.stats(e3).relief_m > s2.relief_m, detail: { relief_1x: s0.relief_m, relief_2x: s2.relief_m, relief_3x: G.stats(e3).relief_m, display_only: e2.display_only } };
}, '垂直夸张不能用于坡度/面积/体积计算');
R.ok('ANALYSIS-01', 'TERR-01', '平坡/东升坡/北升坡的坡度与坡向', 'Horn 3×3：z=100+x·tan10°、z=100+y·tan15°、z=100', '10° 坡坡向 270°(西)；15° 坡坡向 180°(南)；平地 aspect=null', () => {
  const gA = makeGrid(9, 9, 10, (x) => 100 + x * Math.tan(10 * RAD));
  const gB = makeGrid(9, 9, 10, (x, y) => 100 + y * Math.tan(15 * RAD));
  const gC = makeGrid(9, 9, 10, () => 100);
  const a = A.slopeAspectAt(gA, 4, 4), b = A.slopeAspectAt(gB, 4, 4), c = A.slopeAspectAt(gC, 4, 4);
  return { ok: near(a.slope_deg, 10, 0.01) && near(a.aspect_deg, 270, 0.01) && near(b.slope_deg, 15, 0.01) && near(b.aspect_deg, 180, 0.01) && c.slope_deg === 0 && c.aspect_deg === null, detail: { eastRising: a, northRising: b, flat: c } };
}, 'Horn 差分在网格尺度上工作；不能证明与真实测绘坡度完全一致（分辨率/边界效应）');
R.ok('ANALYSIS-02', 'TERR-01', '粗糙度与地形统计指标', 'roughnessGrid 平地=0、单峰 >0；教学网格坡度/坡度分级统计', '平地 roughness=0；单峰 roughness>0；教学样例 mean_slope 在 5°–35°', () => {
  const flat = makeGrid(9, 9, 10, () => 100); const peak = makeGrid(9, 9, 10, (x, y) => 100 + 50 * Math.exp(-((x - 40) ** 2 + (y - 40) ** 2) / 200));
  const rf = A.roughnessGrid(flat).mean_range_m, rp = A.roughnessGrid(peak).mean_range_m; const sa = A.slopeAspectGrid(clean).stats;
  return { ok: rf === 0 && rp > 0 && sa.mean_slope_deg > 5 && sa.mean_slope_deg < 35, detail: { flat_roughness: rf, peak_roughness: rp, teaching: sa } };
});
R.ok('ANALYSIS-03', 'TERR-01', '等高线 marching squares 正确性（平面与圆锥）', 'planar z=x 间距 10 m、等高距 20 m；圆锥网格等高线闭合段数', '平面每条等高线端点 x=level（±1e-5），level 为 20 的倍数；圆锥每级段数 ≥4；非法 interval 抛错', () => {
  const plane = makeGrid(9, 9, 10, (x) => x); const con = A.contourSegments(plane, 20);
  const xOk = con.segments.every(s => near(s.a[0], s.level, 1e-5) && near(s.b[0], s.level, 1e-5) && s.a[1] >= 0 && s.a[1] <= 80 && s.b[1] >= 0 && s.b[1] <= 80);
  const cone = makeGrid(17, 17, 10, (x, y) => 200 - Math.hypot(x - 80, y - 80) * 2); const cc = A.contourSegments(cone, 40);
  const perLevel = {}; for (const s of cc.segments) perLevel[s.level] = (perLevel[s.level] || 0) + 1;
  const closedOk = Object.values(perLevel).every(n => n >= 4);
  let threw = false; try { A.contourSegments(plane, 0); } catch (e) { threw = true; }
  return { ok: con.segments.length > 0 && xOk && con.summary.levels_multiple_of_interval && closedOk && threw, detail: { plane_segments: con.segments.length, plane_levels: con.levels, cone_segments_per_level: perLevel, invalid_interval_throws: threw } };
}, '仅验证栅格 marching squares 数学一致性；未做等高线注记/平滑/拓扑闭合追踪');
R.ok('ANALYSIS-04', 'TERR-01', '坡向 8 方位分类与山体阴影范围', 'compassClass 与 hillshadeGrid 输出范围', 'N/NE/E/SE/S/SW/W/NW/ flat 分类正确；hillshade ∈ [0,1]', () => {
  const cls = [0, 45, 90, 135, 180, 225, 270, 315, null].map(a => A.compassClass(a));
  const hs = A.hillshadeGrid(clean); const rangeOk = hs.values.every(v => v >= 0 && v <= 1);
  return { ok: cls.join(',') === 'N,NE,E,SE,S,SW,W,NW,flat' && rangeOk, detail: { classes: cls, hillshade_min: Math.min(...hs.values), hillshade_max: Math.max(...hs.values) } };
});
R.ok('DATA-08', 'TERR-01', '教学数据落盘文件与重新生成一致（确定性）', '读取 data/teaching_terrain.json 与 generateTeachingGrid() 比较哈希/内容', '文件存在、可解析、data 长度 1089、与生成器结果逐值一致', () => {
  const file = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'data', 'teaching_terrain.json'), 'utf8'));
  const regen = T.generateTeachingGrid();
  const same = file.width === regen.width && file.height === regen.height && file.data.length === regen.data.length && file.data.every((v, k) => v === regen.data[k]);
  return { ok: same && file.source.type === 'synthetic_teaching_sample' && file.georef.crs === 'EPSG:4326', detail: { width: file.width, height: file.height, same_as_generator: same, provenance: file.source.type } };
});
const summary = R.write('terrain01_tests.json', { course: 'TERR-01', data_provenance: 'synthetic_teaching_sample', grid_stats: stats });
process.exit(summary.ok ? 0 : 1);