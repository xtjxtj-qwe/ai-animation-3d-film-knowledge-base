#!/usr/bin/env node
// STAGE-B-01 FIX-01 auxiliary measurement. Not a Stage A frozen validator.
// Fills G5/G6/G8 (body OD / centre height / width) which the frozen
// check_geometry.mjs marks NOT_TESTED (its heuristic needs an exposed
// downward outer-wall normal, impossible after fusion into the pedestal).
//
// FIX-01 correction: G5/G6/G8 are now measured ONLY from the formal GLB
// (evidence/raw/sculta/bearing_housing.glb) via a target-independent cylinder
// fit in aux_cylinder_fit.mjs. The two old defects are fixed:
//   - old G5a/G8a selected vertices by the EXPECTED centre (0,48) & radius 35
//     -> circular reasoning; removed as a measurement, kept in legacy section.
//   - old G6b used stdout.parts.body bbox (an INTERMEDIATE part), not the
//     final GLB -> kept in legacy/reference section only, never as GLB result.
// No frozen file is modified. Output: evidence/aux_body_measure.json.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fitBodyCylinder } from './aux_cylinder_fit.mjs';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GLB = path.join(TASK, 'evidence/raw/sculta/bearing_housing.glb');
const OUT = path.join(TASK, 'evidence/aux_body_measure.json');

// Frozen targets are used ONLY to compute deviation/status AFTER measurement;
// they never enter the fit (see aux_cylinder_fit.mjs).
const SPEC = { body_od: 70, body_center_y: 48, body_width: 50 };
const TOL = { body_od: 0.5, body_center_y: 0.5, body_width: 0.5 };

const checks = [];
const add = (id, name, observed, expected, tol, method, extra = {}) => {
  const status = observed == null ? 'NOT_TESTED'
    : (Math.abs(observed - expected) <= tol ? 'OBSERVED' : 'FAIL');
  const error = observed == null ? null : +(observed - expected).toFixed(3);
  checks.push({
    id, name, observed: observed == null ? null : +observed.toFixed(3),
    expected, tolerance: tol, error, status, method, ...extra,
  });
};

// ---- Read formal GLB, build point cloud, fit exterior cylinder wall ----
const buf = fs.readFileSync(GLB);
const jl = buf.readUInt32LE(12);
const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jl));
const bin = 20 + jl + 8;
const prim = gltf.meshes[0].primitives[0];
function vec3(index, scale) {
  const a = gltf.accessors[index];
  const bv = gltf.bufferViews[a.bufferView];
  const off = bin + (bv.byteOffset || 0) + (a.byteOffset || 0);
  const stride = bv.byteStride || (a.componentType === 5126 ? 12 : 0);
  const out = [];
  for (let k = 0; k < a.count; k++) {
    const o = off + k * stride;
    out.push([buf.readFloatLE(o) * scale, buf.readFloatLE(o + 4) * scale, buf.readFloatLE(o + 8) * scale]);
  }
  return out;
}
const P = vec3(prim.attributes.POSITION, 1000);            // metres -> mm
const Nv = vec3(prim.attributes.NORMAL, 1);                 // unit normal
const cloud = P.map((p, i) => ({ x: p[0], y: p[1], z: p[2], nx: Nv[i][0], ny: Nv[i][1], nz: Nv[i][2] }));
const fit = fitBodyCylinder(cloud);

const fitEvidence = fit ? {
  cx_mm: fit.cx, cy_mm: fit.cy, fitted_radius_mm: fit.radius,
  axial_z_min_mm: fit.zMin, axial_z_max_mm: fit.zMax,
  wall_point_count: fit.wallPoints, radius_rms_mm: fit.rms,
  radius_min_mm: fit.rMin, radius_max_mm: fit.rMax,
  centre_vote: fit.vote, radial_candidates: fit.candidates,
  radius_peak_mm: fit.rPeak, perp_tolerance_mm: fit.perpTol,
  method: fit.method,
} : null;

// G5 = 2 * fitted radius; G6 = fitted centre Y; G8 = fitted axial span.
add('G5', 'body outer diameter (formal GLB, target-independent fit)',
  fit ? +(fit.radius * 2).toFixed(3) : null, SPEC.body_od, TOL.body_od,
  '2 x mean radius of GLB exterior-wall points selected by normal-through-centre criterion',
  { fitted_radius_mm: fit?.radius ?? null, wall_point_count: fit?.wallPoints ?? null, radius_rms_mm: fit?.rms ?? null });
add('G6', 'body centre height (formal GLB, target-independent fit)',
  fit ? fit.cy : null, SPEC.body_center_y, TOL.body_center_y,
  'Y of dominant radial-normal intersection (cylinder axis) in formal GLB',
  { axis_x_mm: fit?.cx ?? null, centre_vote_count: fit?.vote?.count ?? null, centre_second_vote: fit?.vote?.second ?? null });
add('G8', 'body axial width (formal GLB, target-independent fit)',
  fit ? fit.width : null, SPEC.body_width, TOL.body_width,
  'glTF Z span of the same exterior-wall points',
  { z_min_mm: fit?.zMin ?? null, z_max_mm: fit?.zMax ?? null, wall_point_count: fit?.wallPoints ?? null });

const counts = { OBSERVED: 0, FAIL: 0, NOT_TESTED: 0 };
for (const c of checks) counts[c.status]++;

// ---- Legacy section: preserved verbatim from the pre-FIX-01 measurement ----
// These are NOT used as G5/G6/G8 results. Kept so the correction is auditable.
const legacy = {
  reason: 'Pre-FIX-01 results retained for audit. G5a/G8a used expected centre (0,48) and radius 35 as selection criteria (circular). G6b used stdout intermediate part parts.body bbox, not the final GLB.',
  file: 'evidence/aux_body_measure.json @ pre-FIX-01 (Stage B baseline 1e30d007)',
  checks: [
    { id: 'G5a', observed: 70, expected: 70, status: 'OBSERVED', method: 'vertices r in (34.7,35.3) around (X=0,Y=48); |N.z|<0.25; n=182 — SELECTION USED TARGET (deprecated)' },
    { id: 'G8a', observed: 50, expected: 50, status: 'OBSERVED', method: 'glTF Z span of same radial-band vertices — SELECTION USED TARGET (deprecated)' },
    { id: 'G5b', observed: 70, expected: 70, status: 'OBSERVED', method: 'parts.body bbox X span from stdout observation (intermediate part, reference only)' },
    { id: 'G8b', observed: 50, expected: 50, status: 'OBSERVED', method: 'parts.body bbox Y span (intermediate part, reference only)' },
    { id: 'G6b', observed: 48, expected: 48, status: 'OBSERVED', method: 'parts.body bbox Z midpoint (intermediate part, NOT final GLB — deprecated as G6)' },
  ],
};

const result = {
  task: 'TASK-SCULTA-03-GEOMETRY-02-STAGE-B-01-FIX-01',
  tool: 'aux_body_measure.mjs',
  revision: 'FIX-01',
  role: 'auxiliary: independently measures frozen-checker G5/G6/G8 from the final GLB only; does NOT replace evidence/geometry_check.json',
  sources: { glb: 'evidence/raw/sculta/bearing_housing.glb', fit_module: 'scripts/aux_cylinder_fit.mjs', algorithm_tests: 'scripts/test_aux_cylinder_fit.mjs' },
  spec_targets: SPEC, tolerances: TOL,
  fit_evidence: fitEvidence,
  checks, counts,
  overall: counts.FAIL ? 'FAIL' : (counts.NOT_TESTED ? 'NOT_TESTED' : 'OBSERVED'),
  frozen_status_unchanged: {
    geometry_check_json: 'NOT_TESTED (evidence/geometry_check.json untouched)',
    validate_evidence: 'FAIL (evidence/evidence_manifest.json untouched)',
    note: 'Aux results are NOT injected into the frozen manifest; no threshold lowered.',
  },
  legacy_pre_fix01: legacy,
  note: 'G5/G6/G8 derived only from final GLB, independent of .sculta parameters and of expected centre/radius. Algorithm validated by 11 synthetic tests (shift centre / change radius / change width / add non-cylinder noise / degenerate -> NOT_TESTED).',
};
fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ overall: result.overall, counts, fit: fitEvidence, checks: checks.map((c) => `${c.id}:${c.status}:${c.observed}`) }, null, 2));
process.exit(result.overall === 'FAIL' ? 1 : 0);
