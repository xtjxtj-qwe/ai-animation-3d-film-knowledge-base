// Stage 29 专用真实 DEM 只读验证（Stage 27 Mount Rainier 17×17）。
// 运行：node tests/test_real_dem.mjs ；输出 validation/stage29_real_dem_check.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  loadStage27RealDem, fileSha256, gridBounds
} from '../src/grid_contract.js';
import {
  slopeAspect, routeD8, analyzeFlowGraph, flowAccumulation,
  fillDepressionsPriorityFlood, fillLedger
} from '../src/terrain_algorithms.js';

const EXP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(EXP, '..', '..');
const STAGE27 = path.join(REPO, 'experiments', 'TerrainFoundation02');
const SRC = path.join(STAGE27, 'data', 'real_dem_mount_rainier.json');

function approx(a, b, tol = 1e-9) { return Math.abs(a - b) <= tol; }

const checks = [];
function add(id, title, expected, actual, pass) {
  checks.push({ id, title, expected, actual, pass: !!pass });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${title}`);
}

const before = fileSha256(SRC);
const { grid: g, dataset, sourceChecksum } = loadStage27RealDem(STAGE27);
const s = slopeAspect(g);
const dRaw = routeD8(g);
const fill = fillDepressionsPriorityFlood(g);
const dFilled = routeD8(fill.grid);
const graphRaw = analyzeFlowGraph(g, dRaw.directions);
const graphFilled = analyzeFlowGraph(fill.grid, dFilled.directions);
const accRaw = flowAccumulation(g, dRaw.directions);
const accFilled = flowAccumulation(fill.grid, dFilled.directions);
const ledger = fillLedger(g, fill);
const bounds = gridBounds(g);
const after = fileSha256(SRC);

add('RDEM-01', '只读接入 Stage 27 真实 DEM：rows/layout/hash 与源文件保护',
  { width: 17, height: 17, samplingLayout: 'grid_nodes', sourceChecksum, sourceFileUnchanged: true },
  { width: g.width, height: g.height, samplingLayout: g.samplingLayout, cellCountX: g.cellCountX, cellCountY: g.cellCountY, dataHash: g.dataHash.value, sourceChecksum, sourceShaBefore: before, sourceShaAfter: after },
  g.width === 17 && g.height === 17 && g.samplingLayout === 'grid_nodes' && g.cellCountX === 16 && g.cellCountY === 16 && g.dataHash.value === sourceChecksum && before === after && g.rowOrder === 'south_to_north' && g.nodata === null);

add('RDEM-02', '非等距 dx/dy 与面积口径（单格/节点控制面积/物理足迹/等权包络）',
  { dx_m: 190.332348, dy_m: 276.35, cellArea_m2: 52598.3443698, nodeControlArea_m2: 13465176.1586688, planarArea_m2: 13465176.1586688, envelope_m2: 15200921.5228722, bounds: [0, 3045.317568, 0, 4421.6] },
  { dx_m: g.dx_m, dy_m: g.dy_m, cellArea_m2: g.cellArea_m2, nodeControlArea_m2: bounds.sampleControlArea_m2, planarArea_m2: bounds.planarArea_m2, envelope_m2: bounds.cellAccountingEnvelopeArea_m2, xMin: bounds.xMin_m, xMax: bounds.xMax_m, yMin: bounds.yMin_m, yMax: bounds.yMax_m, extentX: bounds.extentX_m, extentY: bounds.extentY_m },
  g.dx_m === 190.332348 && g.dy_m === 276.35 && approx(g.cellArea_m2, 52598.3443698, 1e-9) && approx(bounds.sampleControlArea_m2, 13465176.1586688, 1e-6) && approx(bounds.planarArea_m2, 13465176.1586688, 1e-6) && approx(bounds.cellAccountingEnvelopeArea_m2, 15200921.5228722, 1e-6) && approx(bounds.xMin_m, 0, 1e-12) && approx(bounds.xMax_m, 3045.317568, 1e-6) && approx(bounds.yMin_m, 0, 1e-12) && approx(bounds.yMax_m, 4421.6, 1e-6));

add('RDEM-03', '坡度/坡向统计（289 有效、无平地）与主要数值范围',
  { valid: 289, computed: 289, flat: 0, min: 3.6208963875711593, max: 50.75191800798209, mean: 32.52838461918285 },
  s.stats,
  s.stats.validCellCount === 289 && s.stats.computedCellCount === 289 && s.stats.flatCellCount === 0 && approx(s.stats.minSlope_deg, 3.6208963875711593, 1e-9) && approx(s.stats.maxSlope_deg, 50.75191800798209, 1e-9) && approx(s.stats.meanSlope_deg, 32.52838461918285, 1e-9));

add('RDEM-04', 'D8 + Priority-Flood(open_edge) + 填洼账本：无环、64 边界出口、该小窗口无内部洼地',
  { rawAcyclic: true, filledAcyclic: true, outlets: 64, changedCells: 0, filledVolume_m3: 0, conserved: true, processed: 289 },
  { rawStats: dRaw.stats, rawAcyclic: graphRaw.acyclic, filledAcyclic: graphFilled.acyclic, fill: fill.stats, ledger: { fillVolume_m3: ledger.fillVolume_m3, residual_m3: ledger.residual_m3, tolerance_m3: ledger.tolerance_m3, conserved: ledger.conserved } },
  graphRaw.acyclic && graphFilled.acyclic && dRaw.stats.outletCount === 64 && dRaw.stats.sinkCount === 0 && fill.stats.processedCells === 289 && fill.stats.changedCells === 0 && fill.filledVolume_m3 === 0 && ledger.conserved && ledger.residual_m3 === 0);

add('RDEM-05', '汇流累积（raw/filled 相同）：grid_nodes 按节点控制面积，最大上游 32 节点，终端面积=16×16 物理足迹且分区守恒',
  { maxUpstreamCells: 32, maxContributingArea_m2: 1656847.8476487002, outletTerminalArea_m2: 13465176.1586688, totalValidArea_m2: 13465176.1586688, areaBasis: 'node_control_area_corner_quarter_edge_half_interior_full', partitionConserved: true },
  { raw: accRaw.stats, filled: accFilled.stats },
  accRaw.stats.maxUpstreamCells === 32 && approx(accRaw.stats.maxContributingArea_m2, 1656847.8476487002, 1e-6) && approx(accRaw.stats.outletTerminalArea_m2, 16 * 16 * 190.332348 * 276.35, 1e-5) && approx(accRaw.stats.totalValidArea_m2, 16 * 16 * 190.332348 * 276.35, 1e-5) && accRaw.stats.areaBasis === 'node_control_area_corner_quarter_edge_half_interior_full' && accRaw.stats.partitionConserved && accFilled.stats.partitionConserved && accRaw.stats.processedCells === 289);

add('RDEM-06', '输入保护：运行前后源文件 SHA-256 与契约数据哈希不变',
  { sourceShaBefore: before, sourceShaAfter: after },
  { sourceShaBefore: before, sourceShaAfter: after, gridHash: g.dataHash.value, sourceChecksum },
  before === after && before === '3a7199f57f3c48b73048310f46c713a1e0a91c1483ef24c29040a849dd62c194' && g.dataHash.value === dataset.checksum);

const report = {
  schema: 'terrain-stage29-real-dem-check-v1',
  generated_at: new Date().toISOString(),
  truthfulness_level: 'P1_KINEMATIC_MASS_TRANSFER',
  checks,
  total: checks.length,
  passed: checks.filter(c => c.pass).length,
  failed: checks.filter(c => !c.pass).length,
  ok: checks.every(c => c.pass),
  cannot_prove: '只验证 Stage27 17×17 采样窗口在 open_edge 下的 DEM 契约/D8/填洼/汇流/体积账本几何一致性；不是完整流域水文模型、真实侵蚀或测绘/工程验证。'
};
fs.writeFileSync(path.join(EXP, 'validation', 'stage29_real_dem_check.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`Stage 29 real DEM check: ${report.passed}/${report.total} PASS (failed=${report.failed})`);
process.exit(report.ok ? 0 : 1);