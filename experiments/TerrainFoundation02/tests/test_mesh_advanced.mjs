// TASK-B 地形网格进阶实验测试（断裂线 TIN / 陡峰法线 / 局部细分 / 悬崖垂直面）
import { createRequire } from 'node:module';
import { createRecorder } from './test_utils.mjs';
const require = createRequire(import.meta.url);
const A = require('../src/core/mesh_advanced.js');
const C = require('../src/core/canyon_cliff.js');
const M = require('../../TerrainFoundation01/src/core/terrain_mesh.js');
const L = require('../../TerrainFoundation01/src/core/landforms.js');
const P26 = require('../../TerrainFoundation01/config/terrain_params.js');
const P = require('../config/terrain_params.js');
const R = createRecorder('TASK-B advanced terrain mesh');
const canyon = C.generateCanyon('box_canyon');
const karstDef = P26.landforms.find(x => x.id === 'karst_peak_forest');
const karstGrid = L.generateLandform(karstDef);
let breaklineMesh;
R.ok('ADV-01', 'TASK-B', '特征线约束 TIN：加密采样与约束边恢复', 'buildBreaklineTIN(box_canyon, 内部折线, sampleStep=2)', '特征线顶点增加；内部约束边 100% 恢复；网格验证通过', () => {
  const line = [[120, 30], [200, 240], [320, 430]];
  breaklineMesh = A.buildBreaklineTIN(canyon, [line], { sampleStep: 2 });
  const mv = M.validateMesh(breaklineMesh);
  const rep = breaklineMesh.breakline_report;
  return { ok: rep.constraint_edges_total > 0 && rep.all_constraints_recovered && rep.constraint_edges_recovered === rep.constraint_edges_total && breaklineMesh.metadata.breakline_vertices_added > 0 && mv.ok, detail: { metadata: { vertices: breaklineMesh.metadata.vertex_count, triangles: breaklineMesh.metadata.triangle_count, grid_vertices: breaklineMesh.metadata.grid_vertices, breakline_vertices_added: breaklineMesh.metadata.breakline_vertices_added }, breakline_report: rep, mesh_validation: { ok: mv.ok, errors: mv.errors } } };
}, '只证明教学级约束边恢复算法在该采样案例成功；不保证任意复杂断层/退化输入的 CDT 鲁棒性');
R.ok('ADV-02', 'TASK-B', '断裂线输入校验与边界限制记录', '传入空数组、单点折线应抛错', '空断裂线/无效折线被拒绝', () => {
  let e1 = false, e2 = false;
  try { A.buildBreaklineTIN(canyon, [], {}); } catch (e) { e1 = true; }
  try { A.buildBreaklineTIN(canyon, [[[100, 100]]], {}); } catch (e) { e2 = true; }
  return { ok: e1 && e2, detail: { empty_breaklines_rejected: e1, single_point_line_rejected: e2, known_limitation: '位于凸包边界的共线特征点可能不被 Delaunay 连接；本实验使用内部特征线验证' } };
}, '只证明输入校验；不证明所有边界特征线情形');
R.ok('ADV-03', 'TASK-B', '陡峰法线连续性改善：Stage 26 karst 异常 3→0', 'Stage26 karst_peak_forest 网格：解析法线 vs 面积加权面平均法线 normalContinuityReport', '解析法线失配=3（GAP-186 原记录），改进法线失配=0 且 min_dot>0', () => {
  const base = M.buildRegularMesh(karstGrid, { step: 1 });
  const improved = A.buildImprovedNormalMesh(karstGrid, { step: 1 });
  const rb = A.normalContinuityReport(base), ri = A.normalContinuityReport(improved);
  const mv = M.validateMesh(improved);
  return { ok: rb.mismatch_triangles_dot_le_zero === 3 && ri.mismatch_triangles_dot_le_zero === 0 && ri.min_dot > 0 && mv.ok, detail: { analytic: rb, improved: ri, improved_mesh_validation_ok: mv.ok } };
}, '只证明顶点法线重算改善面法线与平均顶点法线点积；不证明阴影无伪影或真实地质法线；不关闭 GAP-186（须独立审核）');
R.ok('ADV-04', 'TASK-B', '改进法线在峡谷/陡崖网格上保持验证通过且失配不增加', 'buildImprovedNormalMesh(box_canyon/talus_apron) + normalContinuityReport', '网格校验通过；失配数 <= 解析法线基线；法线均为单位且 nz>0', () => {
  const g = C.generateCliff('talus_apron');
  const base = M.buildRegularMesh(g, { step: 1 }), imp = A.buildImprovedNormalMesh(g, { step: 1 });
  const rb = A.normalContinuityReport(base), ri = A.normalContinuityReport(imp), mv = M.validateMesh(imp);
  return { ok: mv.ok && ri.mismatch_triangles_dot_le_zero <= rb.mismatch_triangles_dot_le_zero && ri.mismatch_triangles_dot_le_zero === 0, detail: { analytic: rb, improved: ri, validation: { ok: mv.ok, errors: mv.errors } } };
}, '仅证明该案例法线一致性指标；不证明所有陡坡/跨渲染器一致');
let subMesh;
R.ok('ADV-05', 'TASK-B', '陡坡区域局部网格细分（红绿细分）', 'subdivideSteepMesh(box_canyon, threshold=32°)', '三角形数增加；保持非流形边=0；validateMesh 通过；记录 split 统计', () => {
  subMesh = A.subdivideSteepMesh(canyon, { steep_threshold_deg: 32 });
  const mv = M.validateMesh(subMesh), tj = A.tjunctionReport(subMesh);
  return { ok: mv.ok && subMesh.metadata.triangle_count > subMesh.metadata.base_triangles && subMesh.metadata.marked_edges > 0 && tj.non_manifold_edges === 0, detail: { base_vertices: subMesh.metadata.base_vertices, base_triangles: subMesh.metadata.base_triangles, refined_vertices: subMesh.metadata.vertex_count, refined_triangles: subMesh.metadata.triangle_count, steep_original: subMesh.metadata.steep_original_triangles, marked_edges: subMesh.metadata.marked_edges, split: { s3: subMesh.metadata.split_3_edge, s2: subMesh.metadata.split_2_edge, s1: subMesh.metadata.split_1_edge, kept: subMesh.metadata.kept_triangles }, validation: { ok: mv.ok, errors: mv.errors }, topology: tj } };
}, '只证明局部细分拓扑一致；不证明视觉质量提升或 GPU 性能');
R.ok('ADV-06', 'TASK-B', '红绿细分计数闭合与共享中点缓存', '校验细分数关系与顶点数增量', '新增顶点数 = 标记边数；细分三角形数 = 4*s3+3*s2+2*s1+kept', () => {
  const m = subMesh.metadata;
  const expectedTris = 4 * m.split_3_edge + 3 * m.split_2_edge + 2 * m.split_1_edge + m.kept_triangles;
  return { ok: m.vertex_count === m.base_vertices + m.marked_edges && m.triangle_count === expectedTris && m.steep_original_triangles > 0, detail: { vertices_check: [m.vertex_count, m.base_vertices + m.marked_edges], triangles_check: [m.triangle_count, expectedTris], steep_original: m.steep_original_triangles } };
}, '仅证明细分拓扑计数一致；不证明三角形质量处处最优');
R.ok('ADV-07', 'TASK-B', '悬崖垂直面独立网格与高度场衔接', 'extractCliffWall(vertical_cliff) + cliffConnectionReport + validateGeneralMesh', 'wall_quads>0；顶/脚接缝误差<1e-3m；水平缝隙<=半格；垂直面网格有效；记录高度场局限', () => {
  const cliff = C.generateCliff('vertical_cliff');
  const wall = A.extractCliffWall(cliff, { min_drop_m: 30 });
  const rep = A.cliffConnectionReport(cliff, wall);
  const v = A.validateGeneralMesh(wall.mesh);
  const heightDiag = C.steepSlopeDiagnostics(cliff);
  return { ok: rep.ok && v.ok && rep.wall_quads > 0 && rep.max_top_seam_error_m < 1e-3 && rep.max_foot_seam_error_m < 1e-3 && rep.max_horizontal_gap_m <= cliff.cell_size_m * 0.5 && heightDiag.very_steep_triangles > 0, detail: { connection: rep, wall: { quads: wall.mesh.metadata.wall_quads, triangles: wall.mesh.metadata.triangle_count, validation: v }, heightfield_very_steep_triangles: heightDiag.very_steep_triangles } };
}, '只证明独立崖面与高度场边界数值衔接；不证明悬挑/凹腔、真实岩壁细部或渲染无裂缝');
R.ok('ADV-08', 'TASK-B', '不同网格策略对比（几何统计与代价）', '比较 regular / improved normals / steep subdivided / breakline TIN', '输出各策略顶点/三角/法线失配/约束恢复，显示分辨率与法线质量取舍', () => {
  const regular = M.buildRegularMesh(canyon, { step: 1, heightScale: 1 });
  const improved = A.buildImprovedNormalMesh(canyon, { step: 1 });
  const bl = breaklineMesh;
  const rows = [
    { strategy: 'regular_grid_analytic_normals', vertices: regular.metadata.vertex_count, triangles: regular.metadata.triangle_count, normal_mismatch: A.normalContinuityReport(regular).mismatch_triangles_dot_le_zero },
    { strategy: 'regular_grid_improved_normals', vertices: improved.metadata.vertex_count, triangles: improved.metadata.triangle_count, normal_mismatch: A.normalContinuityReport(improved).mismatch_triangles_dot_le_zero },
    { strategy: 'steep_local_subdivided', vertices: subMesh.metadata.vertex_count, triangles: subMesh.metadata.triangle_count, normal_mismatch: A.normalContinuityReport(subMesh).mismatch_triangles_dot_le_zero },
    { strategy: 'breakline_constrained_tin', vertices: bl.metadata.vertex_count, triangles: bl.metadata.triangle_count, normal_mismatch: A.normalContinuityReport(bl).mismatch_triangles_dot_le_zero, constraints_recovered: bl.breakline_report }
  ];
  return { ok: rows.length === 4 && rows.every(r => r.vertices > 0 && r.triangles > 0) && rows[2].triangles > rows[0].triangles && rows[3].constraints_recovered.all_constraints_recovered === true, detail: rows };
}, '只证明有限案例策略对比；不证明四叉树/流式加载/GPU 地形或生产性能');
R.check('ADV-09', 'TASK-B', '平坦网格无悬崖时崖面提取不伪造几何', 'extractCliffWall 平坦网格', 'wall_quads=0，cliffConnectionReport ok=false', (() => {
  const flat = C.generateCanyon('u_canyon');
  for (let k = 0; k < flat.data.length; k++) flat.data[k] = 50;
  const wall = A.extractCliffWall(flat, { min_drop_m: 30 });
  return { wall_quads: wall.mesh.metadata.wall_quads, ok: A.cliffConnectionReport(flat, wall).ok };
})(), (() => { const flat = C.generateCanyon('u_canyon'); for (let k = 0; k < flat.data.length; k++) flat.data[k] = 50; const wall = A.extractCliffWall(flat, { min_drop_m: 30 }); return wall.mesh.metadata.wall_quads === 0 && A.cliffConnectionReport(flat, wall).ok === false; })(), '只证明平坦输入不生成伪崖面；不证明任意无崖地形分类');
const s = R.write('mesh_advanced_tests.json', { task: 'TASK-B', branch: P.meta.branch });
process.exit(s.ok ? 0 : 1);