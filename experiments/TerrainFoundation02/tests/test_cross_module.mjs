// TASK-C 跨模块集成测试：GEN-TER + 地形网格 + GEN-ROAD + GEN-WAT + GEN-CMP
import { createRequire } from 'node:module';
import { createRecorder } from './test_utils.mjs';
const require = createRequire(import.meta.url);
const W = require('../src/core/water_system.js');
const X = require('../src/generic/terrain27_cross_modules.js');
const M = require('../../TerrainFoundation01/src/core/terrain_mesh.js');
const G = require('../../TerrainFoundation01/src/core/elevation_grid.js');
const R = createRecorder('TASK-C cross module integration');
const riverScene = W.generateRiverScene();
const grid = riverScene.grid;
let scene;
R.ok('XM-01', '跨模块', '地形 + 道路 + 河流 + 组合器场景可构建', 'composeCrossModuleScene(riverScene.grid)', 'GEN-CMP finalize ok；GEN-TER/ROAD/WAT 校验均 ok；3 个模块登记', () => {
  scene = X.composeCrossModuleScene(grid);
  const s = X.crossModuleRegressionSummary(scene);
  return { ok: scene.finalize.ok && s.ok && scene.finalize.summary.modules === 3 && scene.validations.gen_ter_01.ok && scene.validations.gen_road_01.ok && scene.validations.gen_wat_01.ok, detail: { finalize: scene.finalize, validations: scene.validations, regression_summary: s, counts: scene.component_counts, modules: scene.modules } };
}, '仅证明教学地形/道路/河流通用模块能够组合；不证明真实场地、道路规范或水力安全');
R.ok('XM-02', '跨模块', 'GEN-ROAD 道路与地形高程贴合', 'road_terrain_contact 9 个采样点比较高程', '最大竖向间隙 <= 0.05m（道路位于台地剖面）', () => {
  const c = scene.road_terrain_contact;
  return { ok: c.ok && c.max_vertical_gap_m <= c.tolerance_m && c.samples.length === 9, detail: { max_gap_m: c.max_vertical_gap_m, tolerance_m: c.tolerance_m, samples: c.samples.map(s => ({ x: s.x_m, gap: s.vertical_gap_m })) } };
}, '只证明线性道路落在平坦台地网格高程上；不证明复杂山地道路纵断面/横断面贴合与土方');
R.ok('XM-03', '跨模块', 'GEN-WAT 河流与地形切入关系', 'river_terrain_relation 检查河谷中心与两岸', '河谷中心地形低于水位，两侧岸高于水位 1m 以上', () => {
  const r = scene.river_terrain_relation;
  return { ok: r.ok && r.channel_incised && r.banks_above_water, detail: r };
}, '只证明水体与地形几何关系；不证明水文流量、汇流或淹没计算');
R.ok('XM-04', '跨模块', '组合场景构件 ID 唯一且关系引用有效', '遍历 composer.components / relations 与 finalize errors', '无重复 ID；每条 relation from/to 存在；关系数>=2', () => {
  const ids = scene.composer.components.map(c => c.id), set = new Set(ids);
  const dup = ids.length - set.size;
  const badRel = scene.composer.relations.filter(r => !set.has(r.from) || !set.has(r.to));
  return { ok: dup === 0 && badRel.length === 0 && scene.composer.relations.length >= 2 && scene.finalize.errors.length === 0, detail: { components: ids.length, unique_ids: set.size, duplicate_count: dup, relations: scene.composer.relations, bad_relations: badRel } };
}, '只证明组合器命名空间与引用完整性；不证明几何不相交或真实空间冲突');
R.ok('XM-05', '跨模块', '地形栅格与组合网格契约一致', '比较 GEN-TER-01 profile patches 数与源网格宽度；验证高度网格', 'profile patches = 49（与源栅格宽一致）；地形网格 49×49 验证通过；水面组件与河流参数对应', () => {
  const mv = M.validateMesh(M.buildRegularMesh(grid, { step: 1 }));
  const waterComp = scene.composer.components.find(c => c.type === 'water_surface');
  const bedDepthM = waterComp ? waterComp.attrs.water_depth_mm / 1000 : null;
  return { ok: scene.profile_terrain.profile.length === grid.width && mv.ok && !!waterComp && bedDepthM > 0 && scene.composer.components.some(c => c.type === 'terrain_patch') && scene.composer.components.some(c => c.type === 'road_lane'), detail: { profile_patches: scene.profile_terrain.profile.length, grid_width: grid.width, mesh_ok: mv.ok, water_depth_m: bedDepthM, terrain_patches: scene.component_counts.terrain_patches, road_components: scene.component_counts.road_components } };
}, '只证明适配器输出契约一致；不证明坐标单位在更多模块间完全统一');
R.check('XM-06', '跨模块', '非法跨模块输入明确拒绝', '非有限网格、道路端点越界、非法行号适配', '3 类调用均抛错', (() => {
  const bad = { width: 3, height: 3, cell_size_m: 10, data: [0, 0, null, 0, 0, 0, 0, 0, 0], id: 'BAD' };
  const res = {};
  try { X.composeCrossModuleScene(bad); res.nonfinite = 'NO_ERROR'; } catch (e) { res.nonfinite = e.message; }
  try { X.composeCrossModuleScene(grid, { road_x_from_m: -10, road_x_to_m: 100 }); res.road_outside = 'NO_ERROR'; } catch (e) { res.road_outside = e.message; }
  try { X.composeCrossModuleScene(grid, { terrain_row: 999 }); res.row_out_of_range = 'NO_ERROR'; } catch (e) { res.row_out_of_range = e.message; }
  return res;
})(), (() => { const bad = { width: 3, height: 3, cell_size_m: 10, data: [0, 0, null, 0, 0, 0, 0, 0, 0], id: 'BAD' }; const f = fn => { try { fn(); return false; } catch (e) { return true; } }; return f(() => X.composeCrossModuleScene(bad)) && f(() => X.composeCrossModuleScene(grid, { road_x_from_m: -10, road_x_to_m: 100 })) && f(() => X.composeCrossModuleScene(grid, { terrain_row: 999 })); })(), '只证明输入异常路径；不证明任意错误恢复能力');
const s = R.write('cross_module_tests.json', { task: 'TASK-C', branch: 'learning/terrain-foundation-02' });
process.exit(s.ok ? 0 : 1);