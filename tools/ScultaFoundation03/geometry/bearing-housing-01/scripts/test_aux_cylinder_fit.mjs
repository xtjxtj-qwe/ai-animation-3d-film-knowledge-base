#!/usr/bin/env node
// FIX-01 auxiliary algorithm reliability tests.
// Proves fitBodyCylinder derives geometry from points, not from any target:
//   T1 normal cylinder        -> correct cx/cy/R/width
//   T2 centre shifted         -> detects shifted cy (not locked to 48)
//   T3 radius changed         -> detects changed R (not locked to 35)
//   T4 axial width changed    -> detects changed Z span (not locked to 50)
//   T5 non-cylinder noise     -> ignores ribs/pedestal-like points
//   T6 degenerate/no cylinder -> returns null (caller must say NOT_TESTED)
// Synthetic geometry only; formal GLB is never modified.

import { fitBodyCylinder } from './aux_cylinder_fit.mjs';

let pass = 0, fail = 0;
function check(id, cond, detail) {
  if (cond) { pass++; console.log('PASS ' + id + ' ' + (detail || '')); }
  else { fail++; console.log('FAIL ' + id + ' ' + (detail || '')); }
}
function near(a, b, tol) { return a != null && Math.abs(a - b) <= tol; }

// Generate an exterior cylinder wall: axis = glTF Z, centre (cx,cy), radius R,
// axial span [zMin,zMax], with correct outward radial normals.
function cylinder(cx, cy, R, zMin, zMax, segs = 48, rings = 6) {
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
// Pedestal-like planar patch + rib-like slab: normal in XY but radius scattered.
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

// T1 normal
{
  const f = fitBodyCylinder(cylinder(0, 48, 35, -25, 25));
  check('T1.cx', near(f?.cx, 0, 0.5), 'cx=' + f?.cx);
  check('T1.cy', near(f?.cy, 48, 0.5), 'cy=' + f?.cy);
  check('T1.radius', near(f?.radius, 35, 0.5), 'R=' + f?.radius);
  check('T1.width', near(f?.width, 50, 0.5), 'w=' + f?.width);
}
// T2 centre height shifted -> must report 53, NOT 48
{
  const f = fitBodyCylinder(cylinder(0, 53, 35, -25, 25));
  check('T2.cy-shift-detected', near(f?.cy, 53, 0.5) && !near(f?.cy, 48, 0.5), 'cy=' + f?.cy);
}
// T3 radius changed -> must report 40, NOT 35
{
  const f = fitBodyCylinder(cylinder(0, 48, 40, -25, 25));
  check('T3.radius-change-detected', near(f?.radius, 40, 0.5) && !near(f?.radius, 35, 0.5), 'R=' + f?.radius);
}
// T4 width changed -> must report 62, NOT 50
{
  const f = fitBodyCylinder(cylinder(0, 48, 35, -31, 31));
  check('T4.width-change-detected', near(f?.width, 62, 0.5) && !near(f?.width, 50, 0.5), 'w=' + f?.width);
}
// T5 non-cylinder interference -> still fit true wall
{
  const pts = cylinder(0, 48, 35, -25, 25).concat(noise(0, 48));
  const f = fitBodyCylinder(pts);
  check('T5.cy', near(f?.cy, 48, 0.5), 'cy=' + f?.cy);
  check('T5.radius', near(f?.radius, 35, 0.5), 'R=' + f?.radius);
  check('T5.width', near(f?.width, 50, 0.5), 'w=' + f?.width);
}
// T6 degenerate -> null (NOT_TESTED), never forced OBSERVED
{
  const f = fitBodyCylinder(noise(0, 48));
  check('T6.degenerate-null', f === null, 'f=' + JSON.stringify(f));
}

console.log('RESULT pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
