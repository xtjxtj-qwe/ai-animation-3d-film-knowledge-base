/*
 * 生成 Stage 29 可复现实验资产：
 * - data/stage29_real_dem_analysis.json：Stage27 真实 DEM 只读分析完整数值结果
 * - data/stage29_visualization_payload.json：Blender 与 Three.js 共用的同源高度场/标量场
 * - data/compare_square_5x5.json / .asc：与 Landlab、WhiteboxTools 对照的 5x5 方网格
 * - data/compare_slope_5x5.json / .asc：D8 汇流对照的 5x5 单调坡面
 */
import fs from 'node:fs';
import path from 'node:path';
import { EXP_DIR, REPO_ROOT } from '../tests/test_utils.mjs';
import { createGrid, loadStage27RealDem, gridBounds, cellAreaM2, sampleAreaLedger } from '../src/grid_contract.js';
import {
  slopeAspect, routeD8, flowAccumulation, fillDepressionsPriorityFlood, fillLedger, computeVolume, massLedger,
  OUTLET, NODATA, UNRESOLVED_SINK
} from '../src/terrain_algorithms.js';

const dataDir = path.join(EXP_DIR, 'data');
fs.mkdirSync(dataDir, { recursive: true });

// 1) Stage 27 real DEM readonly run
const stage27Dir = path.join(REPO_ROOT, 'experiments', 'TerrainFoundation02');
const { grid: g, dataset, sourceChecksum } = loadStage27RealDem(stage27Dir);
const slope = slopeAspect(g);
const route = routeD8(g);
const acc = flowAccumulation(g, route.directions);
const fill = fillDepressionsPriorityFlood(g);
const filledRoute = routeD8(fill.grid);
const filledAcc = flowAccumulation(fill.grid, filledRoute.directions);
const ledger = fillLedger(g, fill);
const volume = computeVolume(g);
const bounds = gridBounds(g);
const areaLedger = sampleAreaLedger(g);
const massExample = massLedger(ledger.fillVolume_m3, { rho_s_kg_m3: 2650, porosity: 0.4 });

const realAnalysis = {
  schema: 'terrain-stage29-real-dem-analysis-v1',
  generated_at: new Date().toISOString(),
  truthfulness_level: 'P1_KINEMATIC_MASS_TRANSFER',
  process_scope: 'DEM contract, slope/aspect, D8 geometric routing, Priority-Flood conditioning, flow accumulation area partition and volume ledger only; NOT erosion simulation, NOT hydrological prediction, NOT survey/engineering.',
  source: {
    stage27_dataset: 'experiments/TerrainFoundation02/data/real_dem_mount_rainier.json',
    source_checksum_sha256: sourceChecksum,
    dataset_schema: dataset.schema,
    dataset_truthfulness_level: dataset.truthfulness_level,
    underlying_dem: dataset.source.underlying_dem,
    crs: dataset.source.crs,
    vertical_datum: dataset.source.vertical_datum,
    license: dataset.source.license
  },
  grid: {
    width: g.width, height: g.height, dx_m: g.dx_m, dy_m: g.dy_m,
    cellArea_m2: cellAreaM2(g), samplingLayout: g.samplingLayout,
    cellCountX: g.cellCountX, cellCountY: g.cellCountY,
    rowOrder: g.rowOrder, xOrigin_m: g.xOrigin_m, yOrigin_m: g.yOrigin_m,
    horizontalCrs: g.horizontalCrs, verticalDatum: g.verticalDatum, nodata: g.nodata, boundaryPolicy: g.boundaryPolicy,
    dataHash: g.dataHash,
    bounds,
    nodeAreaWeights: {
      areaBasis: areaLedger.areaBasis,
      validSampleCount: areaLedger.validSampleCount,
      nodataSampleCount: areaLedger.nodataSampleCount,
      sampleControlArea_m2: areaLedger.sampleControlArea_m2,
      physicalFootprintArea_m2: areaLedger.physicalFootprintArea_m2,
      fullGridEqualWeightArea_m2: areaLedger.fullGridEqualWeightArea_m2,
      fullGridWeightsEqualFootprint: areaLedger.fullGridWeightsEqualFootprint
    },
    note: 'Stage27 17x17 sample points -> samplingLayout=grid_nodes; 节点控制面积 = 16x16 物理网格足迹 = 13,465,176.1586688 m²；D8/fill 在 289 节点上按节点控制面积（角 1/4、边 1/2、内 1）累加，17x17 等权采样包络仅作对照，不再作为贡献面积。'
  },
  elevation: g.elevation,
  slope: {
    slope_deg: slope.slope_deg, aspect_deg: slope.aspect_deg, dzdx: slope.dzdx, dzdy: slope.dzdy,
    stats: slope.stats, conventions: slope.conventions
  },
  routing_raw: {
    directions: route.directions, drop_m: route.drop_m, slope: route.slope, stats: route.stats, conventions: route.conventions
  },
  accumulation_raw: {
    upstreamCellCount: acc.upstreamCellCount, contributingArea_m2: acc.contributingArea_m2, stats: acc.stats
  },
  priority_flood: {
    filled_elevation: fill.grid.elevation,
    fill_depth_m: fill.depth_m,
    changed: fill.changed,
    filledVolume_m3: fill.filledVolume_m3,
    stats: fill.stats,
    ledger,
    filled_grid_dataHash: fill.grid.dataHash
  },
  routing_filled: {
    directions: filledRoute.directions, stats: filledRoute.stats
  },
  accumulation_filled: {
    upstreamCellCount: filledAcc.upstreamCellCount, contributingArea_m2: filledAcc.contributingArea_m2, stats: filledAcc.stats
  },
  volume_before: volume,
  mass_example: massExample,
  limitations: [
    '填洼体积 0 只表示该 17×17 采样窗口在 open_edge 规则下无内部洼地，不代表整个 Mount Rainier 无洼地',
    '17×17 是 API 采样点阵（非原始 GeoTIFF 栅格），汇流面积按节点控制面积累加至 16×16 物理足迹；17×17 等权包络仅作对照，均已显式报告',
    'D8/填洼是教学级 DEM conditioning，不是完整水文/侵蚀模型；真实流量、参数与边界未标定'
  ]
};
fs.writeFileSync(path.join(dataDir, 'stage29_real_dem_analysis.json'), JSON.stringify(realAnalysis, null, 2) + '\n');

const vizPayload = {
  schema: 'terrain-stage29-visualization-payload-v1',
  generated_at: realAnalysis.generated_at,
  truthfulness_level: 'P1_KINEMATIC_MASS_TRANSFER',
  scientific_data_modified_by_display: false,
  source: {
    name: 'Stage27 Mount Rainier 17x17 Copernicus GLO-90 sample (read-only)',
    data_hash_sha256: g.dataHash.value,
    stage27_mesh_footprint_m2: bounds.planarArea_m2,
    stage29_node_control_area_m2: areaLedger.sampleControlArea_m2,
    stage29_sample_equal_weight_envelope_m2: bounds.cellAccountingEnvelopeArea_m2,
    area_basis: areaLedger.areaBasis,
    note: 'contributing_area_m2 标量场按节点控制面积计算（物理足迹口径）；等权包络仅作历史对照，不是物理面积。'
  },
  grid: {
    width: g.width, height: g.height, dx_m: g.dx_m, dy_m: g.dy_m,
    cellArea_m2: g.cellArea_m2, samplingLayout: g.samplingLayout,
    cellCountX: g.cellCountX, cellCountY: g.cellCountY,
    xOrigin_m: g.xOrigin_m, yOrigin_m: g.yOrigin_m,
    rowOrder: g.rowOrder, horizontalCrs: g.horizontalCrs, verticalDatum: g.verticalDatum,
    nodata: g.nodata, boundaryPolicy: g.boundaryPolicy,
    xCoordinates_m: Array.from({ length: g.width }, (_, i) => g.xOrigin_m + i * g.dx_m),
    yCoordinates_m: Array.from({ length: g.height }, (_, j) => g.yOrigin_m + j * g.dy_m),
    extentX_m: (g.width - 1) * g.dx_m,
    extentY_m: (g.height - 1) * g.dy_m,
    bounds
  },
  elevation_m: g.elevation,
  scalar_fields: {
    slope_deg: slope.slope_deg,
    aspect_deg: slope.aspect_deg,
    d8_direction_code: route.directions,
    upstream_cell_count: acc.upstreamCellCount,
    contributing_area_m2: acc.contributingArea_m2,
    filled_elevation_m: fill.grid.elevation,
    fill_depth_m: fill.depth_m,
    filled_d8_direction_code: filledRoute.directions,
    filled_upstream_cell_count: filledAcc.upstreamCellCount,
    filled_contributing_area_m2: filledAcc.contributingArea_m2
  },
  codes: {
    direction: { 0: 'outlet', 1: 'E', 2: 'NE', 3: 'N', 4: 'NW', 5: 'W', 6: 'SW', 7: 'S', 8: 'SE', '-1': 'NoData', '-2': 'unresolved_sink' }
  },
  fill_summary: {
    filled_cells: fill.stats.changedCells, filled_volume_m3: fill.filledVolume_m3,
    max_depth_m: fill.stats.maxDepth_m, ledger_conserved: ledger.conserved
  },
  display_convention: {
    note: '视觉显示可在 Shader/变换中使用垂直夸张或色彩映射，但输入的 elevation/scalar 数组与水平 dx/dy 不修改；Blender 导入脚本保留原始科学坐标与数值，仅相机/材质可调。',
    horizontal_scale: 1.0,
    suggested_vertical_exaggeration_for_view_only: 0.35,
    scientific_vertical_scale: 1.0
  }
};
fs.writeFileSync(path.join(dataDir, 'stage29_visualization_payload.json'), JSON.stringify(vizPayload, null, 2) + '\n');

function writeAscii(filePath, grid, rowsSouthFirst) {
  const lines = [
    `ncols ${grid.width}`, `nrows ${grid.height}`,
    `xllcorner ${grid.xOrigin_m - grid.dx_m / 2}`, `yllcorner ${grid.yOrigin_m - grid.dy_m / 2}`,
    `cellsize ${grid.dx_m}`, 'NODATA_value -9999'
  ];
  // ESRI ASCII 行序是 north_to_south；rowsSouthFirst 为 south_to_north。
  for (let r = grid.height - 1; r >= 0; r--) {
    const row = [];
    for (let c = 0; c < grid.width; c++) { const v = rowsSouthFirst[r][c]; row.push(v == null ? '-9999' : String(v)); }
    lines.push(row.join(' '));
  }
  fs.writeFileSync(filePath, lines.join('\n') + '\n');
}

// 2) 5x5 pit comparison fixture (row order in file: south_to_north)
const pitRows = [
  [8, 5, 3, 5, 8],
  [9, 4, 4, 4, 9],
  [9, 4, 0, 4, 9],
  [9, 4, 4, 4, 9],
  [9, 9, 9, 9, 9]
];
const pitElevation = pitRows.flat();
const pitGrid = createGrid({
  id: 'compare-square-5x5-pit', name: '5x5 single interior pit comparison fixture',
  width: 5, height: 5, elevation: pitElevation, dx_m: 10, dy_m: 10,
  source: { kind: 'synthetic', name: 'Stage29 comparison fixture', license: 'CC0-1.0 generated in repository' }
});
const pitD8 = routeD8(pitGrid);
const pitFill = fillDepressionsPriorityFlood(pitGrid);
const pitAcc = flowAccumulation(pitGrid, pitD8.directions);
const pitAccFilled = flowAccumulation(pitFill.grid, routeD8(pitFill.grid).directions);
const pitLedger = fillLedger(pitGrid, pitFill);
const pitOut = {
  schema: 'terrain-stage29-comparison-fixture-v1',
  id: 'compare-square-5x5-pit',
  description: '5x5 square grid (cell=10 m, cellArea=100 m²) with one interior pit z=0 at (2,2) surrounded by ring z=4; spill to boundary south center z=3.',
  row_order: 'south_to_north',
  width: 5, height: 5, dx_m: 10, dy_m: 10, cellArea_m2: 100,
  elevation_south_to_north: pitElevation,
  elevation_north_to_south: [pitRows[4], pitRows[3], pitRows[2], pitRows[1], pitRows[0]].flat(),
  our_results: {
    d8_directions: pitD8.directions,
    d8_stats: pitD8.stats,
    priority_flood_filled: pitFill.grid.elevation,
    fill_depth: pitFill.depth_m,
    filled_volume_m3: pitFill.filledVolume_m3,
    fill_changed_cells: pitFill.stats.changedCells,
    fill_ledger_conserved: pitLedger.conserved,
    accumulation_raw_cells: pitAcc.upstreamCellCount,
    accumulation_filled_cells: pitAccFilled.upstreamCellCount
  }
};
fs.writeFileSync(path.join(dataDir, 'compare_square_5x5.json'), JSON.stringify(pitOut, null, 2) + '\n');
const pitAsc = [
  'ncols 5', 'nrows 5', 'xllcorner -5', 'yllcorner -5', 'cellsize 10', 'NODATA_value -9999',
  ...pitRows.slice().reverse().map(r => r.join(' '))
].join('\n') + '\n';
fs.writeFileSync(path.join(dataDir, 'compare_square_5x5.asc'), pitAsc);

// 3) 5x5 monotone slope for D8 interior comparison: z = i*1 + j*2 (south_to_north) => downhill west/south/SW
const slopeRows = [];
for (let j = 0; j < 5; j++) { const row = []; for (let i = 0; i < 5; i++) row.push(i + 2 * j); slopeRows.push(row); }
const slopeElevation = slopeRows.flat();
const slopeGrid = createGrid({
  id: 'compare-square-5x5-slope', name: '5x5 monotone SW-draining slope comparison fixture',
  width: 5, height: 5, elevation: slopeElevation, dx_m: 10, dy_m: 10,
  source: { kind: 'synthetic', name: 'Stage29 comparison fixture', license: 'CC0-1.0 generated in repository' }
});
const slopeD8 = routeD8(slopeGrid);
const slopeAcc = flowAccumulation(slopeGrid, slopeD8.directions);
const slopeOut = {
  schema: 'terrain-stage29-comparison-fixture-v1',
  id: 'compare-square-5x5-slope',
  description: '5x5 square grid (10 m), z=i+2*j with i east, j north; interior cells drain SW (direction code 6); boundary cells open outlets.',
  row_order: 'south_to_north', width: 5, height: 5, dx_m: 10, dy_m: 10, cellArea_m2: 100,
  elevation_south_to_north: slopeElevation,
  elevation_north_to_south: [slopeRows[4], slopeRows[3], slopeRows[2], slopeRows[1], slopeRows[0]].flat(),
  our_results: { d8_directions: slopeD8.directions, d8_stats: slopeD8.stats, accumulation_cells: slopeAcc.upstreamCellCount, accumulation_area_m2: slopeAcc.contributingArea_m2, accumulation_stats: slopeAcc.stats }
};
fs.writeFileSync(path.join(dataDir, 'compare_slope_5x5.json'), JSON.stringify(slopeOut, null, 2) + '\n');
const slopeAsc = ['ncols 5', 'nrows 5', 'xllcorner -5', 'yllcorner -5', 'cellsize 10', 'NODATA_value -9999', ...slopeRows.slice().reverse().map(r => r.join(' '))].join('\n') + '\n';
fs.writeFileSync(path.join(dataDir, 'compare_slope_5x5.asc'), slopeAsc);

// 4) 4x4 nonuniform (dx=100, dy=200) slope fixture for Landlab tuple-spacing cross-check
const nuRows = [];
for (let j = 0; j < 4; j++) { const row = []; for (let i = 0; i < 4; i++) row.push(i + 4 * j); nuRows.push(row); }
const nuElevation = nuRows.flat();
const nuGrid = createGrid({
  id: 'compare-nonuniform-4x4-slope', name: '4x4 nonuniform dx=100m dy=200m SW-draining slope',
  width: 4, height: 4, elevation: nuElevation, dx_m: 100, dy_m: 200,
  source: { kind: 'synthetic', name: 'Stage29 comparison fixture', license: 'CC0-1.0 generated in repository' }
});
const nuD8 = routeD8(nuGrid);
const nuAcc = flowAccumulation(nuGrid, nuD8.directions);
const nuOut = {
  schema: 'terrain-stage29-comparison-fixture-v1',
  id: 'compare-nonuniform-4x4-slope',
  description: '4x4 nonuniform grid dx=100 m, dy=200 m, cellArea=20,000 m²; z=i+4*j (i east, j north); interior drains SW with physical-distance slope.',
  row_order: 'south_to_north', width: 4, height: 4, dx_m: 100, dy_m: 200, cellArea_m2: 20000,
  elevation_south_to_north: nuElevation,
  elevation_north_to_south: [nuRows[3], nuRows[2], nuRows[1], nuRows[0]].flat(),
  our_results: { d8_directions: nuD8.directions, d8_stats: nuD8.stats, accumulation_cells: nuAcc.upstreamCellCount, accumulation_area_m2: nuAcc.contributingArea_m2, accumulation_stats: nuAcc.stats }
};
fs.writeFileSync(path.join(dataDir, 'compare_nonuniform_4x4.json'), JSON.stringify(nuOut, null, 2) + '\n');

console.log(JSON.stringify({
  realDem: { cells: g.width * g.height, dx: g.dx_m, dy: g.dy_m, cellArea: g.cellArea_m2, meshFootprint_m2: bounds.planarArea_m2, accountingEnvelope_m2: bounds.cellAccountingEnvelopeArea_m2, fillVolume_m3: fill.filledVolume_m3, filledCells: fill.stats.changedCells, maxAccumCells: acc.stats.maxUpstreamCells, maxAccumArea_m2: acc.stats.maxContributingArea_m2 },
  files: ['stage29_real_dem_analysis.json', 'stage29_visualization_payload.json', 'compare_square_5x5.json', 'compare_square_5x5.asc', 'compare_slope_5x5.json', 'compare_slope_5x5.asc', 'compare_nonuniform_4x4.json']
}, null, 2));