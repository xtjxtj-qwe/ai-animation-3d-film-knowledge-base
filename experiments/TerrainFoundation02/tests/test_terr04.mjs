// TERR-04 峡谷、悬崖与陡坡自动化测试
import { createRequire } from 'node:module';
import { createRecorder } from './test_utils.mjs';
const require = createRequire(import.meta.url);
const C = require('../src/core/canyon_cliff.js');
const M = require('../../TerrainFoundation01/src/core/terrain_mesh.js');
const G = require('../../TerrainFoundation01/src/core/elevation_grid.js');
const R = createRecorder('TERR-04 canyon cliff steep slope');
const P = require('../config/terrain_params.js');

let vGrid, uGrid, bGrid;
R.ok('T4-01', 'TERR-04', 'V 形峡谷参数化生成与形态规则', 'generateCanyon("v_canyon") + validateCanyon + canyonCrossSection', '深度约 115m、flat_floor_fraction<0.22、网格有限且 mesh 可验证', () => {
  vGrid = C.generateCanyon('v_canyon'); const v = C.validateCanyon(vGrid); const mv = M.validateMesh(M.buildRegularMesh(vGrid, { step: 1 }));
  return { ok: v.ok && mv.ok && v.metrics.type === 'V' && v.metrics.depth_m > 100 && v.metrics.flat_floor_fraction < 0.22, detail: { metrics: v.metrics, mesh_ok: mv.ok, errors: v.errors } };
}, '只证明参数化 V 形剖面规则；不证明真实峡谷侵蚀演化或边坡稳定');
R.ok('T4-02', 'TERR-04', 'U 形峡谷参数化生成与形态规则', 'generateCanyon("u_canyon") + validateCanyon', 'flat_floor_fraction 介于 V 与箱形之间（0.18~0.62）且深度约 105m', () => {
  uGrid = C.generateCanyon('u_canyon'); const v = C.validateCanyon(uGrid);
  return { ok: v.ok && v.metrics.depth_m > 95 && v.metrics.flat_floor_fraction >= 0.18 && v.metrics.flat_floor_fraction <= 0.62, detail: { metrics: v.metrics, errors: v.errors } };
}, '只证明 U 形剖面参数化表达；不证明冰川/河流成因分类精度');
R.ok('T4-03', 'TERR-04', '箱形峡谷参数化生成与陡壁规则', 'generateCanyon("box_canyon") + validateCanyon', 'flat_floor_fraction>=0.6、最大坡角>70°、谷宽窄于 V/U', () => {
  bGrid = C.generateCanyon('box_canyon'); const v = C.validateCanyon(bGrid);
  return { ok: v.ok && v.metrics.flat_floor_fraction >= 0.6 && v.metrics.max_slope_deg > 70 && v.metrics.rim_span_m < 180, detail: { metrics: v.metrics, errors: v.errors } };
}, '只证明箱形剖面参数化表达；不证明真实地质构造解释');
R.ok('T4-04', 'TERR-04', '三种峡谷横断面形态可区分且纵断面可提取', '比较 V/U/BOX flat_floor_fraction 与 canyonLongProfile 中心线摆动', 'flat_floor_fraction: V < U < BOX；纵断面中心线随曲流摆动', () => {
  const cs = { V: C.canyonCrossSection(vGrid, 24), U: C.canyonCrossSection(uGrid, 24), BOX: C.canyonCrossSection(bGrid, 24) };
  const lp = C.canyonLongProfile(vGrid, 24); const xs = lp.thalweg.map(p => p.x_center_m);
  const span = Math.max(...xs) - Math.min(...xs);
  return { ok: cs.V.flat_floor_fraction < cs.U.flat_floor_fraction && cs.U.flat_floor_fraction < cs.BOX.flat_floor_fraction && span > 10 && lp.thalweg.length === vGrid.height, detail: { V: cs.V.flat_floor_fraction, U: cs.U.flat_floor_fraction, BOX: cs.BOX.flat_floor_fraction, thalweg_x_span_m: span } };
}, '只证明教学剖面指标区分；不证明真实曲流动力学');
let cliffVertical, cliffSteep, cliffTalus;
R.ok('T4-05', 'TERR-04', '近垂直悬崖：崖顶/崖壁/崖脚分区与坡度', 'generateCliff("vertical_cliff") + validateCliff + classifyCliffZones', 'max_slope>=75°，存在 cliff_top 与 cliff_face 分区', () => {
  cliffVertical = C.generateCliff('vertical_cliff'); const v = C.validateCliff(cliffVertical);
  return { ok: v.ok && v.metrics.max_slope_deg >= 75 && v.metrics.zone_counts.cliff_top > 0 && v.metrics.zone_counts.cliff_face > 0, detail: { metrics: v.metrics, errors: v.errors } };
}, '只证明高度场近垂直陡坎几何；不证明岩壁稳定性或裂隙控制');
R.ok('T4-06', 'TERR-04', '陡坡（约 50°）与崩积坡/碎石堆分区', 'generateCliff("steep_slope"/"talus_apron") + validateCliff', '陡坡 max_slope 40~65°；崩积坡存在 talus、valley 分区与陡崖', () => {
  cliffSteep = C.generateCliff('steep_slope'); cliffTalus = C.generateCliff('talus_apron');
  const vs = C.validateCliff(cliffSteep), vt = C.validateCliff(cliffTalus);
  return { ok: vs.ok && vt.ok && vs.metrics.max_slope_deg >= 40 && vs.metrics.max_slope_deg <= 65 && vt.metrics.zone_counts.talus > 0 && vt.metrics.zone_counts.valley > 0, detail: { steep: vs.metrics, talus: vt.metrics, errors: [vs.errors, vt.errors] } };
}, '只证明悬崖坡形/碎石坡的教学分区规则；不证明崩积过程或粒径模拟');
R.ok('T4-07', 'TERR-04', '陡坡网格问题诊断：三角形拉伸、坡角与法线失配', 'steepSlopeDiagnostics(vertical_cliff) 与陡坡网格验证', '规则网格可验证；记录 max_slope、steep/very_steep 三角形数、max_edge_aspect_ratio 与解析法线失配数', () => {
  const d = C.steepSlopeDiagnostics(cliffVertical);
  return { ok: d.mesh_validation.ok && d.very_steep_triangles > 0 && d.max_edge_aspect_ratio > 1 && d.triangles > 0, detail: { max_slope_deg: d.max_slope_deg, steep_triangles: d.steep_triangles, very_steep_triangles: d.very_steep_triangles, max_edge_aspect_ratio: d.max_edge_aspect_ratio, analytic_normal_face_mismatch_triangles: d.analytic_normal_face_mismatch_triangles } };
}, '只证明诊断指标可计算；不证明渲染阴影断裂或跨引擎法线一致性');
R.ok('T4-08', 'TERR-04', '地形高度场在悬崖处的局限可复现', '比较垂直悬崖与缓坡网格的 very_steep 三角形数量', '垂直悬崖的 very_steep 三角形数明显大于 50° 陡坡，证明高度场用弦线拉伸表达陡崖', () => {
  const dv = C.steepSlopeDiagnostics(cliffVertical), ds = C.steepSlopeDiagnostics(cliffSteep);
  return { ok: dv.very_steep_triangles > ds.very_steep_triangles && ds.very_steep_triangles === 0, detail: { vertical_very_steep: dv.very_steep_triangles, steep50_very_steep: ds.very_steep_triangles, vertical_max_slope: dv.max_slope_deg } };
}, '仅证明网格诊断差异；不代表实际岩壁建模必须采用高度场');
R.check('T4-09', 'TERR-04', '非法峡谷/悬崖参数明确拒绝', '调用未知预设与非法行号', 'unknown preset、row 越界均抛出可理解错误', (() => {
  const errs = {};
  try { C.generateCanyon('not_a_canyon'); errs.canyon = 'NO_ERROR'; } catch (e) { errs.canyon = e.message; }
  try { C.generateCliff('not_a_cliff'); errs.cliff = 'NO_ERROR'; } catch (e) { errs.cliff = e.message; }
  try { C.canyonCrossSection(vGrid, 999); errs.row = 'NO_ERROR'; } catch (e) { errs.row = e.message; }
  return errs;
})(), Object.values((() => { const errs = {}; try { C.generateCanyon('not_a_canyon'); errs.canyon = 'NO_ERROR'; } catch (e) { errs.canyon = e.message; } try { C.generateCliff('not_a_cliff'); errs.cliff = 'NO_ERROR'; } catch (e) { errs.cliff = e.message; } try { C.canyonCrossSection(vGrid, 999); errs.row = 'NO_ERROR'; } catch (e) { errs.row = e.message; } return errs; })()).every(v => v !== 'NO_ERROR'), '仅证明输入参数防御；不证明对任意恶意数据的容错');
R.ok('T4-10', 'TERR-04', '含 nodata/非有限值的高程网格被拒绝', '构造 data 含 null/NaN 的伪峡谷网格调用 validateCanyon/validateCliff', 'validateCanyon 与 validateCliff 返回 ok=false 且包含 non_finite 错误', () => {
  const bad = Object.assign({}, vGrid, { data: vGrid.data.slice() }); bad.data[10] = null; bad.data[20] = NaN;
  const vc = C.validateCanyon(bad, 'V'), vf = C.validateCliff(bad, 'vertical_cliff');
  return { ok: vc.ok === false && vf.ok === false && vc.errors.some(e => e.includes('non_finite')) && vf.errors.some(e => e.includes('non_finite')), detail: { canyon_errors: vc.errors, cliff_errors: vf.errors } };
}, '只证明未清洗网格被拒绝；不证明真实 DEM nodata 处理（另见 DEM 测试）');
const s = R.write('terr04_tests.json', { course: 'TERR-04', branch: P.meta.branch });
process.exit(s.ok ? 0 : 1);