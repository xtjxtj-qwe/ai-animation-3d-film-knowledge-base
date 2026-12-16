/* TERR-03 地形网格：规则网格、Delaunay TIN（Bowyer-Watson）、LOD、分块、法线、UV、质量检测与指标。
 * 坐标：X=东(m)，Y=北(m)，Z=高程(m)；三角形逆时针（从 +Z 俯视）使法线朝上。
 * 说明：教学级网格生成，不含自适应四叉树、流式加载、网格简化误差界（quadric）或 GPU 位移。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const r4 = v => Math.round(v * 1e4) / 1e4;
  const r6 = v => Math.round(v * 1e6) / 1e6;
  const SEAM_POS_TOL_M = 1e-5;
  const SEAM_NORMAL_TOL_COMPONENT = 1e-4;
  function nowMs() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
  function isFiniteElevation(v) { return typeof v === 'number' && Number.isFinite(v); }
  function validateGridForMesh(g, where) {
    if (!g || typeof g !== 'object') throw new Error(where + ': grid object required');
    const W = g.width, H = g.height;
    if (!Number.isInteger(W) || !Number.isInteger(H) || W < 2 || H < 2) throw new Error(where + ': grid width/height must be integers >= 2');
    if (!Number.isFinite(g.cell_size_m) || !(g.cell_size_m > 0)) throw new Error(where + ': cell_size_m must be finite > 0');
    if (!Array.isArray(g.data) || g.data.length !== W * H) throw new Error(where + ': grid data length must equal width*height (' + (W * H) + ')');
    for (let k = 0; k < g.data.length; k++) {
      if (!isFiniteElevation(g.data[k])) {
        const j = Math.floor(k / W), i = k % W;
        throw new Error(where + ': grid requires cleaned finite elevation data (invalid value ' + String(g.data[k]) + ' at i=' + i + ',j=' + j + ')');
      }
    }
  }
  function validateStep(step, name, where) {
    if (!Number.isInteger(step) || step < 1) throw new Error(where + ': ' + name + ' must be positive integer');
  }
  function validateHeightScale(heightScale, where) {
    if (typeof heightScale !== 'number' || !Number.isFinite(heightScale) || !(heightScale > 0)) throw new Error(where + ': heightScale must be finite > 0');
  }
  function validateTileCount(n, name, dim, where) {
    if (!Number.isInteger(n) || n < 1) throw new Error(where + ': ' + name + ' must be positive integer');
    if (n > dim - 1) throw new Error(where + ': ' + name + ' must be <= ' + (dim - 1) + ' (grid cells along this axis)');
  }

  function indexList(start, end, step) {
    const out = [];
    for (let k = start; k < end; k += step) out.push(k);
    if (out[out.length - 1] !== end) out.push(end);
    return out;
  }
  function normalAtGrid(g, i, j, step, heightScale) {
    const W = g.width, H = g.height, c = g.cell_size_m;
    const ip = Math.min(W - 1, i + step), im = Math.max(0, i - step), jp = Math.min(H - 1, j + step), jm = Math.max(0, j - step);
    const dxCells = (ip - im); const dyCells = (jp - jm);
    const zxp = g.data[j * W + ip], zxm = g.data[j * W + im], zyp = g.data[jp * W + i], zym = g.data[jm * W + i];
    if (![zxp, zxm, zyp, zym].every(isFiniteElevation)) throw new Error('normalAtGrid requires cleaned finite elevation data (null/NaN/Infinity is not treated as 0)');
    const dzdx = dxCells ? (zxp - zxm) / (dxCells * c) : 0;
    const dzdy = dyCells ? (zyp - zym) / (dyCells * c) : 0;
    const nx = -dzdx * heightScale, ny = -dzdy * heightScale, nz = 1;
    const len = Math.hypot(nx, ny, nz);
    return [r6(nx / len), r6(ny / len), r6(nz / len)];
  }
  function makeMeshFromIndices(g, iIdx, jIdx, step, heightScale, kind) {
    const W = g.width, c = g.cell_size_m;
    const nx = iIdx.length, ny = jIdx.length;
    const positions = [], normals = [], uvs = [];
    const maxX = (W - 1) * c, maxY = (g.height - 1) * c;
    for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) {
      const i = iIdx[a], j = jIdx[b]; const z = g.data[j * W + i];
      if (z == null || !Number.isFinite(z)) throw new Error('mesh requires cleaned grid (null at ' + i + ',' + j + ')');
      positions.push(r4(i * c), r4(j * c), r4(z * heightScale));
      const n = normalAtGrid(g, i, j, step, heightScale); normals.push(n[0], n[1], n[2]);
      uvs.push(r6(maxX > 0 ? i * c / maxX : 0), r6(maxY > 0 ? j * c / maxY : 0));
    }
    const indices = [];
    for (let b = 0; b < ny - 1; b++) for (let a = 0; a < nx - 1; a++) {
      const v00 = b * nx + a, v10 = b * nx + a + 1, v01 = (b + 1) * nx + a, v11 = (b + 1) * nx + a + 1;
      indices.push(v00, v10, v11, v00, v11, v01);
    }
    let minZ = Infinity, maxZ = -Infinity;
    for (let k = 2; k < positions.length; k += 3) { minZ = Math.min(minZ, positions[k]); maxZ = Math.max(maxZ, positions[k]); }
    return {
      schema: 'terrain-mesh-v1', kind: kind || 'regular_grid', grid_id: g.id,
      positions, normals, uvs, indices,
      metadata: { step, height_scale: heightScale, nx, ny, vertex_count: positions.length / 3, triangle_count: indices.length / 3, cell_size_m: step * c, bounds: { min: [0, 0, r4(minZ)], max: [r4((N_INDEX(g, 'x') * c)), r4((N_INDEX(g, 'y') * c)), r4(maxZ)] }, normals: 'grid_gradient_analytic', normals_may_be_display_only: false }
    };
  }
  function N_INDEX(g, axis) { return axis === 'x' ? g.width - 1 : g.height - 1; }
  function buildRegularMesh(g, opts) {
    const o = Object.assign({ step: 1, heightScale: 1 }, opts || {});
    validateGridForMesh(g, 'buildRegularMesh');
    validateStep(o.step, 'step', 'buildRegularMesh');
    validateHeightScale(o.heightScale, 'buildRegularMesh');
    const t0 = nowMs();
    const iIdx = indexList(0, g.width - 1, o.step), jIdx = indexList(0, g.height - 1, o.step);
    const mesh = makeMeshFromIndices(g, iIdx, jIdx, o.step, o.heightScale, 'regular_grid');
    mesh.metadata.build_ms = nowMs() - t0;
    mesh.metadata.sample_indices = { i: iIdx, j: jIdx };
    return mesh;
  }
  /* Bowyer-Watson 2D Delaunay（输出三角形 CCW） */
  function delaunay2D(points) {
    const n = points.length;
    if (n < 3) throw new Error('delaunay needs >=3 points');
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of points) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
    const dx = maxX - minX || 1, dy = maxY - minY || 1, dmax = Math.max(dx, dy);
    const midX = (minX + maxX) / 2, midY = (minY + maxY) / 2;
    const pts = points.map(p => ({ x: p.x, y: p.y, orig: p.orig }));
    const s0 = pts.length, s1 = s0 + 1, s2 = s0 + 2;
    pts.push({ x: midX - 20 * dmax, y: midY - dmax, orig: -1 }, { x: midX, y: midY + 20 * dmax, orig: -1 }, { x: midX + 20 * dmax, y: midY - dmax, orig: -1 });
    const orient = (a, b, c) => (pts[b].x - pts[a].x) * (pts[c].y - pts[a].y) - (pts[b].y - pts[a].y) * (pts[c].x - pts[a].x);
    const mkTri = (a, b, c) => orient(a, b, c) < 0 ? { a: a, b: c, c: b } : { a: a, b: b, c: c };
    function inCircumcircle(t, p) {
      const A = pts[t.a], B = pts[t.b], C = pts[t.c];
      const ax = A.x - p.x, ay = A.y - p.y, bx = B.x - p.x, by = B.y - p.y, cx = C.x - p.x, cy = C.y - p.y;
      const det = (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay);
      return det > 1e-9;
    }
    let tris = [mkTri(s0, s1, s2)];
    for (let pi = 0; pi < s0; pi++) {
      const p = pts[pi];
      const bad = [], good = [];
      for (const t of tris) { if (inCircumcircle(t, p)) bad.push(t); else good.push(t); }
      if (!bad.length) continue;
      const edgeCount = new Map();
      for (const t of bad) {
        for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) {
          const key = u + '>' + v; edgeCount.set(key, (edgeCount.get(key) || 0) + 1);
        }
      }
      const boundary = [];
      for (const [key, cnt] of edgeCount) {
        if (cnt !== 1) continue;
        const [u, v] = key.split('>').map(Number);
        if (edgeCount.has(v + '>' + u)) continue; // 内部共享边（双向出现），跳过
        boundary.push([u, v]);
      }
      // 若某边界边只出现一次，但其反向边也出现一次（计数均为1），上面已跳过；正常仅外边界保留
      tris = good;
      for (const [u, v] of boundary) tris.push(mkTri(u, v, pi));
    }
    const out = [];
    for (const t of tris) {
      if (t.a >= s0 || t.b >= s0 || t.c >= s0) continue;
      const o = orient(t.a, t.b, t.c); if (o <= 1e-12) continue;
      out.push(t.a, t.b, t.c);
    }
    return { indices: out, vertex_count: n, triangle_count: out.length / 3 };
  }
  function buildTINMesh(g, opts) {
    const o = Object.assign({ sampleStep: 1, heightScale: 1 }, opts || {});
    if (opts && opts.step != null && opts.sampleStep == null) o.sampleStep = opts.step;
    validateGridForMesh(g, 'buildTINMesh');
    validateStep(o.sampleStep, 'sampleStep/step', 'buildTINMesh');
    validateHeightScale(o.heightScale, 'buildTINMesh');
    const t0 = nowMs();
    const W = g.width, H = g.height, c = g.cell_size_m;
    const iIdx = indexList(0, W - 1, o.sampleStep), jIdx = indexList(0, H - 1, o.sampleStep);
    const points = []; const meta = [];
    for (let b = 0; b < jIdx.length; b++) for (let a = 0; a < iIdx.length; a++) {
      const i = iIdx[a], j = jIdx[b]; const z = g.data[j * W + i];
      if (z == null || !Number.isFinite(z)) throw new Error('TIN requires cleaned grid');
      points.push({ x: r4(i * c), y: r4(j * c), orig: points.length });
      meta.push([i, j]);
    }
    const tri = delaunay2D(points);
    const positions = [], normals = [], uvs = [];
    const maxX = (W - 1) * c, maxY = (H - 1) * c;
    for (let k = 0; k < points.length; k++) {
      const p = points[k]; const [i, j] = meta[k];
      positions.push(p.x, p.y, r4(g.data[j * W + i] * o.heightScale));
      const n = normalAtGrid(g, i, j, o.sampleStep, o.heightScale); normals.push(n[0], n[1], n[2]);
      uvs.push(r6(p.x / maxX), r6(p.y / maxY));
    }
    let minZ = Infinity, maxZ = -Infinity;
    for (let k = 2; k < positions.length; k += 3) { minZ = Math.min(minZ, positions[k]); maxZ = Math.max(maxZ, positions[k]); }
    return {
      schema: 'terrain-mesh-v1', kind: 'tin_delaunay', grid_id: g.id, positions, normals, uvs, indices: tri.indices,
      metadata: { sampleStep: o.sampleStep, height_scale: o.heightScale, vertex_count: points.length, triangle_count: tri.triangle_count, cell_size_m: o.sampleStep * c, sample_indices: { i: iIdx, j: jIdx }, bounds: { min: [0, 0, r4(minZ)], max: [r4(maxX), r4(maxY), r4(maxZ)] }, normals: 'grid_gradient_analytic', build_ms: nowMs() - t0 }
    };
  }
  function buildLODMesh(g, level, opts) {
    const o = Object.assign({ heightScale: 1 }, opts || {});
    const L = (global.TERRAIN_PARAMS26 && global.TERRAIN_PARAMS26.mesh && global.TERRAIN_PARAMS26.mesh.lod_levels) || [{ level: 0, step: 1 }, { level: 1, step: 2 }, { level: 2, step: 4 }];
    const def = L.find(x => x.level === level) || L[Math.max(0, Math.min(L.length - 1, level))];
    const mesh = buildRegularMesh(g, { step: def.step, heightScale: o.heightScale });
    mesh.kind = 'lod_grid'; mesh.metadata.lod_level = def.level; mesh.metadata.lod_label = def.label; mesh.metadata.step = def.step;
    return mesh;
  }
  function selectLOD(distanceM) {
    const L = (global.TERRAIN_PARAMS26 && global.TERRAIN_PARAMS26.mesh && global.TERRAIN_PARAMS26.mesh.lod_levels) || [{ level: 0, max_distance_m: 400 }, { level: 1, max_distance_m: 900 }, { level: 2, max_distance_m: null }];
    const d = Math.max(0, Number(distanceM) || 0);
    for (const l of L) if (l.max_distance_m == null || d <= l.max_distance_m) return l.level;
    return L[L.length - 1].level;
  }
  function buildTiles(g, opts) {
    const o = Object.assign({ tilesX: 2, tilesY: 2, step: 1, heightScale: 1 }, opts || {});
    validateGridForMesh(g, 'buildTiles');
    validateStep(o.step, 'step', 'buildTiles');
    validateHeightScale(o.heightScale, 'buildTiles');
    validateTileCount(o.tilesX, 'tilesX', g.width, 'buildTiles');
    validateTileCount(o.tilesY, 'tilesY', g.height, 'buildTiles');
    const t0 = nowMs(); const W = g.width, H = g.height, c = g.cell_size_m;
    const tiles = [];
    const colBound = []; for (let tx = 0; tx <= o.tilesX; tx++) colBound.push(Math.round((W - 1) * tx / o.tilesX));
    const rowBound = []; for (let ty = 0; ty <= o.tilesY; ty++) rowBound.push(Math.round((H - 1) * ty / o.tilesY));
    const maxX = (W - 1) * c, maxY = (H - 1) * c;
    for (let ty = 0; ty < o.tilesY; ty++) for (let tx = 0; tx < o.tilesX; tx++) {
      const iIdx = indexList(colBound[tx], colBound[tx + 1], o.step);
      const jIdx = indexList(rowBound[ty], rowBound[ty + 1], o.step);
      const nx = iIdx.length, ny = jIdx.length; const positions = [], normals = [], uvs = [], indices = [];
      let minZ = Infinity, maxZ = -Infinity;
      for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) {
        const i = iIdx[a], j = jIdx[b]; const z = g.data[j * W + i];
        if (!isFiniteElevation(z)) throw new Error('tiles require cleaned finite grid');
        const pz = r4(z * o.heightScale);
        positions.push(r4(i * c), r4(j * c), pz);
        if (pz < minZ) minZ = pz; if (pz > maxZ) maxZ = pz;
        const n = normalAtGrid(g, i, j, o.step, o.heightScale); normals.push(n[0], n[1], n[2]);
        uvs.push(r6(i * c / maxX), r6(j * c / maxY));
      }
      for (let b = 0; b < ny - 1; b++) for (let a = 0; a < nx - 1; a++) {
        const v00 = b * nx + a, v10 = b * nx + a + 1, v01 = (b + 1) * nx + a, v11 = (b + 1) * nx + a + 1;
        indices.push(v00, v10, v11, v00, v11, v01);
      }
      tiles.push({
        schema: 'terrain-mesh-v1', kind: 'tile', tile_id: `T${ty}_${tx}`, tile_col: tx, tile_row: ty, grid_id: g.id,
        positions, normals, uvs, indices,
        metadata: { step: o.step, height_scale: o.heightScale, nx, ny, vertex_count: positions.length / 3, triangle_count: indices.length / 3, cell_size_m: o.step * c, bounds: { min: [r4(iIdx[0] * c), r4(jIdx[0] * c), r4(minZ)], max: [r4(iIdx[nx - 1] * c), r4(jIdx[ny - 1] * c), r4(maxZ)] } }
      });
    }
    return { schema: 'terrain-tileset-v1', grid_id: g.id, tiles_x: o.tilesX, tiles_y: o.tilesY, step: o.step, tiles, build_ms: nowMs() - t0 };
  }
  function tileSeamReport(tileset) {
    const tol = SEAM_POS_TOL_M, nrmTol = SEAM_NORMAL_TOL_COMPONENT; const seams = []; let maxPos = 0, maxNrm = 0, ok = true;
    const getVerts = t => { const out = []; for (let k = 0; k < t.positions.length; k += 3) out.push({ x: t.positions[k], y: t.positions[k + 1], p: [t.positions[k], t.positions[k + 1], t.positions[k + 2]], n: [t.normals[k], t.normals[k + 1], t.normals[k + 2]] }); return out; };
    const byId = {}; for (const t of tileset.tiles) byId[t.tile_id] = t;
    for (let ty = 0; ty < tileset.tiles_y; ty++) for (let tx = 0; tx < tileset.tiles_x - 1; tx++) {
      const A = byId[`T${ty}_${tx}`], B = byId[`T${ty}_${tx + 1}`]; if (!A || !B) continue;
      const a = getVerts(A), b = getVerts(B);
      const aSeam = a.filter(v => Math.abs(v.x - A.metadata.bounds.max[0]) < tol);
      const bSeam = b.filter(v => Math.abs(v.x - B.metadata.bounds.min[0]) < tol);
      let mP = 0, mN = 0, matched = 0;
      for (const va of aSeam) {
        let best = null, bd = Infinity;
        for (const vb of bSeam) { const d = Math.abs(va.y - vb.y); if (d < bd) { bd = d; best = vb; } }
        if (best && bd < 1e-4) { matched++; mP = Math.max(mP, Math.hypot(va.x - best.x, va.y - best.y, va.p[2] - best.p[2])); mN = Math.max(mN, Math.max(Math.abs(va.n[0] - best.n[0]), Math.abs(va.n[1] - best.n[1]), Math.abs(va.n[2] - best.n[2]))); }
      }
      const seamOk = aSeam.length === bSeam.length && matched === aSeam.length && mP <= tol && mN <= nrmTol;
      if (!seamOk) ok = false;
      maxPos = Math.max(maxPos, mP); maxNrm = Math.max(maxNrm, mN);
      seams.push({ between: [A.tile_id, B.tile_id], axis: 'x_vertical_seam', shared_vertices: matched, max_position_diff_m: mP, max_normal_component_diff: mN, ok: seamOk });
    }
    for (let ty = 0; ty < tileset.tiles_y - 1; ty++) for (let tx = 0; tx < tileset.tiles_x; tx++) {
      const A = byId[`T${ty}_${tx}`], B = byId[`T${ty + 1}_${tx}`]; if (!A || !B) continue;
      const a = getVerts(A), b = getVerts(B);
      const aSeam = a.filter(v => Math.abs(v.y - A.metadata.bounds.max[1]) < tol);
      const bSeam = b.filter(v => Math.abs(v.y - B.metadata.bounds.min[1]) < tol);
      let mP = 0, mN = 0, matched = 0;
      for (const va of aSeam) {
        let best = null, bd = Infinity;
        for (const vb of bSeam) { const d = Math.abs(va.x - vb.x); if (d < bd) { bd = d; best = vb; } }
        if (best && bd < 1e-4) { matched++; mP = Math.max(mP, Math.hypot(va.x - best.x, va.y - best.y, va.p[2] - best.p[2])); mN = Math.max(mN, Math.max(Math.abs(va.n[0] - best.n[0]), Math.abs(va.n[1] - best.n[1]), Math.abs(va.n[2] - best.n[2]))); }
      }
      const seamOk = aSeam.length === bSeam.length && matched === aSeam.length && mP <= tol && mN <= nrmTol;
      if (!seamOk) ok = false;
      maxPos = Math.max(maxPos, mP); maxNrm = Math.max(maxNrm, mN);
      seams.push({ between: [A.tile_id, B.tile_id], axis: 'y_horizontal_seam', shared_vertices: matched, max_position_diff_m: mP, max_normal_component_diff: mN, ok: seamOk });
    }
    return { ok, tolerance_m: tol, normal_tolerance_component: nrmTol, tolerance_normal_component: nrmTol, normal_tolerance_rule: 'max abs per-component difference of unit normals <= ' + nrmTol, seam_count: seams.length, max_position_diff_m: maxPos, max_normal_component_diff: maxNrm, seams };
  }
  function validateMesh(mesh) {
    const errors = [];
    if (!mesh || mesh.schema !== 'terrain-mesh-v1') errors.push('mesh_schema_invalid');
    if (!mesh || !Array.isArray(mesh.positions) || mesh.positions.length % 3 !== 0 || mesh.positions.length < 9) errors.push('positions_invalid');
    if (!mesh || !Array.isArray(mesh.indices) || mesh.indices.length % 3 !== 0 || mesh.indices.length < 3) errors.push('indices_invalid');
    if (!mesh || !Array.isArray(mesh.normals) || mesh.normals.length !== mesh.positions.length) errors.push('normals_length_mismatch');
    if (!mesh || !Array.isArray(mesh.uvs) || mesh.uvs.length !== (mesh.positions.length / 3) * 2) errors.push('uvs_length_mismatch');
    if (errors.length) return { ok: false, errors, stats: {} };
    const V = mesh.positions.length / 3, T = mesh.indices.length / 3;
    for (const p of mesh.positions) if (!Number.isFinite(p)) { errors.push('position_non_finite'); break; }
    for (const u of mesh.uvs) if (!Number.isFinite(u)) { errors.push('uv_non_finite'); break; }
    let normalInvalid = 0;
    if (Array.isArray(mesh.normals)) for (let k = 0; k < mesh.normals.length; k += 3) {
      const nx = mesh.normals[k], ny = mesh.normals[k + 1], nz = mesh.normals[k + 2];
      if (![nx, ny, nz].every(Number.isFinite)) { normalInvalid++; continue; }
      const len = Math.hypot(nx, ny, nz); if (Math.abs(len - 1) > 1e-3 || nz <= 0) normalInvalid++;
    }
    if (normalInvalid) errors.push('normals_invalid:' + normalInvalid);
    let indexOut = 0, degenerate = 0, area = 0, duplicate = 0;
    const seen = new Set(); const edges = new Map();
    for (let t = 0; t < T; t++) {
      const ia = mesh.indices[t * 3], ib = mesh.indices[t * 3 + 1], ic = mesh.indices[t * 3 + 2];
      if (![ia, ib, ic].every(x => Number.isInteger(x) && x >= 0 && x < V)) { indexOut++; continue; }
      const ax = mesh.positions[ia * 3], ay = mesh.positions[ia * 3 + 1], az = mesh.positions[ia * 3 + 2];
      const bx = mesh.positions[ib * 3], by = mesh.positions[ib * 3 + 1], bz = mesh.positions[ib * 3 + 2];
      const cx = mesh.positions[ic * 3], cy = mesh.positions[ic * 3 + 1], cz = mesh.positions[ic * 3 + 2];
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const ar = Math.hypot(nx, ny, nz) / 2;
      if (!(ar > 1e-9)) degenerate++; else area += ar;
      if (ia === ib || ib === ic || ia === ic) degenerate++;
      const key = [ia, ib, ic].sort((a, b) => a - b).join(','); if (seen.has(key)) duplicate++; else seen.add(key);
      for (const [u, v] of [[ia, ib], [ib, ic], [ic, ia]]) { const ek = [Math.min(u, v), Math.max(u, v)].join('-'); edges.set(ek, (edges.get(ek) || 0) + 1); }
    }
    if (indexOut) errors.push('index_out_of_range:' + indexOut);
    if (degenerate) errors.push('degenerate_triangles:' + degenerate);
    if (duplicate) errors.push('duplicate_triangles:' + duplicate);
    let boundary = 0, nonManifold = 0;
    for (const cnt of edges.values()) { if (cnt === 1) boundary++; if (cnt > 2) nonManifold++; }
    if (nonManifold) errors.push('non_manifold_edges:' + nonManifold);
    let minZ = Infinity, maxZ = -Infinity, minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let k = 0; k < mesh.positions.length; k += 3) {
      const x = mesh.positions[k], y = mesh.positions[k + 1], z = mesh.positions[k + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const stats = { vertices: V, triangles: T, index_out_of_range: indexOut, degenerate_triangles: degenerate, duplicate_triangles: duplicate, normal_invalid: normalInvalid, boundary_edges: boundary, non_manifold_edges: nonManifold, area_m2: area, min_z_m: minZ, max_z_m: maxZ, bounds_m: { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] }, estimated_memory_bytes: (mesh.positions.length + mesh.normals.length + mesh.uvs.length) * 8 + mesh.indices.length * 4 };
    return { ok: errors.length === 0, errors, stats };
  }
  const api = { buildRegularMesh, buildTINMesh, buildLODMesh, selectLOD, buildTiles, tileSeamReport, validateMesh, delaunay2D, normalAtGrid };
  global.TF26 = global.TF26 || {}; global.TF26.mesh = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);