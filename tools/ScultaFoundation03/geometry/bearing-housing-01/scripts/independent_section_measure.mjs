#!/usr/bin/env node
// FIX-06: independent section-contour verification for G5/G6/G8.
//
// This module deliberately does NOT import aux_cylinder_fit.mjs and does NOT
// read vertex NORMALs. It measures circles from triangle-plane intersection
// points on fixed axial slices, using deterministic RANSAC + geometric circle
// refinement. Input is the formal GLB triangle topology/positions only.
//
// The design targets 70/48/50 mm are used ONLY after measurement to compute
// error/status. They never select, filter or seed the fit.
//
// Axis convention: glTF Z is the body axis; the circle lies in XY.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { evaluateIndependentMeasureGate } from './independent_measure_gate.mjs';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GLB = path.join(TASK, 'evidence/raw/sculta/bearing_housing.glb');
const FIX05 = path.join(TASK, 'evidence/aux_body_measure.json');
const OUT = path.join(TASK, 'evidence/independent_geometry_measure.json');

export const SPEC = { G5: 70, G6: 48, G8: 50 };
export const TOL = { G5: 0.5, G6: 0.5, G8: 0.5 };

// Slice rule is fixed before measurement: 49 interior planes, equally spaced
// between the observed axial bbox ends (i/50, i=1..49). No result-based choice.
export const DEFAULT_OPTIONS = Object.freeze({
  sliceCount: 49,
  inlierTolMm: 0.25,
  minInliers: 14,
  minCoverageDeg: 150,
  candidateDominance: 0.25,
  ransacIterations: 4000,
  seed: 20261218,
  refineIterations: 16,
  minAcceptedSlices: 5,
  planeEps: 1e-6,
});

const r = (v, n = 5) => (Number.isFinite(v) ? +v.toFixed(n) : null);

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function readAccessor(buffer, gltf, accessorIndex, scale, binOffset) {
  const a = gltf.accessors[accessorIndex];
  if (!a) throw new Error('missing accessor ' + accessorIndex);
  const bv = gltf.bufferViews[a.bufferView];
  const base = binOffset + (bv.byteOffset || 0) + (a.byteOffset || 0);
  const stride = bv.byteStride || (a.componentType === 5126 ? 12 : (a.componentType === 5125 ? 4 : 2));
  const out = [];
  for (let k = 0; k < a.count; k++) {
    const o = base + k * stride;
    if (a.type === 'VEC3') {
      if (a.componentType !== 5126) throw new Error('POSITION componentType must be FLOAT');
      out.push([
        buffer.readFloatLE(o) * scale,
        buffer.readFloatLE(o + 4) * scale,
        buffer.readFloatLE(o + 8) * scale,
      ]);
    } else if (a.type === 'SCALAR') {
      if (a.componentType === 5123) out.push(buffer.readUInt16LE(o));
      else if (a.componentType === 5125) out.push(buffer.readUInt32LE(o));
      else if (a.componentType === 5121) out.push(buffer.readUInt8(o));
      else throw new Error('unsupported index componentType ' + a.componentType);
    } else {
      throw new Error('unsupported accessor type ' + a.type);
    }
  }
  return out;
}

/** Parse formal GLB positions + triangle indices. NORMAL is never read. */
export function readFormalTriangles(glbPath = GLB) {
  const b = fs.readFileSync(glbPath);
  if (b.toString('ascii', 0, 4) !== 'glTF') throw new Error('bad GLB magic');
  if (b.readUInt32LE(4) !== 2) throw new Error('bad GLB version');
  const jl = b.readUInt32LE(12);
  const gltf = JSON.parse(b.toString('utf8', 20, 20 + jl));
  const binOffset = 20 + jl + 8;
  const mesh = gltf.meshes.find((m) => m.name === 'housing') || gltf.meshes[0];
  if (!mesh || !mesh.primitives || !mesh.primitives.length) throw new Error('no mesh primitive');
  const prim = mesh.primitives[0];
  if (prim.mode !== undefined && prim.mode !== 4) throw new Error('primitive mode is not triangles');
  const P = readAccessor(b, gltf, prim.attributes.POSITION, 1000, binOffset); // metres -> mm
  const I = prim.indices !== undefined
    ? readAccessor(b, gltf, prim.indices, 1, binOffset)
    : Array.from({ length: P.length }, (_, i) => i);
  if (I.length % 3 !== 0) throw new Error('index count is not a multiple of 3');
  const triangles = [];
  for (let i = 0; i < I.length; i += 3) {
    triangles.push({
      id: i / 3,
      a: P[I[i]], b: P[I[i + 1]], c: P[I[i + 2]],
    });
  }
  return {
    triangles,
    meta: {
      glb_bytes: b.length,
      mesh_name: mesh.name ?? null,
      mesh_count: gltf.meshes.length,
      vertices: P.length,
      triangles: triangles.length,
      uses_indices: prim.indices !== undefined,
      read_normals: false,
    },
  };
}

function triangleIntersectZ(tri, z, eps) {
  const v = [tri.a, tri.b, tri.c];
  if (!v.every((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))) return [];
  const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]];
  const e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
  const cx = e1[1] * e2[2] - e1[2] * e2[1];
  const cy = e1[2] * e2[0] - e1[0] * e2[2];
  const cz = e1[0] * e2[1] - e1[1] * e2[0];
  if (Math.hypot(cx, cy, cz) < 1e-9) return []; // degenerate face

  const pts = [];
  for (let i = 0; i < 3; i++) {
    const p = v[i], q = v[(i + 1) % 3];
    const dp = p[2] - z, dq = q[2] - z;
    if (Math.abs(dp) <= eps) pts.push([p[0], p[1], tri.id]);
    if ((dp < -eps && dq > eps) || (dp > eps && dq < -eps)) {
      const t = dp / (dp - dq);
      pts.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]), tri.id]);
    }
  }
  const uniq = [];
  for (const p of pts) {
    if (!uniq.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-4)) uniq.push(p);
  }
  return uniq;
}

function circumcircle(p1, p2, p3) {
  const ax = p1[0], ay = p1[1], bx = p2[0], by = p2[1], cx = p3[0], cy = p3[1];
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-9) return null;
  const a2 = ax * ax + ay * ay, b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
  const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
  const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
  const radius = Math.hypot(ax - ux, ay - uy);
  if (!Number.isFinite(ux) || !Number.isFinite(uy) || !Number.isFinite(radius) || radius <= 0) return null;
  return { cx: ux, cy: uy, r: radius };
}

function solve3(M, rhs) {
  const a = [
    [M[0][0], M[0][1], M[0][2], rhs[0]],
    [M[1][0], M[1][1], M[1][2], rhs[1]],
    [M[2][0], M[2][1], M[2][2], rhs[2]],
  ];
  for (let col = 0; col < 3; col++) {
    let piv = col;
    for (let row = col + 1; row < 3; row++) if (Math.abs(a[row][col]) > Math.abs(a[piv][col])) piv = row;
    if (Math.abs(a[piv][col]) < 1e-12) return null;
    [a[col], a[piv]] = [a[piv], a[col]];
    const d = a[col][col];
    for (let k = col; k < 4; k++) a[col][k] /= d;
    for (let row = 0; row < 3; row++) {
      if (row === col) continue;
      const f = a[row][col];
      for (let k = col; k < 4; k++) a[row][k] -= f * a[col][k];
    }
  }
  return [a[0][3], a[1][3], a[2][3]];
}

function circleMetrics(points, circle, tol) {
  let inliers = [];
  let sq = 0;
  for (const p of points) {
    const d = Math.hypot(p[0] - circle.cx, p[1] - circle.cy);
    const e = d - circle.r;
    if (Math.abs(e) <= tol && Number.isFinite(d) && d > 1e-9) {
      inliers.push({ p, d, angle: Math.atan2(p[1] - circle.cy, p[0] - circle.cx) });
      sq += e * e;
    }
  }
  const angles = inliers.map((o) => (o.angle + 2 * Math.PI) % (2 * Math.PI)).sort((a, b) => a - b);
  let coverageDeg = 0;
  if (angles.length >= 2) {
    let maxGap = angles[0] + 2 * Math.PI - angles[angles.length - 1];
    for (let i = 1; i < angles.length; i++) maxGap = Math.max(maxGap, angles[i] - angles[i - 1]);
    coverageDeg = (2 * Math.PI - maxGap) * 180 / Math.PI;
  }
  return {
    inliers,
    count: inliers.length,
    coverageDeg,
    rms: inliers.length ? Math.sqrt(sq / inliers.length) : Infinity,
    triangleIds: [...new Set(inliers.map((o) => o.p[2]))].sort((a, b) => a - b),
  };
}

function refineCircle(points, start, tol, iterations) {
  let circle = { cx: start.cx, cy: start.cy, r: start.r };
  for (let it = 0; it < iterations; it++) {
    const m = circleMetrics(points, circle, tol);
    if (m.count < 3) return null;
    let s11 = 0, s12 = 0, s13 = 0, s22 = 0, s23 = 0, s33 = 0;
    let b1 = 0, b2 = 0, b3 = 0;
    for (const o of m.inliers) {
      const x = o.p[0], y = o.p[1], d = o.d || Math.hypot(x - circle.cx, y - circle.cy);
      if (d < 1e-9) return null;
      const j1 = -(x - circle.cx) / d, j2 = -(y - circle.cy) / d, j3 = -1;
      const resid = d - circle.r;
      s11 += j1 * j1; s12 += j1 * j2; s13 += j1 * j3;
      s22 += j2 * j2; s23 += j2 * j3; s33 += j3 * j3;
      b1 -= j1 * resid; b2 -= j2 * resid; b3 -= j3 * resid;
    }
    const lambda = 1e-9;
    const delta = solve3(
      [[s11 + lambda, s12, s13], [s12, s22 + lambda, s23], [s13, s23, s33 + lambda]],
      [b1, b2, b3],
    );
    if (!delta) return null;
    const next = { cx: circle.cx + delta[0], cy: circle.cy + delta[1], r: circle.r + delta[2] };
    if (!Number.isFinite(next.cx) || !Number.isFinite(next.cy) || !Number.isFinite(next.r) || next.r <= 0) return null;
    if (Math.hypot(next.cx - circle.cx, next.cy - circle.cy, next.r - circle.r) < 1e-8) { circle = next; break; }
    circle = next;
  }
  const m = circleMetrics(points, circle, tol);
  if (m.count < 3 || !Number.isFinite(m.rms)) return null;
  return { ...circle, ...m };
}

function median(xs) {
  const s = xs.slice().sort((a, b) => a - b);
  if (!s.length) return null;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function stddev(xs) {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) * (b - m), 0) / xs.length);
}

/** Measure one axial slice. No design target or prior fit result is consumed. */
export function measureSlice(points, options = {}) {
  const o = { ...DEFAULT_OPTIONS, ...options };
  const base = { point_count: points.length, candidate_count: 0, status: 'NOT_TESTED', reasons: [] };
  if (points.length < 3) return { ...base, reasons: ['insufficient_intersection_points'] };
  const maxRadius = Math.max(...points.map((p) => Math.hypot(p[0], p[1]))) * 4 + 10;
  const rand = rng(o.seed);
  const seen = new Map();

  for (let iter = 0; iter < o.ransacIterations; iter++) {
    const i = Math.floor(rand() * points.length);
    let j = Math.floor(rand() * points.length);
    let k = Math.floor(rand() * points.length);
    if (j === i) j = (j + 1) % points.length;
    if (k === i || k === j) k = (k + 1) % points.length;
    const seedCircle = circumcircle(points[i], points[j], points[k]);
    if (!seedCircle || seedCircle.r > maxRadius) continue;
    const m0 = circleMetrics(points, seedCircle, o.inlierTolMm);
    if (m0.count < o.minInliers || m0.coverageDeg < o.minCoverageDeg) continue;
    const refined = refineCircle(points, seedCircle, o.inlierTolMm, o.refineIterations);
    if (!refined || refined.count < o.minInliers || refined.coverageDeg < o.minCoverageDeg) continue;
    if (refined.rms > o.inlierTolMm) continue;
    const key = [Math.round(refined.cx / 0.5), Math.round(refined.cy / 0.5), Math.round(refined.r / 0.5)].join(',');
    const old = seen.get(key);
    if (!old || refined.count > old.count || (refined.count === old.count && refined.rms < old.rms)) seen.set(key, refined);
  }

  const candidates = [...seen.values()].sort((a, b) => b.count - a.count || a.rms - b.rms);
  const valid = candidates.filter((c) => c.count >= o.minInliers && c.coverageDeg >= o.minCoverageDeg);
  if (!valid.length) {
    const best = candidates[0] || null;
    return {
      ...base,
      candidate_count: candidates.length,
      best_candidate: best ? {
        cx_mm: r(best.cx), cy_mm: r(best.cy), radius_mm: r(best.r),
        inliers: best.count, coverage_deg: r(best.coverageDeg, 2), rms_mm: r(best.rms),
      } : null,
      reasons: [best ? 'no_candidate_met_inlier_and_coverage_gate' : 'no_circle_candidate'],
    };
  }
  // Two-contour disambiguation without target dimensions:
  // 1) keep geometrically strong circles (inlier count >= dominance * best);
  // 2) among those, take the largest radius. This prevents a full bore circle
  //    from masking a partially fused outer wall, while still rejecting
  //    large-radius incidental circles supported by only a few edge points.
  const maxInliers = valid[0].count;
  const strong = valid.filter((c) => c.count >= o.candidateDominance * maxInliers);
  const chosen = strong.reduce((a, b) => (b.r > a.r ? b : a), strong[0]);
  const fmt = (c) => ({
    cx_mm: r(c.cx), cy_mm: r(c.cy), radius_mm: r(c.r),
    inliers: c.count, coverage_deg: r(c.coverageDeg, 2), rms_mm: r(c.rms),
  });
  return {
    point_count: points.length,
    candidate_count: candidates.length,
    candidate_summary: candidates.slice(0, 5).map(fmt),
    strong_candidate_summary: [...strong].sort((a, b) => b.r - a.r).slice(0, 5).map(fmt),
    selection: {
      max_inliers: maxInliers,
      dominance_fraction: o.candidateDominance,
      strong_candidate_count: strong.length,
      rule: 'strong inlier support (count >= dominance*max), then largest radius',
    },
    status: 'PASS',
    reasons: [],
    cx_mm: r(chosen.cx), cy_mm: r(chosen.cy), radius_mm: r(chosen.r),
    inliers: chosen.count, coverage_deg: r(chosen.coverageDeg, 2), rms_mm: r(chosen.rms),
    triangle_ids: chosen.triangleIds,
  };
}

/** Full measurement over fixed interior slices of the supplied triangles. */
export function measureSections(triangles, options = {}) {
  const o = { ...DEFAULT_OPTIONS, ...options };
  const spec = o.spec ?? SPEC;
  const tol = o.tol ?? TOL;
  const finite = triangles.filter((t) => [t.a, t.b, t.c].every((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite)));
  if (!finite.length) {
    return { status: 'NOT_TESTED', reasons: ['no_finite_triangles'], slices: [], accepted_slices: [], measurements: null };
  }
  const zs = finite.flatMap((t) => [t.a[2], t.b[2], t.c[2]]);
  const zMin = Math.min(...zs), zMax = Math.max(...zs);
  if (!(zMax - zMin > 1)) {
    return { status: 'NOT_TESTED', reasons: ['axial_extent_too_small'], slices: [], accepted_slices: [], measurements: null };
  }

  const slices = [];
  for (let i = 1; i <= o.sliceCount; i++) {
    const z = zMin + (zMax - zMin) * i / (o.sliceCount + 1);
    const pts = [];
    for (const t of finite) pts.push(...triangleIntersectZ(t, z, o.planeEps));
    const m = measureSlice(pts, { ...o, seed: o.seed + i });
    slices.push({ index: i, z_mm: r(z, 6), status: m.status, reasons: m.reasons, ...m });
  }
  const accepted = slices.filter((s) => s.status === 'PASS');
  const result = {
    status: 'NOT_TESTED',
    reasons: [],
    axial_bbox_mm: { z_min: r(zMin, 6), z_max: r(zMax, 6) },
    spec_targets: { ...spec },
    tolerances: { ...tol },
    slice_rule: {
      count: o.sliceCount,
      positions: 'i/(count+1) for i=1..count, equally spaced interior planes; fixed before measurement',
      triangles_used_for_intersection: finite.length,
      invalid_triangles_ignored: triangles.length - finite.length,
    },
    gate: {
      inlier_tol_mm: o.inlierTolMm, min_inliers: o.minInliers,
      min_coverage_deg: o.minCoverageDeg, ransac_iterations: o.ransacIterations,
      seed_base: o.seed, min_accepted_slices: o.minAcceptedSlices,
      candidate_dominance_fraction: o.candidateDominance,
      circle_selection_rule: 'among candidates with count >= dominance*maxInliers, choose largest radius; then median across slices',
    },
    slices,
    accepted_slices: accepted.map((s) => s.index),
    rejected_slices: slices.filter((s) => s.status !== 'PASS').map((s) => ({ index: s.index, z_mm: s.z_mm, reasons: s.reasons })),
    candidate_summary_by_slice: slices.map((s) => ({
      index: s.index,
      z_mm: s.z_mm,
      candidates: s.candidate_count,
      best: s.candidate_summary?.[0] ?? s.best_candidate ?? null,
      strong: s.strong_candidate_summary ?? null,
      selection: s.selection ?? null,
      chosen: s.status === 'PASS' ? {
        cx_mm: s.cx_mm, cy_mm: s.cy_mm, radius_mm: s.radius_mm,
        inliers: s.inliers, coverage_deg: s.coverage_deg, rms_mm: s.rms_mm,
      } : null,
    })),
    measurements: null,
  };
  if (accepted.length < o.minAcceptedSlices) {
    result.reasons.push('insufficient_accepted_slices');
    return result;
  }

  const radii = accepted.map((s) => s.radius_mm);
  const cys = accepted.map((s) => s.cy_mm);
  const cxs = accepted.map((s) => s.cx_mm);
  const rms = accepted.map((s) => s.rms_mm);
  const agg = {
    cx: median(cxs), cy: median(cys), r: median(radii),
  };
  if (![agg.cx, agg.cy, agg.r].every(Number.isFinite)) {
    result.reasons.push('non_finite_aggregate_circle');
    return result;
  }
  // Extend support from the sliced intersections to every triangle whose three
  // vertices lie on the aggregate circle and which spans a non-zero Z interval.
  // This captures end bands that no interior slice happened to cross.
  const sliceIds = new Set();
  for (const s of accepted) for (const id of s.triangle_ids || []) sliceIds.add(id);
  const support = finite.filter((t) => {
    const zs3 = [t.a[2], t.b[2], t.c[2]];
    if (Math.max(...zs3) - Math.min(...zs3) <= o.planeEps) return false;
    return [t.a, t.b, t.c].every((p) =>
      Math.abs(Math.hypot(p[0] - agg.cx, p[1] - agg.cy) - agg.r) <= o.inlierTolMm);
  });
  if (!support.length) {
    result.reasons.push('no_supporting_triangles');
    return result;
  }
  const supportZ = support.flatMap((t) => [t.a[2], t.b[2], t.c[2]]);
  const supportMin = Math.min(...supportZ), supportMax = Math.max(...supportZ);
  const measurements = {
    G5: r(2 * agg.r),
    G6: r(agg.cy),
    G8: r(supportMax - supportMin),
    aggregate: 'median of per-slice accepted circles; G8 = Z extent of all triangles with vertices on the aggregate circle (slice support ' + sliceIds.size + ' triangles)',
    radius_median_mm: r(median(radii)),
    radius_min_mm: r(Math.min(...radii)),
    radius_max_mm: r(Math.max(...radii)),
    radius_std_mm: r(stddev(radii)),
    centre_y_min_mm: r(Math.min(...cys)),
    centre_y_max_mm: r(Math.max(...cys)),
    centre_y_std_mm: r(stddev(cys)),
    centre_x_median_mm: r(median(cxs)),
    fit_rms_median_mm: r(median(rms)),
    fit_rms_max_mm: r(Math.max(...rms)),
    supporting_triangles: support.length,
    slice_supporting_triangles: sliceIds.size,
    aggregate_circle: { cx_mm: r(agg.cx), cy_mm: r(agg.cy), radius_mm: r(agg.r) },
    support_z_min_mm: r(supportMin, 6),
    support_z_max_mm: r(supportMax, 6),
    accepted_slice_count: accepted.length,
  };
  result.measurements = measurements;

  const checks = [];
  for (const id of ['G5', 'G6', 'G8']) {
    const observed = measurements[id];
    const error = observed == null ? null : +(observed - spec[id]).toFixed(4);
    const status = observed == null ? 'NOT_TESTED' : (Math.abs(error) <= tol[id] ? 'OBSERVED' : 'FAIL');
    checks.push({ id, observed, expected: spec[id], tolerance: tol[id], error, status });
  }
  result.checks = checks;
  const anyFail = checks.some((c) => c.status === 'FAIL');
  const anyUntested = checks.some((c) => c.status === 'NOT_TESTED');
  result.status = anyFail ? 'FAIL' : (anyUntested ? 'NOT_TESTED' : 'PASS');
  result.counts = { OBSERVED: checks.filter((c) => c.status === 'OBSERVED').length, FAIL: checks.filter((c) => c.status === 'FAIL').length, NOT_TESTED: checks.filter((c) => c.status === 'NOT_TESTED').length };
  return result;
}

function compareWithFix05(measureResult) {
  try {
    const f = JSON.parse(fs.readFileSync(FIX05, 'utf8'));
    const byId = new Map((f.checks || []).map((c) => [c.id, c]));
    return ['G5', 'G6', 'G8'].map((id) => {
      const independent = measureResult.measurements?.[id] ?? null;
      const prior = byId.get(id)?.observed ?? null;
      return {
        id,
        independent_mm: independent,
        fix05_mm: prior,
        delta_mm: independent == null || prior == null ? null : +(independent - prior).toFixed(4),
      };
    });
  } catch (e) {
    return { status: 'NOT_TESTED', reason: 'FIX05 evidence missing/unreadable: ' + e.message };
  }
}

function failureResult(stage, err) {
  // Input-level failure (missing/unreadable GLB, bad magic/version, malformed
  // JSON, non-triangle primitive, ...) must never be reported as success.
  // Preserve the true status as NOT_TESTED; do not rename it to FAIL or PASS.
  return {
    status: 'NOT_TESTED',
    reasons: ['input_stage_failure:' + stage],
    input_error: String(err && err.message ? err.message : err),
    slices: [],
    accepted_slices: [],
    rejected_slices: [],
    measurements: null,
    checks: [],
    counts: { OBSERVED: 0, FAIL: 0, NOT_TESTED: 0 },
  };
}

function main() {
  let parsed = null;
  let measured = null;
  let inputStage = 'read_formal_triangles';
  try {
    parsed = readFormalTriangles();
    inputStage = 'measure_sections';
    measured = measureSections(parsed.triangles);
  } catch (e) {
    measured = failureResult(inputStage, e);
  }

  // FIX-07: fail-closed production gate. Only a complete, consistent,
  // three-OBSERVED PASS may return exit 0. NOT_TESTED stays NOT_TESTED.
  const gate = evaluateIndependentMeasureGate(measured);
  const result = {
    task: 'TASK-SCULTA-03-GEOMETRY-02-STAGE-B-01-FIX-07',
    tool: 'independent_section_measure.mjs',
    revision: 'FIX-07 (production fail-closed gate; measurement algorithm unchanged from FIX-06)',
    role: 'independent section-contour cross-check; NOT a frozen validator and NOT a replacement for geometry_check.json',
    sources: {
      glb: 'evidence/raw/sculta/bearing_housing.glb',
      data_used: 'POSITION + triangle indices only; no NORMAL, no aux_cylinder_fit, no FIX-05 fit result as input',
      common_source_caveat: 'Both this method and FIX-05 read the same formal GLB. This is cross-validation between algorithms, not an independent model or instrument.',
    },
    glb_meta: parsed ? parsed.meta : null,
    spec_targets: SPEC,
    tolerances: TOL,
    ...measured,
    comparison_with_fix05: compareWithFix05(measured),
    production_gate_pass: gate.production_gate_pass,
    production_gate_reasons: gate.production_gate_reasons,
    exit_status: gate.exit_status,
    exit_code: gate.exit_code,
    note: 'FIX-07: targets applied only after measurement; no slice/seed/inlier/candidate selected from target dimensions. Exit 0 requires the production gate to pass (all three checks OBSERVED, finite and in tolerance).',
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
  console.log(JSON.stringify({
    status: result.status,
    counts: result.counts ?? null,
    measurements: result.measurements,
    accepted_slices: result.accepted_slices?.length ?? 0,
    rejected_slices: result.rejected_slices?.length ?? 0,
    comparison_with_fix05: result.comparison_with_fix05,
    production_gate_pass: result.production_gate_pass,
    production_gate_reasons: result.production_gate_reasons,
    exit_status: result.exit_status,
    exit_code: result.exit_code,
  }, null, 2));
  process.exit(gate.exit_code);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
