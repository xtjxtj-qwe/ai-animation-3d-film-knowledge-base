#!/usr/bin/env node
// FIX-03 synthetic benchmark: REAL polygonal-cylinder triangle meshes.
// Normals are DERIVED FROM MESH GEOMETRY (face cross products / averaged
// vertex normals), not assigned as ideal analytic radial normals. This is the
// condition that matters for a triangulated GLB. Formal GLB is never touched.
//
// Axis = glTF Z. Units mm. Nothing here imports or modifies formal evidence.

/** deterministic RNG in [-1,1] */
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return (s / 4294967296) * 2 - 1; };
}

/**
 * Build a polygonal cylinder and emit a point cloud whose normals come from
 * the triangle geometry.
 * opts: segs, phase, zLevels, shading ('flat'|'smooth'), posJitter,
 *       normalNoise(rad), seed, axialBias (non-uniform z), angularBias
 *       (non-uniform theta). Returns {points, meta}.
 */
export function meshCylinder(cx, cy, R, zMin, zMax, opts = {}) {
  const segs = opts.segs ?? 48;
  const phase = opts.phase ?? 0;
  const shading = opts.shading ?? 'smooth';
  const posJitter = opts.posJitter ?? 0;
  const normalNoise = opts.normalNoise ?? 0;
  const rnd = rng(opts.seed ?? 7);
  let zLevels = opts.zLevels;
  if (!zLevels) {
    const rings = opts.rings ?? 6;
    zLevels = Array.from({ length: rings }, (_, r) => {
      const t = r / (rings - 1);
      const tb = opts.axialBias ? t ** 1.7 : t; // non-uniform axial density
      return zMin + (zMax - zMin) * tb;
    });
  }
  const theta = Array.from({ length: segs }, (_, k) => {
    const t = k / segs;
    const tb = opts.angularBias ? t + 0.06 * Math.sin(2 * Math.PI * t) : t;
    return phase + 2 * Math.PI * tb;
  });

  // grid[r][k] vertex positions on the polygonal circumference
  const grid = zLevels.map((z) => theta.map((a) => ({
    x: cx + R * Math.cos(a), y: cy + R * Math.sin(a), z,
  })));

  // quad faces -> two triangles each. Face normal from the actual triangle
  // cross product. The flat-shaded representative point is the QUAD centroid
  // (symmetric about the face-normal bisector; a triangle centroid is not).
  const faces = [];
  for (let r = 0; r < zLevels.length - 1; r++) {
    for (let k = 0; k < segs; k++) {
      const k1 = (k + 1) % segs;
      const a = grid[r][k], b = grid[r][k1], c = grid[r + 1][k1], d = grid[r + 1][k];
      let faceN = null;
      for (const [p, q, s] of [[a, b, c], [a, c, d]]) {
        const e1 = [q.x - p.x, q.y - p.y, q.z - p.z];
        const e2 = [s.x - p.x, s.y - p.y, s.z - p.z];
        let nx = e1[1] * e2[2] - e1[2] * e2[1];
        let ny = e1[2] * e2[0] - e1[0] * e2[2];
        let nz = e1[0] * e2[1] - e1[1] * e2[0];
        const L = Math.hypot(nx, ny, nz) || 1;
        nx /= L; ny /= L; nz /= L;
        if (!faceN) faceN = [nx, ny, nz];
      }
      // quad centroid = mean of its four corner vertices
      const qc = {
        x: (a.x + b.x + c.x + d.x) / 4,
        y: (a.y + b.y + c.y + d.y) / 4,
        z: (a.z + b.z + c.z + d.z) / 4,
      };
      faces.push({ quadCentroid: qc, corners: [a, b, c, d], n: faceN });
    }
  }

  const out = [];
  const jitterNormal = (nx, ny, nz) => {
    if (!normalNoise) return [nx, ny, nz];
    // perturb the radial angle of a unit XY normal, keep unit length
    const ang = Math.atan2(ny, nx) + rnd() * normalNoise;
    const nxy = Math.hypot(nx, ny);
    return [nxy * Math.cos(ang), nxy * Math.sin(ang), nz];
  };

  if (shading === 'flat') {
    for (const f of faces) {
      let px = f.quadCentroid.x, py = f.quadCentroid.y, pz = f.quadCentroid.z;
      if (posJitter) { px += rnd() * posJitter; py += rnd() * posJitter; pz += rnd() * posJitter; }
      const [nx, ny, nz] = jitterNormal(...f.n);
      out.push({ x: px, y: py, z: pz, nx, ny, nz });
    }
  } else {
    // smooth vertex normal = normalised sum of adjacent quad face normals
    const vN = grid.map((row) => row.map(() => [0, 0, 0]));
    const idx = new Map();
    grid.forEach((row, r) => row.forEach((v, k) => idx.set(v, [r, k])));
    for (const f of faces) {
      for (const v of f.corners) {
        const [r, k] = idx.get(v);
        vN[r][k][0] += f.n[0]; vN[r][k][1] += f.n[1]; vN[r][k][2] += f.n[2];
      }
    }
    grid.forEach((row, r) => row.forEach((v, k) => {
      let [nx, ny, nz] = vN[r][k];
      const L = Math.hypot(nx, ny, nz) || 1;
      nx /= L; ny /= L; nz /= L;
      let px = v.x, py = v.y, pz = v.z;
      if (posJitter) { px += rnd() * posJitter; py += rnd() * posJitter; pz += rnd() * posJitter; }
      const jn = jitterNormal(nx, ny, nz);
      out.push({ x: px, y: py, z: pz, nx: jn[0], ny: jn[1], nz: jn[2] });
    }));
  }

  // geometry-derived normal statistics (audit: prove normals are not ideal)
  const faceN = faces.map((f) => f.n);
  const radialDot = out.map((p) => {
    const dx = p.x - cx, dy = p.y - cy;
    const r = Math.hypot(dx, dy) || 1;
    return (dx * p.nx + dy * p.ny) / r;
  });
  const radii = out.map((p) => Math.hypot(p.x - cx, p.y - cy));
  // Proof normals come from real mesh geometry, not analytic assignment:
  //  - flat: quad centroids sit at polygon INRADIUS R*cos(pi/segs) < R.
  //  - smooth: averaged vertex normals may be exactly radial, but the
  //    underlying FACE normals are at half-segment bisector angles; measure
  //    the smallest angular distance from faceNormalSample[0] to any vertex
  //    radial angle = pi/segs (never zero for a real polygon mesh).
  const f0 = faceN[0] || [1, 0, 0];
  const fa = Math.atan2(f0[1], f0[0]);
  let faceOffset = Infinity;
  for (let k = 0; k < segs; k++) {
    const va = phase + 2 * Math.PI * k / segs;
    let d = Math.abs(fa - va) % (2 * Math.PI);
    if (d > Math.PI) d = 2 * Math.PI - d;
    faceOffset = Math.min(faceOffset, d);
  }
  const analyticDeviation = shading === 'flat'
    ? R - radii.reduce((s, r) => s + r, 0) / radii.length
    : faceOffset;

  return {
    points: out,
    meta: {
      segs, phase, shading, zLevels: zLevels.length,
      triangles: faces.length, emittedPoints: out.length,
      radialDotMin: +Math.min(...radialDot).toFixed(6),
      radialDotMax: +Math.max(...radialDot).toFixed(6),
      pointRadiusMean: +(radii.reduce((s, r) => s + r, 0) / radii.length).toFixed(6),
      pointRadiusMin: +Math.min(...radii).toFixed(6),
      faceNormalOffsetRad: +faceOffset.toFixed(8),
      analyticDeviation: +analyticDeviation.toFixed(8),
      faceNormalSample: faceN.slice(0, 2).map((n) => n.map((v) => +v.toFixed(4))),
      note: 'normals derived from triangle cross products (flat) or averaged adjacent face normals (smooth); not analytic',
    },
  };
}

/** pedestal / rib-like non-cylinder interference with XY-plane normals */
export function pedestalNoise(cx, cy, rngSeed = 99) {
  const rnd = rng(rngSeed);
  const pts = [];
  for (let i = 0; i < 140; i++) {
    const x = -60 + 120 * (i % 20) / 19;
    const y = (i % 3) * 4 + rnd() * 0.2;
    pts.push({ x, y, z: -25 + (i % 7) * 8, nx: 0, ny: -1, nz: 0 });
  }
  for (let i = 0; i < 70; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (20 + (i % 8));
    const y = cy + 10 + (i % 10);
    pts.push({ x, y, z: -20 + (i % 6) * 8, nx: side, ny: 0, nz: 0 });
  }
  return pts;
}

/** inject a few wrong / reversed normals on otherwise wall-like positions */
export function wrongNormals(cx, cy, R, count = 8) {
  const pts = [];
  for (let k = 0; k < count; k++) {
    const a = 2 * Math.PI * k / count;
    const x = cx + R * Math.cos(a), y = cy + R * Math.sin(a);
    pts.push({ x, y, z: -20 + (k % 5) * 10, nx: -Math.cos(a), ny: -Math.sin(a), nz: 0 });
  }
  return pts;
}
