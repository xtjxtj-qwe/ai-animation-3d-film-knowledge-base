#!/usr/bin/env node
// GEOMETRY-02 Stage B-01 FIX-03: pure, testable cylinder-wall fit with
// sub-millimetre continuous centre refinement AND correct LS covariance.
// NO target dimensions are read here. cx/cy/radius/width derive only from the
// supplied point cloud {x,y,z,nx,ny,nz} (mm, unit normals). Target comparison
// happens in aux_body_measure.mjs, never inside this fit.
//
// History:
//  - FIX-01: centre = integer cell of a 1 mm vote grid (whole mm only).
//  - FIX-02: vote LOCATES the region; continuous centre by least-squares
//    intersection of radial normal lines. RMS/sqrt(n) was mislabelled as a
//    two-dimensional centre standard error.
//  - FIX-03: (a) LS covariance from the actual design matrix A^T A, residual
//    variance from RSS / (n - p) with p = 2, separate SE_x / SE_y, full 2x2
//    covariance, condition number, effective dof and angular coverage;
//    ill-conditioned / sparse-direction inputs return null (NOT_TESTED).
//    (b) independentCircleFit(): a SECOND estimator (Kasa algebraic circle
//    fit on vertex COORDINATES) used for cross-validation. It is not a
//    re-evaluation of the normal-line LS result.
//
// Statistical caveat: the LS covariance assumes independent observations.
// Vertices of a triangulated GLB mesh are geometrically correlated (shared
// faces / smooth normals), so the reported standard errors are formal
// least-squares quantities and may UNDERSTATE real uncertainty. They are
// reported as stability indicators, not as a certified manufacturing
// tolerance. Independent cross-validation is the primary reliability check.

const AXIAL_TOL = 0.10;   // |N.z| below this => radial wall normal (axis = glTF Z)
const MIN_NXY = 0.90;     // radial normal must have strong XY component
const MIN_PTS = 12;       // minimum radial candidates
const VOTE_STEP = 1;      // COARSE region vote only, mm (refined centre is continuous)
const MIN_VOTE = 24;      // absolute vote floor
const DOMINANCE = 2;      // top vote must be >= 2x second
const REFINE_PERP = 0.60; // max perp distance for a normal line to join LS refine
const OUTWARD_DOT = 0.60; // (p-centre)·normal / r : exterior wall = positive
const R_BAND_FRAC = 0.06; // radius band around the dense radius peak (±6%)
const MIN_WALL = 10;
const MAX_RMS = 0.60;     // radius-distribution RMS ceiling
const MAX_CENTRE_RMS = 0.20; // LS centre residual RMS ceiling (mm) -> stability gate
const MAX_UNCERTAINTY = 0.10; // max(SE_x,SE_y) ceiling (mm) -> reliability gate
const MAX_COND = 100;     // A^T A condition number ceiling (near-singular guard)
const MIN_EFF_DOF = 10;   // n - p effective degrees of freedom floor
const MIN_ANG_BINS = 3;   // normal-direction coverage: >=3 of 12 x 30deg bins

function solve2(Sxx, Sxy, Syy, Rx, Ry) {
  const det = Sxx * Syy - Sxy * Sxy;
  if (!Number.isFinite(det) || det < 1e-9) return null;
  return [(Rx * Syy - Ry * Sxy) / det, (Ry * Sxx - Rx * Sxy) / det];
}

function medians(xs) {
  const s = xs.slice().sort((a, b) => a - b);
  const m = s[Math.floor(s.length / 2)];
  const dev = xs.map((v) => Math.abs(v - m)).sort((a, b) => a - b);
  return { mad: dev[Math.floor(dev.length / 2)] || 0 };
}

/** Radial (XY-plane) normal candidates; no target values involved. */
function radialCandidates(points, o) {
  return points.filter((p) =>
    p && [p.x, p.y, p.z, p.nx, p.ny, p.nz].every(Number.isFinite) &&
    Math.abs(p.nz) < o.axialTol && Math.hypot(p.nx, p.ny) > o.minNxy
  );
}

/**
 * Coarse vote of pairwise radial-normal intersections. Used ONLY to locate the
 * dominant region (never as the reported centre). Returns the dominant cell
 * plus the actual intersections that fell inside it, so callers can derive a
 * data-driven continuous region centre without using a target value.
 */
function coarseVote(radial, o) {
  const limX = Math.max(...radial.map((p) => Math.abs(p.x))) * 3 + 10;
  const limY = Math.max(...radial.map((p) => Math.abs(p.y))) * 3 + 10;
  const grid = new Map();
  for (let i = 0; i < radial.length; i++) {
    for (let j = i + 1; j < radial.length; j++) {
      const a = radial[i], c = radial[j];
      const cross = a.nx * c.ny - a.ny * c.nx;
      if (Math.abs(cross) < 0.05) continue; // near-parallel normals: no stable intersection
      const dx = c.x - a.x, dy = c.y - a.y;
      const t = (dx * c.ny - dy * c.nx) / cross;
      const vx = a.x + t * a.nx, vy = a.y + t * a.ny;
      if (!Number.isFinite(vx) || !Number.isFinite(vy)) continue;
      if (Math.abs(vx) > limX || Math.abs(vy) > limY) continue;
      const key = Math.round(vx / o.voteStep) + ',' + Math.round(vy / o.voteStep);
      if (!grid.has(key)) grid.set(key, { n: 0, sx: 0, sy: 0 });
      const g = grid.get(key);
      g.n++; g.sx += vx; g.sy += vy;
    }
  }
  const ranked = [...grid.entries()].sort((a, b) => b[1].n - a[1].n);
  if (ranked.length === 0) return null;
  const [topKey, top] = ranked[0];
  const secondVote = ranked[1] ? ranked[1][1].n : 0;
  if (top.n < o.minVote || top.n < secondVote * o.dominance) return null;
  const [gx, gy] = topKey.split(',').map((n) => n * o.voteStep);
  return {
    region: { cell: [gx, gy], cx: gx, cy: gy, count: top.n, second: secondVote, step: o.voteStep },
    centroid: { cx: top.sx / top.n, cy: top.sy / top.n, n: top.n },
  };
}

/**
 * Continuous centre by least-squares intersection of radial normal lines, with
 * correct covariance from A^T A.
 * Design row a_i = [ny_i, -nx_i]; residual r_i = a_i·[cx,cy] + (py_i*nx_i - px_i*ny_i).
 * (A^T A) = [[Sxx,Sxy],[Sxy,Syy]]; cov(beta) = sigma^2 (A^T A)^-1,
 * sigma^2 = RSS/(n-p), p=2.
 * Returns full statistics or null (unstable / degenerate / ill-conditioned).
 */
function refineCentre(radial, region, perpTol, o) {
  let lines = [];
  for (const q of radial) {
    const dx = q.x - region.cx, dy = q.y - region.cy;
    const r = Math.hypot(dx, dy);
    if (r < 1) continue;
    const dot = (dx * q.nx + dy * q.ny) / r;
    const perp = dx * q.ny - dy * q.nx;
    if (dot > OUTWARD_DOT && Math.abs(perp) < perpTol) lines.push(q);
  }
  if (lines.length < o.minPoints) return null;

  const normalEquations = (set) => {
    let Sxx = 0, Sxy = 0, Syy = 0, Rx = 0, Ry = 0;
    for (const q of set) {
      const A = q.ny, B = -q.nx, C = q.y * q.nx - q.x * q.ny;
      Sxx += A * A; Sxy += A * B; Syy += B * B; Rx += -A * C; Ry += -B * C;
    }
    return { Sxx, Sxy, Syy, Rx, Ry };
  };
  let neq = normalEquations(lines);
  let sol = solve2(neq.Sxx, neq.Sxy, neq.Syy, neq.Rx, neq.Ry);
  if (!sol) return null;
  let [cx, cy] = sol;

  // Outlier rejection: drop normal lines whose residual to fitted centre is
  // > 3x robust scale, then re-solve once (single IRLS-style step).
  const residual = (q) => cx * q.ny - cy * q.nx + (q.y * q.nx - q.x * q.ny);
  const abs = lines.map(residual).map(Math.abs).sort((a, b) => a - b);
  const scale = 1.4826 * medians(abs).mad;
  const cut = Math.max(perpTol, 3 * scale);
  const kept = lines.filter((q) => Math.abs(residual(q)) <= cut);
  if (kept.length < o.minPoints) return null;
  neq = normalEquations(kept);
  sol = solve2(neq.Sxx, neq.Sxy, neq.Syy, neq.Rx, neq.Ry);
  if (!sol) return null;
  cx = sol[0]; cy = sol[1];

  const { Sxx, Sxy, Syy } = neq;
  const det = Sxx * Syy - Sxy * Sxy;
  const n = kept.length, p = 2, dof = n - p;
  if (dof < MIN_EFF_DOF) return null;

  let rss = 0;
  for (const q of kept) rss += residual(q) ** 2;
  const rms = Math.sqrt(rss / n);
  const sigma2 = rss / dof;
  const sigma = Math.sqrt(sigma2);
  // Condition number of A^T A from its two eigenvalues (2x2 symmetric).
  const tr = Sxx + Syy;
  const disc = Math.sqrt(Math.max(0, (Sxx - Syy) ** 2 + 4 * Sxy * Sxy));
  const lamMax = (tr + disc) / 2, lamMin = (tr - disc) / 2;
  const cond = lamMin > 1e-12 ? lamMax / lamMin : Infinity;
  // Normal-direction coverage in 12 x 30deg bins (variable f=1/2).
  const bins = new Set();
  for (const q of kept) {
    const deg = (Math.atan2(q.ny, q.nx) * 180 / Math.PI + 360) % 360;
    bins.add(Math.floor(deg / 30));
  }
  const angularBins = bins.size;

  if (!Number.isFinite(cond) || cond > MAX_COND) return null;
  if (angularBins < MIN_ANG_BINS) return null;

  // Full covariance = sigma^2 (A^T A)^-1 = (sigma^2/det)[[Syy,-Sxy],[-Sxy,Sxx]].
  const covXX = sigma2 * Syy / det;
  const covYY = sigma2 * Sxx / det;
  const covXY = -sigma2 * Sxy / det;
  const seX = Math.sqrt(covXX), seY = Math.sqrt(covYY);
  const uncertainty = Math.max(seX, seY);
  if (rms > o.maxCentreRms || uncertainty > o.maxUncertainty) return null;

  return {
    cx, cy, rms, dof, sigma, cond, angularBins,
    seX, seY, uncertainty, covXX, covYY, covXY, det,
    design: { sxx: Sxx, sxy: Sxy, syy: Syy },
    samples: n, rejected: lines.length - kept.length,
    lines: kept,
  };
}

/** Wall points: outward normals through a given centre, self-derived radius peak. */
function selectWall(radial, cx, cy, o) {
  const withR = [];
  for (const p of radial) {
    const dx = p.x - cx, dy = p.y - cy;
    const r = Math.hypot(dx, dy);
    if (r < 1) continue;
    const dot = (dx * p.nx + dy * p.ny) / r;
    const perp = Math.abs(dx * p.ny - dy * p.nx);
    if (dot > o.outwardDot && perp < o.refinePerp) withR.push({ x: p.x, y: p.y, z: p.z, r });
  }
  if (withR.length < o.minWall) return null;
  const rh = new Map();
  for (const p of withR) rh.set(Math.round(p.r * 2), (rh.get(Math.round(p.r * 2)) || 0) + 1);
  const peak = [...rh.entries()].sort((a, b) => b[1] - a[1])[0];
  if (!peak) return null;
  const rPeak = peak[0] / 2;
  const wall = withR.filter((p) => Math.abs(p.r - rPeak) <= o.rBandFrac * rPeak);
  if (wall.length < o.minWall) return null;
  const rMean = wall.reduce((s, p) => s + p.r, 0) / wall.length;
  let sq = 0;
  for (const p of wall) sq += (p.r - rMean) ** 2;
  const rms = Math.sqrt(sq / wall.length);
  if (rms > o.maxRms) return null;
  return { wall, rPeak, rMean, rms };
}

function options(opts) {
  return {
    axialTol: opts.axialTol ?? AXIAL_TOL, minNxy: opts.minNxy ?? MIN_NXY,
    minPoints: opts.minPoints ?? MIN_PTS, voteStep: opts.voteStep ?? VOTE_STEP,
    minVote: opts.minVote ?? MIN_VOTE, dominance: opts.dominance ?? DOMINANCE,
    refinePerp: opts.refinePerp ?? REFINE_PERP, outwardDot: opts.outwardDot ?? OUTWARD_DOT,
    rBandFrac: opts.rBandFrac ?? R_BAND_FRAC, minWall: opts.minWall ?? MIN_WALL,
    maxRms: opts.maxRms ?? MAX_RMS, maxCentreRms: opts.maxCentreRms ?? MAX_CENTRE_RMS,
    maxUncertainty: opts.maxUncertainty ?? MAX_UNCERTAINTY,
  };
}

/**
 * Fit the dominant exterior cylinder wall (primary estimator).
 * @returns {object|null} fit result, or null when measurement is unreliable
 *          (caller MUST report NOT_TESTED on null — never fabricate OBSERVED).
 */
export function fitBodyCylinder(points, opts = {}) {
  if (!Array.isArray(points)) return null;
  const o = options(opts);
  const radial = radialCandidates(points, o);
  if (radial.length < o.minPoints) return null;

  const vote = coarseVote(radial, o);
  if (!vote) return null;
  const fitC = refineCentre(radial, vote.region, o.refinePerp, o);
  if (!fitC) return null;
  const { cx, cy } = fitC;

  const sel = selectWall(radial, cx, cy, o);
  if (!sel) return null;
  const zs = sel.wall.map((p) => p.z);
  const zMin = Math.min(...zs), zMax = Math.max(...zs);
  const width = zMax - zMin;
  if (!(width > 1)) return null;

  return {
    cx: +cx.toFixed(4), cy: +cy.toFixed(4),
    radius: +sel.rMean.toFixed(4), width: +width.toFixed(4),
    zMin: +zMin.toFixed(4), zMax: +zMax.toFixed(4),
    wallPoints: sel.wall.length, rms: +sel.rms.toFixed(4),
    rMin: +Math.min(...sel.wall.map((p) => p.r)).toFixed(4),
    rMax: +Math.max(...sel.wall.map((p) => p.r)).toFixed(4),
    centre: {
      x_mm: +cx.toFixed(5), y_mm: +cy.toFixed(5),
      ls_rms_mm: +fitC.rms.toFixed(5),
      sigma_mm: +fitC.sigma.toFixed(5),
      se_x_mm: +fitC.seX.toFixed(5), se_y_mm: +fitC.seY.toFixed(5),
      uncertainty_mm: +fitC.uncertainty.toFixed(5),
      covariance_mm2: {
        xx: +fitC.covXX.toFixed(8), xy: +fitC.covXY.toFixed(8), yy: +fitC.covYY.toFixed(8),
      },
      design_matrix_ata: {
        sxx: +fitC.design.sxx.toFixed(6), sxy: +fitC.design.sxy.toFixed(6), syy: +fitC.design.syy.toFixed(6),
      },
      determinant_ata: +fitC.det.toFixed(6),
      cond_ata: +fitC.cond.toFixed(4),
      effective_dof: fitC.dof,
      normal_angular_bins: fitC.angularBins,
      supporting_normals: fitC.samples, rejected_outliers: fitC.rejected,
      covariance_basis: 'sigma^2 (A^T A)^-1, sigma^2 = RSS/(n-2), A_i=[ny_i,-nx_i]',
      independence_caveat: 'formal LS covariance assumes independent vertices; triangulated GLB vertices are correlated, so SE is a stability indicator, not a certified tolerance',
    },
    vote: vote.region, candidates: radial.length, rPeak: +sel.rPeak.toFixed(4),
    refinePerp: o.refinePerp,
    method: 'coarse 1mm vote -> LS continuous centre from radial normals with A^T A covariance -> outward wall filter -> dense radius peak -> mean radius + axial Z span (FIX-03)',
  };
}

/**
 * INDEPENDENT estimator used only for cross-validation: Kasa algebraic circle
 * fit on wall vertex COORDINATES. It never re-uses the normal-line LS centre.
 * Wall region is located by a data-derived vote centroid (pairwise normal
 * intersections), never by the design target (0,48) or target radius 35.
 * @returns {object|null} {cx,cy,radius,rms,samples,region,...} or null
 */
export function independentCircleFit(points, opts = {}) {
  if (!Array.isArray(points)) return null;
  const o = options(opts);
  const radial = radialCandidates(points, o);
  if (radial.length < o.minPoints) return null;

  const vote = coarseVote(radial, o);
  if (!vote) return null;
  // Region centre for wall selection = mean of the actual intersecting lines
  // in the dominant cell. Data-derived and continuous; NOT the grid cell and
  // NOT the design target.
  const rc = vote.centroid;
  const sel = selectWall(radial, rc.cx, rc.cy, o);
  if (!sel) return null;

  // Kasa algebraic circle: x^2+y^2 = 2*cx*x + 2*cy*y + c.
  // Centre-shift by wall centroid for numerical conditioning.
  const mx = sel.wall.reduce((s, p) => s + p.x, 0) / sel.wall.length;
  const my = sel.wall.reduce((s, p) => s + p.y, 0) / sel.wall.length;
  let Sxx = 0, Sxy = 0, Syy = 0, Sx = 0, Sy = 0, Sn = 0, Sb = 0;
  const bs = [];
  for (const p of sel.wall) {
    const u = p.x - mx, v = p.y - my;
    const b = u * u + v * v;
    Sxx += u * u; Sxy += u * v; Syy += v * v; Sx += u; Sy += v; Sn++; Sb += b;
    bs.push(b);
  }
  // Kasa normal equations for u^2+v^2 = a*u + b*v + c (RHS = Σ [u,v,1]*(u^2+v^2)):
  // [Sxx Sxy Sx][a]   [Σ u*b]
  // [Sxy Syy Sy][b] = [Σ v*b]
  // [Sx  Sy  Sn][c]   [Σ b]
  // circle centre in shifted frame = (a/2, b/2).
  let R1x = 0, R1y = 0, R1c = 0;
  for (let i = 0; i < sel.wall.length; i++) {
    const u = sel.wall[i].x - mx, v = sel.wall[i].y - my;
    R1x += u * bs[i]; R1y += v * bs[i]; R1c += bs[i];
  }
  const M = [
    [Sxx, Sxy, Sx, R1x],
    [Sxy, Syy, Sy, R1y],
    [Sx, Sy, Sn, R1c],
  ];
  // Gaussian elimination 3x3.
  for (let col = 0; col < 3; col++) {
    let piv = col;
    for (let r = col + 1; r < 3; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
    if (Math.abs(M[piv][col]) < 1e-9) return null;
    [M[col], M[piv]] = [M[piv], M[col]];
    const d = M[col][col];
    for (let k = col; k < 4; k++) M[col][k] /= d;
    for (let r = 0; r < 3; r++) {
      if (r === col) continue;
      const f = M[r][col];
      for (let k = col; k < 4; k++) M[r][k] -= f * M[col][k];
    }
  }
  const ax = M[0][3], by = M[1][3];
  const cx = mx + ax / 2, cy = my + by / 2;
  if (!Number.isFinite(cx) || !Number.isFinite(cy)) return null;
  const radius = sel.wall.reduce((s, p) => s + Math.hypot(p.x - cx, p.y - cy), 0) / sel.wall.length;
  let rss = 0;
  for (const p of sel.wall) rss += (Math.hypot(p.x - cx, p.y - cy) - radius) ** 2;
  const rms = Math.sqrt(rss / sel.wall.length);
  if (rms > o.maxRms) return null;

  return {
    cx: +cx.toFixed(5), cy: +cy.toFixed(5), radius: +radius.toFixed(5),
    rms: +rms.toFixed(5), samples: sel.wall.length,
    region_centroid: { cx: +rc.cx.toFixed(5), cy: +rc.cy.toFixed(5), n: rc.n },
    vote: vote.region, candidates: radial.length,
    method: 'independent Kasa algebraic circle fit on wall vertex (x,y) only; region from data-derived normal-intersection centroid; NOT the normal-line LS result',
  };
}

export default fitBodyCylinder;
