#!/usr/bin/env node
// TASK-SCULTA-03-GEOMETRY-01 - independent geometry observation for the flange GLB.
// This script OBSERVES real values from two independent sources:
//   (1) Sculta 0.4.7 stdout observation JSON (bbox/size/topology from the engine)
//   (2) GLB binary vertex + normal data (independent geometric reconstruction of holes)
// It does NOT read the .sculta input parameters as a substitute for measurement.
// Expected spec values are hard-coded targets for ERROR computation only.
// Output: evidence/geometry_check.json (machine readable), exit 0 if all OBSERVED checks pass.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(TASK, 'evidence/raw');
const STDOUT = process.env.STDOUT_PATH || path.join(RAW, 'sculta/stdout.txt');
const GLB = process.env.GLB_PATH || path.join(RAW, 'sculta/flange_model.glb');
const OUT = process.env.OUT_PATH || path.join(TASK, 'evidence/geometry_check.json');

// ---- Expected spec (targets for error computation, not asserted as observed) ----
const SPEC = {
  outer_diameter: 100,
  thickness: 12,
  center_bore_diameter: 30,
  bolt_hole_diameter: 10,
  pcd: 72,
  hole_count: 6,
  angle_step: 60,
  genus_expected: 7, // theory: 1 center + 6 bolt through-holes = 7 handles
};
const TOL = {
  outer_diameter: 0.5, thickness: 0.5, center_bore_diameter: 0.5,
  bolt_hole_diameter: 0.5, pcd: 1.0, angle_step: 2.0,
};

const checks = [];
function add(id, name, status, observed, expected, error, note) {
  checks.push({ id, name, status, observed, expected, error, note: note || '' });
}

// ---- Decode Sculta stdout (PowerShell redirect is UTF-16LE BOM; may also be UTF-8) ----
function readObservation(file) {
  if (!fs.existsSync(file)) return null;
  const buf = fs.readFileSync(file);
  let text;
  if (buf.length >= 2 && buf[0] === 0xFF && buf[1] === 0xFE) {
    text = buf.toString('utf16le').replace(/^\uFEFF/, '');
  } else if (buf.length >= 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) {
    text = buf.toString('utf8').replace(/^\uFEFF/, '');
  } else {
    // heuristic: many NUL bytes => UTF-16LE without BOM
    let nul = 0;
    for (let i = 0; i < Math.min(buf.length, 200); i++) if (buf[i] === 0) nul++;
    text = nul > 20 ? buf.toString('utf16le') : buf.toString('utf8');
  }
  const line = text.split(/\r?\n/).find((l) => l.trim().startsWith('{'));
  if (!line) return null;
  try { return JSON.parse(line); } catch { return null; }
}

// ---- Parse GLB: POSITION + NORMAL, convert glTF meters -> mm ----
function readGLB(file) {
  if (!fs.existsSync(file)) return null;
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'glTF') return { error: 'bad magic' };
  const jl = b.readUInt32LE(12);
  const j = JSON.parse(b.toString('utf8', 20, 20 + jl));
  const bin = 20 + jl + 8; // skip JSON chunk len+type and BIN chunk header
  const prim = j.meshes[0].primitives[0];
  function accVec3(index) {
    const a = j.accessors[index];
    const bv = j.bufferViews[a.bufferView];
    const off = bin + (bv.byteOffset || 0) + (a.byteOffset || 0);
    const stride = bv.byteStride || 12;
    const out = [];
    for (let k = 0; k < a.count; k++) {
      const o = off + k * stride;
      // mm: position values are meters in glTF
      out.push([b.readFloatLE(o) * 1000, b.readFloatLE(o + 4) * 1000, b.readFloatLE(o + 8) * 1000]);
    }
    return out;
  }
  const P = accVec3(prim.attributes.POSITION);
  const N = prim.attributes.NORMAL !== undefined ? accVec3(prim.attributes.NORMAL) : null;
  return { glb: b, json: j, P, N, gpuScaleNote: 'glTF stores meters; multiplied by 1000 to mm' };
}

// ---- Independent hole reconstruction from cylindrical wall vertices ----
// glTF is Y-up: thickness is along Y; the flange plane is X-Z.
// Cylindrical walls have horizontal normals (|normal.y| small).
function reconstructHoles(g) {
  const { P, N } = g;
  if (!N) return null;
  const wall = [];
  for (let i = 0; i < P.length; i++) {
    if (Math.abs(N[i][1]) < 0.3) wall.push(P[i]); // horizontal normal => vertical cylinder wall
  }
  // center bore: plane radius r in (0, 25); center must be near origin
  const centerPts = wall.filter((p) => {
    const r = Math.hypot(p[0], p[2]);
    return r > 5 && r < 25;
  });
  let centerBoreD = null;
  if (centerPts.length >= 8) {
    const rads = centerPts.map((p) => Math.hypot(p[0], p[2]));
    centerBoreD = 2 * (rads.reduce((a, b) => a + b, 0) / rads.length);
  }
  // bolt holes: plane radius in [29,43], cluster by 60-degree angular buckets
  const boltPts = wall.filter((p) => {
    const r = Math.hypot(p[0], p[2]);
    return r > 29 && r < 43;
  });
  const buckets = new Map();
  for (const p of boltPts) {
    const deg = ((Math.atan2(p[2], p[0]) * 180 / Math.PI) + 360) % 360;
    const k = Math.round(deg / SPEC.angle_step) % SPEC.hole_count;
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(p);
  }
  const holes = [];
  for (const [k, pts] of buckets) {
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cz = pts.reduce((s, p) => s + p[2], 0) / pts.length;
    const centerR = Math.hypot(cx, cz);
    const rads = pts.map((p) => Math.hypot(p[0] - cx, p[2] - cz));
    const holeR = Math.max(...rads);
    const centerDeg = ((Math.atan2(cz, cx) * 180 / Math.PI) + 360) % 360;
    holes.push({ bucket: k, n: pts.length, cx, cz, centerR, holeR, diameter: 2 * holeR, centerDeg });
  }
  holes.sort((a, b) => a.centerDeg - b.centerDeg);
  const pcd = holes.length ? 2 * (holes.reduce((s, h) => s + h.centerR, 0) / holes.length) : null;
  const holeD = holes.length ? holes.reduce((s, h) => s + h.diameter, 0) / holes.length : null;
  const steps = [];
  for (let i = 0; i < holes.length; i++) {
    const next = holes[(i + 1) % holes.length].centerDeg;
    const diff = (next - holes[i].centerDeg + 360) % 360;
    steps.push(diff);
  }
  return { centerBoreD, holeD, pcd, holeCount: holes.length, angleSteps: steps, holes,
    wallVertexCount: wall.length, centerVertexCount: centerPts.length, boltVertexCount: boltPts.length };
}

// ---- Observation source 1: Sculta stdout ----
const obs = readObservation(STDOUT);
if (!obs || !obs.parts || !obs.parts.flange) {
  add('S0', 'Sculta stdout observation present', 'FAIL', null, 'observation JSON with parts.flange', null,
    `stdout=${STDOUT}`);
} else {
  const p = obs.parts.flange;
  // bbox/size from engine observation
  const size = p.size || [null, null, null];
  add('S1', 'Outer diameter (Sculta bbox)', 'OBSERVED', size[0], SPEC.outer_diameter,
    size[0] == null ? null : +(size[0] - SPEC.outer_diameter).toFixed(4), 'size[0] from observation JSON');
  add('S2', 'Thickness (Sculta bbox)', 'OBSERVED', size[2], SPEC.thickness,
    size[2] == null ? null : +(size[2] - SPEC.thickness).toFixed(4), 'size[2] from observation JSON (Z=thickness in mm)');
  // topology
  const topo = [
    ['T1', 'watertight', p.watertight, true],
    ['T2', 'non_manifold_edges', p.non_manifold_edges, 0],
    ['T3', 'boundary_edges', p.boundary_edges, 0],
    ['T4', 'degenerate_faces', p.degenerate_faces, 0],
    ['T5', 'components', p.components, 1],
    ['T6', 'genus', p.genus, SPEC.genus_expected],
  ];
  for (const [id, name, ov, exp] of topo) {
    add(id, name, 'OBSERVED', ov, exp, (typeof ov === 'number' && typeof exp === 'number') ? ov - exp : null,
      id === 'T6' ? 'theory: 1 center + 6 bolt through-holes; actual value recorded, never overwritten' : 'engine observation');
  }
  // section loops from text (predicted 8 cross-check)
  const m = (obs.text || '').match(/section\(flange[^\n]*loops=(\d+)/);
  add('T7', 'Mid-thickness section loops', m ? 'OBSERVED' : 'NOT_TESTED',
    m ? Number(m[1]) : null, 8, m ? Number(m[1]) - 8 : null,
    '1 outer + 1 center bore + 6 bolt holes = 8 (indirect count check)');
  add('T8', 'Consistent winding', 'OBSERVED', p.consistent_winding, true, null, 'engine observation');
  add('T9', 'Signed volume (mm^3)', 'OBSERVED', p.signed_volume, null, null, 'informational; positive => outward normals');
}

// ---- Observation source 2: GLB geometry (independent) ----
const g = readGLB(GLB);
if (!g || g.error) {
  add('G0', 'GLB readable', 'FAIL', null, 'valid glTF v2 binary', null, g ? g.error : `missing ${GLB}`);
} else {
  add('G0', 'GLB readable', 'OBSERVED', `${g.glb.length} bytes`, 'glTF v2', null,
    `magic=${g.glb.toString('ascii', 0, 4)} version=${g.glb.readUInt32LE(4)} declared=${g.glb.readUInt32LE(8)}`);
  const h = reconstructHoles(g);
  if (!h) {
    add('G1', 'Normal attribute for hole reconstruction', 'FAIL', null, 'NORMAL present', null, 'GLB has no NORMAL; cannot independent-reconstruct holes');
  } else {
    add('G2', 'Center bore diameter (GLB reconstruction)', 'OBSERVED',
      h.centerBoreD == null ? null : +h.centerBoreD.toFixed(3), SPEC.center_bore_diameter,
      h.centerBoreD == null ? null : +(h.centerBoreD - SPEC.center_bore_diameter).toFixed(3),
      `from ${h.centerVertexCount} cylindrical wall vertices near origin`);
    add('G3', 'Bolt hole diameter (GLB reconstruction)', 'OBSERVED',
      h.holeD == null ? null : +h.holeD.toFixed(3), SPEC.bolt_hole_diameter,
      h.holeD == null ? null : +(h.holeD - SPEC.bolt_hole_diameter).toFixed(3),
      'mean of per-hole diameters from wall vertex radius');
    add('G4', 'PCD (GLB reconstruction)', 'OBSERVED',
      h.pcd == null ? null : +h.pcd.toFixed(3), SPEC.pcd,
      h.pcd == null ? null : +(h.pcd - SPEC.pcd).toFixed(3), '2 x mean hole-center distance from origin');
    add('G5', 'Hole count (GLB reconstruction)', 'OBSERVED', h.holeCount, SPEC.hole_count,
      h.holeCount - SPEC.hole_count, '60-degree angular buckets of bolt wall vertices');
    const meanStep = h.angleSteps.length ? h.angleSteps.reduce((a, b) => a + b, 0) / h.angleSteps.length : null;
    add('G6', 'Angular step (GLB reconstruction)', 'OBSERVED',
      meanStep == null ? null : +meanStep.toFixed(3), SPEC.angle_step,
      meanStep == null ? null : +(meanStep - SPEC.angle_step).toFixed(3),
      `steps=${JSON.stringify(h.angleSteps.map((s) => +s.toFixed(2)))}`);
  }
}

// ---- Verdict ----
const numericTolKeys = {
  S1: 'outer_diameter', S2: 'thickness', G2: 'center_bore_diameter',
  G3: 'bolt_hole_diameter', G4: 'pcd', G6: 'angle_step',
};
for (const c of checks) {
  if (c.status !== 'OBSERVED') continue;
  const tolKey = numericTolKeys[c.id];
  if (tolKey && c.error != null && Math.abs(c.error) > TOL[tolKey]) c.status = 'FAIL';
  if (['S1', 'S2', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'G2', 'G3', 'G4', 'G5', 'G6'].includes(c.id)) {
    const eq = typeof c.observed === 'number' && typeof c.expected === 'number'
      ? Math.abs(c.observed - c.expected) <= (TOL[numericTolKeys[c.id]] ?? 0)
      : c.observed === c.expected;
    if (!eq) c.status = 'FAIL';
  }
}
const counts = { OBSERVED: 0, FAIL: 0, NOT_TESTED: 0 };
for (const c of checks) counts[c.status] = (counts[c.status] || 0) + 1;
const result = {
  task: 'TASK-SCULTA-03-GEOMETRY-01',
  tool: 'check_geometry.mjs',
  sources: { stdout: STDOUT, glb: GLB },
  spec_targets: SPEC,
  tolerances: TOL,
  checks,
  counts,
  overall: counts.FAIL === 0 ? 'PASS' : 'FAIL',
  note: 'Dimensions are independent observations from engine bbox and GLB vertex geometry; input .sculta parameters are NOT used as measurement.',
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ overall: result.overall, counts, checks: checks.map((c) => `${c.id}:${c.status}`) }));
process.exit(counts.FAIL === 0 ? 0 : 1);
