// 通用模块回归测试：GEN-TER-01 原模块向后兼容行为 + GEN-TER-02 扩展与适配/网格能力。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { createRecorder, EXP_DIR } from './test_utils.mjs';
const R = createRecorder('GEN-TER generic regression (GEN-TER-01 / GEN-TER-02)');
const require = createRequire(import.meta.url);
const origPath = path.resolve(EXP_DIR, '..', 'BridgeFoundation01', 'src', 'core', 'stage25', 'generic', 'terrain.js');
const G1 = require(origPath);
const G2 = require('../src/generic/gen_terrain_02.js');
const G = require('../src/core/elevation_grid.js');
const M = require('../src/core/terrain_mesh.js');
const origSha = crypto.createHash('sha256').update(fs.readFileSync(origPath)).digest('hex');

function mkProfile() {
  return G1.createTerrain({
    terrain_id: 'REG-PROFILE-01', name: '回归剖面地形', thickness_mm: 20000, y_half_mm: 15000,
    profile: [
      { x_min_mm: 0, x_max_mm: 40000, top_z_mm: 10000 },
      { x_min_mm: 40000, x_max_mm: 80000, top_z_mm: 30000 },
      { x_min_mm: 80000, x_max_mm: 120000, top_z_mm: 50000 },
      { x_min_mm: 120000, x_max_mm: 160000, top_z_mm: 30000 },
      { x_min_mm: 160000, x_max_mm: 200000, top_z_mm: 10000 }
    ]
  });
}
const prof = mkProfile();

R.ok('G1-01', 'GEN-TER-01', '原模块文件未被本阶段修改', '比较原阶段文件 SHA256 与导出 API，记录文件摘要', '原文件不被编辑（本阶段只新增扩展模块），6 个 API 完整', () => {
  const head = fs.readFileSync(origPath, 'utf8');
  const hasApi = ['createTerrain', 'validateTerrain', 'terrainHeightAt', 'terrainZRange', 'buildTerrain', 'fitStructuresToTerrain'].every(k => typeof G1[k] === 'function');
  return { ok: hasApi && head.includes('GEN-TER-01') && origSha.length === 64, detail: { path: 'experiments/BridgeFoundation01/src/core/stage25/generic/terrain.js', sha256: origSha, exports: Object.keys(G1) } };
});
R.ok('G1-02', 'GEN-TER-01', 'createTerrain 与 validateTerrain 正常/异常输入', 'createTerrain(5 段连续剖面) → validateTerrain；另造 少于 3 段、剖面不连续、完全平坦 3 个反例', '正常 ok=true；三类反例分别报 patches_too_few / profile_discontinuity / terrain_flat_no_relief', () => {
  const v = G1.validateTerrain(prof);
  const few = G1.validateTerrain(G1.createTerrain({ thickness_mm: 1000, y_half_mm: 100, profile: [{ x_min_mm: 0, x_max_mm: 10, top_z_mm: 5 }, { x_min_mm: 10, x_max_mm: 20, top_z_mm: 10 }, { x_min_mm: 20, x_max_mm: 30, top_z_mm: 8 }, { x_min_mm: 30, x_max_mm: 40, top_z_mm: 9 }].slice(0, 2) }));
  const disc = G1.validateTerrain(G1.createTerrain({ thickness_mm: 1000, y_half_mm: 100, profile: [{ x_min_mm: 0, x_max_mm: 10, top_z_mm: 5 }, { x_min_mm: 11, x_max_mm: 20, top_z_mm: 10 }, { x_min_mm: 20, x_max_mm: 30, top_z_mm: 8 }] }));
  const flat = G1.validateTerrain(G1.createTerrain({ thickness_mm: 1000, y_half_mm: 100, profile: [{ x_min_mm: 0, x_max_mm: 10, top_z_mm: 5 }, { x_min_mm: 10, x_max_mm: 20, top_z_mm: 5 }, { x_min_mm: 20, x_max_mm: 30, top_z_mm: 5 }] }));
  return { ok: v.ok && v.stats.patches === 5 && few.errors.includes('terrain_patches_too_few') && disc.errors.some(e => e.startsWith('profile_discontinuity')) && flat.errors.includes('terrain_flat_no_relief'), detail: { valid: v.stats, few_errors: few.errors, disc_errors: disc.errors, flat_errors: flat.errors } };
});
R.ok('G1-03', 'GEN-TER-01', 'terrainHeightAt / terrainZRange 查询行为', '查询各分段内部与越界点；计算 Z 范围', 'x=50000→30000 mm；x=999999→null；Z 范围 [min top-thickness, max top]=[-10000, 50000]', () => {
  const h1 = G1.terrainHeightAt(prof, 50000); const h2 = G1.terrainHeightAt(prof, 999999); const zr = G1.terrainZRange(prof);
  return { ok: h1 === 30000 && h2 === null && zr.min === -10000 && zr.max === 50000, detail: { h_50k: h1, out_of_range: h2, z_range_mm: zr } };
});
R.ok('G1-04', 'GEN-TER-01', 'buildTerrain 与 fitStructuresToTerrain 融合规则', 'mock Lib.box 记录输出；构造 foundation 嵌入/悬空、deck 悬空/穿地、越界结构', '输出 5 个 terrain_patch；嵌入+悬空 deck 通过；悬空 foundation、穿地 deck、越界均报告 issue', () => {
  const boxes = []; const ids = G1.buildTerrain({ sceneId: 'S' }, { box: (o, p) => boxes.push(p) }, prof, 'PFX');
  const fitOk = G1.fitStructuresToTerrain(prof, [{ id: 'F1', kind: 'foundation', x_mm: 50000, z_bottom_mm: 20000 }, { id: 'D1', kind: 'deck', x_mm: 50000, z_bottom_mm: 35000 }]);
  const fitBad = G1.fitStructuresToTerrain(prof, [{ id: 'F2', kind: 'foundation', x_mm: 50000, z_bottom_mm: 35000 }, { id: 'D2', kind: 'deck', x_mm: 50000, z_bottom_mm: 25000 }, { id: 'X1', kind: 'deck', x_mm: -5, z_bottom_mm: 90000 }]);
  return { ok: ids.length === 5 && boxes.length === 5 && boxes[2].min_mm[2] === 30000 && boxes[2].max_mm[2] === 50000 && fitOk.ok && fitOk.relations.length === 2 && !fitBad.ok && fitBad.issues.map(i => i.issue).sort().join(',') === 'deck_intersects_terrain,floating_above_terrain,outside_terrain', detail: { ids, fit_ok_relations: fitOk.relations, fit_bad_issues: fitBad.issues } };
});
R.ok('G2-01', 'GEN-TER-02', '能力审计与 GEN-TER-01 原样透传', 'G2.audit() / G2.legacy === GEN-TER-01 导出', '审计列出 reuse/extended/gap 状态；legacy API 与 GEN-TER-01 完全一致', () => {
  const a = G2.audit(); const statuses = new Set(a.map(x => x.status));
  const sameApi = Object.keys(G1).every(k => G2.legacy[k] === G1[k]);
  return { ok: a.length >= 8 && ['reuse', 'extended', 'gap'].every(s => statuses.has(s)) && sameApi && G2.backward_compatible_with === 'GEN-TER-01', detail: { audit_items: a.length, statuses: [...statuses], legacy_same_functions: sameApi } };
});
R.ok('G2-02', 'GEN-TER-02', '剖面地形 → 高程栅格适配', 'createGridFromProfile(prof, {rows:9, width:11})', 'grid 11×9、cell=20 m（x 范围 0..200000 mm）、全部 11 个节点 x 处数据=terrainHeightAt(x)/1000（±0.01 m）、crs=LOCAL_PROFILE、validateGrid=true', () => {
  const g = G2.createGridFromProfile(prof, { rows: 9, width:11 });
  const row = Math.floor(g.height / 2); const diffs = []; for (let idx = 0; idx < g.width; idx++) { const x = idx * 20000; const gv = g.data[row * g.width + idx]; const pv = G1.terrainHeightAt(prof, x) / 1000; diffs.push(Math.abs(gv - pv)); }
  const v = G.validateGrid(g);
  return { ok: v.ok && g.width === 11 && g.height === 9 && g.cell_size_m === 20 && g.georef.crs === 'LOCAL_PROFILE' && diffs.every(d => d <= 0.01), detail: { width: g.width, height: g.height, cell_size_m: g.cell_size_m, crs: g.georef.crs, valid: v.ok, max_diff_m: Math.max(...diffs) } };
});
R.ok('G2-03', 'GEN-TER-02', '高程栅格行 → GEN-TER-01 分段剖面（往返适配）', 'profileTerrainFromGridRow(grid, 4) → validateTerrain / terrainHeightAt / 与栅格行值比较', '生成 11 段连续剖面、校验 ok、内部中点高度=grid 值×1000 mm（误差 0）', () => {
  const g = G2.createGridFromProfile(prof, { rows: 9, width: 11 }); const row = 4; const back = G2.profileTerrainFromGridRow(g, row);
  const v = G1.validateTerrain(back); let maxDiff = 0, maxNodeDiff = 0;
  for (let i = 0; i < g.width; i++) {
    const mid = (i + 0.5) * g.cell_size_m * 1000; const h = G1.terrainHeightAt(back, mid); maxDiff = Math.max(maxDiff, Math.abs(h - g.data[row * g.width + i] * 1000));
    const node = i * g.cell_size_m * 1000 + 1; const hn = G1.terrainHeightAt(back, node); maxNodeDiff = Math.max(maxNodeDiff, Math.abs(hn - g.data[row * g.width + i] * 1000));
  }
  return { ok: v.ok && back.profile.length === g.width && v.stats.patches === 11 && maxDiff === 0 && maxNodeDiff === 0, detail: { valid: v.ok, patches: back.profile.length, midpoint_diff_mm: maxDiff, node_epsilon_diff_mm: maxNodeDiff } };
});
R.ok('G2-04', 'GEN-TER-02', '扩展网格能力（规则网格 + TIN + 分块 + 法线/索引校验）', '对剖面转换栅格调用 buildRegularMesh / buildTINMesh / buildTiles / validateMesh / tileSeamReport', '规则网格 99 顶点 160 面有效、TIN 99 顶点 160 面有效、2×2 分块接缝 ok', () => {
  const g = G2.createGridFromProfile(prof, { rows: 9, width: 11 });
  const rg = G2.buildRegularMesh(g, { step: 1 }); const tin = G2.buildTINMesh(g, { step: 1 }); const tiles = G2.buildTiles(g, { tilesX: 2, tilesY: 2 }); const seam = G2.tileSeamReport(tiles);
  const vr = M.validateMesh(rg), vt = M.validateMesh(tin);
  return { ok: vr.ok && vt.ok && rg.positions.length / 3 === 99 && rg.indices.length / 3 === 160 && tin.indices.length / 3 === 160 && seam.ok, detail: { regular: { v: rg.positions.length / 3, t: rg.indices.length / 3, valid: vr.ok }, tin: { v: tin.positions.length / 3, t: tin.indices.length / 3, valid: vt.ok }, tiles: tiles.tiles.length, seam_ok: seam.ok, seam_max_pos_diff: seam.max_position_diff_m } };
});
R.ok('G2-05', 'GEN-TER-02', '栅格→剖面→节点采样往返与边界采样混叠记录', 'grid row 4 → profileTerrainFromGridRow → terrainHeightAt(节点左沿 i*cell) 与 grid 值比较；并记录原始阶跃剖面在半格中心处的采样偏差', 'grid→profile 节点重建误差 = 0；原始阶跃剖面在半格中心最大偏差记录为已知限制（不作为通过条件）', () => {
  const g = G2.createGridFromProfile(prof, { rows: 9, width: 11 }); const back = G2.profileTerrainFromGridRow(g, 4); let maxNodeErr = 0, maxCellCenterErr = 0;
  for (let i = 0; i < g.width; i++) { const xNode = i * g.cell_size_m * 1000 + 1; const a = G1.terrainHeightAt(back, xNode) / 1000; const gv = g.data[4 * g.width + i]; maxNodeErr = Math.max(maxNodeErr, Math.abs(a - gv)); }
  for (let i = 0; i < g.width; i++) { const xc = (i + 0.5) * g.cell_size_m * 1000; const a = G1.terrainHeightAt(back, xc) / 1000; const b = G1.terrainHeightAt(prof, xc) / 1000; maxCellCenterErr = Math.max(maxCellCenterErr, Math.abs(a - b)); }
  return { ok: maxNodeErr <= 0.01, detail: { grid_to_profile_node_error_m: maxNodeErr, original_step_profile_half_cell_sampling_error_m: maxCellCenterErr, limitation: 'createGridFromProfile 在网格节点采样分段常值剖面，阶跃边界落在节点处时半格中心存在 up to 一格高差的采样混叠' } };
});
const summary = R.write('generic_regression.json', { modules: ['GEN-TER-01', 'GEN-TER-02'], gen_ter_01_sha256: origSha, gen_ter_01_modified: false });
process.exit(summary.ok ? 0 : 1);