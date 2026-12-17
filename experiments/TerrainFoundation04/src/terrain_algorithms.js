/*
 * Stage 29 / ERO-01 最小可验证地形分析算法。
 * 仅实现：坡度/坡向、D8（含平坦区 BFS 到出口）、Priority-Flood 填洼、汇流累积、体积/质量账本。
 * 明确不包含：D∞/MFD 数值实现、侵蚀求解器、水文过程模型、泥沙输运、滑坡。
 * 网格约定见 grid_contract.js：rowOrder=south_to_north，j 增大向北；x 向东；dx/dy 独立。
 */
import {
  createGrid, validateGridContract, hashElevationArray, isFiniteNumber, isNoData,
  getSampleAreaWeights, sampleAreaLedger, assertSameGridGeometry, GRID_GEOMETRY_FIELDS,
  SAMPLE_AREA_BASIS, STAGE29_TRUTHFULNESS
} from './grid_contract.js';

export const OUTLET = 0;
export const NODATA = -1;
export const UNRESOLVED_SINK = -2;

export const D8_DIRS = [
  { code: 1, name: 'E',  di: 1,  dj: 0 },
  { code: 2, name: 'NE', di: 1,  dj: 1 },
  { code: 3, name: 'N',  di: 0,  dj: 1 },
  { code: 4, name: 'NW', di: -1, dj: 1 },
  { code: 5, name: 'W',  di: -1, dj: 0 },
  { code: 6, name: 'SW', di: -1, dj: -1 },
  { code: 7, name: 'S',  di: 0,  dj: -1 },
  { code: 8, name: 'SE', di: 1,  dj: -1 }
];
const DIR_BY_CODE = new Map(D8_DIRS.map(d => [d.code, d]));

export function idxOf(grid, i, j) { return j * grid.width + i; }
export function iOf(grid, idx) { return idx % grid.width; }
export function jOf(grid, idx) { return Math.floor(idx / grid.width); }
export function isValidElevation(v) { return isFiniteNumber(v); }

export function isBoundaryCell(grid, i, j) {
  return i === 0 || i === grid.width - 1 || j === 0 || j === grid.height - 1;
}

export function neighborIndex(grid, i, j, di, dj) {
  const ni = i + di, nj = j + dj;
  if (ni < 0 || ni >= grid.width || nj < 0 || nj >= grid.height) return -1;
  return nj * grid.width + ni;
}

export function neighborDistance(grid, di, dj) {
  if (di !== 0 && dj !== 0) return Math.hypot(grid.dx_m, grid.dy_m);
  if (di !== 0) return grid.dx_m;
  return grid.dy_m;
}

/**
 * 坡度与坡向：中心差分（边界/NoData 采用可用单侧差分）。
 * dx、dy 必须分别进入分母；坡向为最陡下降方向方位角，0=N，90=E，平地返回 null。
 */
export function slopeAspect(grid) {
  const v = validateGridContract(grid);
  if (!v.ok) throw new Error('slopeAspect: invalid grid (' + v.errors.join(', ') + ')');
  const W = grid.width, H = grid.height, n = W * H;
  const dzdx = new Array(n).fill(null), dzdy = new Array(n).fill(null);
  const slope_rad = new Array(n).fill(null), slope_deg = new Array(n).fill(null);
  const aspect_deg = new Array(n).fill(null), flat = new Array(n).fill(false);
  let validCount = 0, flatCount = 0;
  let minSlope = Infinity, maxSlope = -Infinity, sumSlope = 0;

  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const k = idxOf(grid, i, j);
      const z = grid.elevation[k];
      if (!isValidElevation(z)) continue;
      validCount++;
      let gx = null, gy = null;
      const hasL = i > 0 && isValidElevation(grid.elevation[k - 1]);
      const hasR = i < W - 1 && isValidElevation(grid.elevation[k + 1]);
      if (hasL && hasR) gx = (grid.elevation[k + 1] - grid.elevation[k - 1]) / (2 * grid.dx_m);
      else if (hasR) gx = (grid.elevation[k + 1] - z) / grid.dx_m;
      else if (hasL) gx = (z - grid.elevation[k - 1]) / grid.dx_m;

      const hasD = j > 0 && isValidElevation(grid.elevation[k - W]);
      const hasU = j < H - 1 && isValidElevation(grid.elevation[k + W]);
      if (hasD && hasU) gy = (grid.elevation[k + W] - grid.elevation[k - W]) / (2 * grid.dy_m);
      else if (hasU) gy = (grid.elevation[k + W] - z) / grid.dy_m;
      else if (hasD) gy = (z - grid.elevation[k - W]) / grid.dy_m;

      if (gx == null || gy == null) continue;
      dzdx[k] = gx; dzdy[k] = gy;
      const mag = Math.hypot(gx, gy);
      const rad = Math.atan(mag);
      slope_rad[k] = rad;
      slope_deg[k] = rad * 180 / Math.PI;
      minSlope = Math.min(minSlope, slope_deg[k]);
      maxSlope = Math.max(maxSlope, slope_deg[k]);
      sumSlope += slope_deg[k];
      if (mag <= 1e-12) { flat[k] = true; flatCount++; aspect_deg[k] = null; }
      else {
        // 下坡向量 (-gx, -gy)：x 向东，y 向北；方位角顺时针从北起算。
        let a = Math.atan2(-gx, -gy) * 180 / Math.PI;
        if (a < 0) a += 360;
        aspect_deg[k] = a;
      }
    }
  }
  return {
    dzdx, dzdy, slope_rad, slope_deg, aspect_deg, flat,
    stats: {
      validCellCount: validCount,
      computedCellCount: slope_deg.filter(x => x != null).length,
      flatCellCount: flatCount,
      minSlope_deg: validCount ? minSlope : null,
      maxSlope_deg: validCount ? maxSlope : null,
      meanSlope_deg: validCount ? sumSlope / Math.max(1, slope_deg.filter(x => x != null).length) : null
    },
    conventions: { rowOrder: grid.rowOrder, dx_m: grid.dx_m, dy_m: grid.dy_m, aspect: 'downslope azimuth degrees clockwise from north; 0=N, 90=E; flat=null' }
  };
}

/**
 * D8 Flow Routing。
 * - 坡降 = (z - z_neighbor) / 实际水平距离；对角距离 = hypot(dx,dy)。
 * - 边缘有效单元为开放出口（code 0）。
 * - NoData 为 -1，不被分配流向，也不允许邻域流入。
 * - 平坦/无更低邻居：默认 bfs_to_outlet，在等高等高连通区向已解析出口/边界做 BFS 定向；无出口则保留 UNRESOLVED_SINK(-2)。
 */
export function routeD8(grid, opts = {}) {
  const v = validateGridContract(grid);
  if (!v.ok) throw new Error('routeD8: invalid grid (' + v.errors.join(', ') + ')');
  const flatPolicy = opts.flatPolicy || 'bfs_to_outlet';
  if (!['bfs_to_outlet', 'sink_marker'].includes(flatPolicy)) throw new Error('routeD8: unknown flatPolicy ' + flatPolicy);
  const W = grid.width, H = grid.height, n = W * H;
  const elevation = grid.elevation;
  const dir = new Array(n).fill(NODATA);
  const drop = new Array(n).fill(null);
  const slope = new Array(n).fill(null);
  const isFlatPending = new Uint8Array(n);
  let outletCount = 0, nodataCount = 0, downhillCount = 0, unresolvedBeforeFlat = 0, flatResolvedCount = 0;

  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = idxOf(grid, i, j);
    const z = elevation[k];
    if (!isValidElevation(z)) { dir[k] = NODATA; nodataCount++; continue; }
    if (isBoundaryCell(grid, i, j)) { dir[k] = OUTLET; outletCount++; continue; }
    let bestCode = null, bestDrop = -Infinity, bestSlope = -Infinity;
    for (const d of D8_DIRS) {
      const kk = neighborIndex(grid, i, j, d.di, d.dj);
      if (kk < 0) continue;
      const zn = elevation[kk];
      if (!isValidElevation(zn)) continue;
      const dz = z - zn;
      if (!(dz > 0)) continue;
      const dist = neighborDistance(grid, d.di, d.dj);
      const s = dz / dist;
      if (s > bestSlope + 1e-15) { bestSlope = s; bestDrop = dz; bestCode = d.code; }
    }
    if (bestCode != null) {
      dir[k] = bestCode; drop[k] = bestDrop; slope[k] = bestSlope; downhillCount++;
    } else {
      dir[k] = UNRESOLVED_SINK; isFlatPending[k] = 1; unresolvedBeforeFlat++;
    }
  }

  // 平坦区 BFS：从“未解析但可邻接已解析同高程单元（或边界出口）”的单元开始，逐层指向已解析邻居。
  if (flatPolicy === 'bfs_to_outlet' && unresolvedBeforeFlat > 0) {
    const queue = [];
    let qhead = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = idxOf(grid, i, j);
      if (!isFlatPending[k]) continue;
      const z = elevation[k];
      let seedCode = null;
      for (const d of D8_DIRS) {
        const kk = neighborIndex(grid, i, j, d.di, d.dj);
        if (kk < 0 || !isValidElevation(elevation[kk]) || elevation[kk] !== z) continue;
        if (dir[kk] === OUTLET || (dir[kk] >= 1 && dir[kk] <= 8)) { seedCode = d.code; break; }
      }
      if (seedCode != null) {
        dir[k] = seedCode;
        const d = DIR_BY_CODE.get(seedCode);
        drop[k] = 0;
        slope[k] = 0;
        // 记录平面坡度 0；位移距离仅用于文档账本，不虚增坡度。
        isFlatPending[k] = 0;
        flatResolvedCount++;
        queue.push(k);
      }
    }
    while (qhead < queue.length) {
      const src = queue[qhead++];
      const si = iOf(grid, src), sj = jOf(grid, src), sz = elevation[src];
      for (const d of D8_DIRS) {
        const ni = si + d.di, nj = sj + d.dj;
        const kk = neighborIndex(grid, si, sj, d.di, d.dj);
        if (kk < 0 || !isFlatPending[kk]) continue;
        if (!isValidElevation(elevation[kk]) || elevation[kk] !== sz) continue;
        // 反向方向码：从 kk 指向 src。
        const backCode = D8_DIRS.find(x => x.di === -d.di && x.dj === -d.dj).code;
        dir[kk] = backCode;
        drop[kk] = 0;
        slope[kk] = 0;
        isFlatPending[kk] = 0;
        flatResolvedCount++;
        queue.push(kk);
      }
    }
  }

  let sinkCount = 0, outCode = 0;
  for (let k = 0; k < n; k++) {
    if (isValidElevation(elevation[k])) {
      if (dir[k] === UNRESOLVED_SINK) sinkCount++;
      if (dir[k] === OUTLET) outCode++;
    }
  }
  return {
    directions: dir,
    drop_m: drop,
    slope: slope,
    stats: {
      totalCells: n,
      validCells: n - nodataCount,
      nodataCount,
      outletCount: outCode,
      downhillCount,
      flatResolvedCount,
      sinkCount,
      unresolvedBeforeFlat,
      flatPolicy
    },
    conventions: {
      code_0: 'outlet (open edge)',
      code_minus1: 'NoData',
      code_minus2: 'unresolved sink (no valid downhill/flat path)',
      codes_1_to_8: '1=E,2=NE,3=N,4=NW,5=W,6=SW,7=S,8=SE (rowOrder south_to_north, x east, y north)',
      distance: 'cardinal=dx or dy; diagonal=hypot(dx,dy)'
    }
  };
}

/** 检查流向图：非法方向码/越界/指向 NoData、环流。 */
export function analyzeFlowGraph(grid, directions) {
  const W = grid.width, H = grid.height, n = W * H;
  if (!Array.isArray(directions) || directions.length !== n) throw new Error('analyzeFlowGraph: directions length mismatch');
  const invalid = [];
  const downstream = new Array(n).fill(-2);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = idxOf(grid, i, j);
    const valid = isValidElevation(grid.elevation[k]);
    const code = directions[k];
    if (!valid) {
      if (code !== NODATA && code !== undefined) invalid.push({ idx: k, reason: 'nodata_cell_must_have_-1', code });
      downstream[k] = -1;
      continue;
    }
    if (code === OUTLET || code === UNRESOLVED_SINK) { downstream[k] = -1; continue; }
    const d = DIR_BY_CODE.get(code);
    if (!d) { invalid.push({ idx: k, reason: 'invalid_code', code }); continue; }
    const kk = neighborIndex(grid, i, j, d.di, d.dj);
    if (kk < 0) { invalid.push({ idx: k, reason: 'points_out_of_bounds', code }); continue; }
    if (!isValidElevation(grid.elevation[kk])) { invalid.push({ idx: k, reason: 'points_to_nodata', code }); continue; }
    downstream[k] = kk;
  }
  const state = new Uint8Array(n);
  const cycles = [];
  for (let start = 0; start < n; start++) {
    if (!isValidElevation(grid.elevation[start]) || state[start] !== 0) continue;
    const path = [];
    const pos = new Map();
    let cur = start;
    while (cur >= 0 && state[cur] === 0) {
      state[cur] = 1; pos.set(cur, path.length); path.push(cur);
      const nxt = downstream[cur];
      if (nxt >= 0 && state[nxt] === 0) cur = nxt;
      else {
        if (nxt >= 0 && state[nxt] === 1) {
          const p = pos.get(nxt);
          if (p != null) cycles.push(path.slice(p));
        }
        cur = -1;
      }
    }
    for (const node of path) state[node] = 2;
  }
  const cycleSet = new Set(cycles.flat());
  return { acyclic: cycles.length === 0 && invalid.length === 0, cycles, cycleCellCount: cycleSet.size, invalidDirections: invalid };
}

/**
 * D8 汇流累积：上游节点数 + 按节点控制面积加权的贡献面积。
 * TASK-06: grid_nodes 不再把 289 个节点当成 289 个完整 dx*dy 单元；
 * C_k = w_k + Σ C_upstream，其中 w_k=getSampleAreaWeights(grid)[k]。
 */
export function flowAccumulation(grid, directions) {
  const v = validateGridContract(grid);
  if (!v.ok) throw new Error('flowAccumulation: invalid grid (' + v.errors.join(', ') + ')');
  const W = grid.width, H = grid.height, n = W * H;
  const graph = analyzeFlowGraph(grid, directions);
  if (!graph.acyclic) throw new Error('flowAccumulation: flow graph invalid/cyclic (' + JSON.stringify({ cycles: graph.cycles, invalid: graph.invalidDirections.slice(0, 3) }) + ')');
  const cellArea = grid.dx_m * grid.dy_m;
  const weights = getSampleAreaWeights(grid);
  const indeg = new Int32Array(n);
  const down = new Array(n).fill(-1);
  const valid = new Uint8Array(n);
  let validCount = 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = idxOf(grid, i, j);
    if (!isValidElevation(grid.elevation[k])) continue;
    valid[k] = 1; validCount++;
    const code = directions[k];
    if (code >= 1 && code <= 8) {
      const d = DIR_BY_CODE.get(code);
      const kk = neighborIndex(grid, i, j, d.di, d.dj);
      down[k] = kk; indeg[kk]++;
    }
  }
  const queue = [];
  for (let k = 0; k < n; k++) if (valid[k] && indeg[k] === 0) queue.push(k);
  const upstreamCellCount = new Float64Array(n);
  const contributingArea_m2 = new Float64Array(n);
  for (let k = 0; k < n; k++) if (valid[k]) { upstreamCellCount[k] = 1; contributingArea_m2[k] = weights[k]; }
  let qhead = 0, processed = 0;
  while (qhead < queue.length) {
    const k = queue[qhead++]; processed++;
    const nxt = down[k];
    if (nxt >= 0) {
      upstreamCellCount[nxt] += upstreamCellCount[k];
      contributingArea_m2[nxt] += contributingArea_m2[k];
      indeg[nxt]--;
      if (indeg[nxt] === 0) queue.push(nxt);
    }
  }
  if (processed !== validCount) throw new Error('flowAccumulation: topological sort processed ' + processed + ' of ' + validCount);
  let maxCells = 0, maxArea = 0, outletCells = 0, outletArea = 0, sinkCells = 0, sinkArea = 0;
  for (let k = 0; k < n; k++) {
    if (!valid[k]) continue;
    maxCells = Math.max(maxCells, upstreamCellCount[k]);
    maxArea = Math.max(maxArea, contributingArea_m2[k]);
    if (directions[k] === OUTLET) { outletCells += upstreamCellCount[k]; outletArea += contributingArea_m2[k]; }
    if (directions[k] === UNRESOLVED_SINK) { sinkCells += upstreamCellCount[k]; sinkArea += contributingArea_m2[k]; }
  }
  let totalValidArea = 0;
  for (let k = 0; k < n; k++) if (valid[k]) totalValidArea += weights[k];
  const residual = totalValidArea - (outletArea + sinkArea);
  const maxResidualTol = Math.max(1e-7, totalValidArea * 1e-12);
  return {
    upstreamCellCount: Array.from(upstreamCellCount, x => x || null),
    contributingArea_m2: Array.from(contributingArea_m2, x => x || null),
    stats: {
      validCells: validCount,
      processedCells: processed,
      cellArea_m2: cellArea,
      samplingLayout: grid.samplingLayout,
      areaBasis: SAMPLE_AREA_BASIS[grid.samplingLayout],
      nodeControlAreaTotal_m2: totalValidArea,
      maxUpstreamCells: maxCells,
      maxContributingArea_m2: maxArea,
      outletCount: Array.from({ length: n }, (_, k) => valid[k] && directions[k] === OUTLET).filter(Boolean).length,
      outletTerminalArea_m2: outletArea,
      unresolvedSinkTerminalArea_m2: sinkArea,
      totalValidArea_m2: totalValidArea,
      partitionResidual_m2: residual,
      partitionConserved: Math.abs(residual) <= maxResidualTol
    },
    note: grid.samplingLayout === 'grid_nodes'
      ? 'grid_nodes：贡献面积按节点控制面积累加（角 1/4、边 1/2、内 1）；终端总和对应 (W-1)*(H-1) 物理网格足迹，不是 W*H 等权采样包络。upstreamCellCount 仍为节点数。'
      : 'cell_centered：贡献面积按完整 dx*dy 累加，与历史口径一致。'
  };
}

function cloneFilledGrid(grid, elevation, tag) {
  const out = {
    ...grid,
    id: grid.id + '::' + tag,
    name: grid.name + ' [' + tag + ']',
    elevation: elevation.slice(),
    dataHash: { algorithm: 'sha256', scope: 'JSON.stringify(elevation)', value: hashElevationArray(elevation) },
    processScope: grid.processScope + '; ' + tag + ' derivative (no erosion process)',
    provenance: { ...(grid.provenance || {}), derivedBy: 'Stage29 ' + tag, parentDataHash: grid.dataHash.value, parentId: grid.id }
  };
  return out;
}

/** Priority-Flood 填洼：最小堆从所有有效边缘单元（开放出口）向内扩展；返回新网格与账本，绝不原地修改输入。 */
export function fillDepressionsPriorityFlood(grid) {
  const v = validateGridContract(grid);
  if (!v.ok) throw new Error('fillDepressionsPriorityFlood: invalid grid (' + v.errors.join(', ') + ')');
  const W = grid.width, H = grid.height, n = W * H;
  const orig = grid.elevation;
  const filled = orig.slice();
  const depth = new Array(n).fill(null);
  const visited = new Uint8Array(n);
  const heapZ = [], heapIdx = [];
  function heapPush(z, idx) {
    let c = heapZ.length;
    heapZ.push(z); heapIdx.push(idx);
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (heapZ[p] < heapZ[c] || (heapZ[p] === heapZ[c] && heapIdx[p] <= heapIdx[c])) break;
      [heapZ[p], heapZ[c]] = [heapZ[c], heapZ[p]];
      [heapIdx[p], heapIdx[c]] = [heapIdx[c], heapIdx[p]];
      c = p;
    }
  }
  function heapPop() {
    const z = heapZ[0], idx = heapIdx[0];
    const lz = heapZ.pop(), li = heapIdx.pop();
    if (heapZ.length) {
      heapZ[0] = lz; heapIdx[0] = li;
      let p = 0;
      for (;;) {
        let a = 2 * p + 1, b = 2 * p + 2, m = p;
        if (a < heapZ.length && (heapZ[a] < heapZ[m] || (heapZ[a] === heapZ[m] && heapIdx[a] < heapIdx[m]))) m = a;
        if (b < heapZ.length && (heapZ[b] < heapZ[m] || (heapZ[b] === heapZ[m] && heapIdx[b] < heapIdx[m]))) m = b;
        if (m === p) break;
        [heapZ[p], heapZ[m]] = [heapZ[m], heapZ[p]];
        [heapIdx[p], heapIdx[m]] = [heapIdx[m], heapIdx[p]];
        p = m;
      }
    }
    return { z, idx };
  }
  let validCount = 0, boundarySeedCount = 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = idxOf(grid, i, j);
    if (!isValidElevation(orig[k])) continue;
    validCount++;
    if (isBoundaryCell(grid, i, j)) { visited[k] = 1; boundarySeedCount++; heapPush(orig[k], k); }
  }
  let changedCells = 0, maxDepth = 0, pushed = 0;
  while (heapZ.length > 0) {
    const { z, idx } = heapPop();
    const i = iOf(grid, idx), j = jOf(grid, idx);
    for (const d of D8_DIRS) {
      const ni = i + d.di, nj = j + d.dj;
      const kk = neighborIndex(grid, i, j, d.di, d.dj);
      if (kk < 0 || visited[kk]) continue;
      if (!isValidElevation(orig[kk])) continue;
      visited[kk] = 1;
      const nz = Math.max(orig[kk], z);
      filled[kk] = nz;
      const dpt = nz - orig[kk];
      if (dpt > 0) { changedCells++; maxDepth = Math.max(maxDepth, dpt); }
      heapPush(nz, kk); pushed++;
    }
  }
  let unprocessedCount = 0, processedCount = 0;
  const unprocessedIndices = [];
  const cellArea = grid.dx_m * grid.dy_m;
  const weights = getSampleAreaWeights(grid);
  let sampleControlArea = 0;
  let filledVolume = 0;
  for (let k = 0; k < n; k++) {
    if (!isValidElevation(orig[k])) continue;
    if (!visited[k]) { unprocessedCount++; unprocessedIndices.push(k); filled[k] = orig[k]; continue; }
    processedCount++;
    const dpt = Math.max(0, filled[k] - orig[k]);
    filled[k] = orig[k] + dpt;
    depth[k] = dpt;
    sampleControlArea += weights[k];
    filledVolume += dpt * weights[k];
  }
  const outGrid = cloneFilledGrid(grid, filled, 'priority-flood-filled');
  return {
    grid: outGrid,
    elevation: filled,
    depth_m: depth,
    changed: depth.map(x => x != null && x > 0),
    filledVolume_m3: filledVolume,
    stats: {
      validCells: validCount,
      processedCells: processedCount,
      unprocessedCells: unprocessedCount,
      unprocessedIndices,
      boundarySeedCount,
      changedCells,
      maxDepth_m: maxDepth,
      cellArea_m2: cellArea,
      samplingLayout: grid.samplingLayout,
      areaBasis: SAMPLE_AREA_BASIS[grid.samplingLayout],
      sampleControlArea_m2: sampleControlArea,
      filledVolume_m3: filledVolume,
      boundaryPolicy: grid.boundaryPolicy,
      algorithm: 'Priority-Flood (open-edge min-heap, no epsilon)',
      note: '填洼是 DEM conditioning；填高体积按节点控制面积（grid_nodes）或完整单元面积（cell_centered）积分，是几何体积账本，不是侵蚀或水文模拟'
    }
  };
}

/**
 * 单网格高程体积：Σ(z_k * w_k)，w_k 为节点控制面积或完整单元面积。
 * cell_centered 保持历史 dx*dy 口径；grid_nodes 使用角 1/4/边 1/2/内 1 的节点控制面积。
 */
export function computeVolume(grid) {
  const v = validateGridContract(grid);
  if (!v.ok) throw new Error('computeVolume: invalid grid (' + v.errors.join(', ') + ')');
  const A = grid.dx_m * grid.dy_m;
  const weights = getSampleAreaWeights(grid);
  let valid = 0, nodata = 0, volume = 0, controlArea = 0, minZ = Infinity, maxZ = -Infinity;
  for (let k = 0; k < grid.elevation.length; k++) {
    const z = grid.elevation[k];
    if (!isValidElevation(z)) { nodata++; continue; }
    valid++; controlArea += weights[k]; volume += z * weights[k];
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  }
  return {
    cellArea_m2: A, validCells: valid, nodataCells: nodata,
    validPlanarArea_m2: controlArea,
    sampleControlArea_m2: controlArea,
    samplingLayout: grid.samplingLayout,
    areaBasis: SAMPLE_AREA_BASIS[grid.samplingLayout],
    volumeAboveDatum_m3: volume,
    minElevation_m: valid ? minZ : null, maxElevation_m: valid ? maxZ : null,
    datumNote: 'Volume depends on vertical datum/reference; not an absolute geodetic volume.',
    areaNote: grid.samplingLayout === 'grid_nodes'
      ? 'grid_nodes 积分使用节点控制面积；无 NoData 时有效控制面积等于物理网格足迹 (W-1)*(H-1)*dx*dy，不是 W*H 等权包络。'
      : 'cell_centered 积分使用完整 dx*dy。'
  };
}

/**
 * 两期高度场差分体积账本：Σ((z_after-z_before) * w_k)。
 * TASK-02: 先以 assertSameGridGeometry 强制检查全部几何/基准/布局字段，不一致直接抛错。
 * TASK-06: w_k 为节点控制面积（grid_nodes）或完整 dx*dy（cell_centered）；NoData 不参与。
 * 掩膜不一致时记录 nodataMaskMismatchCells/nodataMaskMismatchArea_m2 并判 ledgerConsistent=false，
 * 绝不把缺失节点面积重复计入或漏计后仍声称守恒。
 */
export function volumeLedger(beforeGrid, afterGrid, opts = {}) {
  const vb = validateGridContract(beforeGrid), va = validateGridContract(afterGrid);
  if (!vb.ok) throw new Error('volumeLedger: invalid before grid (' + vb.errors.join(', ') + ')');
  if (!va.ok) throw new Error('volumeLedger: invalid after grid (' + va.errors.join(', ') + ')');
  const geometryCheck = assertSameGridGeometry(beforeGrid, afterGrid);
  const A = beforeGrid.dx_m * beforeGrid.dy_m;
  const weightsBefore = getSampleAreaWeights(beforeGrid);
  const weightsAfter = getSampleAreaWeights(afterGrid);
  const areaBefore = sampleAreaLedger(beforeGrid);
  const n = beforeGrid.width * beforeGrid.height;
  let included = 0, excludedBefore = 0, excludedAfter = 0, maskMismatch = 0, maskMismatchArea = 0;
  let includedControlArea = 0;
  let beforeVol = 0, afterVol = 0, delta = 0, raised = 0, lowered = 0, maxAbs = 0;
  for (let k = 0; k < n; k++) {
    const a = beforeGrid.elevation[k], b = afterGrid.elevation[k];
    const valA = isValidElevation(a), valB = isValidElevation(b);
    if (valA && valB) {
      included++;
      const w = weightsBefore[k];
      includedControlArea += w;
      const d = b - a;
      beforeVol += a * w; afterVol += b * w; delta += d * w;
      if (d > 0) raised++; else if (d < 0) lowered++;
      maxAbs = Math.max(maxAbs, Math.abs(d));
    } else if (!valA && !valB) { /* excluded nodata on both sides */ }
    else if (valA && !valB) { excludedBefore++; maskMismatch++; maskMismatchArea += weightsBefore[k]; }
    else { excludedAfter++; maskMismatch++; maskMismatchArea += weightsAfter[k]; }
  }
  const tol = opts.tolerance_m3 != null ? opts.tolerance_m3 : Math.max(1e-9, Math.abs(beforeVol) * 1e-12);
  const expected = opts.expectedDeltaVolume_m3 != null ? opts.expectedDeltaVolume_m3 : null;
  const residual = expected != null ? delta - expected : null;
  return {
    cellArea_m2: A,
    samplingLayout: beforeGrid.samplingLayout,
    areaBasis: SAMPLE_AREA_BASIS[beforeGrid.samplingLayout],
    checkedGeometryFields: geometryCheck.checkedFields,
    physicalFootprintArea_m2: areaBefore.physicalFootprintArea_m2,
    fullGridEqualWeightArea_m2: areaBefore.fullGridEqualWeightArea_m2,
    includedControlArea_m2: includedControlArea,
    nodataMaskMismatchArea_m2: maskMismatchArea,
    includedCells: included,
    excludedOnlyBefore: excludedBefore,
    excludedOnlyAfter: excludedAfter,
    nodataMaskMismatchCells: maskMismatch,
    beforeVolume_m3: beforeVol,
    afterVolume_m3: afterVol,
    deltaVolume_m3: delta,
    raisedCells: raised,
    loweredCells: lowered,
    maxAbsElevationChange_m: maxAbs,
    tolerance_m3: tol,
    expectedDeltaVolume_m3: expected,
    residual_m3: residual,
    ledgerConsistent: maskMismatch === 0 && (residual == null || Math.abs(residual) <= tol),
    note: 'Volume integral uses node-control area for grid_nodes and full dx*dy for cell_centered. Valid only for identical grid geometry/datum/layout and common valid mask; NoData excluded and reported, never silently conserved.'
  };
}

/** 填洼专项账本：核对 Priority-Flood 报出的 fill volume 与通用高度差体积账本一致。 */
export function fillLedger(originalGrid, fillResult, opts = {}) {
  const ledger = volumeLedger(originalGrid, fillResult.grid, {
    tolerance_m3: opts.tolerance_m3,
    expectedDeltaVolume_m3: fillResult.filledVolume_m3
  });
  let boundaryUnchanged = true, nodataUnchanged = true, nonNegativeDepth = true;
  const W = originalGrid.width, H = originalGrid.height;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = idxOf(originalGrid, i, j);
    const a = originalGrid.elevation[k], b = fillResult.grid.elevation[k];
    if (!isValidElevation(a)) {
      if (b !== null) nodataUnchanged = false;
      continue;
    }
    if (isBoundaryCell(originalGrid, i, j) && a !== b) boundaryUnchanged = false;
    if (b < a) nonNegativeDepth = false;
  }
  return {
    fillVolume_m3: fillResult.filledVolume_m3,
    ledgerDeltaVolume_m3: ledger.deltaVolume_m3,
    residual_m3: ledger.residual_m3,
    tolerance_m3: ledger.tolerance_m3,
    samplingLayout: originalGrid.samplingLayout,
    areaBasis: SAMPLE_AREA_BASIS[originalGrid.samplingLayout],
    includedControlArea_m2: ledger.includedControlArea_m2,
    nodataMaskMismatchArea_m2: ledger.nodataMaskMismatchArea_m2,
    changedCells: fillResult.stats.changedCells,
    maxDepth_m: fillResult.stats.maxDepth_m,
    boundaryUnchanged, nodataUnchanged, nonNegativeDepth,
    conserved: ledger.ledgerConsistent && boundaryUnchanged && nodataUnchanged && nonNegativeDepth,
    ledger
  };
}

/** 面向 Stage 30 的干容重/固体质量换算接口（纯代数，不代表现场标定）。 */
export function massLedger(volumeDelta_m3, params) {
  if (!isFiniteNumber(volumeDelta_m3)) throw new Error('massLedger: volumeDelta_m3 must be finite');
  const { rho_s_kg_m3, porosity } = params || {};
  if (!isFiniteNumber(rho_s_kg_m3) || !(rho_s_kg_m3 > 0)) throw new Error('massLedger: rho_s_kg_m3 must be > 0');
  if (!isFiniteNumber(porosity) || porosity < 0 || porosity >= 1) throw new Error('massLedger: porosity must be in [0,1)');
  const solidVolume = (1 - porosity) * volumeDelta_m3;
  const solidMass = rho_s_kg_m3 * solidVolume;
  const dryBulkDensity = rho_s_kg_m3 * (1 - porosity);
  const dryBulkMass = dryBulkDensity * volumeDelta_m3;
  return {
    volumeDelta_m3,
    rho_s_kg_m3,
    porosity,
    solidVolumeFraction: 1 - porosity,
    solidVolume_m3: solidVolume,
    dryBulkDensity_kg_m3: dryBulkDensity,
    dryBulkMass_kg: dryBulkMass,
    solidMass_kg: solidMass,
    algebraicConsistency: Math.abs(dryBulkMass - solidMass) <= Math.max(1e-9, Math.abs(solidMass) * 1e-12),
    truthfulness_level: STAGE29_TRUTHFULNESS,
    note: '代数换算接口；rho_s/porosity 仅为明确输入的教学参数，未标定，非现场测量/工程结论。'
  };
}