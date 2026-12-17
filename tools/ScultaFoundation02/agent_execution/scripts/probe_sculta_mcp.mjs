// Minimal stdio MCP probe for the local sculta-mcp server.
// This only verifies that the MCP server process can initialize, list tools and run a tiny eval/inspect.
// It does NOT prove that the current Agent runtime can discover or call Sculta MCP.
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const outDir = path.join(root, "evidence/environment_probe/sculta_mcp_stdio");
const mcpRoot = path.join(outDir, "mcp_root");
const mcpEntry = path.resolve(root, "../../ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta-mcp.mjs");
fs.mkdirSync(mcpRoot, { recursive: true });

const child = spawn(process.execPath, [mcpEntry, "--root", mcpRoot], { stdio: ["pipe", "pipe", "pipe"] });
const transcript = [];
const pending = new Map();
let nextId = 1;
let buf = "";
let stderr = "";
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
child.stderr.on("data", (d) => { stderr += d.toString("utf8"); transcript.push({ dir: "stderr", text: d.toString("utf8") }); });
function request(method, params = {}, timeoutMs = 30000) {
  const id = nextId++;
  const payload = { jsonrpc: "2.0", id, method, params };
  transcript.push({ dir: "send", msg: payload });
  child.stdin.write(JSON.stringify(payload) + "\n");
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting for ${method} id=${id}`)), timeoutMs);
    pending.set(id, (m) => { clearTimeout(timer); resolve(m); });
  });
}
const summary = { probe_id: "sculta_mcp_stdio", recorded_at: new Date().toISOString(), mcp_entry_exists: fs.existsSync(mcpEntry), steps: {}, output_files: [] };
try {
  const init = await request("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "sculta02-agent-exec-environment-probe", version: "0.1.0" } });
  summary.steps.initialize = { ok: !!init.result, serverInfo: init.result?.serverInfo ?? null };
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized", params: {} }) + "\n");
  const list = await request("tools/list");
  summary.steps.tools_list = { ok: Array.isArray(list.result?.tools), tool_names: (list.result?.tools ?? []).map((t) => t.name) };
  const evalCode = 'units("mm")\nprobe = box(20, 20, 5) | cut(cyl(4, 10), at=(0,0,0))';
  const ev = await request("tools/call", { name: "eval", arguments: { code: evalCode, strict: true, out: ["mcp_probe.glb"] } });
  summary.steps.eval = { ok: !ev.result?.isError, isError: !!ev.result?.isError, content_preview: JSON.stringify(ev.result?.content ?? ev.error ?? null).slice(0, 600) };
  const insp = await request("tools/call", { name: "inspect", arguments: { part: "probe", lint: true } });
  summary.steps.inspect = { ok: !insp.result?.isError, isError: !!insp.result?.isError, content_preview: JSON.stringify(insp.result?.content ?? insp.error ?? null).slice(0, 600) };
  const glb = path.join(mcpRoot, "mcp_probe.glb");
  if (fs.existsSync(glb)) {
    summary.output_files.push({ file: "mcp_root/mcp_probe.glb", bytes: fs.statSync(glb).size, sha256: crypto.createHash("sha256").update(fs.readFileSync(glb)).digest("hex") });
  }
} catch (err) {
  summary.error = String(err && err.stack || err);
} finally {
  child.kill();
  fs.writeFileSync(path.join(outDir, "mcp_transcript.jsonl"), transcript.map((t) => JSON.stringify(t)).join("\n") + "\n");
  fs.writeFileSync(path.join(outDir, "mcp_probe_result.json"), JSON.stringify(summary, null, 2) + "\n");
  console.log(JSON.stringify(summary, null, 2));
}
if (summary.error || !summary.steps.initialize?.ok || !summary.steps.tools_list?.ok || !summary.steps.eval?.ok || !summary.steps.inspect?.ok) process.exit(1);