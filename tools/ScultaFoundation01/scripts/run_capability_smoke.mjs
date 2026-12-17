// Run isolated Sculta-Pipe capability snippets through the pinned npm CLI.
// Usage: node scripts/run_capability_smoke.mjs <out_json>
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const cli = path.join(root, ".sculta-env/node_modules/sculta-3d/bin/sculta.mjs");
const outJson = process.argv[2] ?? path.join(root, "validation/capability_smoke.json");

const cases = [
  ["primitive.box", "p = box(10, 10, 10)"],
  ["primitive.cyl", "p = cyl(5, 10)"],
  ["primitive.cone", "p = cone(5, 2, 10)"],
  ["primitive.sphere", "p = sphere(5, segs=16, rings=8)"],
  ["primitive.icosphere", "p = icosphere(5, subdiv=1)"],
  ["primitive.torus", "p = torus(10, 2)"],
  ["primitive.pipe", "p = pipe(6, 4, 10)"],
  ["primitive.revolve", "p = revolve([(5,0),(10,0),(10,5),(5,5),(5,0)])"],
  ["primitive.extrude2d_holes", 'p = extrude2d([(-5,-5),(5,-5),(5,5),(-5,5)], 0, 10, holes=[[(-2,-2),(2,-2),(2,2),(-2,2)]])'],
  ["primitive.loft", 'p = loft([(0, [(-5,-5),(5,-5),(5,5),(-5,5)]), (10, [(-2,-2),(2,-2),(2,2),(-2,2)])])'],
  ["primitive.thread", "p = thread(3, 4, 1.5, 8)"],
  ["primitive.text3d", 'p = text3d("A", height=5, depth=1)'],
  ["primitive.arc_tube", "p = arc_tube(center=(0,0,0), rx=10, rz=10, start=0, end=90, r=1)"],
  ["primitive.tube", "p = tube([(0,0,0),(0,0,10),(5,0,10)], r=1)"],
  ["primitive.sweep", 'p = sweep([(-1,-1),(1,-1),(1,1),(-1,1)], [(0,0,0),(0,0,20),(5,0,25)])'],
  ["primitive.gear", "p = gear(12, module=1.0, h=5, bore=2)"],
  ["op.cut", "p = box(20, 20, 10) | cut(cyl(3, 30))"],
  ["op.add", "p = box(10, 10, 10) | add(cyl(3, 10, at=(0,0,6)))"],
  ["op.intersect", "p = box(10, 10, 10) | intersect(box(6, 6, 30))"],
  ["op.bevel_all", "p = box(20, 20, 10) | bevel(all, 1, segs=2)"],
  ["op.bevel_vertical", "p = box(20, 20, 10) | bevel(vertical, 1, segs=2)"],
  ["op.shell", "p = box(20, 20, 10) | shell(1.5, open_top=true)"],
  ["op.pattern_linear", "p = box(2, 2, 2) | array(4, (3, 0, 0))"],
  ["op.pattern_radial", "p = box(2, 2, 2, at=(10,0,0)) | radial(6, r=10)"],
  ["op.mirror", "p = box(4, 4, 4, at=(5,0,0)) | mirror(x)"],
  ["op.subsurf", "p = box(10, 10, 10) | subsurf(levels=1)"],
  ["op.extrude_face", "p = box(10, 10, 10) | extrude(top, 3)"],
  ["op.inset_face", "p = box(10, 10, 10) | inset(top, 1, depth=-1)"],
  ["op.solidify", "p = box(10, 10, 10) | solidify(1.0)"],
  ["op.deform_twist", 'p = box(20, 4, 4) | deform("twist", axis=x, angle=45, subdivs=4)'],
  ["op.remesh", "p = sphere(5, segs=12, rings=6) | remesh(voxel_size=1.5)"],
  ["op.decimate", "p = sphere(5, segs=16, rings=8) | decimate(0.5)"],
  ["op.unwrap", "p = cyl(5, 10) | unwrap(angle=45, margin=0.01)"],
  ["op.smooth_flat", "p = sphere(5) | flat()"],
  ["query.section", "p = box(20, 20, 10) | cut(cyl(3, 30))\nsection(p, 0.0)"],
  ["query.clearance", "a = box(10, 10, 10)\nb = box(10, 10, 10, at=(20, 0, 0))\nclearance(a, b)"],
];

const results = { cli_version: null, platform: process.platform, node: process.version, passed: 0, failed: 0, cases: {} };
const ver = spawnSync(process.execPath, [cli, "--version"], { encoding: "utf8" });
results.cli_version = (ver.stdout || "").trim();
for (const [name, code] of cases) {
  const t0 = performance.now();
  const r = spawnSync(process.execPath, [cli, "eval", "--strict", "--json", "-"], { input: code, encoding: "utf8", timeout: 30000 });
  const ms = +(performance.now() - t0).toFixed(1);
  let obs = null;
  try { obs = JSON.parse(r.stdout.trim().split("\n").pop()); } catch { /* non-json */ }
  const part = obs?.parts ? Object.values(obs.parts)[0] : null;
  const ok = r.status === 0 && obs?.ok === true;
  results.cases[name] = ok
    ? { status: r.status, ok: true, wall_ms: ms, engine_ms: obs.elapsed_ms, code_lines: code.split("\n").length,
        part: part ? { verts: part.verts, faces: part.faces, watertight: part.watertight, non_manifold_edges: part.non_manifold_edges, boundary_edges: part.boundary_edges, genus: part.genus, volume: part.volume, size: part.size, components: part.components } : null }
    : { status: r.status, ok: false, wall_ms: ms, error: (r.stderr || r.stdout || "").trim().split("\n").slice(0, 4).join(" / "), code };
  if (ok) results.passed++; else results.failed++;
}
fs.mkdirSync(path.dirname(outJson), { recursive: true });
fs.writeFileSync(outJson, JSON.stringify(results, null, 2));
console.log(`CAPABILITY_SMOKE passed=${results.passed} failed=${results.failed}`);
for (const [k, v] of Object.entries(results.cases)) console.log(`${v.ok ? "PASS" : "FAIL"} ${k}${v.ok ? ` WT=${v.part?.watertight} V=${v.part?.verts} F=${v.part?.faces} g=${v.part?.genus}` : ` :: ${v.error}`}`);