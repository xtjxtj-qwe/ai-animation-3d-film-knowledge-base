#!/usr/bin/env node
/**
 * Normalize an official WorkBuddy Code CLI JSON result into the
 * TASK-SCULTA-02-AGENT-EXEC-02 usage record.
 *
 * Usage:
 *   node scripts/capture_usage.mjs <raw_result.json> <run_id> <out_record.json>
 *
 * Only platform-provided usage (A-class) is accepted as official. If input/output
 * token fields are absent, the record is written with status USAGE_UNAVAILABLE and
 * the process exits with code 3. No local tokenizer or self-estimated values are
 * substituted.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const [rawPath, runId, outPath] = process.argv.slice(2);
if (!rawPath || !runId || !outPath) {
  console.error('Usage: node scripts/capture_usage.mjs <raw_result.json> <run_id> <out_record.json>');
  process.exit(2);
}

const rawBytes = fs.readFileSync(rawPath);
const rawSha256 = crypto.createHash('sha256').update(rawBytes).digest('hex');
let raw;
try {
  raw = JSON.parse(rawBytes.toString('utf8'));
} catch (error) {
  console.error(`Invalid JSON in ${rawPath}: ${error.message}`);
  process.exit(4);
}

function asNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function firstNumber(...values) {
  for (const value of values) {
    const num = asNumber(value);
    if (num !== null) return num;
  }
  return null;
}

function firstString(...values) {
  for (const value of values) {
    if (typeof value === 'string' && value.length > 0) return value;
  }
  return null;
}

function countToolUses(node, seen = new Set()) {
  if (!node || typeof node !== 'object' || seen.has(node)) return 0;
  seen.add(node);
  let count = 0;
  if (node.type === 'tool_use' || node.type === 'function_call') count += 1;
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) {
      for (const item of value) count += countToolUses(item, seen);
    } else if (value && typeof value === 'object') {
      count += countToolUses(value, seen);
    }
  }
  return count;
}

const directResult = raw && typeof raw === 'object' && raw.result && typeof raw.result === 'object' ? raw.result : null;
const usage = (raw && typeof raw.usage === 'object' && raw.usage) ||
  (directResult && typeof directResult.usage === 'object' && directResult.usage) ||
  (raw && raw.message && typeof raw.message.usage === 'object' && raw.message.usage) ||
  null;

let inputTokens = null;
let outputTokens = null;
let totalTokens = null;
let usageAavailable = false;
if (usage) {
  inputTokens = firstNumber(usage.input_tokens, usage.prompt_tokens, usage.inputTokens, usage.promptTokens);
  outputTokens = firstNumber(usage.output_tokens, usage.completion_tokens, usage.outputTokens, usage.completionTokens);
  totalTokens = firstNumber(usage.total_tokens, usage.totalTokens);
  if (totalTokens === null && inputTokens !== null && outputTokens !== null) {
    totalTokens = inputTokens + outputTokens;
  }
  usageAavailable = inputTokens !== null && outputTokens !== null && totalTokens !== null;
}

const sessionId = firstString(
  raw.session_id,
  raw.sessionId,
  directResult && directResult.session_id,
  directResult && directResult.sessionId
);
const model = firstString(
  raw.model,
  raw.model_name,
  raw.modelName,
  directResult && directResult.model,
  directResult && directResult.model_name,
  directResult && directResult.modelName
);
const explicitToolCalls = firstNumber(
  raw.tool_calls,
  raw.toolCalls,
  directResult && directResult.tool_calls,
  directResult && directResult.toolCalls
);
const countedToolCalls = countToolUses(raw);
const toolCalls = explicitToolCalls !== null ? explicitToolCalls : countedToolCalls;

const reservedKeys = new Set([
  'input_tokens', 'output_tokens', 'total_tokens',
  'prompt_tokens', 'completion_tokens',
  'inputTokens', 'outputTokens', 'totalTokens',
  'promptTokens', 'completionTokens'
]);
const extraUsageFields = {};
if (usage) {
  for (const [key, value] of Object.entries(usage)) {
    if (!reservedKeys.has(key)) extraUsageFields[key] = value;
  }
}

const record = {
  run_id: runId,
  evidence_status: usageAavailable ? 'CAPTURED_A_CLASS' : 'USAGE_UNAVAILABLE',
  session_id: sessionId ?? 'UNAVAILABLE',
  model: model ?? 'UNAVAILABLE',
  input_tokens: usageAavailable ? inputTokens : 'UNAVAILABLE',
  output_tokens: usageAavailable ? outputTokens : 'UNAVAILABLE',
  total_tokens: usageAavailable ? totalTokens : 'UNAVAILABLE',
  usage_source: usageAavailable
    ? 'A_CLASS: official_runner_json_usage'
    : 'D_CLASS: UNAVAILABLE (no platform usage fields in raw result)',
  extra_usage_fields: extraUsageFields,
  tool_calls: explicitToolCalls !== null ? toolCalls : (countedToolCalls > 0 ? countedToolCalls : 'UNAVAILABLE'),
  tool_calls_source: explicitToolCalls !== null ? 'platform_field' : (countedToolCalls > 0 ? 'counted_tool_use_blocks' : 'UNAVAILABLE'),
  captured_at: new Date().toISOString(),
  raw_result_file: path.relative(path.dirname(outPath), rawPath).replaceAll('\\', '/'),
  raw_result_sha256: rawSha256,
  normalization_rule: 'total_tokens = input_tokens + output_tokens when platform omits total_tokens; extra platform fields preserved without merging'
};

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(record, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(record, null, 2));
process.exit(usageAavailable ? 0 : 3);