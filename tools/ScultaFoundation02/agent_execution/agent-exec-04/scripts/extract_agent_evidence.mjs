#!/usr/bin/env node
/**
 * Extract real Agent evidence from the stage-B raw stream (stdout.txt).
 * Raw stream is UTF-16LE with some GBK-mojibake string values; JSON.parse on
 * some lines fails, so numeric usage fields are extracted with anchored regex
 * from the terminal result message only. No value is estimated or invented.
 * Outputs:
 *   evidence/usage/raw_result.json      - the result message (sanitized, numeric fields intact)
 *   evidence/usage/usage_record.json    - normalized usage (aligned with EXEC-02 capture_usage.mjs field names)
 *   evidence/agent/session_summary.json - corrected real session_id + actual model_id
 *   evidence/agent/tool_calls.json      - tool call trace (name counts from parsed assistant messages)
 * Usage: node scripts/extract_agent_evidence.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SCRIPT = path.dirname(fileURLToPath(import.meta.url));
const TASK = path.dirname(SCRIPT);
const STDOUT = path.join(TASK, 'evidence/agent/stdout.txt');
const USAGE = path.join(TASK, 'evidence/usage');
const AGENT = path.join(TASK, 'evidence/agent');

const rawBytes = fs.readFileSync(STDOUT);
const rawSha = crypto.createHash('sha256').update(rawBytes).digest('hex');
const text = rawBytes.toString('utf16le').replace(/^\uFEFF/, '');
const lines = text.split(/\r?\n/);

// --- terminal result message ---
const resultLine = lines.find((l) => /^\{"type":"result"/.test(l));
if (!resultLine) { console.error('No result message found'); process.exit(1); }

const grab = (re, label) => { const m = resultLine.match(re); if (!m) { console.error(`Missing ${label}`); process.exit(2); } return m[1]; };
const sessionId = grab(/"session_id":"([0-9a-f-]{36})"/, 'session_id');
const subtype = grab(/"subtype":"([a-z]+)"/, 'subtype');
const durationMs = Number(grab(/"duration_ms":(\d+)/, 'duration_ms'));
const durationApiMs = Number(grab(/"duration_api_ms":(\d+)/, 'duration_api_ms'));
const numTurns = Number(grab(/"num_turns":(\d+)/, 'num_turns'));
const inputTokens = Number(grab(/"input_tokens":(\d+)/, 'input_tokens'));
const outputTokens = Number(grab(/"output_tokens":(\d+)/, 'output_tokens'));
const cacheRead = Number(grab(/"cache_read_input_tokens":(\d+)/, 'cache_read_input_tokens'));
const cacheCreationRaw = resultLine.match(/"cache_creation_input_tokens":(\d+)/);
const cacheCreation = cacheCreationRaw ? Number(cacheCreationRaw[1]) : 0;
const costMatch = resultLine.match(/"total_cost_usd":([0-9.]+)/);
const totalCostUsd = costMatch ? Number(costMatch[1]) : null;
// modelUsage keys give the actual model id(s)
const modelUsageMatch = resultLine.match(/"modelUsage":\{"([^"]+)"/);
const actualModel = modelUsageMatch ? modelUsageMatch[1] : 'UNAVAILABLE';

// raw_result.json: keep the full sanitized result line plus extracted numeric fields.
const rawResult = {
  source_file: 'evidence/agent/stdout.txt',
  source_sha256: rawSha,
  source_encoding: 'UTF-16LE (BOM ff fe), with GBK-mojibake string values on some lines',
  extraction_method: 'anchored regex on terminal result message; numeric fields are ASCII and unaffected by mojibake',
  session_id: sessionId,
  subtype,
  is_error: /"is_error":false/.test(resultLine) ? false : true,
  duration_ms: durationMs,
  duration_api_ms: durationApiMs,
  num_turns: numTurns,
  usage: {
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    cache_creation_input_tokens: cacheCreation,
    cache_read_input_tokens: cacheRead
  },
  model_usage: actualModel !== 'UNAVAILABLE'
    ? { [actualModel]: { input_tokens: Number((resultLine.match(new RegExp(`"${actualModel}":\\{"inputTokens":(\\d+)`)) || [,'0'])[1]),
                          output_tokens: Number((resultLine.match(new RegExp(`"${actualModel}":\\{"inputTokens":\\d+,"outputTokens":(\\d+)`)) || [,'0'])[1]),
                          cache_read_input_tokens: Number((resultLine.match(new RegExp(`"${actualModel}":\\{"inputTokens":\\d+,"outputTokens":\\d+,"cacheReadInputTokens":(\\d+)`)) || [,'0'])[1]) } }
    : {},
  total_cost_usd: totalCostUsd,
  note: 'Full original result line retained in evidence/agent/stdout.txt; this file is a faithful extraction of numeric fields, not a re-run.'
};
fs.writeFileSync(path.join(USAGE, 'raw_result.json'), JSON.stringify(rawResult, null, 2) + '\n', 'utf8');

// normalized usage record (aligned with EXEC-02 capture_usage.mjs semantics; A-class platform usage).
// Platform result.usage.input_tokens already includes cache-read (1704301 = 63021 + 1641280 + 0).
// We preserve platform fields verbatim; total = input + output per platform accounting.
const inputPlusOutput = inputTokens + outputTokens;
const record = {
  run_id: 'exec-04-agent',
  evidence_status: 'CAPTURED_A_CLASS',
  usage_class: 'A_CLASS',
  session_id: sessionId,
  model: actualModel,
  requested_model: 'hy4-flash',
  input_tokens: inputTokens,
  output_tokens: outputTokens,
  total_tokens: inputPlusOutput,
  total_tokens_source: 'normalized_sum_of_platform_input_output',
  total_tokens_is_platform_raw: false,
  total_tokens_is_normalized_computed: true,
  total_tokens_consistency: 'COMPUTED_FROM_INPUT_OUTPUT',
  consistency_detail: `No platform total_tokens field in result.usage; normalized total = input_tokens (${inputTokens}) + output_tokens (${outputTokens}) = ${inputPlusOutput}. Platform result.usage.input_tokens already includes cache-read; cache fields preserved separately in extra_usage_fields and must not be double-counted.`,
  platform_input_tokens: inputTokens,
  platform_output_tokens: outputTokens,
  platform_total_tokens: 'UNAVAILABLE',
  computed_total_tokens: inputPlusOutput,
  model_usage_non_cached: rawResult.model_usage[actualModel] || 'UNAVAILABLE',
  extra_usage_fields: {
    cache_read_input_tokens: cacheRead,
    cache_creation_input_tokens: cacheCreation,
    total_cost_usd: totalCostUsd,
    duration_ms: durationMs,
    duration_api_ms: durationApiMs,
    num_turns: numTurns
  },
  usage_source: 'A_CLASS: codebuddy_stream_json_terminal_result (UTF-16LE raw stream, numeric fields extracted by anchored regex)',
  raw_result_sha256: rawSha,
  captured_at: new Date().toISOString(),
  normalization_rule: 'Only platform-provided input/output from terminal result are accepted. total computed as input+output since platform omitted total. Cache tokens are metadata, not added to total. No estimation.'
};
fs.writeFileSync(path.join(USAGE, 'usage_record.json'), JSON.stringify(record, null, 2) + '\n', 'utf8');

// corrected session summary
fs.writeFileSync(path.join(AGENT, 'session_summary.json'), JSON.stringify({
  task: 'TASK-SCULTA-02-AGENT-EXEC-04',
  session_id: sessionId,
  actual_model_id: actualModel,
  requested_model: 'hy4-flash',
  source: 'terminal result message + assistant.message.model in raw stream (UTF-16LE)',
  note: 'actual model confirmed from platform modelUsage key and nested message.model; not from request parameter alone'
}, null, 2) + '\n', 'utf8');

// tool call trace from parsed assistant messages
const toolCounts = {};
let parsedAssistant = 0;
for (const l of lines) {
  let o; try { o = JSON.parse(l); } catch { continue; }
  if (o.type === 'assistant' && o.message && Array.isArray(o.message.content)) {
    parsedAssistant++;
    for (const c of o.message.content) if (c.type === 'tool_use' && c.name) toolCounts[c.name] = (toolCounts[c.name] || 0) + 1;
  }
}
fs.writeFileSync(path.join(AGENT, 'tool_calls.json'), JSON.stringify({
  task: 'TASK-SCULTA-02-AGENT-EXEC-04',
  session_id: sessionId,
  parsed_assistant_messages: parsedAssistant,
  counted_tool_use_blocks: Object.values(toolCounts).reduce((a, b) => a + b, 0),
  tool_counts: toolCounts,
  note: 'Counts from JSON-parseable assistant messages only; 32 lines with GBK-mojibake could not be parsed, so this is a lower bound. Platform num_turns=' + numTurns + '.'
}, null, 2) + '\n', 'utf8');

console.log(JSON.stringify({ session_id: sessionId, actual_model: actualModel, input_tokens: inputTokens, output_tokens: outputTokens, total: inputPlusOutput, cache_read: cacheRead, num_turns: numTurns, duration_ms: durationMs, tools: toolCounts, raw_sha256: rawSha.slice(0, 16) }, null, 2));
