#!/usr/bin/env node
// GEOMETRY-02 Stage B-01 FIX-01: pure, testable cylinder-wall fit.
// NO target dimensions are read here. cx/cy/radius/width are derived only
// from the supplied point cloud {x,y,z,nx,ny,nz} (millimetres, unit normals).
// Target comparison happens in aux_body_measure.mjs, never inside this fit.
//
// Method (three stages, all data-driven):
//   1. Centre vote: radial wall normals (|Nz| small) intersect pairwise;
//      the dominant intersection cell is the cylinder axis (cx,cy).
//   2. Wall selection: a point belongs to the cylinder wall iff its outward
//      radial normal line passes through the voted centre (perpendicular
//      distance < perpTol) and r is within a self-derived radius band.
//      No authored/template centre or radius is used as input.
//   3. Radius & width: radius = mean distance of wall points to fitted centre;
//      width = axial (Z) span of the same wall points. RMS residual reported.

const AXIAL_TOL = 0.10;   // |N.z| below this => radial wall normal (axis = glTF Z)
const MIN_NXY = 0.90;     // radial normal must have strong XY component
const MIN_PTS = 12;       // minimum radial candidates
const VOTE_STEP = 1;      // centre vote grid, mm
const MIN_VOTE = 24;      // absolute vote floor
const DOMINANCE = 2;      // top vote must be >= 2x second
const PERP_TOL = 0.60;    // max perpendicular distance from centre to normal line
const OUTWARD_DOT = 0.60; // (p-centre)·normal / r : exterior wall = positive
const R_BAND_FRAC = 0.06; // radius band around the dense radius peak (±6%)
const MIN_WALL = 10;
const MAX_RMS = 0.60;

function solve3(M0, b) {
  const M = [M0[0].concat([b[0]]), M0[1].concat([b[1]]), M0[2].concat([b[2]])];
  for (let i = 0; i < 3; i++) {
    let piv = i;
    for (let r = i + 1; r < 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[piv][i])) piv = r;
    if (Math.abs(M[piv][i]) < 1e-10) return null;
    if (piv !== i) { const t = M[piv]; M[piv] = M[i]; M[i] = t; }
    for (let r = 0; r < 3; r++) {
      if (r === i) continue;
      const f = M[r][i] / M[i][i];
      for (let c = i; c < 4; c++) M[r][c] -= f * M[i][c];
    }
  }
  return [M[0][3] / M[0][0], M[1][3] / M[1][1], M[2][3] / M[2][2]];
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
    perpTol: opts.perpTol ?? PERP_TOL, outwardDot: opts.outwardDot ?? OUTWARD_DOT,
    rBandFrac: opts.rBandFrac ?? R_BAND_FRAC, minWall: opts.minWall ?? MIN_WALL,
    maxRms: opts.maxRms ?? MAX_RMS,
  };
  if (!Array.isArray(points)) return null;
  const radial = points.filter((p) =>
    p && [p.x, p.y, p.z, p.nx, p.ny, p.nz].every(Number.isFinite) &&
    Math.abs(p.nz) < o.axialTol && Math.hypot(p.nx, p.ny) > o.minNxy
  );
  if (radial.length < o.minPoints) return null;

  const limX = Math.max(...radial.map((p) => Math.abs(p.x))) * 3 + 10;
  const limY = Math.max(...radial.map((p) => Math.abs(p.y))) * 3 + 10;

  // Stage 1 - centre vote from pairwise intersections of radial normal lines.
  const grid = new Map();
  for (let i = 0; i < radial.length; i++) {
    for (let j = i + 1; j < radial.length; j++) {
      const a = radial[i], c = radial[j];
      const cross = a.nx * c.ny - a.ny * c.nx;
      if (Math.abs(cross) < 0.05) continue;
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
  const [cx, cy] = topKey.split(',').map(Number);

  // Stage 2 - wall points: outward radial normals whose line passes through centre.
  const withR = [];
  for (const p of radial) {
    const dx = p.x - cx, dy = p.y - cy;
    const r = Math.hypot(dx, dy);
    if (r < 1) continue;
    const dot = (dx * p.nx + dy * p.ny) / r;
    const perp = Math.abs(dx * p.ny - dy * p.nx); // centre→normal-line distance
    if (dot > o.outwardDot && perp < o.perpTol) withR.push({ x: p.x, y: p.y, z: p.z, r });
  }
  if (withR.length < o.minWall) return null;

  // Dense radius peak from a 0.5 mm histogram (self-derived, no target).
  const rh = new Map();
  for (const p of withR) {
    const k = Math.round(p.r * 2);
    rh.set(k, (rh.get(k) || 0) + 1);
  }
  const peakEntry = [...rh.entries()].sort((a, b) => b[1] - a[1])[0];
  if (!peakEntry) return null;
  const rPeak = peakEntry[0] / 2;
  const band = o.rBandFrac * rPeak;
  const wall = withR.filter((p) => Math.abs(p.r - rPeak) <= band);
  if (wall.length < o.minWall) return null;

  // Stage 3 - radius (mean distance) + axial Z span + RMS residual.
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
    cx: +cx.toFixed(4), cy: +cy.toFixed(4), radius: +rMean.toFixed(4),
    width: +width.toFixed(4), zMin: +zMin.toFixed(4), zMax: +zMax.toFixed(4),
    wallPoints: wall.length, rms: +rms.toFixed(4), rMin: +Math.min(...wall.map((p) => p.r)).toFixed(4),
    rMax: +Math.max(...wall.map((p) => p.r)).toFixed(4),
    vote: { cell: [cx, cy], count: topVote, second: secondVote, step: o.voteStep },
    candidates: radial.length, perpTol: o.perpTol, rPeak: +rPeak.toFixed(4),
    method: 'radial-normal centre vote -> outward normals through centre (perp<' + o.perpTol + ') -> dense radius peak -> mean radius + axial Z span',
  };
}

export default fitBodyCylinder;
