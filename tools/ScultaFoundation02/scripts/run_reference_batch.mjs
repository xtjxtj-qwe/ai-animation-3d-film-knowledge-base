// TASK-SCULTA-02: Engine-level reference batch (NOT the 36 Agent sessions).
// Runs 3 objects x 2 engines x 3 repeats in independent directories and records raw CLI output + timing + hashes.
// Usage: node scripts/run_reference_batch.mjs
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const repoRoot = path.resolve(root, "../..");
const modelsSculta = path.join(root, "models/sculta");
const modelsBlender = path.join(root, "models/blender");
const runsRoot = path.join(root, "evidence/raw/reference_engine_runs");
const cli = path.resolve(root, "../ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta.mjs");
const blenderBin = process.env.BLENDER_BIN || "C:\\Program Files\\Blender Foundation\\Blender 4.5\\blender.exe";
const objectList = ["flange", "gearshaft", "bearing_housing"];

function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}
function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

const runs = [];
fs.mkdirSync(runsRoot, { recursive: true });

for (const engine of ["sculta", "blender"]) {
  for (const model of objectList) {
    for (let rep = 1; rep <= 3; rep++) {
      const id = `REF-${engine.toUpperCase()}-${model.toUpperCase()}-0${rep}`;
      const runDir = path.join(runsRoot, id);
      fs.rmSync(runDir, { recursive: true, force: true });
      fs.mkdirSync(runDir, { recursive: true });
      let command, args, stdout, stderr, exitCode, wallMs;
      const outputs = [];
      const t0 = performance.now();
      if (engine === "sculta") {
        const script = path.join(modelsSculta, `${model}.sculta`);
        const outGlb = path.join(runDir, `${model}.glb`);
        const outStep = path.join(runDir, `${model}.step`);
        const outStl = path.join(runDir, `${model}.stl`);
        args = [cli, "eval", "--strict", "--json", "--critique", "--scene",
          "--out", outGlb, "--out", outStep, "--out", outStl, script];
        const res = spawnSync(process.execPath, args, { cwd: runDir, encoding: "utf8", timeout: 120000 });
        wallMs = +(performance.now() - t0).toFixed(2);
        stdout = res.stdout || ""; stderr = res.stderr || ""; exitCode = res.status;
        fs.writeFileSync(path.join(runDir, "eval_output.json"), stdout);
        if (stderr) fs.writeFileSync(path.join(runDir, "stderr.log"), stderr);
        for (const f of [outGlb, outStep, outStl]) if (fs.existsSync(f)) outputs.push({ file: path.basename(f), bytes: fs.statSync(f).size, sha256: sha256(f) });
        let parsed = null;
        try { parsed = JSON.parse(stdout); } catch {}
        writeJson(path.join(runDir, "meta.json"), {
          run_id: id, kind: "reference_engine_run", mode: "N/A_REFERENCE", engine, model, repeat: rep,
          command: `node ${args.join(" ")}`, exit_code: exitCode, wall_ms: wallMs,
          cli_elapsed_ms: parsed?.elapsed_ms ?? null, outputs,
        });
      } else {
        const script = path.join(modelsBlender, `${model}.py`);
        args = ["-b", "--factory-startup", "--python", script, "--", "--out-dir", runDir, "--prefix", model];
        const res = spawnSync(blenderBin, args, { cwd: runDir, encoding: "utf8", timeout: 180000 });
        wallMs = +(performance.now() - t0).toFixed(2);
        stdout = res.stdout || ""; stderr = res.stderr || ""; exitCode = res.status;
        fs.writeFileSync(path.join(runDir, "blender.log"), stdout + (stderr ? "\n[stderr]\n" + stderr : ""));
        for (const f of [path.join(runDir, `${model}.glb`), path.join(runDir, `${model}.stl`)]) if (fs.existsSync(f)) outputs.push({ file: path.basename(f), bytes: fs.statSync(f).size, sha256: sha256(f) });
        const reportLines = stdout.split(/\r?\n/).filter((l) => l.includes("[BLENDER_MODEL]"));
        writeJson(path.join(runDir, "meta.json"), {
          run_id: id, kind: "reference_engine_run", mode: "N/A_REFERENCE", engine, model, repeat: rep,
          command: `blender ${args.join(" ")}`, exit_code: exitCode, wall_ms: wallMs,
          report_lines: reportLines, outputs,
        });
      }
      const meta = JSON.parse(fs.readFileSync(path.join(runDir, "meta.json"), "utf8"));
      runs.push({ run_id: id, engine, model, repeat: rep, exit_code: exitCode, wall_ms: wallMs, outputs: outputs.map((o) => ({ file: o.file, bytes: o.bytes, sha256: o.sha256 })) });
      console.log(id, `exit=${exitCode}`, `wall=${wallMs}ms`, outputs.map((o) => `${o.file}:${o.bytes}`).join(" "));
    }
  }
}

const summary = {
  kind: "engine_reference_batch",
  note: "Engine-only deterministic reference runs for geometry/timing reproducibility. NOT the 36 Agent benchmark sessions; modes A-Cold/B-Skill require independent Agent sessions and real token usage, which are BLOCKED in this execution environment.",
  counts: { total: runs.length, sculta: runs.filter((r) => r.engine === "sculta").length, blender: runs.filter((r) => r.engine === "blender").length },
  runs,
};
writeJson(path.join(runsRoot, "reference_summary.json"), summary);
console.log("REFERENCE_BATCH_DONE", runs.length);