#!/usr/bin/env node
// TASK-DOUBAO-WORK-01: Inspect the local agent trace schema for provenance fields.
// Prints only schema/count metadata, never message text or tool argument values.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const tracePath = process.argv[2];
const outDir = process.argv[3];
if (!tracePath) {
  console.error('usage: node audit_session_trace.mjs <trajectory.jsonl> [out_dir]');
  process.exit(2);
}
if (!fs.existsSync(tracePath)) {
  console.error(`missing trace: ${tracePath}`);
  process.exit(2);
}

const raw = fs.readFileSync(tracePath);
const lines = raw.toString('utf8').split(/\r?\n/).filter((l) => l.trim().length > 0);
const topLevelKeyCounts = {};
const toolNameCounts = {};
const matchedKeyPaths = {};
const valueTypeCounts = {};
let parseErrors = 0;
let roleCounts = {};

const sensitiveKeyRegex = /usage|token|model|session[_-]?id|sessionId|conversation[_-]?id|request[_-]?id|run[_-]?id|trace[_-]?id/i;

function walk(value, pathParts, depth) {
  if (depth > 8) return;
  if (Array.isArray(value)) {
    // Sample only the first few array elements for schema variety.
    for (let i = 0; i < Math.min(value.length, 3); i++) {
      walk(value[i], [...pathParts, '[]'], depth + 1);
    }
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (sensitiveKeyRegex.test(k)) {
        const p = [...pathParts, k].join('.');
        matchedKeyPaths[p] = (matchedKeyPaths[p] || 0) + 1;
        const t = Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v;
        valueTypeCounts[p] = valueTypeCounts[p] || {};
        valueTypeCounts[p][t] = (valueTypeCounts[p][t] || 0) + 1;
      }
      walk(v, [...pathParts, k], depth + 1);
    }
  }
}

for (const line of lines) {
  let obj;
  try {
    obj = JSON.parse(line);
  } catch {
    parseErrors += 1;
    continue;
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) continue;
  for (const k of Object.keys(obj)) topLevelKeyCounts[k] = (topLevelKeyCounts[k] || 0) + 1;
  if (typeof obj.role === 'string') roleCounts[obj.role] = (roleCounts[obj.role] || 0) + 1;
  if (Array.isArray(obj.tool_calls)) {
    for (const tc of obj.tool_calls) {
      const name = tc?.function?.name || tc?.name || tc?.tool_name || '(unknown)';
      toolNameCounts[String(name)] = (toolNameCounts[String(name)] || 0) + 1;
    }
  }
  walk(obj, [], 0);
}

const result = {
  audit_type: 'local_agent_trajectory_schema_probe',
  privacy_redaction: 'REDACTED_FOR_PRIVACY: trace directory components are redacted; only basename and schema counts are emitted.',
  source_trace_basename: path.basename(tracePath),
  source_trace_kind: 'current agent workspace system/trajectory.jsonl (internal path components redacted)',
  note: 'Only key names, value types, and counts are emitted; message text and tool arguments are never copied.',
  generated_at_utc: new Date().toISOString(),
  file_bytes_snapshot: raw.length,
  file_sha256_snapshot: crypto.createHash('sha256').update(raw).digest('hex'),
  line_count: lines.length,
  json_parse_errors: parseErrors,
  top_level_key_counts: topLevelKeyCounts,
  role_counts: roleCounts,
  tool_call_name_counts: toolNameCounts,
  provenance_key_paths_found: matchedKeyPaths,
  provenance_key_value_types: valueTypeCounts,
  platform_token_usage_fields_found: Object.keys(matchedKeyPaths).some((p) => /usage|token/i.test(p)),
  model_or_session_fields_found: Object.keys(matchedKeyPaths).some((p) => /model|session|conversation/i.test(p)),
};

if (outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'session_trace_audit.json'), JSON.stringify(result, null, 2));
  const linesOut = [
    'TASK-DOUBAO-WORK-01 local trajectory schema audit',
    `source_basename: ${result.source_trace_basename}`,
    `generated_at_utc: ${result.generated_at_utc}`,
    `line_count: ${result.line_count} | bytes_snapshot: ${result.file_bytes_snapshot} | parse_errors: ${result.json_parse_errors}`,
    `top_level_keys: ${JSON.stringify(result.top_level_key_counts)}`,
    `roles: ${JSON.stringify(result.role_counts)}`,
    `tool_call_names: ${JSON.stringify(result.tool_call_name_counts)}`,
    `provenance_key_paths_found: ${JSON.stringify(result.provenance_key_paths_found)}`,
    `platform_token_usage_fields_found: ${result.platform_token_usage_fields_found}`,
    `model_or_session_fields_found: ${result.model_or_session_fields_found}`,
  ];
  fs.writeFileSync(path.join(outDir, 'session_trace_audit.log'), linesOut.join('\n') + '\n');
}
console.log(JSON.stringify(result, null, 2));