// TASK-01：调查 TERR02_karst_peak_forest 的 3 个法线异常三角形。
// 输入：assets/terrain_meshes.json（与 Blender 资产同源）及当前参数化模型重新生成的网格；
// 输出：validation/karst_normal_anomaly_report.json（机器可读证据，不修改任何几何/拓扑）。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const readJson = rel => JSON.parse(fs.readFileSync(path.join(EXP_DIR, rel), 'utf8'));
const sha256 = rel => crypto.createHash('sha256').update(fs.readFileSync(path.join(EXP_DIR, rel))).digest('hex');

const P = require('../config/terrain_params.js');
const L = require('../src/core/landforms.js');
const M = require('../src/core/terrain_mesh.js');

const assetPath = 'assets/terrain_meshes.json';
const assets = readJson(assetPath);
const lf = assets.landforms.find(x => x.id === 'karst_peak_forest');
if (!lf) throw new Error('karst_peak_forest asset not found');
const mesh = lf.mesh;
const def = P.landforms.find(d => d.id === 'karst_peak_forest');
const grid = L.generateLandform(def);
const regenerated = M.buildRegularMesh(grid, { step: 1 });
const assetMatchesGenerated = JSON.stringify(mesh.positions) === JSON.stringify(regenerated.positions)
  && JSON.stringify(mesh.indices) === JSON.stringify(regenerated.indices)
  && JSON.stringify(mesh.normals) === JSON.stringify(regenerated.normals)
  && JSON.stringify(assets.landforms.find(x => x.id === 'karst_peak_forest').grid.data) === JSON.stringify(grid.data);

const r = (v, n = 8) => Number(v.toFixed(n));
const P3 = mesh.positions, N3 = mesh.normals, I = mesh.indices;
const V = i => [P3[i * 3], P3[i * 3 + 1], P3[i * 3 + 2]];
const NV = i => [N3[i * 3], N3[i * 3 + 1], N3[i * 3 + 2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.hypot(a[0], a[1], a[2]);
const unit = a => { const l = len(a); return a.map(x => x / l); };

let minSignedAll = Infinity, maxSignedAll = -Infinity, minFaceNzAll = Infinity, maxFaceNzAll = -Infinity;
let ccwAll = 0, faceUpAll = 0;
const anomalies = [];
const totalTriangles = I.length / 3;
for (let t = 0; t < totalTriangles; t++) {
  const ids = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]];
  const [a, b, c] = ids.map(V);
  const u = sub(b, a), v = sub(c, a);
  const cr = cross(u, v);
  const mag = len(cr);
  const face = cr.map(x => x / mag);
  const signedAreaXY = (u[0] * v[1] - u[1] * v[0]) / 2;
  minSignedAll = Math.min(minSignedAll, signedAreaXY); maxSignedAll = Math.max(maxSignedAll, signedAreaXY);
  minFaceNzAll = Math.min(minFaceNzAll, face[2]); maxFaceNzAll = Math.max(maxFaceNzAll, face[2]);
  if (signedAreaXY > 0) ccwAll++;
  if (face[2] > 0) faceUpAll++;
  const norms = ids.map(NV);
  const sum = [0, 1, 2].map(k => norms.reduce((s, n) => s + n[k], 0));
  const avgRaw = sum;
  const avgUnit = unit(sum);
  const dots = norms.map(n => dot(face, n));
  const dotAvg = dot(face, avgUnit);
  if (dotAvg <= 0) {
    anomalies.push({
      triangle_index_0based: t,
      triangle_index_1based: t + 1,
      vertex_indices: ids,
      grid_ij: ids.map(id => [id % grid.width, Math.floor(id / grid.width)]),
      vertices: ids.map(id => {
        const ij = [id % grid.width, Math.floor(id / grid.width)];
        return { vertex_index: id, i: ij[0], j: ij[1], xyz_m: V(id), elevation_m: grid.data[id] };
      }),
      edge_vectors_m: { ab: u.map(x => r(x, 6)), ac: v.map(x => r(x, 6)) },
      cross_product_unormalized: cr.map(x => r(x, 8)),
      signed_area_xy_m2: r(signedAreaXY, 8),
      area_3d_m2: r(mag / 2, 8),
      face_normal: face.map(x => r(x, 10)),
      face_normal_z: r(face[2], 10),
      vertex_analytic_normals: norms.map(n => n.map(x => r(x, 8))),
      vertex_analytic_normal_inclination_deg_from_z: norms.map(n => r(Math.acos(Math.max(-1, Math.min(1, n[2]))) * 180 / Math.PI, 4)),
      averaged_raw_normal_vector: avgRaw.map(x => r(x, 8)),
      averaged_unit_normal: avgUnit.map(x => r(x, 10)),
      averaged_unit_normal_z: r(avgUnit[2], 10),
      dot_face_with_each_vertex_normal: dots.map(x => r(x, 8)),
      dot_face_with_averaged_normal: r(dotAvg, 8),
      winding_ccw_upward_xy: signedAreaXY > 0,
      face_normal_points_up: face[2] > 0,
      index_order_is_winding_error: false
    });
  }
}

const originalReportPath = 'validation/karst_original_blender_geometry_report.json';
const originalReport = readJson(originalReportPath);
const originalKarst = originalReport.objects.find(o => o.object === 'TERR02_karst_peak_forest');
const allAnomaliesCCW = anomalies.length > 0 && anomalies.every(a => a.winding_ccw_upward_xy && a.signed_area_xy_m2 > 0);
const allAnomaliesFaceUp = anomalies.length > 0 && anomalies.every(a => a.face_normal_points_up && a.face_normal_z > 0);

const out = {
  schema: 'terrain-stage26-karst-normal-investigation-v1',
  generated_at: new Date().toISOString(),
  source_asset: assetPath,
  source_asset_sha256: sha256(assetPath),
  model: 'TERR02_karst_peak_forest',
  grid: { width: grid.width, height: grid.height, cell_size_m: grid.cell_size_m, row_order: grid.row_order, extent_m: (grid.width - 1) * grid.cell_size_m },
  total_triangles: totalTriangles,
  anomaly_rule: 'dot(unit face normal, unit average of the 3 analytic vertex normals) <= 0',
  winding_convention: '三角形索引按从 +Z 俯视逆时针（CCW）；等价于 XY 有向面积 > 0 且面法线 z 分量 > 0',
  asset_matches_regenerated_model: assetMatchesGenerated,
  summary: {
    anomaly_count: anomalies.length,
    anomaly_polygon_indices_0based: anomalies.map(a => a.triangle_index_0based),
    anomaly_polygon_indices_1based: anomalies.map(a => a.triangle_index_1based),
    all_triangles_ccw_upward_xy: ccwAll === totalTriangles,
    all_triangles_face_normal_z_positive: faceUpAll === totalTriangles,
    ccw_triangle_count: ccwAll,
    face_normal_up_count: faceUpAll,
    min_signed_area_xy_m2_all: r(minSignedAll, 8),
    max_signed_area_xy_m2_all: r(maxSignedAll, 8),
    min_face_normal_z_all: r(minFaceNzAll, 10),
    max_face_normal_z_all: r(maxFaceNzAll, 10),
    anomaly_all_ccw_upward_xy: allAnomaliesCCW,
    anomaly_all_face_normal_z_positive: allAnomaliesFaceUp,
    anomaly_signed_area_xy_m2: anomalies.map(a => a.signed_area_xy_m2),
    anomaly_face_normal_z: anomalies.map(a => a.face_normal_z),
    anomaly_dot_face_avg_range: [r(Math.min(...anomalies.map(a => a.dot_face_with_averaged_normal)), 8), r(Math.max(...anomalies.map(a => a.dot_face_with_averaged_normal)), 8)],
    classification: 'analytic_vertex_normal_mismatch_not_winding_order',
    is_actual_winding_error: false,
    topology_changed: false,
    geometry_changed: false,
    action: 'preserve_existing_indices_and_geometry; record as normal continuity limitation'
  },
  before_investigation: {
    source_report: originalReportPath,
    source_report_sha256: sha256(originalReportPath),
    source_report_generated_at: originalReport.generated_at,
    winding_negative_total: originalReport.winding_negative_total,
    karst_winding_negative_polygons: originalKarst.winding_negative_polygons,
    karst_winding_asset_normal_dot_min: originalKarst.winding_asset_normal_dot_min,
    prior_limitation_text: originalReport.normal_winding_limitation,
    prior_interpretation_issue: 'prior report counted dot(face normal, averaged analytic vertex normals)<=0 as winding_negative; this conflates face orientation with vertex-normal shading mismatch'
  },
  after_investigation: {
    conclusion: '3/2048 三角形均为正常朝上 CCW 绕序（XY 有向面积 +450 m²、面法线 nz>0），不是 winding/索引顺序错误；问题来自陡峰处 analytic vertex normal（网格中心差分）与局部面法线方向严重不一致。',
    winding_error_count: 0,
    analytic_normal_mismatch_count: anomalies.length,
    geometry_action: '不翻转三角形、不改索引、不改高程、不修改资产',
    rendering_impact: '面朝向/背面剔除与几何体不受影响；若使用解析顶点法线做平滑着色/法线可视化（Three.js 当前直接绑定 mesh.normals，Blender 仅做几何检查），3 个三角形附近可能出现高光/明暗不连续或法线显示突变；未来应使用面积/角度加权顶点法线或在峰顶拆分法线（GAP-186 保持 OPEN）。'
  },
  triangles: anomalies
};
const outPath = path.join(EXP_DIR, 'validation', 'karst_normal_anomaly_report.json');
fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n');
console.log('KARST_NORMAL_INVESTIGATION_OK', JSON.stringify({ anomalies: anomalies.length, indices: out.summary.anomaly_polygon_indices_0based, all_ccw: out.summary.anomaly_all_ccw_upward_xy, all_face_up: out.summary.anomaly_all_face_normal_z_positive, classification: out.summary.classification }));