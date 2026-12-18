#!/usr/bin/env node
// FIX-06 synthetic tests for the independent section-contour measurement.
// All inputs are generated in memory; the formal GLB is never read here.
// Known true centres/radii/widths are deliberately different from 70/48/50.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { measureSections } from './independent_section_measure.mjs';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_JSON = path.join(TASK, 'evidence/independent_geometry_tests.json');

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

function cylinderTriangles({ cx, cy, r, zMin, zMax, segs = 48, rings = 7, phase = 0,
  angularBias = false, axialBias = false, jitter = 0, seed = 1, arcSegments = null,
  idOffset = 0 }) {
  const rand = rng(seed);
  const levels = Array.from({ length: rings }, (_, i) => {
    const t = i / (rings - 1);
    const tt = axialBias ? t ** 1.65 : t;
    return zMin + (zMax - zMin) * tt;
  });
  const count = arcSegments ?? segs;
  const angles = Array.from({ length: count }, (_, k) => {
    const t = k / segs;
    const tt = angularBias ? t + 0.045 * Math.sin(2 * Math.PI * t) : t;
    return phase + 2 * Math.PI * tt;
  });
  const grid = levels.map((z) => angles.map((a) => {
    const jx = jitter ? (rand() * 2 - 1) * jitter : 0;
    const jy = jitter ? (rand() * 2 - 1) * jitter : 0;
    const jz = jitter ? (rand() * 2 - 1) * jitter : 0;
    return [cx + r * Math.cos(a) + jx, cy + r * Math.sin(a) + jy, z + jz];
  }));
  const triangles = [];
  let id = idOffset;
  for (let i = 0; i < levels.length - 1; i++) {
    const limit = arcSegments ? count - 1 : count;
    for (let k = 0; k < limit; k++) {
      const k1 = (k + 1) % count;
      const a = grid[i][k], b = grid[i][k1], c = grid[i + 1][k1], d = grid[i + 1][k];
      triangles.push({ id: id++, a, b, c });
      triangles.push({ id: id++, a, b: c, c: d });
    }
  }
  return triangles;
}

function boxTriangles(x0, x1, y0, y1, z0, z1, idOffset = 10000) {
  const v = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ];
  const quads = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
  const out = [];
  let id = idOffset;
  for (const q of quads) {
    const [a, b, c, d] = q.map((i) => v[i]);
    out.push({ id: id++, a, b, c });
    out.push({ id: id++, a, b: c, c: d });
  }
  return out;
}

const COMMON = { sliceCount: 11, ransacIterations: 1200, minAcceptedSlices: 2 };
const cases = [
  {
    id: 'S01.standard_cylinder',
    desc: 'standard polygonal cylinder with known truth',
    truth: { cx: 3.7, cy: 21.6, r: 17.3, zMin: -15.7, zMax: 15.7 },
    triangles: () => cylinderTriangles({ cx: 3.7, cy: 21.6, r: 17.3, zMin: -15.7, zMax: 15.7, segs: 40, rings: 7 }),
    expectedStatus: 'PASS',
  },
  {
    id: 'S02.non_integer_centre',
    desc: 'non-integer centre and radius',
    truth: { cx: -4.31, cy: 22.73, r: 13.9, zMin: -11.3, zMax: 11.3 },
    triangles: () => cylinderTriangles({ cx: -4.31, cy: 22.73, r: 13.9, zMin: -11.3, zMax: 11.3, segs: 44, rings: 6, phase: 0.04 }),
    expectedStatus: 'PASS',
  },
  {
    id: 'S03.axial_subdivision',
    desc: 'sparse axial subdivision (3 rings)',
    truth: { cx: 6.2, cy: 19.4, r: 12.6, zMin: -9.1, zMax: 9.1 },
    triangles: () => cylinderTriangles({ cx: 6.2, cy: 19.4, r: 12.6, zMin: -9.1, zMax: 9.1, segs: 48, rings: 3 }),
    expectedStatus: 'PASS',
  },
  {
    id: 'S04.rotation_phase',
    desc: 'rotated angular phase',
    truth: { cx: -7.8, cy: 26.2, r: 15.4, zMin: -13.2, zMax: 13.2 },
    triangles: () => cylinderTriangles({ cx: -7.8, cy: 26.2, r: 15.4, zMin: -13.2, zMax: 13.2, segs: 52, rings: 8, phase: 0.173 }),
    expectedStatus: 'PASS',
  },
  {
    id: 'S05.nonuniform_sampling',
    desc: 'non-uniform angular and axial sampling',
    truth: { cx: 2.15, cy: 18.85, r: 19.7, zMin: -17.4, zMax: 17.4 },
    triangles: () => cylinderTriangles({ cx: 2.15, cy: 18.85, r: 19.7, zMin: -17.4, zMax: 17.4, segs: 56, rings: 9, angularBias: true, axialBias: true, phase: 0.21 }),
    expectedStatus: 'PASS',
  },
  {
    id: 'S06.position_jitter',
    desc: 'position perturbation on every vertex',
    truth: { cx: -3.25, cy: 24.15, r: 16.8, zMin: -12.6, zMax: 12.6 },
    triangles: () => cylinderTriangles({ cx: -3.25, cy: 24.15, r: 16.8, zMin: -12.6, zMax: 12.6, segs: 48, rings: 7, jitter: 0.12, seed: 606 }),
    expectedStatus: 'PASS',
    errorTolerance: 0.5,
  },
  {
    id: 'S07.incomplete_section',
    desc: 'only a short arc is present; coverage gate must reject',
    truth: { cx: 1.9, cy: 20.3, r: 14.5, zMin: -10.5, zMax: 10.5 },
    triangles: () => cylinderTriangles({ cx: 1.9, cy: 20.3, r: 14.5, zMin: -10.5, zMax: 10.5, segs: 48, rings: 6, arcSegments: 8 }),
    expectedStatus: 'NOT_TESTED',
  },
  {
    id: 'S08.extra_connection_geometry',
    desc: 'extra rectangular connection geometry intersects slices',
    truth: { cx: 4.7, cy: 21.6, r: 17.3, zMin: -14.8, zMax: 14.8 },
    triangles: () => [
      ...cylinderTriangles({ cx: 4.7, cy: 21.6, r: 17.3, zMin: -14.8, zMax: 14.8, segs: 48, rings: 7 }),
      ...boxTriangles(-12, 21, 0, 7.5, -14.8, 14.8, 10000),
    ],
    expectedStatus: 'PASS',
  },
  {
    id: 'S09.noncircular_interference',
    desc: 'additional smaller circular contour must not replace the outer circle',
    truth: { cx: -2.4, cy: 23.7, r: 18.9, zMin: -16.1, zMax: 16.1 },
    triangles: () => [
      ...cylinderTriangles({ cx: -2.4, cy: 23.7, r: 18.9, zMin: -16.1, zMax: 16.1, segs: 52, rings: 8 }),
      ...cylinderTriangles({ cx: 5.6, cy: 23.7, r: 6.1, zMin: -16.1, zMax: 16.1, segs: 32, rings: 5, idOffset: 9000 }),
    ],
    expectedStatus: 'PASS',
  },
  {
    id: 'S10.invalid_degenerate_faces',
    desc: 'all faces degenerate or non-finite; must return explicit failure',
    truth: null,
    triangles: () => [
      { id: 0, a: [0, 0, -5], b: [1, 0, -5], c: [2, 0, -5] },
      { id: 1, a: [0, 0, 5], b: [1, 0, 5], c: [2, 0, 5] },
      { id: 2, a: [0, 0, -5], b: [NaN, 1, 0], c: [2, 0, 5] },
    ],
    expectedStatus: 'NOT_TESTED',
  },
];

const results = [];
for (const c of cases) {
  const caseOptions = { ...COMMON };
  if (c.truth) {
    caseOptions.spec = { G5: 2 * c.truth.r, G6: c.truth.cy, G8: c.truth.zMax - c.truth.zMin };
    caseOptions.tol = { G5: c.errorTolerance ?? 0.35, G6: c.errorTolerance ?? 0.35, G8: c.errorTolerance ?? 0.35 };
  }
  const measured = measureSections(c.triangles(), caseOptions);
  const m = measured.measurements;
  const tol = c.errorTolerance ?? 0.35;
  let errors = null;
  let numericOk = true;
  if (c.truth && m) {
    errors = {
      diameter_mm: +(m.G5 - 2 * c.truth.r).toFixed(4),
      centre_y_mm: +(m.G6 - c.truth.cy).toFixed(4),
      width_mm: +(m.G8 - (c.truth.zMax - c.truth.zMin)).toFixed(4),
    };
    numericOk = Object.values(errors).every((e) => Number.isFinite(e) && Math.abs(e) <= tol);
  } else if (c.expectedStatus === 'PASS') {
    numericOk = false;
  }
  const measurementRequirement = c.expectedStatus === 'PASS' ? !!m : true;
  const ok = measured.status === c.expectedStatus && numericOk && measurementRequirement;
  results.push({
    id: c.id,
    description: c.desc,
    truth: c.truth,
    expected_status: c.expectedStatus,
    actual_status: measured.status,
    measurements: m,
    errors_mm: errors,
    accepted_slices: measured.accepted_slices?.length ?? 0,
    rejected_slices: measured.rejected_slices?.length ?? 0,
    candidate_summary_by_slice: measured.candidate_summary_by_slice ?? [],
    reasons: measured.reasons ?? [],
    status: ok ? 'PASS' : 'FAIL',
  });
}

const pass = results.filter((x) => x.status === 'PASS').length;
const fail = results.length - pass;
const output = {
  task: 'TASK-SCULTA-03-GEOMETRY-02-STAGE-B-01-FIX-06',
  purpose: 'synthetic known-truth tests for independent_section_measure.mjs',
  source: 'scripts/independent_section_measure.mjs',
  source_note: 'All triangles generated in memory; formal GLB and FIX-05 results are not read.',
  options: COMMON,
  summary: { total: results.length, pass, fail },
  results,
};
fs.writeFileSync(OUT_JSON, JSON.stringify(output, null, 2));
console.log('FIX-06 INDEPENDENT SECTION SYNTHETIC TESTS');
for (const x of results) {
  console.log(x.id + ' | result=' + x.status + ' | expected=' + x.expected_status +
    ' actual=' + x.actual_status +
    ' | G5/G6/G8=' + (x.measurements ? [x.measurements.G5, x.measurements.G6, x.measurements.G8].join('/') : '-') +
    ' | err=' + (x.errors_mm ? JSON.stringify(x.errors_mm) : '-') +
    ' | ' + x.description);
}
console.log('RESULT pass=' + pass + ' fail=' + fail + ' total=' + results.length);
process.exit(fail ? 1 : 0);
