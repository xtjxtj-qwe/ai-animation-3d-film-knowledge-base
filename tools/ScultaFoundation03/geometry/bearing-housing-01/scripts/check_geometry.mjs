#!/usr/bin/env node
// TASK-SCULTA-03-GEOMETRY-02 - independent bearing-housing observation.
// Sources ONLY: (1) Sculta 0.4.7 stdout observation JSON, (2) exported GLB
// POSITION/NORMAL. The authored .sculta is NEVER read as a measurement.
// Spec targets exist only to compute error/verdict. Missing measurement =>
// FAIL or NOT_TESTED, never an automatic PASS.
// Output: evidence/geometry_check.json; exit 0 only when overall != FAIL.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STDOUT = process.env.STDOUT_PATH || path.join(TASK, 'evidence/raw/sculta/stdout.txt');
const GLB = process.env.GLB_PATH || path.join(TASK, 'evidence/raw/sculta/bearing_housing.glb');
const OUT = process.env.OUT_PATH || path.join(TASK, 'evidence/geometry_check.json');

const SPEC = {
  base_length: 120, base_width: 50, base_thickness: 12,
  body_od: 70, body_width: 50, body_center_z: 48,
  bore_d: 30, foot_d: 10, foot_x: 45, foot_y: 15,
  chamfer: 2, foot_count: 4, rib_count: 2, genus_expected: 5
};
const TOL = {
  base_length: 0.5, base_width: 0.5, base_thickness: 0.5,
  body_od: 0.5, body_width: 0.5, body_center_z: 0.5,
  bore_d: 0.5, foot_d: 0.5, foot_x: 0.5, foot_y: 0.5,
  chamfer: 0.5, rib_symmetry: 0.5
};

const checks = [];
function add(id, name, status, observed, expected, error, note) {
  checks.push({ id, name, status, observed, expected, error, note: note || '' });
}
const mean = (xs) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
const r3 = (v) => v == null ? null : +v.toFixed(3);

// ---- decode Sculta stdout (UTF-16LE BOM / UTF-8 BOM / plain UTF-8) ----
function readObservation(file) {
  if (!fs.existsSync(file)) return null;
  const buf = fs.readFileSync(file);
  let text;
  if (buf.length >= 2 && buf[0] === 0xFF && buf[1] === 0xFE) text = buf.toString('utf16le').replace(/^\uFEFF/, '');
  else if (buf.length >= 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) text = buf.toString('utf8').replace(/^\uFEFF/, '');
  else {
    let nul = 0;
    for (let i = 0; i < Math.min(buf.length, 200); i++) if (buf[i] === 0) nul++;
    text = nul > 20 ? buf.toString('utf16le') : buf.toString('utf8');
  }
  const line = text.split(/\r?\n/).find((l) => l.trim().startsWith('{'));
  if (!line) return null;
  try { return JSON.parse(line); } catch { return null; }
}

// ---- GLB POSITION/NORMAL, glTF meters -> mm ----
function readGLB(file) {
  if (!fs.existsSync(file)) return { error: `missing ${file}` };
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'glTF') return { error: 'bad magic' };
  const jl = b.readUInt32LE(12);
  const j = JSON.parse(b.toString('utf8', 20, 20 + jl));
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
      out.push([b.readFloatLE(o) * 1000, b.readFloatLE(o + 4) * 1000, b.readFloatLE(o + 8) * 1000]);
    }
    return out;
  }
  const P = vec3(prim.attributes.POSITION);
  const N = prim.attributes.NORMAL !== undefined ? vec3(prim.attributes.NORMAL) : null;
  return { bytes: b.length, json: j, P, N };
}

// ---------- source 1: Sculta observation ----------
const obs = readObservation(STDOUT);
if (!obs || !obs.parts || !Object.keys(obs.parts).length) {
  add('S0', 'Sculta stdout observation present', 'FAIL', null, 'observation JSON with parts', null, `stdout=${STDOUT}`);
} else {
  const p = obs.parts.housing || obs.parts[Object.keys(obs.parts)[0]];
  const topo = [
    ['T1', 'watertight', p.watertight, true],
    ['T2', 'non_manifold_edges', p.non_manifold_edges, 0],
    ['T3', 'boundary_edges', p.boundary_edges, 0],
    ['T4', 'degenerate_faces', p.degenerate_faces, 0],
    ['T5', 'components', p.components, 1],
    ['T6', 'genus (theory=5: 4 foot holes + 1 bore)', p.genus, SPEC.genus_expected],
    ['T10', 'consistent_winding', p.consistent_winding, true]
  ];
  for (const [id, name, ov, exp] of topo) {
    add(id, name, 'OBSERVED', ov, exp,
      (typeof ov === 'number' && typeof exp === 'number') ? ov - exp : null,
      id === 'T6' ? 'theoretical expectation only; actual Sculta observation recorded' : 'engine observation');
  }
  add('T11', 'signed_volume (mm^3, informational)', 'OBSERVED', p.signed_volume ?? null, null, null, 'positive => outward normals');

  // section loops from observation text (cross-check, not input)
  const text = obs.text || '';
  const loops = {};
  for (const m of text.matchAll(/section\([^\n]*?z=([\d.]+)\)[^\n]*?loops=(\d+)/g)) {
    loops[+m[1]] = +m[2];
  }
  const near = (z) => {
    const ks = Object.keys(loops).map(Number);
    if (!ks.length) return null;
    const k = ks.reduce((a, b) => Math.abs(b - z) < Math.abs(a - z) ? b : a);
    return Math.abs(k - z) <= 0.5 ? loops[k] : null;
  };
  add('T7', 'mid-base section loops (z=6)', near(6) == null ? 'NOT_TESTED' : 'OBSERVED',
    near(6), 5, near(6) == null ? null : near(6) - 5, 'theory: 1 outline + 4 foot holes');
  add('T8', 'body section loops (z=48)', near(48) == null ? 'NOT_TESTED' : 'OBSERVED',
    near(48), 2, near(48) == null ? null : near(48) - 2, 'theory: 1 outer circle + 1 bore');

  // self-intersection: Sculta lint report only, not an independent face test
  const findings = Array.isArray(obs.lint?.findings) ? obs.lint.findings : null;
  const selfCount = findings
    ? findings.filter((f) => /SELF_INTERSECTION/i.test(typeof f === 'string' ? f : JSON.stringify(f))).length
    : null;
  add('T9', 'SELF_INTERSECTION findings (Sculta lint only)', selfCount == null ? 'NOT_TESTED' : 'OBSERVED',
    selfCount, 0, selfCount == null ? null : selfCount, 'native lint report; no independent face-level numeric test in 0.4.7');
}

// ---------- source 2: GLB geometry ----------
const g = readGLB(GLB);
if (g.error) {
  add('G0', 'GLB readable', 'FAIL', null, 'glTF v2 POSITION+NORMAL', null, g.error);
} else if (!g.N) {
  add('G0', 'GLB readable', 'FAIL', `${g.bytes} bytes`, 'NORMAL present', null, 'cannot reconstruct without NORMAL');
} else {
  add('G0', 'GLB readable', 'OBSERVED', `${g.bytes} bytes`, 'glTF v2 POSITION+NORMAL', null,
    `magic=glTF version=${g.json.asset?.version} vertices=${g.P.length}`);
  const P = g.P, N = g.N;

  // bbox (glTF X=Sculta X, glTF Y=Sculta Z, glTF Z=Sculta Y)
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), zs = P.map((p) => p[2]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const minZ = Math.min(...zs), maxZ = Math.max(...zs);
  add('G1', 'base length X (GLB bbox)', 'OBSERVED', r3(maxX - minX), SPEC.base_length, r3(maxX - minX - SPEC.base_length), 'independent vertex bbox');
  add('G2', 'base width Y (GLB bbox Z)', 'OBSERVED', r3(maxZ - minZ), SPEC.base_width, r3(maxZ - minZ - SPEC.base_width), 'independent vertex bbox');
  add('G3', 'overall height (informational)', 'OBSERVED', r3(maxY - minY), null, null, 'body top minus base bottom');

  // base thickness from horizontal faces outside the support/body footprint
  const flatOuter = P.filter((p, i) => Math.abs(N[i][1]) > 0.7 && Math.abs(p[0]) > 40 && Math.abs(p[2]) < 26);
  const flatYs = flatOuter.map((p) => p[1]);
  const baseBottom = flatYs.length ? Math.min(...flatYs) : null;
  const baseTop = flatYs.length ? Math.max(...flatYs) : null;
  const baseThk = baseBottom == null ? null : baseTop - baseBottom;
  add('G4', 'base thickness (horizontal face planes)', baseThk == null ? 'NOT_TESTED' : 'OBSERVED',
    r3(baseThk), SPEC.base_thickness, baseThk == null ? null : r3(baseThk - SPEC.base_thickness),
    `bottom=${r3(baseBottom)} top=${r3(baseTop)}; outside |X|>40`);

  // body outer/bore extents from cylindrical wall normals near X=0.
  // Outer top: n.y>0, y>40; outer bottom: n.y<0, y<30.
  // Bore top: n.y<0, y>50; bore bottom: n.y>0, y<40.
  const axialWall = P.map((p, i) => ({ p, n: N[i] }))
    .filter(({ p, n }) => Math.abs(n[2]) < 0.35 && Math.abs(p[0]) < 8);
  const outerTopY = Math.max(...axialWall.filter(({ p, n }) => n[1] > 0.7 && p[1] > 40).map(({ p }) => p[1]), -Infinity);
  const outerBotY = Math.min(...axialWall.filter(({ p, n }) => n[1] < -0.7 && p[1] < 30).map(({ p }) => p[1]), Infinity);
  const boreTopY = Math.max(...axialWall.filter(({ p, n }) => n[1] < -0.7 && p[1] > 50).map(({ p }) => p[1]), -Infinity);
  const boreBotY = Math.min(...axialWall.filter(({ p, n }) => n[1] > 0.7 && p[1] < 40).map(({ p }) => p[1]), Infinity);
  const outerOk = Number.isFinite(outerTopY) && Number.isFinite(outerBotY);
  const boreOk = Number.isFinite(boreTopY) && Number.isFinite(boreBotY);
  const bodyOd = outerOk ? outerTopY - outerBotY : null;
  const bodyCz = outerOk ? (outerTopY + outerBotY) / 2 : null;
  const boreD = boreOk ? boreTopY - boreBotY : null;
  add('G5', 'body outer diameter (GLB wall extents)', bodyOd == null ? 'NOT_TESTED' : 'OBSERVED',
    r3(bodyOd), SPEC.body_od, bodyOd == null ? null : r3(bodyOd - SPEC.body_od), 'outer wall n.y +/- at |X|<8');
  add('G6', 'body centre height (GLB wall extents)', bodyCz == null ? 'NOT_TESTED' : 'OBSERVED',
    r3(bodyCz), SPEC.body_center_z, bodyCz == null ? null : r3(bodyCz - SPEC.body_center_z), 'midpoint of outer top/bottom');
  add('G7', 'bearing bore diameter (GLB wall extents)', boreD == null ? 'NOT_TESTED' : 'OBSERVED',
    r3(boreD), SPEC.bore_d, boreD == null ? null : r3(boreD - SPEC.bore_d), 'bore wall inward normals at |X|<8');

  // body width along glTF Z from outer wall vertices near the observed radius
  let bodyWidth = null;
  if (outerOk && bodyOd) {
    const wallZ = P.filter((p, i) =>
      Math.abs(N[i][2]) < 0.35 && Math.abs(Math.hypot(p[0], p[1] - bodyCz) - bodyOd / 2) < 1.0
    ).map((p) => p[2]);
    if (wallZ.length >= 8) bodyWidth = Math.max(...wallZ) - Math.min(...wallZ);
  }
  add('G8', 'body width along Y / glTF Z', bodyWidth == null ? 'NOT_TESTED' : 'OBSERVED',
    r3(bodyWidth), SPEC.body_width, bodyWidth == null ? null : r3(bodyWidth - SPEC.body_width), 'outer wall Z span');

  // four mounting holes: quadrant buckets on base-level horizontal-normal walls
  const footWall = P.filter((p, i) => {
    const ax = Math.abs(p[0]), az = Math.abs(p[2]);
    return Math.abs(N[i][1]) < 0.35 && p[1] <= (baseTop ?? 12) + 1 &&
      ax > 30 && ax < 52 && az > 5 && az < 22;
  });
  const buckets = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const pts = footWall.filter((p) => sx * p[0] > 0 && sz * p[2] > 0);
    if (pts.length < 8) continue;
    const cx = mean(pts.map((p) => p[0]));
    const cz = mean(pts.map((p) => p[2]));
    const radii = pts.map((p) => Math.hypot(p[0] - cx, p[2] - cz));
    buckets.push({ sx, sz, n: pts.length, cx, cz, d: 2 * mean(radii) });
  }
  add('G9', 'mounting hole count (four quadrant buckets)', buckets.length ? 'OBSERVED' : 'NOT_TESTED',
    buckets.length, SPEC.foot_count, buckets.length ? buckets.length - SPEC.foot_count : null,
    `bucket sizes=${JSON.stringify(buckets.map((b) => b.n))}`);
  const footD = buckets.length === SPEC.foot_count ? mean(buckets.map((b) => b.d)) : null;
  const footX = buckets.length === SPEC.foot_count ? mean(buckets.map((b) => Math.abs(b.cx))) : null;
  const footY = buckets.length === SPEC.foot_count ? mean(buckets.map((b) => Math.abs(b.cz))) : null;
  add('G10', 'mounting hole diameter', footD == null ? 'NOT_TESTED' : 'OBSERVED',
    r3(footD), SPEC.foot_d, footD == null ? null : r3(footD - SPEC.foot_d), 'mean of four reconstructed diameters');
  add('G11', 'mounting hole |X| coordinate', footX == null ? 'NOT_TESTED' : 'OBSERVED',
    r3(footX), SPEC.foot_x, footX == null ? null : r3(footX - SPEC.foot_x), 'mean of four reconstructed centres');
  add('G12', 'mounting hole |Y| coordinate (glTF Z)', footY == null ? 'NOT_TESTED' : 'OBSERVED',
    r3(footY), SPEC.foot_y, footY == null ? null : r3(footY - SPEC.foot_y), 'mean of four reconstructed centres');

  // chamfer offset from corner vertices near the outer base edge
  const halfL = (maxX - minX) / 2, halfW = (maxZ - minZ) / 2;
  const nearZ = P.filter((p, i) => Math.abs(N[i][1]) > 0.7 && Math.abs(p[2]) > halfW - 1.5 && Math.abs(p[0]) > halfL - 6);
  const nearX = P.filter((p, i) => Math.abs(N[i][1]) > 0.7 && Math.abs(p[0]) > halfL - 1.5 && Math.abs(p[2]) > halfW - 6);
  const cutX = nearZ.length ? halfL - Math.max(...nearZ.map((p) => Math.abs(p[0]))) : null;
  const cutZ = nearX.length ? halfW - Math.max(...nearX.map((p) => Math.abs(p[2]))) : null;
  const chamferObs = cutX == null && cutZ == null ? null : Math.max(cutX ?? 0, cutZ ?? 0);
  add('G13', 'base corner chamfer offset (native bevel, not fillet)',
    chamferObs == null ? 'NOT_TESTED' : 'OBSERVED',
    r3(chamferObs), SPEC.chamfer, chamferObs == null ? null : r3(chamferObs - SPEC.chamfer),
    `cutX=${r3(cutX)} cutZ=${r3(cutZ)}`);

  // ribs: cap faces at glTF Z ~ +/-4 have |N.z|>0.7; cluster by X sign
  const ribCaps = P.map((p, i) => ({ p, n: N[i] })).filter(({ p, n }) =>
    Math.abs(n[2]) > 0.7 && Math.abs(Math.abs(p[2]) - 4) < 1.0 && Math.abs(p[0]) > 15 && p[1] > 8 && p[1] < 55);
  const ribPos = ribCaps.filter(({ p }) => p[0] > 0).map(({ p }) => p);
  const ribNeg = ribCaps.filter(({ p }) => p[0] < 0).map(({ p }) => p);
  const ribCount = (ribPos.length >= 8 ? 1 : 0) + (ribNeg.length >= 8 ? 1 : 0);
  add('G14', 'rib cap clusters (two symmetric ribs)', ribCaps.length ? 'OBSERVED' : 'NOT_TESTED',
    ribCount, SPEC.rib_count, ribCaps.length ? ribCount - SPEC.rib_count : null,
    `cap vertices +X=${ribPos.length} -X=${ribNeg.length}`);
  let ribSym = null;
  if (ribPos.length >= 8 && ribNeg.length >= 8) {
    const posMax = Math.max(...ribPos.map((p) => p[0]));
    const negMin = Math.min(...ribNeg.map((p) => p[0]));
    ribSym = Math.abs(posMax + negMin);
  }
  add('G15', 'rib X symmetry error', ribSym == null ? 'NOT_TESTED' : 'OBSERVED',
    r3(ribSym), 0, ribSym == null ? null : r3(ribSym), 'max(+X) + min(-X); geometric symmetry only');
}

// ---------- verdict ----------
const tolKeys = {
  G1: 'base_length', G2: 'base_width', G4: 'base_thickness', G5: 'body_od',
  G6: 'body_center_z', G7: 'bore_d', G8: 'body_width', G10: 'foot_d',
  G11: 'foot_x', G12: 'foot_y', G13: 'chamfer'
};
for (const c of checks) {
  if (c.status !== 'OBSERVED') continue;
  const key = tolKeys[c.id];
  if (key && c.error != null && Math.abs(c.error) > TOL[key]) c.status = 'FAIL';
  if (c.id === 'G15' && c.error != null && Math.abs(c.error) > TOL.rib_symmetry) c.status = 'FAIL';
  if (['G9', 'G14'].includes(c.id) && c.observed !== c.expected) c.status = 'FAIL';
  if (['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10'].includes(c.id)) {
    const eq = typeof c.observed === 'number' && typeof c.expected === 'number'
      ? Math.abs(c.observed - c.expected) <= 0.5
      : c.observed === c.expected;
    if (!eq) c.status = 'FAIL';
  }
}
const counts = { OBSERVED: 0, FAIL: 0, NOT_TESTED: 0 };
for (const c of checks) counts[c.status] = (counts[c.status] || 0) + 1;
const overall = counts.FAIL > 0 ? 'FAIL' : (counts.NOT_TESTED > 0 ? 'NOT_TESTED' : 'PASS');
const result = {
  task: 'TASK-SCULTA-03-GEOMETRY-02',
  tool: 'check_geometry.mjs',
  sources: { stdout: STDOUT, glb: GLB },
  spec_targets: SPEC,
  tolerances: TOL,
  checks,
  counts,
  overall,
  note: 'Measurements come from Sculta observation and GLB vertices only. Input .sculta parameters are never used as measurement. NOT_TESTED is never upgraded to PASS.'
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ overall, counts, checks: checks.map((c) => `${c.id}:${c.status}`) }));
process.exit(overall === 'FAIL' ? 1 : 0);
