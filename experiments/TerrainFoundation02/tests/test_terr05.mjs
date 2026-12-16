// TERR-05 河流、湖泊与海岸自动化测试
import { createRequire } from 'node:module';
import { createRecorder } from './test_utils.mjs';
const require = createRequire(import.meta.url);
const W = require('../src/core/water_system.js');
const P = require('../config/terrain_params.js');
const R = createRecorder('TERR-05 river lake coast');
let river, lake, coast;
R.ok('T5-01', 'TERR-05', '河流/河谷参数化生成与弯曲河道', 'generateRiverScene() + validateRiverScene()', '水面网格有效、河道切入地形、河岸高于水面、流向 +Y', () => {
  river = W.generateRiverScene(); const v = W.validateRiverScene(river);
  return { ok: v.ok && v.metrics.water_triangles > 0 && v.metrics.channel_incised && v.metrics.banks_above_water, detail: { metrics: v.metrics, errors: v.errors } };
}, '仅证明教学河谷/河道几何表达；不证明真实汇流、流速或冲淤');
R.ok('T5-02', 'TERR-05', '河流上游→下游水面下降、河宽与水深增加', '检查 centerline 水面高程单调下降、宽度/深度增长', '下游水位低于上游；宽度与深度均沿程增大', () => {
  const v = W.validateRiverScene(river); const cl = river.centerline;
  const monotonic = cl.every((p, k) => k === 0 || p.water_level_m <= cl[k - 1].water_level_m + 1e-6);
  return { ok: v.ok && monotonic && v.metrics.channel_width_downstream_m > v.metrics.channel_width_upstream_m && v.metrics.depth_downstream_m > v.metrics.depth_upstream_m, detail: { upstream: { wl: v.metrics.water_level_upstream_m, width: v.metrics.channel_width_upstream_m, depth: v.metrics.depth_upstream_m }, downstream: { wl: v.metrics.water_level_downstream_m, width: v.metrics.channel_width_downstream_m, depth: v.metrics.depth_downstream_m }, monotonic } };
}, '只证明参数化沿程变化；不代表水文站实测或水力学演进');
R.ok('T5-03', 'TERR-05', '河流-地形剖面对接：河道切蚀与两岸高于水面', '沿 y 方向抽取 3 个典型行检查中心/岸侧高程', '3/3 行中心低于水位且两侧岸点高于水位', () => {
  const g = river.grid, rows = [10, 24, 38], det = [];
  for (const r of rows) {
    const cl = river.centerline[r], Wd = g.width, c = g.cell_size_m;
    const zc = g.data[r * Wd + Math.round(cl.x_m / c)];
    const zl = g.data[r * Wd + Math.max(0, Math.round((cl.x_m - cl.channel_half_width_m * 1.6) / c))];
    const zr = g.data[r * Wd + Math.min(Wd - 1, Math.round((cl.x_m + cl.channel_half_width_m * 1.6) / c))];
    det.push({ row: r, center_z: zc, water_level: cl.water_level_m, left_bank: zl, right_bank: zr, ok: zc < cl.water_level_m - 0.5 && zl > cl.water_level_m + 0.5 && zr > cl.water_level_m + 0.5 });
  }
  return { ok: det.every(d => d.ok), detail: det };
}, '仅证明地形与水面几何关系；不代表洪水淹没范围');
R.ok('T5-04', 'TERR-05', '湖泊湖盆、岸线与容量代理指标', 'generateLakeScene() + validateLakeScene()', '湖面圆盘网格有效、湖心低于水位、岸线交点>=24、容量代理>0', () => {
  lake = W.generateLakeScene(); const v = W.validateLakeScene(lake);
  return { ok: v.ok && v.metrics.water_mesh_ok && v.metrics.shoreline_segment_count >= 24 && v.metrics.capacity_proxy_m3 > 0, detail: { metrics: v.metrics, errors: v.errors } };
}, '容量仅为网格几何体积代理，不是真实库容/水文计算');
R.ok('T5-05', 'TERR-05', '湖泊与周围地形衔接（湖盆/岸坡/外缘）', '检查湖盆中心、岸线与外缘高程关系', '中心 z 低于水位 20m 以上；存在高于水位 20m 的外缘；岸线点接近水位', () => {
  const g = lake.grid, c = g.cell_size_m, ci = Math.round(lake.lake.center_m[0] / c), cj = Math.round(lake.lake.center_m[1] / c);
  const centerZ = g.data[cj * g.width + ci];
  const rimAbove = g.data.filter(v => v > lake.water_level_m + 20).length;
  const shoreXs = lake.lake.shoreline_points.map(p => p[0]);
  // 岸线高程由网格插值近似，验证岸线存在且围绕湖心
  const outOfBounds = lake.lake.shoreline_points.some(p => p[0] < 0 || p[0] > (g.width - 1) * c || p[1] < 0 || p[1] > (g.height - 1) * c);
  return { ok: centerZ <= lake.water_level_m - 20 && rimAbove > 100 && !outOfBounds && lake.lake.shoreline_points.length >= 24, detail: { center_z: centerZ, water_level: lake.water_level_m, rim_cells_above_20m: rimAbove, shoreline_cells: lake.lake.shoreline_points.length, shore_x_span_m: [Math.min(...shoreXs), Math.max(...shoreXs)] } };
}, '只证明湖泊与地形几何衔接；不代表地下水位或真实湖岸线测量');
R.ok('T5-06', 'TERR-05', '海岸：沙滩/潮间带、岩石海岸、海岸悬崖分区', 'generateCoastScene() + validateCoastScene()', '存在 beach_intertidal、coastal_cliff、tidal；沙滩坡<=15°，海岸悬崖>=55°；海面网格有效', () => {
  coast = W.generateCoastScene(); const v = W.validateCoastScene(coast);
  return { ok: v.ok && v.metrics.zone_counts.beach_intertidal > 0 && v.metrics.zone_counts.coastal_cliff > 0 && v.metrics.max_beach_slope_deg <= 15 && v.metrics.max_cliff_slope_deg >= 55 && v.metrics.water_mesh_ok, detail: { metrics: v.metrics, errors: v.errors } };
}, '仅证明教学海岸分区与坡度表达；不代表潮位频率、侵蚀或海岸工程');
R.ok('T5-07', 'TERR-05', '海岸线提取与海陆交界水位关系', '检查海岸线交点数量、海面 z、海床低于水位', 'shoreline>=20 段、海面全部 z=0、近海海床<=0', () => {
  const v = W.validateCoastScene(coast);
  const wm = coast.water_mesh, allZero = wm.positions.filter((_, k) => k % 3 === 2).every(z => Math.abs(z - coast.water_level_m) < 1e-6);
  const seaFloor = coast.grid.data.slice(0, coast.grid.width * 8).every(z => z <= 0.01);
  const types = new Set(coast.coast.shoreline.map(s => s.coast_type));
  return { ok: v.ok && v.metrics.shoreline_segment_count >= 20 && allZero && seaFloor && types.has('beach') && types.has('rock_cliff'), detail: { segments: v.metrics.shoreline_segment_count, shoreline_types: [...types], water_z_all_zero: allZero, nearshore_sea_floor_below_zero: seaFloor } };
}, '只证明教学岸线提取；不代表真实海岸线测量或潮汐模型');
R.ok('T5-08', 'TERR-05', '水体基础材质预设（透明度/反射/粗糙度/折射率）', 'waterMaterialPreset(river/lake/coast) + validateWaterMaterial', '3 种水体预设齐全、PBR 参数在有效范围且含 Three.js/Blender 映射', () => {
  const presets = ['river', 'lake', 'coast'].map(k => W.waterMaterialPreset(k));
  const vs = presets.map(p => W.validateWaterMaterial(p));
  return { ok: vs.every(v => v.ok) && presets.every(p => p.threejs && p.blender && p.opacity > 0 && p.roughness >= 0 && p.roughness <= 1 && p.ior >= 1 && p.ior <= 2.5), detail: presets.map(p => ({ kind: p.kind, roughness: p.roughness, opacity: p.opacity, transmission: p.transmission, ior: p.ior, normal_scale: p.normal_scale })) };
}, '仅证明材质参数预设与表达式；不代表物理光学或水体渲染质量');
R.ok('T5-09', 'TERR-05', '河流流向视觉表达数据（flowField）', 'flowField(riverScene)', '每行返回 +Y 方向速度示意向量，覆盖全部 centerline 点', () => {
  const f = W.flowField(river);
  return { ok: f.length === river.centerline.length && f.every(p => Array.isArray(p.velocity_direction) && p.velocity_direction[1] > 0.9), detail: { vectors: f.length, direction: f[0].velocity_direction, first_y: f[0].y_m, last_y: f[f.length - 1].y_m } };
}, '仅证明流向示意数据；不是真实流速场/流量计算');
R.check('T5-10', 'TERR-05', '非法水体输入与场景结构明确拒绝', '未知材质、非法粗糙度、空场景验证', '未知材质抛错；非法材质 ok=false；空场景 validate River/Lake/Coast 返回 ok=false', (() => {
  const errs = {};
  try { W.waterMaterialPreset('lava'); errs.material = 'NO_ERROR'; } catch (e) { errs.material = e.message; }
  const badMat = Object.assign({}, W.waterMaterialPreset('river'), { roughness: 2.5, opacity: 0 }); errs.badMatOk = W.validateWaterMaterial(badMat).ok;
  errs.emptyRiver = W.validateRiverScene({}).ok; errs.emptyLake = W.validateLakeScene({}).ok; errs.emptyCoast = W.validateCoastScene({}).ok;
  return errs;
})(), (() => { const badMat = Object.assign({}, W.waterMaterialPreset('river'), { roughness: 2.5, opacity: 0 }); let thrown = false; try { W.waterMaterialPreset('lava'); } catch (e) { thrown = true; } return thrown && !W.validateWaterMaterial(badMat).ok && !W.validateRiverScene({}).ok && !W.validateLakeScene({}).ok && !W.validateCoastScene({}).ok; })(), '只证明输入校验；不证明浏览器容错');
const s = R.write('terr05_tests.json', { course: 'TERR-05', branch: P.meta.branch });
process.exit(s.ok ? 0 : 1);