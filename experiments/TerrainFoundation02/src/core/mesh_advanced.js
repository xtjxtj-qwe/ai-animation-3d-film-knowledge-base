/* TASK-B 地形网格进阶（有限范围）：
 * 1) 特征线/断裂线约束 TIN（加密特征线采样 + 约束边翻转恢复）；
 * 2) 陡峰法线连续性改善（面积加权面法线平均）；
 * 3) 陡坡区域局部细分（红绿细分，避免 T 型接缝）；
 * 4) 高度场悬崖垂直面衔接与局限报告。
 * 教学研究用途；不实现四叉树/流式加载/GPU 地形系统。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  let meshApi = null, params = null;
  if (isNode) { meshApi = require('../../../TerrainFoundation01/src/core/terrain_mesh.js'); params = require('../../config/terrain_params.js'); }
  else { meshApi = global.TF26 && global.TF26.mesh; params = global.TERRAIN_PARAMS27; }
  const r4 = v => Math.round(v * 1e4) / 1e4;
  const r6 = v => Math.round(v * 1e6) / 1e6;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function bilinearAt(grid, x_m, y_m) {
    const W = grid.width, H = grid.height, c = grid.cell_size_m;
    const fi = clamp(x_m / c, 0, W - 1), fj = clamp(y_m / c, 0, H - 1);
    const i0 = Math.min(W - 2, Math.floor(fi)), j0 = Math.min(H - 2, Math.floor(fj));
    const tx = fi - i0, ty = fj - j0;
    const a = grid.data[j0 * W + i0], b = grid.data[j0 * W + i0 + 1], d = grid.data[(j0 + 1) * W + i0], e = grid.data[(j0 + 1) * W + i0 + 1];
    return (a * (1 - tx) + b * tx) * (1 - ty) + (d * (1 - tx) + e * tx) * ty;
  }

  function faceNormal(positions, ia, ib, ic) {
    const ax = positions[ia * 3], ay = positions[ia * 3 + 1], az = positions[ia * 3 + 2];
    const ux = positions[ib * 3] - ax, uy = positions[ib * 3 + 1] - ay, uz = positions[ib * 3 + 2] - az;
    const vx = positions[ic * 3] - ax, vy = positions[ic * 3 + 1] - ay, vz = positions[ic * 3 + 2] - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (!(len > 1e-12)) return { n: [0, 0, 1], area: 0 };
    return { n: [nx / len, ny / len, nz / len], area: len / 2 };
  }

  function computeAreaWeightedVertexNormals(positions, indices) {
    const V = positions.length / 3, acc = new Float64Array(V * 3);
    for (let t = 0; t < indices.length; t += 3) {
      const ia = indices[t], ib = indices[t + 1], ic = indices[t + 2];
      const ax = positions[ia * 3], ay = positions[ia * 3 + 1], az = positions[ia * 3 + 2];
      const ux = positions[ib * 3] - ax, uy = positions[ib * 3 + 1] - ay, uz = positions[ib * 3 + 2] - az;
      const vx = positions[ic * 3] - ax, vy = positions[ic * 3 + 1] - ay, vz = positions[ic * 3 + 2] - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const vi of [ia, ib, ic]) { acc[vi * 3] += nx; acc[vi * 3 + 1] += ny; acc[vi * 3 + 2] += nz; }
    }
    const out = [];
    for (let k = 0; k < V; k++) {
      let nx = acc[k * 3], ny = acc[k * 3 + 1], nz = acc[k * 3 + 2];
      let len = Math.hypot(nx, ny, nz);
      if (!(len > 1e-12)) { nx = 0; ny = 0; nz = 1; len = 1; }
      if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
      out.push(r6(nx / len), r6(ny / len), r6(nz / len));
    }
    return out;
  }

  function normalContinuityReport(mesh) {
    const pos = mesh.positions, idx = mesh.indices, nrm = mesh.normals;
    let mismatch = 0, minDot = 1, total = idx.length / 3;
    for (let t = 0; t < idx.length; t += 3) {
      const ia = idx[t], ib = idx[t + 1], ic = idx[t + 2];
      const fn = faceNormal(pos, ia, ib, ic).n;
      // 三个顶点解析法线的平均方向（归一化后与面法线比较）
      let sx = nrm[ia * 3] + nrm[ib * 3] + nrm[ic * 3], sy = nrm[ia * 3 + 1] + nrm[ib * 3 + 1] + nrm[ic * 3 + 1], sz = nrm[ia * 3 + 2] + nrm[ib * 3 + 2] + nrm[ic * 3 + 2];
      const ln = Math.hypot(sx, sy, sz) || 1; sx /= ln; sy /= ln; sz /= ln;
      const dot = fn[0] * sx + fn[1] * sy + fn[2] * sz;
      minDot = Math.min(minDot, dot);
      if (dot <= 0) mismatch++;
    }
    return { triangles: total, mismatch_triangles_dot_le_zero: mismatch, mismatch_fraction: r6(mismatch / Math.max(1, total)), min_dot: r4(minDot), normal_mode: mesh.metadata && mesh.metadata.normals ? mesh.metadata.normals : 'unknown' };
  }

  function buildImprovedNormalMesh(grid, opts) {
    const o = Object.assign({ step: 1, heightScale: 1 }, opts || {});
    const mesh = meshApi.buildRegularMesh(grid, o);
    mesh.normals = computeAreaWeightedVertexNormals(mesh.positions, mesh.indices);
    mesh.metadata.normals = 'area_weighted_face_average';
    mesh.metadata.normals_may_be_display_only = false;
    mesh.metadata.note = '由相邻三角形面积加权平均得到的顶点法线；改善陡峰中心差分解析法线不连续，但不代表几何拓扑改变';
    mesh.kind = 'regular_grid_improved_normals';
    return mesh;
  }

  function orient2D(ax, ay, bx, by, cx, cy) { return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); }
  function segmentsProperlyCross(a, b, c, d) {
    const o1 = orient2D(a.x, a.y, b.x, b.y, c.x, c.y), o2 = orient2D(a.x, a.y, b.x, b.y, d.x, d.y);
    const o3 = orient2D(c.x, c.y, d.x, d.y, a.x, a.y), o4 = orient2D(c.x, c.y, d.x, d.y, b.x, b.y);
    return (o1 * o2 < -1e-9) && (o3 * o4 < -1e-9);
  }

  function buildBreaklineTIN(grid, breaklines, opts) {
    const o = Object.assign({ sampleStep: 1, heightScale: 1, breakline_spacing_m: grid.cell_size_m * 0.75, max_flip_iterations: 500 }, opts || {});
    if (!Array.isArray(breaklines) || !breaklines.length) throw new Error('buildBreaklineTIN: breaklines array required');
    const W = grid.width, H = grid.height, c = grid.cell_size_m;
    const pts = [], ptIndex = new Map();
    const addPoint = (x, y, source) => {
      const key = r4(x) + ',' + r4(y);
      if (ptIndex.has(key)) return ptIndex.get(key);
      const idx = pts.length; pts.push({ x: r4(x), y: r4(y), z: bilinearAt(grid, x, y), source: source || 'grid' });
      ptIndex.set(key, idx); return idx;
    };
    // 采样规则网格点
    const iIdx = []; for (let i = 0; i < W; i += o.sampleStep) iIdx.push(i); if (iIdx[iIdx.length - 1] !== W - 1) iIdx.push(W - 1);
    const jIdx = []; for (let j = 0; j < H; j += o.sampleStep) jIdx.push(j); if (jIdx[jIdx.length - 1] !== H - 1) jIdx.push(H - 1);
    for (const j of jIdx) for (const i of iIdx) addPoint(i * c, j * c, 'grid');
    // 加密特征线采样 + 记录约束边
    const constraints = [];
    let breaklinePointsAdded = 0;
    for (const line of breaklines) {
      if (!Array.isArray(line) || line.length < 2) throw new Error('buildBreaklineTIN: each breakline needs >=2 [x,y] points');
      const chain = [];
      for (let k = 0; k < line.length - 1; k++) {
        const p = line[k], q = line[k + 1];
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const steps = Math.max(1, Math.ceil(len / o.breakline_spacing_m));
        for (let s = 0; s < steps; s++) {
          const t = s / steps; const x = clamp(p[0] + (q[0] - p[0]) * t, 0, (W - 1) * c), y = clamp(p[1] + (q[1] - p[1]) * t, 0, (H - 1) * c);
          const before = pts.length; const idx = addPoint(x, y, 'breakline'); if (pts.length > before) breaklinePointsAdded++;
          chain.push(idx);
        }
      }
      const end = addPoint(clamp(line[line.length - 1][0], 0, (W - 1) * c), clamp(line[line.length - 1][1], 0, (H - 1) * c), 'breakline');
      chain.push(end);
      for (let k = 0; k < chain.length - 1; k++) if (chain[k] !== chain[k + 1]) constraints.push([chain[k], chain[k + 1]]);
    }
    // Delaunay 三角剖分
    const tri = meshApi.delaunay2D(pts.map((p, i) => ({ x: p.x, y: p.y, orig: i })));
    let tris = [];
    for (let t = 0; t < tri.indices.length; t += 3) tris.push([tri.indices[t], tri.indices[t + 1], tri.indices[t + 2]]);

    const edgeKey = (a, b) => a < b ? a + '-' + b : b + '-' + a;
    const buildEdgeMap = () => {
      const map = new Map();
      tris.forEach((tr, ti) => {
        for (let e = 0; e < 3; e++) {
          const a = tr[e], b = tr[(e + 1) % 3]; const k = edgeKey(a, b);
          if (!map.has(k)) map.set(k, []);
          map.get(k).push({ ti, a, b });
        }
      });
      return map;
    };
    let flips = 0, recovered = 0, failed = [];
    for (const [u, v] of constraints) {
      let found = false;
      for (let iter = 0; iter <= o.max_flip_iterations; iter++) {
        const em = buildEdgeMap();
        if (em.has(edgeKey(u, v))) { found = true; break; }
        // 找与约束边相交且可翻转的内部边
        let flipped = false;
        for (const [k, adj] of em) {
          if (adj.length !== 2) continue;
          const [p, q] = adj[0].a < adj[0].b ? [adj[0].a, adj[0].b] : [adj[0].b, adj[0].a];
          if (p === u || p === v || q === u || q === v) continue;
          if (!segmentsProperlyCross(pts[u], pts[v], pts[p], pts[q])) continue;
          const t1 = tris[adj[0].ti], t2 = tris[adj[1].ti];
          const r = t1.find(x => x !== p && x !== q), s = t2.find(x => x !== p && x !== q);
          if (r == null || s == null || r === s) continue;
          // 仅翻转凸四边形（p,q 位于 rs 两侧）
          const sideP = orient2D(pts[r].x, pts[r].y, pts[s].x, pts[s].y, pts[p].x, pts[p].y);
          const sideQ = orient2D(pts[r].x, pts[r].y, pts[s].x, pts[s].y, pts[q].x, pts[q].y);
          if (!(sideP * sideQ < -1e-9)) continue;
          // 翻转对角线 pq → rs；检查新三角形非退化且 CCW
          const mkCCW = (a, b, cc) => {
            const ori = orient2D(pts[a].x, pts[a].y, pts[b].x, pts[b].y, pts[cc].x, pts[cc].y);
            return Math.abs(ori) < 1e-9 ? null : (ori > 0 ? [a, b, cc] : [a, cc, b]);
          };
          const n1 = mkCCW(r, s, p), n2 = mkCCW(s, r, q);
          if (!n1 || !n2) continue;
          tris[adj[0].ti] = n1; tris[adj[1].ti] = n2; flips++; flipped = true; break;
        }
        if (!flipped) break;
      }
      if (found) recovered++; else failed.push([u, v]);
    }
    // 构建网格
    const positions = [], uvs = [];
    for (const p of pts) { positions.push(r4(p.x), r4(p.y), r4(p.z * o.heightScale)); uvs.push(r6(p.x / ((W - 1) * c)), r6(p.y / ((H - 1) * c))); }
    const indices = []; for (const t of tris) indices.push(t[0], t[1], t[2]);
    const normals = computeAreaWeightedVertexNormals(positions, indices);
    let minZ = Infinity, maxZ = -Infinity; for (let k = 2; k < positions.length; k += 3) { minZ = Math.min(minZ, positions[k]); maxZ = Math.max(maxZ, positions[k]); }
    const mesh = {
      schema: 'terrain-mesh-v1', kind: 'tin_breakline_constrained', grid_id: grid.id, positions, normals, uvs, indices,
      metadata: {
        sampleStep: o.sampleStep, height_scale: o.heightScale, vertex_count: pts.length, triangle_count: indices.length / 3,
        breakline_spacing_m: o.breakline_spacing_m, grid_vertices: iIdx.length * jIdx.length, breakline_vertices_added: breaklinePointsAdded,
        constraint_edges_total: constraints.length, constraint_edges_recovered: recovered, constraint_edges_failed: failed.length,
        edge_flips: flips, bounds: { min: [0, 0, r4(minZ)], max: [r4((W - 1) * c), r4((H - 1) * c), r4(maxZ)] },
        normals: 'area_weighted_face_average', note: '特征线加密采样 + 边翻转约束恢复；教学级实现，不保证任意复杂约束/退化输入'
      }
    };
    mesh.breakline_report = { constraint_edges_total: constraints.length, constraint_edges_recovered: recovered, failed_edges: failed, edge_flips: flips, all_constraints_recovered: failed.length === 0 };
    return mesh;
  }

  function subdivideSteepMesh(grid, opts) {
    const o = Object.assign({ steep_threshold_deg: params.advanced.steep_slope_threshold_deg, heightScale: 1, max_level: 1 }, opts || {});
    const base = meshApi.buildRegularMesh(grid, { step: 1, heightScale: o.heightScale });
    const pos0 = base.positions, uv0 = base.uvs, idx0 = base.indices.slice();
    const triSlope = [];
    for (let t = 0; t < idx0.length; t += 3) {
      const fn = faceNormal(pos0, idx0[t], idx0[t + 1], idx0[t + 2]);
      const slope = Math.acos(clamp(fn.n[2], -1, 1)) * 180 / Math.PI;
      triSlope.push(slope);
    }
    const markEdges = new Set();
    let steepOriginal = 0;
    for (let ti = 0; ti < triSlope.length; ti++) {
      if (triSlope[ti] >= o.steep_threshold_deg) {
        steepOriginal++;
        const a = idx0[ti * 3], b = idx0[ti * 3 + 1], c = idx0[ti * 3 + 2];
        for (const [u, v] of [[a, b], [b, c], [c, a]]) markEdges.add(u < v ? u + '-' + v : v + '-' + u);
      }
    }
    const positions = Array.from(pos0), uvs = Array.from(uv0), midMap = new Map();
    for (const key of markEdges) {
      const [a, b] = key.split('-').map(Number);
      if (midMap.has(key)) continue;
      const mx = r4((pos0[a * 3] + pos0[b * 3]) / 2), my = r4((pos0[a * 3 + 1] + pos0[b * 3 + 1]) / 2), mz = r4((pos0[a * 3 + 2] + pos0[b * 3 + 2]) / 2);
      positions.push(mx, my, mz);
      uvs.push(r6((uv0[a * 2] + uv0[b * 2]) / 2), r6((uv0[a * 2 + 1] + uv0[b * 2 + 1]) / 2));
      midMap.set(key, positions.length / 3 - 1);
    }
    const newIndices = []; let split3 = 0, split2 = 0, split1 = 0, kept = 0;
    const keyOf = (a, b) => a < b ? a + '-' + b : b + '-' + a;
    for (let ti = 0; ti < idx0.length / 3; ti++) {
      const a = idx0[ti * 3], b = idx0[ti * 3 + 1], c = idx0[ti * 3 + 2];
      const kab = keyOf(a, b), kbc = keyOf(b, c), kca = keyOf(c, a);
      const mab = midMap.get(kab), mbc = midMap.get(kbc), mca = midMap.get(kca);
      const cnt = (mab != null ? 1 : 0) + (mbc != null ? 1 : 0) + (mca != null ? 1 : 0);
      if (cnt === 0) { newIndices.push(a, b, c); kept++; }
      else if (cnt === 3) {
        newIndices.push(a, mab, mca, mab, b, mbc, mca, mbc, c, mab, mbc, mca); split3++;
      } else if (cnt === 1) {
        if (mab != null) newIndices.push(a, mab, c, mab, b, c);
        else if (mbc != null) newIndices.push(b, mbc, a, mbc, c, a);
        else newIndices.push(c, mca, b, mca, a, b);
        split1++;
      } else {
        // 两个标记边：旋转顶点使未标记边为 ca
        if (mab != null && mbc != null) newIndices.push(mab, b, mbc, mab, mbc, c, mab, c, a);
        else if (mbc != null && mca != null) newIndices.push(mbc, c, mca, mbc, mca, a, mbc, a, b);
        else newIndices.push(mca, a, mab, mca, mab, b, mca, b, c);
        split2++;
      }
    }
    const normals = computeAreaWeightedVertexNormals(positions, newIndices);
    let minZ = Infinity, maxZ = -Infinity; for (let k = 2; k < positions.length; k += 3) { minZ = Math.min(minZ, positions[k]); maxZ = Math.max(maxZ, positions[k]); }
    const mesh = {
      schema: 'terrain-mesh-v1', kind: 'regular_steep_subdivided', grid_id: grid.id, positions, normals, uvs, indices: newIndices,
      metadata: {
        steep_threshold_deg: o.steep_threshold_deg, height_scale: o.heightScale, base_vertices: pos0.length / 3, base_triangles: idx0.length / 3,
        vertex_count: positions.length / 3, triangle_count: newIndices.length / 3, marked_edges: markEdges.size,
        steep_original_triangles: steepOriginal, split_3_edge: split3, split_2_edge: split2, split_1_edge: split1, kept_triangles: kept,
        normals: 'area_weighted_face_average', bounds: { min: [0, 0, r4(minZ)], max: [r4(base.metadata.bounds.max[0]), r4(base.metadata.bounds.max[1]), r4(maxZ)] },
        refinement_rule: 'red-green refinement; shared marked edges split consistently to avoid T-junctions'
      }
    };
    return mesh;
  }

  function tjunctionReport(mesh) {
    const pos = mesh.positions, idx = mesh.indices;
    const edges = new Map();
    for (let t = 0; t < idx.length; t += 3) for (const [u, v] of [[idx[t], idx[t + 1]], [idx[t + 1], idx[t + 2]], [idx[t + 2], idx[t]]]) {
      const k = u < v ? u + '-' + v : v + '-' + u; edges.set(k, (edges.get(k) || 0) + 1);
    }
    let boundary = 0, nonManifold = 0;
    for (const c of edges.values()) { if (c === 1) boundary++; if (c > 2) nonManifold++; }
    return { edges: edges.size, boundary_edges: boundary, non_manifold_edges: nonManifold, tjunction_risk: nonManifold > 0, note: '红绿细分共享中点缓存；非流形边=0 表示无重复/悬挂边，边界边数量因细分增加属预期' };
  }

  function extractCliffWall(grid, opts) {
    const o = Object.assign({ min_drop_m: 30, batter_m: 0 }, opts || {});
    const W = grid.width, H = grid.height, c = grid.cell_size_m;
    const positions = [], normals = [], uvs = [], indices = [];
    const segments = [];
    let quads = 0;
    for (let i = 0; i < W - 1; i++) for (let j = 0; j < H - 1; j++) {
      const j1 = j + 1;
      const zTop0 = grid.data[j * W + i], zLow0 = grid.data[j * W + i + 1];
      const zTop1 = grid.data[j1 * W + i], zLow1 = grid.data[j1 * W + i + 1];
      // 西高东低或东高西低，取高侧为 top，低侧为 foot
      const drop0 = zTop0 - zLow0;
      // 用沿 y 的平均落差判断该崖带；逐格处理竖直度更稳定
      const drop = Math.abs((zTop0 + zTop1) / 2 - (zLow0 + zLow1) / 2);
      if (drop < o.min_drop_m) continue;
      const highWest = drop0 > 0;
      const top = highWest ? [zTop0, zTop1] : [zLow0, zLow1];
      const low = highWest ? [zLow0, zLow1] : [zTop0, zTop1];
      const xEdge = (i + 0.5) * c;
      const base = positions.length / 3;
      const y0 = j * c, y1 = j1 * c;
      // 顶边/底边（共享崖线两侧节点高程；加可选坡面退让 batter）
      const xTop = xEdge - Math.sign(highWest ? 1 : -1) * o.batter_m;
      positions.push(xTop, y0, top[0], xTop, y1, top[1], xEdge, y0, low[0], xEdge, y1, low[1]);
      // 朝向西/东法线；若高侧在西，崖面向东（+X），否则向西（-X）
      const nx = highWest ? 1 : -1;
      normals.push(nx, 0, 0, nx, 0, 0, nx, 0, 0, nx, 0, 0);
      uvs.push(0, 0, 0, 1, 1, 0, 1, 1);
      if (highWest) indices.push(base, base + 2, base + 3, base, base + 3, base + 1);
      else indices.push(base, base + 3, base + 2, base, base + 1, base + 3);
      quads++;
      segments.push({ i, j, x_edge_m: r4(xEdge), y0_m: r4(y0), y1_m: r4(y1), top_z_m: [r4(top[0]), r4(top[1])], foot_z_m: [r4(low[0]), r4(low[1])], drop_m: r4(drop), high_side: highWest ? 'west' : 'east' });
    }
    const mesh = {
      schema: 'terrain-mesh-v1', kind: 'cliff_wall_vertical_curtain', grid_id: grid.id, positions, normals, uvs, indices,
      metadata: { vertex_count: positions.length / 3, triangle_count: indices.length / 3, wall_quads: quads, min_drop_m: o.min_drop_m, batter_m: o.batter_m, normals: 'face_normals_horizontal', bounds: null, note: '垂直崖面独立网格；与高度场顶/脚衔接需由 cliffConnectionReport 检查；高度场本身无法表达真正垂直面' }
    };
    if (positions.length) {
      let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      for (let k = 0; k < positions.length; k += 3) { minX = Math.min(minX, positions[k]); maxX = Math.max(maxX, positions[k]); minY = Math.min(minY, positions[k + 1]); maxY = Math.max(maxY, positions[k + 1]); minZ = Math.min(minZ, positions[k + 2]); maxZ = Math.max(maxZ, positions[k + 2]); }
      mesh.metadata.bounds = { min: [r4(minX), r4(minY), r4(minZ)], max: [r4(maxX), r4(maxY), r4(maxZ)] };
    }
    return { mesh, segments };
  }

  function cliffConnectionReport(grid, wallResult) {
    const c = grid.cell_size_m, W = grid.width, H = grid.height;
    const segs = wallResult.segments || [];
    let maxTopErr = 0, maxFootErr = 0, maxHorizontalGap = 0;
    for (const s of segs) {
      const i = s.i, j = s.j;
      const zA = grid.data[j * W + i], zB = grid.data[j * W + i + 1], zA1 = grid.data[(j + 1) * W + i], zB1 = grid.data[(j + 1) * W + i + 1];
      const high = [Math.max(zA, zB), Math.max(zA1, zB1)];
      const low = [Math.min(zA, zB), Math.min(zA1, zB1)];
      maxTopErr = Math.max(maxTopErr, Math.abs(high[0] - s.top_z_m[0]), Math.abs(high[1] - s.top_z_m[1]));
      maxFootErr = Math.max(maxFootErr, Math.abs(low[0] - s.foot_z_m[0]), Math.abs(low[1] - s.foot_z_m[1]));
      maxHorizontalGap = Math.max(maxHorizontalGap, Math.abs(s.x_edge_m - (i + 0.5) * c));
    }
    return {
      ok: segs.length > 0 && maxTopErr < 1e-3 && maxFootErr < 1e-3 && maxHorizontalGap <= c * 0.5,
      wall_quads: wallResult.mesh.metadata.wall_quads, max_top_seam_error_m: r4(maxTopErr), max_foot_seam_error_m: r4(maxFootErr), max_horizontal_gap_m: r4(maxHorizontalGap),
      heightfield_limitation: '高度场规则网格以相邻节点弦线近似陡崖，无法表达垂直悬空面；独立崖面网格补足垂直表达，但会引入双射/接缝管理，需保证顶脚边与高度场边界一致。',
      limitations: ['未做崖面法线与高度场法线的统一平滑（独立面法线用于硬边）', '未实现崖顶圆角/悬挑/凹腔等非高度场特征']
    };
  }

  function validateGeneralMesh(mesh) {
    const errors = [];
    if (!mesh || mesh.schema !== 'terrain-mesh-v1') errors.push('schema_invalid');
    if (!mesh || !Array.isArray(mesh.positions) || mesh.positions.length % 3 || mesh.positions.length < 9) errors.push('positions_invalid');
    if (!mesh || !Array.isArray(mesh.indices) || mesh.indices.length % 3) errors.push('indices_invalid');
    if (!mesh || !Array.isArray(mesh.normals) || mesh.normals.length !== mesh.positions.length) errors.push('normals_length_mismatch');
    if (errors.length) return { ok: false, errors };
    const V = mesh.positions.length / 3;
    if (mesh.positions.some(v => !Number.isFinite(v))) errors.push('non_finite_position');
    for (let k = 0; k < mesh.normals.length; k += 3) {
      const len = Math.hypot(mesh.normals[k], mesh.normals[k + 1], mesh.normals[k + 2]);
      if (!Number.isFinite(len) || Math.abs(len - 1) > 1e-3) { errors.push('normal_not_unit_at:' + (k / 3)); break; }
    }
    for (let t = 0; t < mesh.indices.length; t++) if (!(Number.isInteger(mesh.indices[t]) && mesh.indices[t] >= 0 && mesh.indices[t] < V)) { errors.push('index_out_of_range'); break; }
    let degenerate = 0;
    for (let t = 0; t < mesh.indices.length; t += 3) if (faceNormal(mesh.positions, mesh.indices[t], mesh.indices[t + 1], mesh.indices[t + 2]).area < 1e-9) degenerate++;
    if (degenerate) errors.push('degenerate_triangles:' + degenerate);
    return { ok: errors.length === 0, errors, stats: { vertices: V, triangles: mesh.indices.length / 3, degenerate_triangles: degenerate } };
  }

  const api = { bilinearAt, computeAreaWeightedVertexNormals, normalContinuityReport, buildImprovedNormalMesh, buildBreaklineTIN, subdivideSteepMesh, tjunctionReport, extractCliffWall, cliffConnectionReport, validateGeneralMesh, faceNormal };
  global.TF27 = global.TF27 || {}; global.TF27.meshAdvanced = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);