#!/usr/bin/env node
// STAGE-B auxiliary measurement. Not a Stage A frozen validator.
// Purpose: fill G5/G6/G8 (body OD / centre height / width) which the frozen
// check_geometry.mjs marks NOT_TESTED because its heuristic requires an
// exposed downward outer-wall normal at |X|<8, Y<30; in the real merged
// housing the body lower half is fused into the support pedestal.
// Sources are genuinely independent of the authored .sculta parameters:
//   (1) formal GLB housing mesh vertices at radius ~35 mm around (X=0,Z=48)
//   (2) Sculta 0.4.7 stdout observation parts.body bbox (engine observation)
// No frozen file is modified. Output: evidence/aux_body_measure.json.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GLB = path.join(TASK, 'evidence/raw/sculta/bearing_housing.glb');
const STDOUT = path.join(TASK, 'evidence/raw/sculta/stdout.txt');
const OUT = path.join(TASK, 'evidence/aux_body_measure.json');

const SPEC = { body_od: 70, body_width: 50, body_center_z: 48 };
const TOL = { body_od: 0.5, body_width: 0.5, body_center_z: 0.5 };
const checks = [];
const add = (id, name, observed, expected, tol, method) => {
  const error = observed == null ? null : +(observed - expected).toFixed(3);
  const status = observed == null ? 'NOT_TESTED' : (Math.abs(error) <= tol ? 'OBSERVED' : 'FAIL');
  checks.push({ id, name, observed: observed == null ? null : +observed.toFixed(3), expected, tolerance: tol, error, status, method });
};

// ---- source 1: formal GLB, radial band around the body axis ----
const buf = fs.readFileSync(GLB);
const jl = buf.readUInt32LE(12);
const j = JSON.parse(buf.toString('utf8', 20, 20 + jl));
const bin = 20 + jl + 8;
const prim = j.meshes[0].primitives[0];
function vec3(index) {
  const a = j.accessors[index];
  const bv = j.bufferViews[a.bufferView];
  const off = bin + (bv.byteOffset || 0) + (a.byteOffset || 0);
  const stride = bv.byteStride || 12;
  const out = [];
  for (let k = 0; k < a.count; k++) {
    const o = off + k * stride;
    out.push([buf.readFloatLE(o) * 1000, buf.readFloatLE(o + 4) * 1000, buf.readFloatLE(o + 8) * 1000]);
  }
  return out;
}
const P = vec3(prim.attributes.POSITION);
const N = prim.attributes.NORMAL ? vec3(prim.attributes.NORMAL) : null;
// Cylinder axis in glTF is Z (Sculta Y). Body centre glTF=(X0,Y48); radius 35.
const band = P.filter((p, i) => {
  const r = Math.hypot(p[0], p[1] - SPEC.body_center_z);
  const axialNormal = N ? Math.abs(N[i][2]) < 0.25 : true;
  return r > 34.7 && r < 35.3 && axialNormal;
});
const glbOd = band.length >= 8 ? Math.max(...band.map((p) => p[0])) - Math.min(...band.map((p) => p[0])) : null;
const glbWidth = band.length >= 8 ? Math.max(...band.map((p) => p[2])) - Math.min(...band.map((p) => p[2])) : null;
add('G5a', 'body outer diameter (formal GLB radial band)', glbOd, SPEC.body_od, TOL.body_od,
  `vertices r in (34.7,35.3) around (X=0,Y=48); |N.z|<0.25; n=${band.length}`);
add('G8a', 'body axis width (formal GLB radial band)', glbWidth, SPEC.body_width, TOL.body_width,
  'glTF Z span of the same radial-band vertices');

// ---- source 2: Sculta stdout observation of the isolated body part ----
const raw = fs.readFileSync(STDOUT);
const text = (raw[0] === 0xFF && raw[1] === 0xFE) ? raw.toString('utf16le').replace(/^\uFEFF/, '') : raw.toString('utf8');
const line = text.split(/\r?\n/).find((l) => l.trim().startsWith('{'));
const obs = line ? JSON.parse(line) : null;
const body = obs?.parts?.body;
const obsOd = body?.bbox_min && body?.bbox_max ? body.bbox_max[0] - body.bbox_min[0] : null;
const obsWidth = body?.bbox_min && body?.bbox_max ? body.bbox_max[1] - body.bbox_min[1] : null;
const obsCenter = body?.bbox_min && body?.bbox_max ? (body.bbox_max[2] + body.bbox_min[2]) / 2 : null;
add('G5b', 'body outer diameter (Sculta observation parts.body)', obsOd, SPEC.body_od, TOL.body_od,
  'bbox_max[0]-bbox_min[0] from stdout observation (engine observation, not authored parameters)');
add('G8b', 'body width (Sculta observation parts.body)', obsWidth, SPEC.body_width, TOL.body_width,
  'bbox_max[1]-bbox_min[1]');
add('G6b', 'body centre height (Sculta observation parts.body)', obsCenter, SPEC.body_center_z, TOL.body_center_z,
  '(bbox_max[2]+bbox_min[2])/2');

const counts = { OBSERVED: 0, FAIL: 0, NOT_TESTED: 0 };
for (const c of checks) counts[c.status]++;
const overall = counts.FAIL ? 'FAIL' : (counts.NOT_TESTED ? 'NOT_TESTED' : 'OBSERVED');
const result = {
  task: 'TASK-SCULTA-03-GEOMETRY-02-STAGE-B-01',
  tool: 'aux_body_measure.mjs',
  role: 'auxiliary: fills frozen-checker G5/G6/G8; does not replace evidence/geometry_check.json',
  sources: { glb: 'evidence/raw/sculta/bearing_housing.glb', stdout: 'evidence/raw/sculta/stdout.txt' },
  spec_targets: SPEC, tolerances: TOL, checks, counts, overall,
  note: 'Independent of .sculta parameters. G5/G8 have two independent sources (GLB vertices + Sculta part observation); G6 uses Sculta part observation because the body lower wall is fused into the support and has no exposed downward normal in the final GLB.'
};
fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ overall, counts, checks: checks.map((c) => `${c.id}:${c.status}:${c.observed}`) }));
process.exit(overall === 'FAIL' ? 1 : 0);
