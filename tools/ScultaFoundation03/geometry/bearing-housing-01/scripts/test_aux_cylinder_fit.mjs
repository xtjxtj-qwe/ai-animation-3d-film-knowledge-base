#!/usr/bin/env node
// FIX-02 auxiliary algorithm tests. Proves fitBodyCylinder derives geometry
// from points with SUB-MILLIMETRE centre precision, not from any target value.
// Synthetic geometry only; formal GLB is never modified.

import { fitBodyCylinder } from './aux_cylinder_fit.mjs';

let pass = 0, fail = 0;
function check(id, cond, detail) {
  if (cond) { pass++; console.log('PASS ' + id + ' ' + (detail || '')); }
  else { fail++; console.log('FAIL ' + id + ' ' + (detail || '')); }
}
function near(a, b, tol) { return a != null && Math.abs(a - b) <= tol; }

function cylinder(cx, cy, R, zMin, zMax, segs = 64, rings = 8) {
  const pts = [];
  for (let r = 0; r < rings; r++) {
    const z = zMin + (zMax - zMin) * r / (rings - 1);
    for (let s = 0; s < segs; s++) {
      const a = 2 * Math.PI * s / segs;
      const nx = Math.cos(a), ny = Math.sin(a);
      pts.push({ x: cx + R * nx, y: cy + R * ny, z, nx, ny, nz: 0 });
    }
  }
  return pts;
}
// planar pedestal + rib-like slab: normals in XY but do not form the target cylinder
function noise(cx, cy) {
  const pts = [];
  for (let i = 0; i < 120; i++) {
    const x = -60 + 120 * (i % 20) / 19, y = (i % 3) * 4;
    pts.push({ x, y, z: -25 + (i % 7) * 8, nx: 0, ny: -1, nz: 0 });
  }
  for (let i = 0; i < 60; i++) {
    const y = cy + 10 + (i % 10), x = (i % 2 ? 1 : -1) * (20 + (i % 8));
    pts.push({ x, y, z: -20 + (i % 6) * 8, nx: (i % 2 ? 1 : -1), ny: 0, nz: 0 });
  }
  return pts;
}
// deterministic pseudo-random in [-1,1]
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return (s / 4294967296) * 2 - 1; }; }

// === FIX-01 regression tests (kept) ===
{
  const f = fitBodyCylinder(cylinder(0, 48, 35, -25, 25));
  check('T1.cx', near(f?.cx, 0, 0.02), 'cx=' + f?.cx);
  check('T1.cy', near(f?.cy, 48, 0.02), 'cy=' + f?.cy);
  check('T1.radius', near(f?.radius, 35, 0.5), 'R=' + f?.radius);
  check('T1.width', near(f?.width, 50, 0.5), 'w=' + f?.width);
}
{
  const f = fitBodyCylinder(cylinder(0, 53, 35, -25, 25));
  check('T2.cy-shift', near(f?.cy, 53, 0.02) && !near(f?.cy, 48, 0.5), 'cy=' + f?.cy);
}
{
  const f = fitBodyCylinder(cylinder(0, 48, 40, -25, 25));
  check('T3.radius-change', near(f?.radius, 40, 0.5) && !near(f?.radius, 35, 0.5), 'R=' + f?.radius);
}
{
  const f = fitBodyCylinder(cylinder(0, 48, 35, -31, 31));
  check('T4.width-change', near(f?.width, 62, 0.5) && !near(f?.width, 50, 0.5), 'w=' + f?.width);
}
{
  const f = fitBodyCylinder(cylinder(0, 48, 35, -25, 25).concat(noise(0, 48)));
  check('T5.cy', near(f?.cy, 48, 0.02), 'cy=' + f?.cy);
  check('T5.radius', near(f?.radius, 35, 0.5), 'R=' + f?.radius);
}
{
  const f = fitBodyCylinder(noise(0, 48));
  check('T6.degenerate-null', f === null, 'f=' + (f ? 'not-null' : 'null'));
}

// === FIX-02 5.1 sub-millimetre centre offsets: must NOT quantise to integer ===
for (const cy of [48.00, 48.10, 48.20, 48.35, 48.60, 47.80]) {
  const f = fitBodyCylinder(cylinder(0, cy, 35, -25, 25));
  check('S.cy=' + cy.toFixed(2), near(f?.cy, cy, 0.10), 'refined=' + f?.cy + ' err=' + (f ? (f.cy - cy).toFixed(4) : '-'));
}

// === FIX-02 5.2 X and Y dual-direction offsets ===
for (const [x, y] of [[0.25, 48], [-0.35, 48], [0, 48.25]]) {
  const f = fitBodyCylinder(cylinder(x, y, 35, -25, 25));
  check('XY(' + x + ',' + y + ')', near(f?.cx, x, 0.10) && near(f?.cy, y, 0.10),
    'refined=(' + f?.cx + ',' + f?.cy + ')');
}

// === FIX-02 5.3 normal-direction noise (real mesh normals are not ideal) ===
{
  const rnd = rng(1234);
  const pts = cylinder(0, 48.15, 35, -25, 25).map((p) => {
    // perturb normal by up to ~0.5 deg, keep unit length
    const ang = Math.atan2(p.ny, p.nx) + rnd() * 0.009;
    return { ...p, nx: Math.cos(ang), ny: Math.sin(ang) };
  });
  const f = fitBodyCylinder(pts);
  check('N.noise-cy', near(f?.cy, 48.15, 0.10), 'cy=' + f?.cy);
  check('N.noise-radius', near(f?.radius, 35, 0.5), 'R=' + f?.radius);
}

// === FIX-02 5.4 outliers: non-cylinder / rib-like surfaces + wrong normals ===
{
  const rnd = rng(99);
  const pts = cylinder(0, 48, 35, -25, 25).concat(noise(0, 48));
  // add a few wrong normals on true-wall-like positions
  for (let k = 0; k < 8; k++) {
    const a = 2 * Math.PI * k / 8;
    pts.push({ x: 35 * Math.cos(a), y: 48 + 35 * Math.sin(a), z: 0, nx: -Math.cos(a), ny: -Math.sin(a), nz: 0 });
  }
  const f = fitBodyCylinder(pts);
  check('O.cy', near(f?.cy, 48, 0.10), 'cy=' + f?.cy);
  check('O.radius', near(f?.radius, 35, 0.5), 'R=' + f?.radius);
}
// unstable: conflicting wall fragments of equal strength -> NOT_TESTED, not forced OBSERVED
{
  const pts = cylinder(0, 30, 35, -25, 25, 48, 6).concat(cylinder(0, 70, 35, -25, 25, 48, 6));
  const f = fitBodyCylinder(pts);
  check('O.conflict-null-or-unstable', f === null || (f?.centre?.uncertainty_mm ?? 9) > 0.10,
    'f=' + (f ? 'cy=' + f.cy + ' u=' + f.centre?.uncertainty_mm : 'null'));
}

// === FIX-02 5.5 degenerate cases: never force OBSERVED ===
// too few radial normals
check('D.too-few', fitBodyCylinder(cylinder(0, 48, 35, 0, 1, 3, 1)) === null, 'low-count');
// all normals near-parallel (no stable intersection)
{
  const pts = [];
  for (let i = 0; i < 40; i++) pts.push({ x: i, y: 0, z: 0, nx: 0, ny: 1, nz: 0 });
  check('D.parallel', fitBodyCylinder(pts) === null, 'parallel-normals');
}
// no radial normals at all (axial-only normals)
{
  const pts = [];
  for (let i = 0; i < 40; i++) pts.push({ x: i, y: i % 5, z: 0, nx: 0, ny: 0, nz: 1 });
  check('D.no-radial', fitBodyCylinder(pts) === null, 'axial-only');
}
// coincident/near-coincident normals (degenerate intersection)
{
  const pts = [];
  for (let i = 0; i < 30; i++) pts.push({ x: 1 + i * 0.001, y: 2 + i * 0.001, z: 0, nx: 0.707, ny: 0.707, nz: 0 });
  check('D.coincident', fitBodyCylinder(pts) === null, 'coincident');
}

console.log('RESULT pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
