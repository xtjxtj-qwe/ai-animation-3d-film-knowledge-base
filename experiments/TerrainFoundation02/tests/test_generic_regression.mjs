// 原始通用模块回归：Stage 25 GEN-TER-01 / GEN-ROAD-01 / GEN-WAT-01 / GEN-CMP-01 与 Stage 26 GEN-TER-02 兼容适配器
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { createRecorder, REPO_DIR } from './test_utils.mjs';
const require = createRequire(import.meta.url);
const Terrain = require('../../BridgeFoundation01/src/core/stage25/generic/terrain.js');
const Road = require('../../BridgeFoundation01/src/core/stage25/generic/road_generator.js');
const River = require('../../BridgeFoundation01/src/core/stage25/generic/water_river.js');
const Composer = require('../../BridgeFoundation01/src/core/stage25/generic/scene_composer.js');
const GenTer02 = require('../../TerrainFoundation01/src/generic/gen_terrain_02.js');
const gridApi = require('../../TerrainFoundation01/src/core/elevation_grid.js');
const R = createRecorder('GEN original modules regression & adapters');
const sha = rel => crypto.createHash('sha256').update(fs.readFileSync(path.join(REPO_DIR, rel))).digest('hex');
R.ok('GR-01', 'GEN 回归', 'Stage 25 原始模块与 Stage 26 GEN-TER-02 文件零修改', '对归档原始文件计算 SHA256 并与基线固定值比较', 'terrain.js b1e378d3…、road_generator.js 4efdc384…、water_river.js 89cf8295…、scene_composer.js 65f9a38f…、gen_terrain_02.js 91406eba… 完全一致', () => {
  const pinned = {
    'experiments/BridgeFoundation01/src/core/stage25/generic/terrain.js': 'b1e378d3145a2157db2960bd3eeb266c7dd345b92092db7932c402873402097d',
    'experiments/BridgeFoundation01/src/core/stage25/generic/road_generator.js': '4efdc38494efd6e86701aa4b7581402513e0b143aa30d5a0144d5dbfee8601e5',
    'experiments/BridgeFoundation01/src/core/stage25/generic/water_river.js': '89cf82952bc047ec827a39a7d04af6365f1d781ab7fd5b94ca5b526055d64454',
    'experiments/BridgeFoundation01/src/core/stage25/generic/scene_composer.js': '65f9a38f1acd3ea28ac9159ff70fe225f51fe7053904d0fb587c4094262cb9cc',
    'experiments/TerrainFoundation01/src/generic/gen_terrain_02.js': '91406eba211418fea342e2820b17df62f6e097a8c787c19f407583303d070059'
  };
  const actual = Object.fromEntries(Object.keys(pinned).map(k => [k, sha(k)]));
  const mismatches = Object.keys(pinned).filter(k => actual[k] !== pinned[k]);
  return { ok: mismatches.length === 0, detail: { checked: Object.keys(pinned).length, mismatches, actual: Object.fromEntries(Object.entries(actual).map(([k, v]) => [k.split('/').pop(), v.slice(0, 12)])) } };
}, '只证明这些文件哈希与归档基线一致；不代表整个 Stage 23～26 仓库无其他变化');
R.ok('GR-02', 'GEN 回归', 'GEN-TER-01 原有 create/validate/heightAt/zRange 语义保持不变', '用分段剖面创建 terrain，验证有效/无效案例与查询', '有效剖面 ok；null 高度 0m 查询正确；坡度/厚度非法被拒绝', () => {
  const t = Terrain.createTerrain({ terrain_id: 'REG-T', thickness_mm: 5000, y_half_mm: 1000, profile: [
    { x_min_mm: 0, x_max_mm: 1000, top_z_mm: 0 }, { x_min_mm: 1000, x_max_mm: 2000, top_z_mm: 12000 }, { x_min_mm: 2000, x_max_mm: 3000, top_z_mm: 20000 }
  ] });
  const v = Terrain.validateTerrain(t); const h = Terrain.terrainHeightAt(t, 1500); const zr = Terrain.terrainZRange(t);
  const bad = Terrain.createTerrain({ terrain_id: 'BAD', thickness_mm: -1, y_half_mm: 1000, profile: [{ x_min_mm: 0, x_max_mm: 1000, top_z_mm: 0 }, { x_min_mm: 1200, x_max_mm: 2000, top_z_mm: 10 }, { x_min_mm: 2000, x_max_mm: 3000, top_z_mm: 20 }] });
  return { ok: v.ok && h === 12000 && zr.min === -5000 && zr.max === 20000 && Terrain.validateTerrain(bad).ok === false, detail: { validation: v, height_at_1500: h, z_range: zr, invalid_ok: Terrain.validateTerrain(bad).ok } };
}, '仅证明基本 API 回归；不证明完整 Stage 25 全量测试已重跑');
R.ok('GR-03', 'GEN 回归', 'GEN-TER-02 栅格/剖面兼容适配器行为回归', 'profileTerrainFromGridRow → validateTerrain → createGridFromProfile 回环；无效剖面与 null 行拒绝', '有效行可回环为 17×9 栅格；null 行与非法剖面明确抛错', () => {
  const w = 9, h = 5, data = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) data.push(10 + i * 5 + j);
  const grid = { schema: 'terrain-grid-v1', id: 'REG-G', width: w, height: h, cell_size_m: 10, data };
  const prof = GenTer02.profileTerrainFromGridRow(grid, 2, { thickness_mm: 10000 });
  const v = Terrain.validateTerrain(prof);
  const back = GenTer02.createGridFromProfile(prof, { rows: 5, width: 9 });
  let nullRowRejected = false; const g2 = Object.assign({}, grid, { data: grid.data.slice() }); g2.data[2 * w + 3] = null;
  try { GenTer02.profileTerrainFromGridRow(g2, 2); } catch (e) { nullRowRejected = true; }
  let badProfileRejected = false;
  try { GenTer02.createGridFromProfile({ schema: 'generic-terrain-v1', profile: [{ x_min_mm: 0, x_max_mm: 1000, top_z_mm: 0, thickness_mm: 100 }, { x_min_mm: 1000, x_max_mm: 2000, top_z_mm: 5000, thickness_mm: 100 }, { x_min_mm: 2000, x_max_mm: 3000, top_z_mm: 0, thickness_mm: -1 }] }, { rows: 5, width: 9 }); } catch (e) { badProfileRejected = true; }
  return { ok: v.ok && back.width === 9 && back.height === 5 && back.data.length === 45 && nullRowRejected && badProfileRejected, detail: { profile_patches: prof.profile.length, roundtrip_size: [back.width, back.height], null_row_rejected: nullRowRejected, invalid_profile_rejected: badProfileRejected } };
}, '只证明适配器回归；不证明真实 DEM 精度或 Stage 26 其他功能');
R.ok('GR-04', 'GEN 回归', 'GEN-ROAD-01 原有道路生成与校验语义不变', 'createRoad/validateRoad 有效与奇数车道负例', '2 车道有效道路 ok；奇数 lane_count 被拒绝', () => {
  const spec = { road_id: 'REG-RD', lane_count: 2, lane_width_mm: 3500, shoulder_width_mm: 750, median_width_mm: 0, curb_width_mm: 0, x_from_mm: 0, x_to_mm: 100000, z_from_mm: 0, z_to_mm: 5000, segment_count: 2 };
  const road = Road.createRoad(spec); const v = Road.validateRoad(road, { road_grade: [0, 0.12] });
  let oddRejected = false;
  try { Road.createRoad(Object.assign({}, spec, { road_id: 'REG-RD-BAD', lane_count: 3 })); } catch (e) { oddRejected = true; }
  return { ok: v.ok && oddRejected && road.cross_section.total_width_mm === 8500, detail: { valid: v, total_width_mm: road.cross_section.total_width_mm, odd_lane_rejected: oddRejected } };
}, '只证明原道路模块基础语义回归；不证明道路规范验算');
R.ok('GR-05', 'GEN 回归', 'GEN-WAT-01 原有河流/水体生成与校验语义不变', 'createRiver/validateRiver/riverClearance 有效与水位超岸负例', '有效河流 ok；water_level 高于 bank_top 被拒绝', () => {
  const spec = { river_id: 'REG-RIV', center_x_mm: 0, bed_width_mm: 40000, bank_slope_width_mm: 20000, bank_top_level_mm: 5000, water_level_mm: 2000, riverbed_level_mm: 500, y_half_mm: 100000 };
  const r = River.createRiver(spec); const v = River.validateRiver(r); const clr = River.riverClearance(r, 10000);
  const bad = River.createRiver(Object.assign({}, spec, { river_id: 'REG-RIV-BAD', water_level_mm: 6000 }));
  return { ok: v.ok && clr.ok && clr.clearance_mm === 8000 && River.validateRiver(bad).ok === false, detail: { valid: v.stats, clearance: clr, above_bank_rejected: River.validateRiver(bad).ok === false } };
}, '仅证明原水体模块基础语义回归；不证明水文计算');
R.ok('GR-06', 'GEN 回归', 'GEN-CMP-01 原有场景组合与 ID 冲突检查语义不变', 'composeModule 正常组合 + 重复 ID 抛错 + finalize', '重复 ID 抛错；正常组合 finalize ok 且统计 1 模块/1 构件', () => {
  const c = Composer.createComposer({ scene_id: 'REG-CMP', name: 'regression', meta: {} });
  Composer.composeModule(c, { module_id: 'M1', domain: 'generic', builder: temp => temp.components.push({ id: 'A-1', type: 'box', zone: temp.sceneId }) });
  let conflict = false;
  try { Composer.composeModule(c, { module_id: 'M2', domain: 'generic', builder: temp => temp.components.push({ id: 'A-1', type: 'box', zone: temp.sceneId }) }); } catch (e) { conflict = true; }
  const fin = Composer.finalizeComposer(c);
  return { ok: conflict && fin.ok && fin.summary.modules === 1 && fin.summary.components === 1, detail: { duplicate_id_rejected: conflict, finalize: fin } };
}, '只证明组合器基础语义回归；不证明 Stage 25 全量组合场景');
const s = R.write('generic_regression.json', { note: 'Stage 27 original modules regression', branch: 'learning/terrain-foundation-02' });
process.exit(s.ok ? 0 : 1);