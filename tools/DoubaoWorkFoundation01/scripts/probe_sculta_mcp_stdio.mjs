#!/usr/bin/env node
// TASK-DOUBAO-WORK-01: Raw stdio liveness probe for the local Sculta MCP server.
// This is NOT a Doubao client MCP connection; it is a local process probe only.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const repoRoot = path.resolve(process.argv[2] || '.');
const outDir = path.resolve(process.argv[3] || path.join(repoRoot, 'tools/DoubaoWorkFoundation01/evidence/environment'));
const serverPath = path.join(repoRoot, 'tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta-mcp.mjs');
const pkgPath = path.join(repoRoot, 'tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/package.json');
const started = Date.now();
const result = {
  probe_id: 'sculta_mcp_raw_stdio_probe',
  privacy_redaction: 'REDACTED_FOR_PRIVACY: server_path is repository-relative; local absolute user/project paths are not written.',
  note: 'Raw local stdio JSON-RPC probe only; NOT a registered Doubao client MCP connector.',
  generated_at_utc: new Date().toISOString(),
  server_path: 'tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta-mcp.mjs',
  server_path_exists: fs.existsSync(serverPath),
  server_package_version: fs.existsSync(pkgPath) ? JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version : null,
  protocol_responses: [],
  errors: [],
};

function waitForResponse(id, child, pending, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    if (pending.has(id)) return resolve(pending.get(id));
    const timer = setTimeout(() => reject(new Error(`timeout waiting for response id=${id}`)), timeoutMs);
    pending.set(id, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } });
    child.once('exit', (code) => {
      if (!pending.has(id)) return;
      clearTimeout(timer);
      reject(new Error(`server exited early code=${code}`));
    });
  });
}

if (!result.server_path_exists) {
  result.errors.push('server path missing');
  result.elapsed_ms = Date.now() - started;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'sculta_mcp_stdio_probe.json'), JSON.stringify(result, null, 2));
  console.error('missing server path');
  process.exit(2);
}

const child = spawn(process.execPath, [serverPath], { cwd: outDir, stdio: ['pipe', 'pipe', 'pipe'] });
const pending = new Map();
let stderrText = '';
let stdoutText = '';
let buf = '';
child.stderr.on('data', (d) => { stderrText += d.toString(); });
child.stdout.on('data', (d) => {
  const s = d.toString();
  stdoutText += s;
  buf += s;
  let idx;
  while ((idx = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (!line) continue;
    try {
      const msg = JSON.parse(line);
      if (msg.id !== undefined && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        p.resolve(msg);
      }
    } catch (e) {
      result.errors.push(`non-JSON line: ${e.message}`);
    }
  }
});

function send(id, method, params) {
  const req = { jsonrpc: '2.0', id, method };
  if (params !== undefined) req.params = params;
  child.stdin.write(JSON.stringify(req) + '\n');
  return waitForResponse(id, child, pending);
}

try {
  const init = await send(1, 'initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'doubao-work-foundation-probe', version: '1.0' } });
  result.protocol_responses.push({ id: 1, method: 'initialize', response: init });
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  const list = await send(2, 'tools/list', {});
  const toolNames = Array.isArray(list?.result?.tools) ? list.result.tools.map((t) => t.name) : [];
  result.protocol_responses.push({ id: 2, method: 'tools/list', tool_names: toolNames, response: list });
  const inspect = await send(3, 'tools/call', { name: 'inspect', arguments: {} });
  result.protocol_responses.push({ id: 3, method: 'tools/call:inspect', response: inspect });
  // Redact nothing; server outputs only Spec/scene schema, expected non-sensitive.
  result.exit_expected = true;
} catch (e) {
  result.errors.push(String(e && e.stack || e));
  result.exit_expected = false;
} finally {
  try { child.stdin.end(); } catch {}
  await new Promise((resolve) => {
    const t = setTimeout(() => { try { child.kill(); } catch {} resolve(); }, 1500);
    child.once('exit', () => { clearTimeout(t); resolve(); });
  });
  if (!child.killed) { try { child.kill(); } catch {} }
}

result.elapsed_ms = Date.now() - started;
result.stderr_bytes = Buffer.byteLength(stderrText);
result.stderr_preview = stderrText.slice(0, 500);
result.stdout_bytes = Buffer.byteLength(stdoutText);
result.response_count = result.protocol_responses.length;
result.ok = result.response_count === 3 && result.errors.length === 0;
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'sculta_mcp_stdio_probe.json'), JSON.stringify(result, null, 2));
fs.writeFileSync(path.join(outDir, 'sculta_mcp_stdio_probe.stdout.txt'), stdoutText);
fs.writeFileSync(path.join(outDir, 'sculta_mcp_stdio_probe.stderr.txt'), stderrText);
const summary = [
  'TASK-DOUBAO-WORK-01 raw Sculta MCP stdio probe (NOT client MCP integration)',
  `generated_at_utc: ${result.generated_at_utc}`,
  `server_package_version: ${result.server_package_version}`,
  `ok: ${result.ok} | responses: ${result.response_count} | elapsed_ms: ${result.elapsed_ms}`,
  `tools_listed: ${JSON.stringify(result.protocol_responses.find((r) => r.method === 'tools/list')?.tool_names || [])}`,
  `errors: ${JSON.stringify(result.errors)}`,
].join('\n') + '\n';
fs.writeFileSync(path.join(outDir, 'sculta_mcp_stdio_probe.log'), summary);
console.log(summary);
process.exit(result.ok ? 0 : 1);