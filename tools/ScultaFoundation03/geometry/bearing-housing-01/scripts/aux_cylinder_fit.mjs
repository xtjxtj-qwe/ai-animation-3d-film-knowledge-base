#!/usr/bin/env node
// GEOMETRY-02 Stage B-01 FIX-02: pure, testable cylinder-wall fit with
// sub-millimetre continuous centre refinement.
// NO target dimensions are read here. cx/cy/radius/width derive only from the
// supplied point cloud {x,y,z,nx,ny,nz} (mm, unit normals). Target comparison
// happens in aux_body_measure.mjs, never inside this fit.
//
// FIX-02 change vs FIX-01: the FIX-01 centre was the integer cell of a 1 mm
// vote grid (VOTE_STEP=1) => G6 could only be reported to whole millimetres.
// FIX-02 keeps the vote only to LOCATE the dominant region robustly, then
// refines the continuous centre by least-squares intersection of the radial
// normal lines whose perpendicular distance to the voted region is small.
// Outliers (off-cylinder normals) are rejected; residual RMS and a standard-
// error-based uncertainty are reported; unstable fits return null => NOT_TESTED.
//
// Stages (all data-driven):
//   1. Coarse vote (1 mm) of pairwise radial-normal intersections -> region.
//   2. LS refinement: for each radial normal line, residual r = cx*ny - cy*nx
//      + (py*nx - px*ny); solve min sum r^2 over lines near the voted centre.
//   3. Wall selection: outward points whose normal line passes through the
//      refined centre (perp < perpTol), self-derived dense radius peak.
//   4. radius = mean wall distance to refined centre; width = axial Z span.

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
const MAX_UNCERTAINTY = 0.10; // centre standard error ceiling (mm)

function solve2(Sxx, Sxy, Syy, Rx, Ry) {
  const det = Sxx * Syy - Sxy * Sxy;
  if (!Number.isFinite(det) || det < 1e-9) return null;
  return [(Rx * Syy - Ry * Sxy) / det, (Ry * Sxx - Rx * Sxy) / det];
}

/**
 * Refine a continuous centre by least-squares intersection of radial normal lines.
 * Returns {cx,cy,rms,sigma,n,rejected} or null (unstable / degenerate).
 */
function refineCentre(radial, region, perpTol) {
  // Collect candidate lines near the coarse region, outward-facing.
  let lines = [];
  for (const q of radial) {
    const dx = q.x - region.cx, dy = q.y - region.cy;
    const r = Math.hypot(dx, dy);
    if (r < 1) continue;
    const dot = (dx * q.nx + dy * q.ny) / r;
    const perp = dx * q.ny - dy * q.nx;
    if (dot > OUTWARD_DOT && Math.abs(perp) < perpTol) lines.push(q);
  }
  if (lines.length < MIN_PTS) return null;

  const solve = (set) => {
    let Sxx = 0, Sxy = 0, Syy = 0, Rx = 0, Ry = 0;
    for (const q of set) {
      const A = q.ny, B = -q.nx, C = q.y * q.nx - q.x * q.ny;
      Sxx += A * A; Sxy += A * B; Syy += B * B; Rx += -A * C; Ry += -B * C;
    }
    return solve2(Sxx, Sxy, Syy, Rx, Ry);
  };
  let sol = solve(lines);
  if (!sol) return null;
  let [cx, cy] = sol;

  // Outlier rejection: drop normal lines whose residual to fitted centre is
  // > 3x robust scale, then re-solve once (Huber-style single IRLS step).
  const residual = (q) => cx * q.ny - cy * q.nx + (q.y * q.nx - q.x * q.ny);
  const abs = lines.map(residual).map(Math.abs).sort((a, b) => a - b);
  const med = medians(abs);
  const scale = 1.4826 * med.mad;
  const cut = Math.max(perpTol, 3 * scale);
  const kept = lines.filter((q) => Math.abs(cx * q.ny - cy * q.nx + (q.y * q.nx - q.x * q.ny)) <= cut);
  if (kept.length < MIN_PTS) return null;
  sol = solve(kept);
  if (!sol) return null;
  cx = sol[0]; cy = sol[1];

  let sq = 0;
  for (const q of kept) sq += residual(q) ** 2;
  const rms = Math.sqrt(sq / kept.length);
  // Standard error of fitted centre ~ residual RMS / sqrt(n) (scale estimate).
  const centreUncertainty = rms / Math.sqrt(kept.length);
  return {
    cx, cy, rms, uncertainty: centreUncertainty,
    samples: kept.length, rejected: lines.length - kept.length,
    lines: kept,
  };
}

function medians(xs) {
  const s = xs.slice().sort((a, b) => a - b);
  const m = s[Math.floor(s.length / 2)];
  const dev = xs.map((v) => Math.abs(v - m)).sort((a, b) => a - b);
  return { mad: dev[Math.floor(dev.length / 2)] || 0 };
}

/**
 * Fit the dominant exterior cylinder wall from a point cloud.
 * @returns {object|null} fit result, or null when measurement is unreliable
 *          (caller MUST report NOT_TESTED on null — never fabricate OBSERVED).
 */
export function fitBodyCylinder(points, opts = {}) {
  const o = {
    axialTol: opts.axialTol ?? AXIAL_TOL, minNxy: opts.minNxy ?? MIN_NXY,
    minPoints: opts.minPoints ?? MIN_PTS, voteStep: opts.voteStep ?? VOTE_STEP,
    minVote: opts.minVote ?? MIN_VOTE, dominance: opts.dominance ?? DOMINANCE,
    refinePerp: opts.refinePerp ?? REFINE_PERP, outwardDot: opts.outwardDot ?? OUTWARD_DOT,
    rBandFrac: opts.rBandFrac ?? R_BAND_FRAC, minWall: opts.minWall ?? MIN_WALL,
    maxRms: opts.maxRms ?? MAX_RMS, maxCentreRms: opts.maxCentreRms ?? MAX_CENTRE_RMS,
    maxUncertainty: opts.maxUncertainty ?? MAX_UNCERTAINTY,
  };
  if (!Array.isArray(points)) return null;
  const radial = points.filter((p) =>
    p && [p.x, p.y, p.z, p.nx, p.ny, p.nz].every(Number.isFinite) &&
    Math.abs(p.nz) < o.axialTol && Math.hypot(p.nx, p.ny) > o.minNxy
  );
  if (radial.length < o.minPoints) return null;

  // Stage 1 - coarse region vote (robust localisation only).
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
      grid.set(key, (grid.get(key) || 0) + 1);
    }
  }
  const ranked = [...grid.entries()].sort((a, b) => b[1] - a[1]);
  if (ranked.length === 0) return null;
  const [topKey, topVote] = ranked[0];
  const secondVote = ranked[1] ? ranked[1][1] : 0;
  if (topVote < o.minVote || topVote < secondVote * o.dominance) return null;
  const [gx, gy] = topKey.split(',').map((n) => n * o.voteStep);
  const region = { cell: [gx, gy], count: topVote, second: secondVote, step: o.voteStep };

  // Stage 2 - continuous centre refinement (FIX-02 core).
  const fitC = refineCentre(radial, { cx: gx, cy: gy }, o.refinePerp);
  if (!fitC) return null;
  if (fitC.rms > o.maxCentreRms || fitC.uncertainty > o.maxUncertainty) return null;
  const { cx, cy } = fitC;

  // Stage 3 - wall points: outward normals through the REFINED centre.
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

  // Stage 4 - radius & width about the refined centre.
  const rMean = wall.reduce((s, p) => s + p.r, 0) / wall.length;
  let sq = 0;
  for (const p of wall) sq += (p.r - rMean) ** 2;
  const rms = Math.sqrt(sq / wall.length);
  if (rms > o.maxRms) return null;
  const zs = wall.map((p) => p.z);
  const zMin = Math.min(...zs), zMax = Math.max(...zs);
  const width = zMax - zMin;
  if (!(width > 1)) return null;

  return {
    cx: +cx.toFixed(4), cy: +cy.toFixed(4),
    radius: +rMean.toFixed(4), width: +width.toFixed(4),
    zMin: +zMin.toFixed(4), zMax: +zMax.toFixed(4),
    wallPoints: wall.length, rms: +rms.toFixed(4),
    rMin: +Math.min(...wall.map((p) => p.r)).toFixed(4),
    rMax: +Math.max(...wall.map((p) => p.r)).toFixed(4),
    centre: {
      x_mm: +cx.toFixed(5), y_mm: +cy.toFixed(5),
      ls_rms_mm: +fitC.rms.toFixed(5),
      uncertainty_mm: +fitC.uncertainty.toFixed(5),
      supporting_normals: fitC.samples, rejected_outliers: fitC.rejected,
    },
    vote: region, candidates: radial.length, rPeak: +rPeak.toFixed(4),
    refinePerp: o.refinePerp,
    method: 'coarse 1mm vote -> LS continuous centre from radial normals -> outward wall filter -> dense radius peak -> mean radius + axial Z span (FIX-02)',
  };
}

export default fitBodyCylinder;
