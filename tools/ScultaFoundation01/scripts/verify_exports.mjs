// Verify Sculta export containers without external dependencies.
// Usage: node scripts/verify_exports.mjs <models_dir> <out_json>
import fs from "node:fs";
import path from "node:path";

const [modelsDir, outJson] = process.argv.slice(2);
const out = { node: process.version, files: {} };

function parseGlb(file) {
  const buf = fs.readFileSync(file);
  const magic = buf.toString("ascii", 0, 4);
  const version = buf.readUInt32LE(4);
  const total = buf.readUInt32LE(8);
  const jsonLen = buf.readUInt32LE(12);
  const jsonType = buf.toString("ascii", 16, 20);
  const json = JSON.parse(buf.toString("utf8", 20, 20 + jsonLen));
  const binLen = buf.readUInt32LE(20 + jsonLen);
  let tris = 0;
  let prims = 0;
  const posAccessors = [];
  for (const mesh of json.meshes ?? []) {
    for (const p of mesh.primitives ?? []) {
      prims++;
      if (p.indices !== undefined) tris += json.accessors[p.indices].count / 3;
      if (p.attributes?.POSITION !== undefined) posAccessors.push(json.accessors[p.attributes.POSITION]);
    }
  }
  return {
    magic, version, declared_bytes: total, actual_bytes: buf.length, json_chunk: jsonType,
    asset: json.asset, scene: json.scene ?? 0, scenes: (json.scenes ?? []).map((s) => ({ name: s.name, nodes: s.nodes })),
    nodes: (json.nodes ?? []).map((n) => ({ name: n.name, mesh: n.mesh, translation: n.translation, rotation: n.rotation, scale: n.scale, children: n.children })),
    meshes: (json.meshes ?? []).map((m) => ({ name: m.name, primitives: m.primitives.length })),
    materials: (json.materials ?? []).map((m) => ({ name: m.name, pbrMetallicRoughness: m.pbrMetallicRoughness })),
    primitives: prims, triangles: tris,
    position_min: posAccessors.map((a) => a.min), position_max: posAccessors.map((a) => a.max),
    has_bin_chunk: binLen > 0, extensions_used: json.extensionsUsed ?? [],
  };
}

function parseStl(file) {
  const buf = fs.readFileSync(file);
  const isBinary = buf.length >= 84 && 84 + 50 * buf.readUInt32LE(80) === buf.length;
  if (!isBinary) {
    const text = buf.toString("utf8");
    const tris = (text.match(/facet normal/g) ?? []).length;
    return { format: "ascii", triangles: tris, bytes: buf.length };
  }
  const n = buf.readUInt32LE(80);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let degenerate = 0;
  for (let i = 0; i < n; i++) {
    const base = 84 + i * 50;
    const v = [];
    for (let k = 0; k < 3; k++) v.push([buf.readFloatLE(base + 12 + k * 12), buf.readFloatLE(base + 16 + k * 12), buf.readFloatLE(base + 20 + k * 12)]);
    for (const p of v) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], p[a]); max[a] = Math.max(max[a], p[a]); }
    const [p0, p1, p2] = v;
    const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
    const w = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
    const cx = u[1] * w[2] - u[2] * w[1], cy = u[2] * w[0] - u[0] * w[2], cz = u[0] * w[1] - u[1] * w[0];
    if (Math.hypot(cx, cy, cz) < 1e-12) degenerate++;
  }
  return { format: "binary", header: buf.toString("ascii", 0, 20).replace(/\0/g, ""), triangles: n, degenerate_triangles: degenerate, bbox_min: min, bbox_max: max, bytes: buf.length };
}

function parseStep(file) {
  const text = fs.readFileSync(file, "utf8");
  const count = (re) => (text.match(re) ?? []).length;
  return {
    bytes: fs.statSync(file).size,
    format_lines: (text.match(/^ISO-10303-21;/m) ?? []).length,
    schema: (text.match(/FILE_SCHEMA\s*\(([^)]*)\)/) ?? [])[1]?.trim() ?? null,
    entity_counts: {
      MANIFOLD_SOLID_BREP: count(/MANIFOLD_SOLID_BREP\(/g),
      CLOSED_SHELL: count(/CLOSED_SHELL\(/g),
      ADVANCED_FACE: count(/ADVANCED_FACE\(/g),
      PLANE: count(/PLANE\(/g),
      CYLINDRICAL_SURFACE: count(/CYLINDRICAL_SURFACE\(/g),
      CARTESIAN_POINT: count(/CARTESIAN_POINT\(/g),
      CIRCLE: count(/CIRCLE\(/g),
    },
    has_placeholder_error: /error|unsupported/i.test(text.slice(0, 500)),
  };
}

for (const name of fs.readdirSync(modelsDir).sort()) {
  const full = path.join(modelsDir, name);
  if (name.endsWith("_v1_warn.glb")) continue;
  if (name.endsWith(".glb")) out.files[name] = parseGlb(full);
  else if (name.endsWith(".stl")) out.files[name] = parseStl(full);
  else if (name.endsWith(".step")) out.files[name] = parseStep(full);
  else if (name.endsWith(".png")) {
    const b = fs.readFileSync(full);
    out.files[name] = { bytes: b.length, png_signature: b.toString("hex", 0, 8), width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  } else if (name.endsWith(".svg")) {
    const t = fs.readFileSync(full, "utf8");
    out.files[name] = { bytes: Buffer.byteLength(t), root_svg: /<svg[\s>]/.test(t) };
  }
}
fs.writeFileSync(outJson, JSON.stringify(out, null, 2));
console.log("EXPORT_VERIFY_DONE", outJson);