/*
 * Stage 29 / ERO-01 自动化算法测试（含负向测试、非等距、确定性、输入不变性、真实 DEM 只读接入）。
 * 运行：node tests/test_terrain_algorithms.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Recorder, EXP_DIR, REPO_ROOT, deepClone, approx, sha256File } from './test_utils.mjs';
import {
  createGrid, validateGridContract, esriAsciiToGrid, parseEsriAsciiGrid, loadStage27RealDem,
  gridBounds, STAGE29_TRUTHFULNESS
} from '../src/grid_contract.js';
import {
  slopeAspect, routeD8, analyzeFlowGraph, flowAccumulation, fillDepressionsPriorityFlood,
  volumeLedger, fillLedger, massLedger, computeVolume, D8_DIRS,
  OUTLET, NODATA, UNRESOLVED_SINK
} from '../src/terrain_algorithms.js';

const R = new Recorder('Stage 29 terrain algorithms');
const STAGE27_DIR = path.join(REPO_ROOT, 'experiments', 'TerrainFoundation02');
const REAL_DEM_JSON = path.join(STAGE27_DIR, 'data', 'real_dem_mount_rainier.json');
const realDemFileHashBefore = sha256File(REAL_DEM_JSON);

function mk(vals, dx = 10, dy = 10, opts = {}) {
  // vals 按 rowOrder=south_to_north 给出：外层 j=0 最南行。
  const rows = vals.length, cols = vals[0].length;
  const elevation = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) elevation.push(vals[j][i]);
  return createGrid({ id: opts.id || 'test', width: cols, height: rows, elevation, dx_m: dx, dy_m: dy, ...opts });
}
function at(arr, W, i, j) { return arr[j * W + i]; }
function southToNorthFromVisual(rowsSouthFirst) { return rowsSouthFirst; }

// T-01 正方形网格契约与非法 cellArea 拒绝
{
  const g = mk([[0, 1, 2], [1, 2, 3], [2, 3, 4]], 10, 10);
  const valid = validateGridContract(g);
  const bad = deepClone(g); bad.cellArea_m2 = 99;
  const badV = validateGridContract(bad);
  R.check('T-01', '数据契约', '正方形网格 dx=dy=10、cellArea=100，非法 cellArea 被拒绝',
    'createGrid + validateGridContract', 'valid ok；cellArea=99 返回 cellArea_m2_must_equal_dx_times_dy',
    { valid: valid.ok, cellArea: g.cellArea_m2, badErrors: badV.errors },
    valid.ok && g.cellArea_m2 === 100 && !badV.ok && badV.errors.includes('cellArea_m2_must_equal_dx_times_dy'));
}

// T-02 非等距网格契约：保留 Stage27 精确 dx/dy 与面积
{
  const g = mk([[0, 0], [0, 0]], 190.332348, 276.35, { id: 'nonuniform-contract' });
  const expectedArea = 190.332348 * 276.35;
  const bounds = gridBounds(g);
  R.check('T-02', '数据契约', '非等距网格保留 dx=190.332348、dy=276.35，不以平均 cellSize 合并',
    'createGrid(dx,dy) + cellArea + gridBounds', 'cellArea=52598.3443698 m²，extentX=dx，extentY=dy',
    { dx: g.dx_m, dy: g.dy_m, cellArea: g.cellArea_m2, bounds },
    g.dx_m === 190.332348 && g.dy_m === 276.35 && approx(g.cellArea_m2, 52598.3443698, 1e-9) && approx(g.cellArea_m2, expectedArea, 1e-9) && bounds.extentX_m === 190.332348 && bounds.extentY_m === 276.35 && !(g.dx_m === g.dy_m));
}

// T-03 坡度/坡向在 dx≠dy 时分别使用独立格距（解析平面）
{
  const dx = 100, dy = 200;
  const a = 0.01, b = 0.02;
  const rows = [];
  for (let j = 0; j < 3; j++) { const row = []; for (let i = 0; i < 3; i++) row.push(a * i * dx + b * j * dy); rows.push(row); }
  const g = mk(rows, dx, dy);
  const s = slopeAspect(g);
  const center = 4; // (1,1)
  const expSlope = Math.atan(Math.hypot(a, b)) * 180 / Math.PI;
  let expAspect = Math.atan2(-a, -b) * 180 / Math.PI; if (expAspect < 0) expAspect += 360;
  R.check('T-03', '坡度坡向', 'dx=100/dy=200 平面解析解：dzdx=0.01、dzdy=0.02、坡度/坡向分别正确',
    'slopeAspect 中心差分', { dzdx: 0.01, dzdy: 0.02, slope: expSlope, aspect: expAspect },
    { dzdx: s.dzdx[center], dzdy: s.dzdy[center], slope: s.slope_deg[center], aspect: s.aspect_deg[center] },
    approx(s.dzdx[center], a, 1e-12) && approx(s.dzdy[center], b, 1e-12) && approx(s.slope_deg[center], expSlope, 1e-9) && approx(s.aspect_deg[center], expAspect, 1e-9));
}

// T-04 交换 dx/dy 后结果变化（证明并非使用同一间距/对称假设）
{
  const dx = 100, dy = 200;
  const rows = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  // z = 0.01*x + 0.02*y evaluated with original geometry
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) rows[j][i] = 0.01 * i * dx + 0.02 * j * dy;
  const g1 = mk(rows, dx, dy);
  const g2 = mk(rows, dy, dx); // swap spacing, same elevation array
  const s1 = slopeAspect(g1), s2 = slopeAspect(g2);
  R.check('T-04', '坡度坡向', 'dx/dy 交换后坡度与坡向发生变化（记录差异，不强行相等）',
    '同一 elevation 数组分别配 dx=100,dy=200 与 dx=200,dy=100', 'slope1 != slope2 且 aspect1 != aspect2',
    { slope1: s1.slope_deg[4], slope2: s2.slope_deg[4], aspect1: s1.aspect_deg[4], aspect2: s2.aspect_deg[4] },
    Math.abs(s1.slope_deg[4] - s2.slope_deg[4]) > 1e-6 && Math.abs(s1.aspect_deg[4] - s2.aspect_deg[4]) > 1e-6);
}

// T-05 D8 使用真实物理水平距离，不只看高程差
{
  // center=10; east=9 (drop 1/dx=1/100=0.01); north=8.8 (drop 1.2/dy=1.2/200=0.006)
  const rows = [
    [20, 20, 20],
    [20, 10, 9],
    [20, 8.8, 20]
  ];
  const g = mk(rows, 100, 200);
  const d8 = routeD8(g);
  R.check('T-05', 'D8', 'dx=100/dy=200 时选择坡降最大方向 E，而非高程差更大的 N',
    'routeD8(center) 计算 (z-zn)/物理距离', 'center direction=1 (E)，drop=1 m，slope=0.01',
    { code: d8.directions[4], name: D8_DIRS.find(x => x.code === d8.directions[4])?.name, drop: d8.drop_m[4], slope: d8.slope[4] },
    d8.directions[4] === 1 && approx(d8.drop_m[4], 1, 1e-12) && approx(d8.slope[4], 0.01, 1e-12));
}

// T-06 对角邻居使用 hypot(dx,dy)
{
  // center=10; E=9 slope .01; NE=7.77 drop 2.23; dist=hypot(100,200)=223.6068 -> slope .009973 < .01 -> 选 E；
  // 若错误用 dx=100 则 NE slope .0223 会被误选。
  const rows = [
    [20, 20, 20],
    [20, 10, 9],
    [20, 20, 7.77]
  ];
  const g = mk(rows, 100, 200);
  const d8 = routeD8(g);
  const diagSlope = 2.23 / Math.hypot(100, 200);
  R.check('T-06', 'D8', '对角坡降使用 hypot(dx,dy)，避免把对角距离误当 dx/dy',
    'routeD8(center) NE vs E', 'direction=1 E；diagSlope=0.009973 < eastSlope=0.01',
    { code: d8.directions[4], eastSlope: 0.01, diagSlope },
    d8.directions[4] === 1 && diagSlope < 0.01);
}

// T-07 平面坡面 D8 + 单一出口汇流 + 非等距 cellArea
{
  // z 向东递减：每行 [3,2,1]；j=0..2 三行同高程；中心(1,1) -> E 至 (2,1) 边界出口
  const rows = [[3, 2, 1], [3, 2, 1], [3, 2, 1]];
  const g = mk(rows, 100, 200);
  const d8 = routeD8(g);
  const acc = flowAccumulation(g, d8.directions);
  const boundaryOk = [0, 1, 2, 3, 5, 6, 7, 8].every(k => d8.directions[k] === OUTLET);
  const area = 100 * 200;
  R.check('T-07', 'D8/汇流', '平面坡面：边界全为出口，中心流向 E，出口累积 2 单元且面积=2*cellArea',
    'routeD8 + flowAccumulation', { centerDir: 1, outletCells: 2, outletArea: 2 * area },
    { centerDir: d8.directions[4], outletCount: d8.stats.outletCount, countAtOutlet: acc.upstreamCellCount[5], areaAtOutlet: acc.contributingArea_m2[5], boundaryOk, partition: acc.stats.partitionConserved },
    d8.directions[4] === 1 && boundaryOk && acc.upstreamCellCount[4] === 1 && acc.upstreamCellCount[5] === 2 && approx(acc.contributingArea_m2[5], 2 * area, 1e-6) && acc.stats.partitionConserved);
}

// T-08 多支流汇流到单一出口
{
  // south_to_north rows j=0..4；中心列向南降低，左右内侧列向中心汇入
  const rows = [
    [9, 8, 1, 8, 9],
    [9, 8, 3, 8, 9],
    [9, 8, 5, 8, 9],
    [9, 8, 7, 8, 9],
    [9, 9, 9, 9, 9]
  ];
  const g = mk(rows, 100, 200);
  const d8 = routeD8(g);
  const acc = flowAccumulation(g, d8.directions);
  const outletIdx = 0 * 5 + 2; // south boundary center
  const expectedCells = 10; // 9 interior + 自身
  R.check('T-08', 'D8/汇流', '多支流汇流：左右内侧向中心列汇入，南边界中心出口累积 10 单元',
    'routeD8 + flowAccumulation(5x5 V 形谷)', { outletCells: expectedCells, outletArea: expectedCells * 20000 },
    { outletCount: acc.upstreamCellCount[outletIdx], outletArea: acc.contributingArea_m2[outletIdx], maxCells: acc.stats.maxUpstreamCells, partition: acc.stats.partitionConserved },
    acc.upstreamCellCount[outletIdx] === expectedCells && approx(acc.contributingArea_m2[outletIdx], expectedCells * 20000, 1e-6) && acc.stats.partitionConserved);
}

// T-09 内部洼地 Priority-Flood 填洼、边界不变、填高体积账本
{
  const rows = [
    [8, 5, 3, 5, 8],
    [9, 4, 4, 4, 9],
    [9, 4, 0, 4, 9],
    [9, 4, 4, 4, 9],
    [9, 9, 9, 9, 9]
  ];
  const g = mk(rows, 10, 10);
  const before = deepClone(g);
  const fill = fillDepressionsPriorityFlood(g);
  const ledger = fillLedger(g, fill);
  const center = 2 * 5 + 2;
  R.check('T-09', '填洼', '内部洼地中心 0 被填到溢出高程 4；仅改中心 1 格；体积=4*100=400 m³；原网格不被修改',
    'Priority-Flood + fillLedger', { centerFilled: 4, changed: 1, volume: 400, conserved: true },
    { centerFilled: fill.grid.elevation[center], depth: fill.depth_m[center], changed: fill.stats.changedCells, volume: fill.filledVolume_m3, conserved: ledger.conserved, originalCenter: g.elevation[center] },
    fill.grid.elevation[center] === 4 && fill.depth_m[center] === 4 && fill.stats.changedCells === 1 && approx(fill.filledVolume_m3, 400, 1e-9) && ledger.conserved && g.elevation[center] === 0 && JSON.stringify(g) === JSON.stringify(before));
}

// T-10 边界洼地/低出口处理：边界低单元保持原高程，不被填高；D8 识别为出口
{
  const rows = [
    [9, 0, 9],
    [9, 5, 9],
    [9, 9, 9]
  ];
  const g = mk(rows, 10, 10);
  const fill = fillDepressionsPriorityFlood(g);
  const d8 = routeD8(g);
  const boundaryIdx = 0 * 3 + 1;
  R.check('T-10', '填洼/边界', '边界低点 z=0 作为开放出口保持不变；中心 z=5 不被填高',
    'Priority-Flood + routeD8', 'boundary z=0 unchanged，fill volume=0，boundary direction=0',
    { boundaryZ: fill.grid.elevation[boundaryIdx], centerZ: fill.grid.elevation[4], fillVolume: fill.filledVolume_m3, boundaryDir: d8.directions[boundaryIdx] },
    fill.grid.elevation[boundaryIdx] === 0 && fill.grid.elevation[4] === 5 && approx(fill.filledVolume_m3, 0, 1e-12) && d8.directions[boundaryIdx] === OUTLET);
}

// T-11 NoData 隔离：NoData 列不被赋流向、不接收邻域流向、不计入累积面积
{
  const rows = [
    [4, 3, null, 3, 4],
    [5, 4, null, 4, 5],
    [6, 5, null, 5, 6],
    [7, 6, null, 6, 7],
    [8, 7, null, 7, 8]
  ];
  const g = mk(rows, 10, 10);
  const d8 = routeD8(g);
  const acc = flowAccumulation(g, d8.directions);
  const nodataAll = [2, 7, 12, 17, 22].every(k => d8.directions[k] === NODATA);
  const noPointToNodata = d8.directions.every((code, k) => {
    if (code < 1 || code > 8) return true;
    const i = k % 5, j = Math.floor(k / 5);
    const d = D8_DIRS.find(x => x.code === code);
    const kk = (j + d.dj) * 5 + (i + d.di);
    return g.elevation[kk] != null;
  });
  const vol = computeVolume(g);
  R.check('T-11', 'NoData', 'NoData 列隔离：5 个 NoData 保持 -1，无有效单元指向 NoData，累积有效单元=20',
    'routeD8 + flowAccumulation(5x5, nodata 列)', { nodataAll, noPointToNodata, validCells: 20, partition: true, volumeValid: 20 },
    { nodataAll, noPointToNodata, validCells: acc.stats.validCells, partition: acc.stats.partitionConserved, volumeValid: vol.validCells, nodataCells: vol.nodataCells },
    nodataAll && noPointToNodata && acc.stats.validCells === 20 && acc.stats.partitionConserved && vol.validCells === 20 && vol.nodataCells === 5);
}

// T-12 无有效下游单元：孤立有效单元被 NoData 包围
{
  const rows = [
    [null, null, null],
    [null, 5, null],
    [null, null, null]
  ];
  const g = mk(rows, 10, 10);
  const d8 = routeD8(g);
  const fill = fillDepressionsPriorityFlood(g);
  const acc = flowAccumulation(g, d8.directions);
  R.check('T-12', 'NoData/负向', '孤立有效单元无有效下游：标记 UNRESOLVED_SINK(-2)，无环流，汇流=1 且面积账本守恒；填洼记录未处理 1 格',
    'routeD8 + flowAccumulation + fill', { dir: -2, sinkCount: 1, count: 1, fillUnprocessed: 1, partition: true },
    { dir: d8.directions[4], sinkCount: d8.stats.sinkCount, count: acc.upstreamCellCount[4], unprocessed: fill.stats.unprocessedCells, partition: acc.stats.partitionConserved },
    d8.directions[4] === UNRESOLVED_SINK && d8.stats.sinkCount === 1 && acc.upstreamCellCount[4] === 1 && fill.stats.unprocessedCells === 1 && acc.stats.partitionConserved);
}

// T-13 全平坦 DEM：BFS 平坦区定向、无环、面积守恒、确定性
{
  const rows = [[5, 5, 5, 5], [5, 5, 5, 5], [5, 5, 5, 5], [5, 5, 5, 5]];
  const g = mk(rows, 10, 20);
  const d1 = routeD8(g), d2 = routeD8(g);
  const graph = analyzeFlowGraph(g, d1.directions);
  const acc = flowAccumulation(g, d1.directions);
  const boundaryAllOutlet = Array.from({ length: 16 }, (_, k) => {
    const i = k % 4, j = Math.floor(k / 4);
    return (i === 0 || i === 3 || j === 0 || j === 3) ? d1.directions[k] === OUTLET : true;
  }).every(Boolean);
  const deterministic = JSON.stringify(d1.directions) === JSON.stringify(d2.directions) && JSON.stringify(acc.contributingArea_m2) === JSON.stringify(flowAccumulation(g, d2.directions).contributingArea_m2);
  R.check('T-13', '平坦区/确定性', '全平坦 4x4：平坦区 BFS 到边界出口，无未解析/环流，面积分区守恒，重复运行完全一致',
    'routeD8(flatPolicy=bfs_to_outlet) x2 + analyzeFlowGraph + flowAccumulation',
    { flatResolved: 4, sinkCount: 0, acyclic: true, partition: true, deterministic: true },
    { unresolvedBeforeFlat: d1.stats.unresolvedBeforeFlat, flatResolved: d1.stats.flatResolvedCount, sinkCount: d1.stats.sinkCount, acyclic: graph.acyclic, boundaryAllOutlet, partition: acc.stats.partitionConserved, maxCells: acc.stats.maxUpstreamCells, deterministic },
    d1.stats.unresolvedBeforeFlat === 4 && d1.stats.flatResolvedCount === 4 && d1.stats.sinkCount === 0 && graph.acyclic && boundaryAllOutlet && acc.stats.partitionConserved && deterministic);
}

// T-14 单元高程异常值：尖峰不导致崩溃、邻域不向尖峰流动、账本显式记录
{
  const rows = [[0, 1, 2, 3, 4], [1, 2, 3, 4, 5], [2, 3, 1000000, 5, 6], [3, 4, 5, 6, 7], [4, 5, 6, 7, 8]];
  const g = mk(rows, 10, 10);
  const d8 = routeD8(g);
  const spike = 2 * 5 + 2;
  const graph = analyzeFlowGraph(g, d8.directions);
  const noInward = d8.directions.every((code, k) => {
    if (code < 1 || code > 8) return true;
    const i = k % 5, j = Math.floor(k / 5);
    const d = D8_DIRS.find(x => x.code === code);
    return (j + d.dj) * 5 + (i + d.di) !== spike;
  });
  const acc = flowAccumulation(g, d8.directions);
  const vol = computeVolume(g);
  R.check('T-14', '异常值/负向', '1e6 高程尖峰：无崩溃/无环，尖峰向低处流出且无邻居流向尖峰，体积账本如实纳入',
    'routeD8 + analyzeFlowGraph + flowAccumulation + computeVolume', 'acyclic=true, noInward=true, spikeDir!=sink, volume>normal',
    { spikeDir: d8.directions[spike], acyclic: graph.acyclic, noInward, partition: acc.stats.partitionConserved, volume: vol.volumeAboveDatum_m3 },
    [1, 2, 3, 4, 5, 6, 7, 8].includes(d8.directions[spike]) && graph.acyclic && noInward && acc.stats.partitionConserved && vol.volumeAboveDatum_m3 > 9e6);
}

// T-15 流向循环检测（合成非法流向：两单元互指）
{
  const g = mk([[5, 5, 5, 5], [5, 5, 5, 5], [5, 5, 5, 5], [5, 5, 5, 5]], 10, 10);
  const dirs = new Array(16).fill(UNRESOLVED_SINK);
  for (let k = 0; k < 16; k++) { const i = k % 4, j = Math.floor(k / 4); if (i === 0 || i === 3 || j === 0 || j === 3) dirs[k] = OUTLET; }
  const a = 1 * 4 + 1, b = 1 * 4 + 2;
  dirs[a] = 1; // a -> E b
  dirs[b] = 5; // b -> W a
  const graph = analyzeFlowGraph(g, dirs);
  let threw = false, msg = '';
  try { flowAccumulation(g, dirs); } catch (e) { threw = true; msg = e.message; }
  R.check('T-15', '环流/负向', '互指 2 单元被检测为环流；汇流累积拒绝循环图而不是静默产出',
    'analyzeFlowGraph + flowAccumulation', 'acyclic=false, cycle contains [a,b], flowAccumulation throws',
    { acyclic: graph.acyclic, cycles: graph.cycles, threw, msg: msg.slice(0, 80) },
    !graph.acyclic && graph.cycles.some(c => c.includes(a) && c.includes(b)) && threw);
}

// T-16 汇流面积必须用 dx*dy，不是单元数量或单一 cellSize
{
  const g = mk([[4, 3, 2], [4, 3, 2], [4, 3, 2]], 100, 300);
  const d8 = routeD8(g);
  const acc = flowAccumulation(g, d8.directions);
  const area = 100 * 300;
  R.check('T-16', '汇流面积', 'dx=100/dy=300：出口 2 单元上游面积=60000 m²=2*cellArea',
    'flowAccumulation', { cellArea: 30000, count: 2, area: 60000 },
    { cellArea: acc.stats.cellArea_m2, count: acc.upstreamCellCount[5], area: acc.contributingArea_m2[5] },
    acc.stats.cellArea_m2 === 30000 && acc.upstreamCellCount[5] === 2 && approx(acc.contributingArea_m2[5], 60000, 1e-6));
}

// T-17 确定性：全部算法重复运行一致
{
  const rows = [[8, 5, 3, 5, 8], [9, 4, 4, 4, 9], [9, 4, 0, 4, 9], [9, 4, 4, 4, 9], [9, 9, 9, 9, 9]];
  const g = mk(rows, 190.332348, 276.35);
  const run = () => {
    const s = slopeAspect(g), d = routeD8(g), f = fillDepressionsPriorityFlood(g);
    const a = flowAccumulation(f.grid, routeD8(f.grid).directions);
    return JSON.stringify({ s, d, f, a });
  };
  const r1 = run(), r2 = run();
  R.check('T-17', '确定性', '同一非等距输入重复运行：坡度、D8、填洼、填洼后汇流结果完全一致',
    'JSON.stringify 全结果对比', 'r1 === r2', { equal: r1 === r2, bytes: r1.length }, r1 === r2);
}

// T-18 输入数据不被修改
{
  const rows = [[8, 5, 3, 5, 8], [9, 4, 4, 4, 9], [9, 4, 0, 4, 9], [9, 4, 4, 4, 9], [9, 9, 9, 9, 9]];
  const g = mk(rows, 190.332348, 276.35);
  const snapshot = JSON.stringify(g);
  const hashBefore = g.dataHash.value;
  slopeAspect(g); const d = routeD8(g); flowAccumulation(g, d.directions); const f = fillDepressionsPriorityFlood(g); fillLedger(g, f); computeVolume(g);
  R.check('T-18', '输入保护', '运行全部算法后原始 grid（elevation/元数据/hash）逐字节不变',
    'JSON.stringify 快照对比', 'snapshot 完全相同且 hash 不变', { equal: JSON.stringify(g) === snapshot, hashBefore, hashAfter: g.dataHash.value }, JSON.stringify(g) === snapshot && g.dataHash.value === hashBefore);
}

// T-19 含 NoData 填洼体积账本 + 质量换算接口
{
  const rows = [
    [null, 5, 3, 5, 8],
    [9, 4, 4, 4, 9],
    [9, 4, 0, 4, 9],
    [9, 4, 4, 4, 9],
    [9, 9, 9, 9, 9]
  ];
  const g = mk(rows, 10, 10);
  const fill = fillDepressionsPriorityFlood(g);
  const ledger = fillLedger(g, fill);
  const mass = massLedger(ledger.fillVolume_m3, { rho_s_kg_m3: 2650, porosity: 0.4 });
  const center = 2 * 5 + 2;
  R.check('T-19', '体积/质量账本', '含 1 个 NoData 的 5x5：填洼体积=400 m³，NoData 排除且 mask 一致；ρs=2650、λ=0.4 → 干容重 1590 kg/m³、固体质量 636000 kg',
    'fillLedger + massLedger', { changed: 1, volume: 400, excluded: 1, conserved: true, rhoBulk: 1590, mass: 636000 },
    { center: fill.grid.elevation[center], changed: fill.stats.changedCells, volume: ledger.fillVolume_m3, ledgerDelta: ledger.ledgerDeltaVolume_m3, included: ledger.ledger.includedCells, excludedOnlyBefore: ledger.ledger.excludedOnlyBefore, conserved: ledger.conserved, rhoBulk: mass.dryBulkDensity_kg_m3, mass: mass.solidMass_kg, algebraic: mass.algebraicConsistency },
    fill.grid.elevation[center] === 4 && fill.stats.changedCells === 1 && approx(ledger.fillVolume_m3, 400, 1e-9) && ledger.ledger.includedCells === 24 && ledger.ledger.excludedOnlyBefore === 0 && ledger.ledger.excludedOnlyAfter === 0 && ledger.conserved && mass.dryBulkDensity_kg_m3 === 1590 && approx(mass.solidMass_kg, 636000, 1e-6) && mass.algebraicConsistency);
}

// T-20 负向契约：非法尺寸/间距/cellArea/行序/NoData 哨兵/数组长度/非有限值/哈希/边界策略
{
  const base = mk([[1, 2], [3, 4]], 10, 10);
  const cases = {
    width1: { ...base, width: 1 },
    dx0: { ...base, dx_m: 0 },
    dyNeg: { ...base, dy_m: -5 },
    areaBad: { ...base, cellArea_m2: 101 },
    rowOrderBad: { ...base, rowOrder: 'north_to_south' },
    nodataBad: { ...base, nodata: -9999 },
    lenBad: { ...base, elevation: [1, 2, 3] },
    nonFinite: { ...base, elevation: [1, 2, Infinity, 4] },
    hashBad: { ...base, dataHash: { ...base.dataHash, value: '0'.repeat(64) } },
    boundaryBad: { ...base, boundaryPolicy: 'closed' }
  };
  const res = {};
  for (const [k, obj] of Object.entries(cases)) { const v = validateGridContract(obj); res[k] = { ok: v.ok, errors: v.errors }; }
  R.check('T-20', '负向契约', '10 类非法网格均被 validateGridContract 拒绝（不依赖异常）',
    'validateGridContract 逐项构造坏对象', '10/10 ok=false', res, Object.values(res).every(x => !x.ok));
}

// T-21 ESRI ASCII 解析与行翻转（北→南转南→北）、NoData 转换、长度错误拒绝
{
  const asc = `ncols 3\nnrows 2\nxllcorner 0\nyllcorner 0\ncellsize 10\nNODATA_value -9999\n9 8 7\n3 4 -9999\n`;
  const parsed = parseEsriAsciiGrid(asc);
  const g = esriAsciiToGrid(asc, { id: 'ascii-test' });
  let threw = false;
  try { parseEsriAsciiGrid(asc.replace('-9999\n', '\n')); } catch (e) { threw = true; }
  R.check('T-21', 'ASCII 适配', 'ESRI ASCII 正确翻转 north_to_south→south_to_north，-9999→null；缺数据行被拒绝',
    'parseEsriAsciiGrid + esriAsciiToGrid', 'row0(south)=[3,4,null]，row1(north)=[9,8,7]',
    { row0: g.elevation.slice(0, 3), row1: g.elevation.slice(3, 6), parsedLength: parsed.values_north_to_south.length, threw },
    JSON.stringify(g.elevation) === JSON.stringify([3, 4, null, 9, 8, 7]) && threw);
}

// T-22 真实 DEM 只读接入（Stage 27）全链路：精确面积、哈希、坡度、D8、填洼、汇流、保护
{
  const before = sha256File(REAL_DEM_JSON);
  const { grid: g, dataset, sourceChecksum } = loadStage27RealDem(STAGE27_DIR);
  const s = slopeAspect(g);
  const dRaw = routeD8(g);
  const fill = fillDepressionsPriorityFlood(g);
  const dFilled = routeD8(fill.grid);
  const accRaw = flowAccumulation(g, dRaw.directions);
  const accFilled = flowAccumulation(fill.grid, dFilled.directions);
  const ledger = fillLedger(g, fill);
  const bounds = gridBounds(g);
  const after = sha256File(REAL_DEM_JSON);
  const graphRaw = analyzeFlowGraph(g, dRaw.directions);
  const graphFilled = analyzeFlowGraph(fill.grid, dFilled.directions);
  const pass =
    g.width === 17 && g.height === 17 && g.elevation.length === 289 &&
    g.dx_m === 190.332348 && g.dy_m === 276.35 &&
    approx(g.cellArea_m2, 52598.3443698, 1e-9) &&
    approx(bounds.planarArea_m2, 13465176.1586688, 1e-6) &&
    approx(bounds.xMin_m, 0, 1e-12) && approx(bounds.xMax_m, 3045.317568, 1e-6) &&
    approx(bounds.yMin_m, 0, 1e-12) && approx(bounds.yMax_m, 4421.6, 1e-6) &&
    approx(bounds.extentX_m, 3045.317568, 1e-6) && approx(bounds.extentY_m, 4421.6, 1e-6) &&
    g.dataHash.value === dataset.checksum && sourceChecksum === dataset.checksum &&
    s.stats.computedCellCount === 289 && graphRaw.acyclic && graphFilled.acyclic &&
    accRaw.stats.partitionConserved && accFilled.stats.partitionConserved &&
    ledger.conserved && ledger.boundaryUnchanged && ledger.nodataUnchanged &&
    before === after && before === realDemFileHashBefore;
  const extra = {
    source_file: 'experiments/TerrainFoundation02/data/real_dem_mount_rainier.json',
    source_sha256: sourceChecksum,
    source_file_sha256_before: before,
    source_file_sha256_after: after,
    dx_m: g.dx_m, dy_m: g.dy_m, cellArea_m2: g.cellArea_m2,
    planarArea_m2: bounds.planarArea_m2,
    bounds,
    elevation_hash: g.dataHash.value,
    slope_stats: s.stats,
    raw_routing_stats: dRaw.stats,
    filled_stats: fill.stats,
    fill_ledger: ledger,
    raw_accumulation_stats: accRaw.stats,
    filled_accumulation_stats: accFilled.stats,
    raw_acyclic: graphRaw.acyclic, filled_acyclic: graphFilled.acyclic
  };
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage29_real_dem_run.json'), JSON.stringify(extra, null, 2) + '\n');
  R.check('T-22', '真实 DEM / 保护', 'Stage27 17×17 真实 DEM 只读接入：dx/dy 与 52,598.3443698 m² 保持，哈希一致，坡度/填洼/汇流全链路可运行，源文件 SHA 不变',
    'loadStage27RealDem + 全部算法', '289 单元、精确面积、source hash match、acyclic、partition conserved、fill ledger conserved、源文件 SHA 不变',
    {
      width: g.width, height: g.height, dx: g.dx_m, dy: g.dy_m, cellArea: g.cellArea_m2, planarArea: bounds.planarArea_m2,
      hashMatch: g.dataHash.value === dataset.checksum, slopes: s.stats, rawAcyclic: graphRaw.acyclic,
      rawAcc: accRaw.stats, filledAcc: accFilled.stats, fillVolume: ledger.fillVolume_m3,
      fillChanged: fill.stats.changedCells, fillConserved: ledger.conserved, sourceFileUnchanged: before === after
    }, pass);
}

const summary = R.write('stage29_algorithm_tests.json', {
  runtime: { node: process.version, platform: process.platform, arch: process.arch },
  truthfulness_level: STAGE29_TRUTHFULNESS,
  cannot_prove: '仅验证 DEM 几何契约、D8/土壤填洼/汇流拓扑与体积账本；不是完整水文模型、侵蚀模拟或工程测绘验证；D∞/MFD 未数值实现。'
});
process.exit(summary.ok ? 0 : 1);