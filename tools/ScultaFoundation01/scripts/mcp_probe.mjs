// Minimal stdio MCP client probe for sculta-mcp (newline-delimited JSON-RPC).
// Usage: node scripts/mcp_probe.mjs <out_dir>
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const outDir = process.argv[2];
const mcpEntry = path.join(root, ".sculta-env/node_modules/sculta-3d/bin/sculta-mcp.mjs");
const workRoot = path.join(root, "mcp_workspace");
fs.mkdirSync(workRoot, { recursive: true });

const child = spawn(process.execPath, [mcpEntry, "--root", workRoot], { stdio: ["pipe", "pipe", "pipe"] });
const transcript = [];
let nextId = 1;
const pending = new Map();
let buf = "";
child.stdout.on("data", (chunk) => {
  buf += chunk.toString("utf8");
  let idx;
  while ((idx = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch { msg = { raw: line }; }
    transcript.push({ dir: "recv", msg });
    if (msg.id !== undefined && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  }
});
child.stderr.on("data", (d) => transcript.push({ dir: "stderr", text: d.toString("utf8") }));

function request(method, params = {}, timeoutMs = 20000) {
  const id = nextId++;
  const payload = { jsonrpc: "2.0", id, method, params };
  transcript.push({ dir: "send", msg: payload });
  child.stdin.write(JSON.stringify(payload) + "\n");
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting for ${method} id=${id}`)), timeoutMs);
    pending.set(id, (m) => { clearTimeout(timer); resolve(m); });
  });
}
function notify(method, params = {}) {
  const payload = { jsonrpc: "2.0", method, params };
  transcript.push({ dir: "send", msg: payload });
  child.stdin.write(JSON.stringify(payload) + "\n");
}

const s = { root: workRoot, steps: {} };
try {
  s.steps.initialize = await request("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "sculta-foundation01-probe", version: "0.1.0" } });
  notify("notifications/initialized");
  s.steps.tools_list = await request("tools/list");
  fs.writeFileSync(path.join(outDir, "mcp_tools_list.json"), JSON.stringify(s.steps.tools_list, null, 2));

  const call = async (name, args) => {
    const r = await request("tools/call", { name, arguments: args });
    return r;
  };
  // 1) eval: build a flanged plate in strict mode, fused render/export in one call
  s.steps.eval = await call("eval", {
    code: 'units("mm")\nplate = box(40, 40, 8)\n  | cut(cyl(6, 16), at=(0,0,0))\n  | cut(cyl(3.2, 16), at=[(-13,-13,0),(13,-13,0),(-13,13,0),(13,13,0)])\n  | mat("steel", color=(0.55,0.68,0.85), metallic=0.9, roughness=0.25)',
    strict: true,
    out: ["mcp_plate.glb", "mcp_plate.png"],
    view: "iso",
    size: 512,
  });
  // 2) inspect: invariants + lint + features on named part
  s.steps.inspect = await call("inspect", { part: "plate", lint: true });
  s.steps.inspect_topic = await call("inspect", { topic: "deform" });
  // import via load() from outside the allowed root must be refused
  s.steps.eval_load_outside = await call("eval", { code: 'stolen = load("../../models/cube.glb")', strict: true });
  // 3) tx: checkpoint -> mutate -> rollback
  s.steps.tx_checkpoint = await call("tx", { action: "checkpoint", tag: "base" });
  s.steps.eval_bad = await call("eval", { code: "plate = plate | cut(cyl(50, 40))", strict: true });
  s.steps.tx_rollback = await call("tx", { action: "rollback", tag: "base" });
  s.steps.inspect_after_rollback = await call("inspect", { part: "plate" });
  // 4) export inside root and outside root (containment test)
  s.steps.export_inside = await call("export", { path: "mcp_export.glb", scene: true });
  s.steps.export_inside_step = await call("export", { path: "mcp_export.step", scene: true });
  s.steps.export_escape_relative = await call("export", { path: "../escape_probe.glb", scene: true });
  s.steps.export_escape_absolute = await call("export", { path: "C:/Windows/Temp/sculta_escape_probe.glb", scene: true });
  s.steps.export_png_inside = await call("export", { path: "mcp_view.png", view: "iso", size: 512 });
} catch (err) {
  s.error = String(err && err.stack || err);
}
child.kill();
fs.writeFileSync(path.join(outDir, "mcp_session.jsonl"), transcript.map((t) => JSON.stringify(t)).join("\n") + "\n");
fs.writeFileSync(path.join(outDir, "mcp_probe_summary.json"), JSON.stringify(s, null, 2));
console.log("MCP_PROBE_DONE");