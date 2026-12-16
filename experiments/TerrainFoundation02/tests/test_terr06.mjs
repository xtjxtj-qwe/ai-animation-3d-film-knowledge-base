// TERR-06 岩石、土壤与地表材质自动化测试
import { createRequire } from 'node:module';
import { createRecorder } from './test_utils.mjs';
const require = createRequire(import.meta.url);
const S = require('../src/core/surface_material.js');
const C = require('../src/core/canyon_cliff.js');
const P = require('../config/terrain_params.js');
const R = createRecorder('TERR-06 surface materials');
const grid = C.generateCliff('talus_apron');
const canyon = C.generateCanyon('v_canyon');
R.ok('T6-01', 'TERR-06', 'PBR 材质库（岩石/裸土/草地/沙地/碎石）参数完整', 'validateMaterialLibrary() + pbrParameters(5)', '5 种材质 BaseColor/Roughness/Normal/Displacement/UV 尺度均有效，并有 Three.js/Blender 字段映射', () => {
  const lib = S.validateMaterialLibrary(); const names = ['rock', 'soil', 'grass', 'sand', 'gravel'];
  const pbr = names.map(n => S.pbrParameters(n));
  return { ok: lib.ok && pbr.every(p => p.threejs && p.blender && p.roughness >= 0 && p.roughness <= 1 && p.displacement_scale_m >= 0), detail: { library: lib.checks, pbr_count: pbr.length } };
}, '仅证明材质参数定义有效；不代表真实材质扫描或物理光谱测量');
R.ok('T6-02', 'TERR-06', '五种混合模式可计算且权重归一', 'classifySurface(canyon, elevation/slope/aspect/height_slope/combined)', '每种模式覆盖全部顶点、权重和≈1、dominant 属于材质集合', () => {
  const modes = ['elevation', 'slope', 'aspect', 'height_slope', 'combined'];
  const det = modes.map(m => { const c = S.classifySurface(canyon, m); const sumErr = Math.max(...c.samples.map(s => Math.abs(Object.values(s.weights).reduce((a, b) => a + b, 0) - 1))); return { mode: m, sample_count: c.samples.length, weight_sum_max_err: sumErr, dominant_types: Object.keys(c.counts), ok: c.samples.length === canyon.width * canyon.height && sumErr < 2e-4 && Object.keys(c.counts).length >= 1 }; });
  return { ok: det.every(d => d.ok), detail: det };
}, '仅证明材质权重算法可计算；不代表地表覆盖分类精度');
R.ok('T6-03', 'TERR-06', '坡度混合：陡坡偏岩石、缓坡偏土壤/草地', 'materialWeightsAt(高坡度 68° vs 缓坡 5°, slope)', '陡坡 rock 权重大于缓坡；缓坡 soil+grass 权重大于陡坡', () => {
  const base = { elevation_m: 200, z_min_m: 0, z_max_m: 400, aspect_deg: 180 };
  const steep = S.materialWeightsAt(Object.assign({}, base, { slope_deg: 68 }), 'slope');
  const gentle = S.materialWeightsAt(Object.assign({}, base, { slope_deg: 5 }), 'slope');
  return { ok: steep.weights.rock > gentle.weights.rock && (gentle.weights.soil + gentle.weights.grass) > (steep.weights.soil + steep.weights.grass), detail: { steep: steep.weights, gentle: gentle.weights } };
}, '只证明坡度阈值混合公式符合设计；不证明真实风化/植被关系');
R.ok('T6-04', 'TERR-06', '高程混合：高海拔偏岩石/裸岩、低海拔偏草地', 'materialWeightsAt(elev=360m vs 80m, elevation)', '高海拔 rock 权重显著高于低海拔；低海拔 grass 更高', () => {
  const base = { slope_deg: 12, z_min_m: 0, z_max_m: 400, aspect_deg: 180 };
  const high = S.materialWeightsAt(Object.assign({}, base, { elevation_m: 360 }), 'elevation');
  const low = S.materialWeightsAt(Object.assign({}, base, { elevation_m: 80 }), 'elevation');
  return { ok: high.weights.rock > low.weights.rock + 0.3 && low.weights.grass > high.weights.grass + 0.3, detail: { high: high.weights, low: low.weights } };
}, '仅证明高程混合规则；不代表垂直植被带真实分布');
R.ok('T6-05', 'TERR-06', '朝向混合：南坡/北坡权重差异', 'materialWeightsAt(aspect 180° vs 0°, aspect)', '北坡 grass 权重高于南坡；南坡 soil/rock 权重更高', () => {
  const base = { slope_deg: 25, elevation_m: 180, z_min_m: 0, z_max_m: 400 };
  const south = S.materialWeightsAt(Object.assign({}, base, { aspect_deg: 180 }), 'aspect');
  const north = S.materialWeightsAt(Object.assign({}, base, { aspect_deg: 0 }), 'aspect');
  return { ok: north.weights.grass > south.weights.grass && south.weights.soil > north.weights.soil && south.weights.rock > north.weights.rock, detail: { south: south.weights, north: north.weights } };
}, '仅证明朝向权重公式；不代表真实微气候/水分模型');
R.ok('T6-06', 'TERR-06', '高度+坡度联合混合及材质过渡连续性', 'materialBlendReport(talus_apron, height_slope/combined)', '权重和误差<2e-4；相邻顶点最大权重变化<=0.9（陡崖几何跃变）；无负权重；陡坡/崖壁 rock 主导比例高', () => {
  const hs = S.materialBlendReport(grid, 'height_slope');
  const cb = S.materialBlendReport(grid, 'combined');
  const rockSteep = S.materialWeightsAt({ slope_deg: 72, elevation_m: 350, z_min_m: 0, z_max_m: 400, aspect_deg: 180 }, 'combined');
  const neg = hs.samples.some(s => Object.values(s.weights).some(w => w < 0)) || cb.samples.some(s => Object.values(s.weights).some(w => w < 0));
  return { ok: hs.ok && cb.ok && hs.neighbor_transition_ok && cb.neighbor_transition_ok && !neg && rockSteep.weights.rock > 0.5 && rockSteep.dominant === 'rock', detail: { height_slope: { ok: hs.ok, neighbor_transition_ok: hs.neighbor_transition_ok, counts: hs.counts, max_delta: hs.max_neighbor_weight_delta, sum_err: hs.weight_sum_max_error }, combined: { ok: cb.ok, neighbor_transition_ok: cb.neighbor_transition_ok, counts: cb.counts, max_delta: cb.max_neighbor_weight_delta, sum_err: cb.weight_sum_max_error }, negative_weights: neg, high_steep_combined: rockSteep.weights } };
}, '只证明权重过渡在网格上平滑有界且无非负缺陷；不证明跨引擎着色器无接缝');
R.ok('T6-07', 'TERR-06', '材质接缝控制：同一世界坐标跨 tile 权重一致', 'seamConsistencyCheck(combined) 与 5 种模式', 'tile 索引/边界变化不影响权重，max_delta=0', () => {
  const modes = ['elevation', 'slope', 'aspect', 'height_slope', 'combined'];
  const det = modes.map(m => ({ mode: m, check: S.seamConsistencyCheck(m) }));
  return { ok: det.every(d => d.check.ok && d.check.max_delta === 0), detail: det.map(d => ({ mode: d.mode, max_delta: d.check.max_delta, ok: d.check.ok })) };
}, '仅证明权重计算与世界坐标/纯函数一致；不证明实际 UV 贴图接缝或纹理过滤');
R.ok('T6-08', 'TERR-06', '三平面投影（Triplanar Mapping）权重与连续性', 'triplanarSample 法线 [0,0,1]、倾斜法线；triplanarContinuityCheck', '竖直法线 z 权重=1；倾斜法线三轴权重和为 1 且均>0；相同世界坐标跨 tile UV 一致', () => {
  const flat = S.triplanarSample([10, 20, 30], [0, 0, 1], 0.12);
  const tilted = S.triplanarSample([10, 20, 30], [0.45, -0.35, 0.82], 0.12);
  const cont = S.triplanarContinuityCheck(0.12);
  const sum = tilted.weights.x + tilted.weights.y + tilted.weights.z;
  return { ok: flat.dominant === 'z' && flat.weights.z > 0.99 && Math.abs(sum - 1) < 1e-3 && tilted.weights.x > 0 && tilted.weights.y > 0 && tilted.weights.z > 0 && cont.ok, detail: { flat, tilted, continuity: cont } };
}, '只证明三平面权重/投影 UV 数学连续性；不证明 GPU 三平面采样实现或纹理尺度在成片中的观感');
R.ok('T6-09', 'TERR-06', '岩层、节理、裂隙教学表达', 'rockStructureSummary(talus_apron) + rockStructureAt 不同高程', '至少 2 个岩层索引；节理/裂隙密度可计算且随坡度变化；block_size_proxy 有效', () => {
  const sum = S.rockStructureSummary(grid);
  const a = S.rockStructureAt({ x_m: 10, y_m: 10, z_m: 5, slope_deg: 5 });
  const b = S.rockStructureAt({ x_m: 12, y_m: 22, z_m: 65, slope_deg: 70 });
  return { ok: sum.ok && a.strata_index !== b.strata_index && b.fracture_density > a.fracture_density && a.block_size_proxy_m > 0, detail: { summary: sum, low_sample: a, steep_sample: b } };
}, '仅证明岩层/节理/裂隙教学参数表达；不代表真实地质产状、节理测量或岩体质量分级');
R.check('T6-10', 'TERR-06', '非法材质模式/网格/材质名明确拒绝', '调用未知混合模式、非有限网格、未知材质', '未知模式/材质抛错；含 null 网格 classifySurface 抛错', (() => {
  const errs = {};
  try { S.materialWeightsAt({ slope_deg: 10, elevation_m: 10, z_min_m: 0, z_max_m: 100 }, 'magic'); errs.mode = 'NO_ERROR'; } catch (e) { errs.mode = e.message; }
  try { S.pbrParameters('water'); errs.material = 'NO_ERROR'; } catch (e) { errs.material = e.message; }
  const bad = { width: 2, height: 2, cell_size_m: 1, data: [0, null, 1, 2] };
  try { S.classifySurface(bad, 'combined'); errs.grid = 'NO_ERROR'; } catch (e) { errs.grid = e.message; }
  return errs;
})(), (() => { let a = false, b = false, c = false; try { S.materialWeightsAt({ slope_deg: 10, elevation_m: 10, z_min_m: 0, z_max_m: 100 }, 'magic'); } catch (e) { a = true; } try { S.pbrParameters('water'); } catch (e) { b = true; } try { S.classifySurface({ width: 2, height: 2, cell_size_m: 1, data: [0, null, 1, 2] }, 'combined'); } catch (e) { c = true; } return a && b && c; })(), '只证明输入校验；不证明着色器运行时容错');
const s = R.write('terr06_tests.json', { course: 'TERR-06', branch: P.meta.branch });
process.exit(s.ok ? 0 : 1);