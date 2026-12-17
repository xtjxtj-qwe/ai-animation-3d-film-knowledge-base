#!/usr/bin/env node
/**
 * Normalize an official WorkBuddy Code CLI JSON result into the
 * TASK-SCULTA-02-AGENT-EXEC-02 usage record.
 *
 * Usage:
 *   node scripts/capture_usage.mjs <raw_result.json> <run_id> <out_record.json>
 *
 * Exit codes:
 *   0  CAPTURED_A_CLASS (platform input/output both present; platform total consistent,
 *      or total normalized as input + output when platform omitted total)
 *   2  invalid CLI arguments
 *   3  USAGE_UNAVAILABLE (usage missing, or input/output missing)
 *   4  invalid JSON / unreadable input
 *   5  USAGE_TOTAL_MISMATCH (platform input + output != platform total)
 *
 * Only platform-provided input/output usage is accepted as A-class. No local tokenizer
 * or self-estimated value is substituted for a missing field. Synthetic tests must
 * never be written into formal evidence directories.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const [rawPath, runId, outPath] = process.argv.slice(2);
if (!rawPath || !runId || !outPath) {
  console.error('Usage: node scripts/capture_usage.mjs <raw_result.json> <run_id> <out_record.json>');
  process.exit(2);
}

let rawBytes;
try {
  rawBytes = fs.readFileSync(rawPath);
} catch (error) {
  console.error(`Unable to read input JSON ${rawPath}: ${error.message}`);
  process.exit(4);
}
const rawSha256 = crypto.createHash('sha256').update(rawBytes).digest('hex');
let raw;
try {
  raw = JSON.parse(rawBytes.toString('utf8'));
} catch (error) {
  console.error(`Invalid JSON in ${rawPath}: ${error.message}`);
  process.exit(4);
}

function asTokenNumber(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (!Number.isInteger(value) || value < 0) return null;
  return value;
}

function firstNumber(...values) {
  for (const value of values) {
    const num = asTokenNumber(value);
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
const usage = (raw && typeof raw === 'object' && raw.usage && typeof raw.usage === 'object' && raw.usage) ||
  (directResult && directResult.usage && typeof directResult.usage === 'object' && directResult.usage) ||
  (raw && raw.message && raw.message.usage && typeof raw.message.usage === 'object' && raw.message.usage) ||
  null;

const platformInputTokens = usage
  ? firstNumber(usage.input_tokens, usage.prompt_tokens, usage.inputTokens, usage.promptTokens)
  : null;
const platformOutputTokens = usage
  ? firstNumber(usage.output_tokens, usage.completion_tokens, usage.outputTokens, usage.completionTokens)
  : null;
const platformTotalTokens = usage
  ? firstNumber(usage.total_tokens, usage.totalTokens)
  : null;
const computedTotalTokens = (platformInputTokens !== null && platformOutputTokens !== null)
  ? platformInputTokens + platformOutputTokens
  : null;

let evidenceStatus;
let exitCode;
let totalTokens = null;
let totalTokensSource = 'UNAVAILABLE';
let totalTokensIsPlatformRaw = false;
let totalTokensIsNormalizedComputed = false;
let totalConsistency = 'UNAVAILABLE';
let consistencyDetail = 'Platform usage is missing or input/output fields are missing.';

if (!usage) {
  evidenceStatus = 'USAGE_UNAVAILABLE';
  exitCode = 3;
  consistencyDetail = 'No platform usage object found in raw result.';
} else if (platformInputTokens === null || platformOutputTokens === null) {
  evidenceStatus = 'USAGE_UNAVAILABLE';
  exitCode = 3;
  const missing = [];
  if (platformInputTokens === null) missing.push('input_tokens');
  if (platformOutputTokens === null) missing.push('output_tokens');
  consistencyDetail = `Missing platform field(s): ${missing.join(', ')}. No estimate was substituted.`;
} else if (platformTotalTokens !== null) {
  if (platformTotalTokens === computedTotalTokens) {
    evidenceStatus = 'CAPTURED_A_CLASS';
    exitCode = 0;
    totalTokens = platformTotalTokens;
    totalTokensSource = 'platform_field';
    totalTokensIsPlatformRaw = true;
    totalConsistency = 'MATCH';
    consistencyDetail = `platform total_tokens (${platformTotalTokens}) === input_tokens (${platformInputTokens}) + output_tokens (${platformOutputTokens})`;
  } else {
    evidenceStatus = 'USAGE_TOTAL_MISMATCH';
    exitCode = 5;
    totalConsistency = 'MISMATCH';
    consistencyDetail = `platform total_tokens (${platformTotalTokens}) !== input_tokens (${platformInputTokens}) + output_tokens (${platformOutputTokens}) = ${computedTotalTokens}`;
  }
} else {
  evidenceStatus = 'CAPTURED_A_CLASS';
  exitCode = 0;
  totalTokens = computedTotalTokens;
  totalTokensSource = 'normalized_sum_of_platform_input_output';
  totalTokensIsPlatformRaw = false;
  totalTokensIsNormalizedComputed = true;
  totalConsistency = 'COMPUTED_FROM_INPUT_OUTPUT';
  consistencyDetail = `platform omitted total_tokens; normalized total_tokens = input_tokens (${platformInputTokens}) + output_tokens (${platformOutputTokens}) = ${computedTotalTokens}`;
}

const captured = evidenceStatus === 'CAPTURED_A_CLASS';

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

let usageSource;
if (captured) {
  usageSource = 'A_CLASS: official_runner_json_usage';
} else if (evidenceStatus === 'USAGE_TOTAL_MISMATCH') {
  usageSource = 'D_CLASS: INVALID_TOTAL_MISMATCH (not usable as A-class usage)';
} else {
  usageSource = 'D_CLASS: UNAVAILABLE (missing platform usage fields in raw result)';
}

const record = {
  run_id: runId,
  evidence_status: evidenceStatus,
  usage_class: captured ? 'A_CLASS' : 'D_CLASS',
  session_id: sessionId ?? 'UNAVAILABLE',
  model: model ?? 'UNAVAILABLE',
  input_tokens: captured ? platformInputTokens : 'UNAVAILABLE',
  output_tokens: captured ? platformOutputTokens : 'UNAVAILABLE',
  total_tokens: captured ? totalTokens : 'UNAVAILABLE',
  total_tokens_source: totalTokensSource,
  total_tokens_is_platform_raw: totalTokensIsPlatformRaw,
  total_tokens_is_normalized_computed: totalTokensIsNormalizedComputed,
  total_tokens_consistency: totalConsistency,
  consistency_detail: consistencyDetail,
  platform_input_tokens: platformInputTokens ?? 'UNAVAILABLE',
  platform_output_tokens: platformOutputTokens ?? 'UNAVAILABLE',
  platform_total_tokens: platformTotalTokens ?? 'UNAVAILABLE',
  computed_total_tokens: computedTotalTokens ?? 'UNAVAILABLE',
  usage_source: usageSource,
  extra_usage_fields: extraUsageFields,
  tool_calls: explicitToolCalls !== null ? toolCalls : (countedToolCalls > 0 ? countedToolCalls : 'UNAVAILABLE'),
  tool_calls_source: explicitToolCalls !== null ? 'platform_field' : (countedToolCalls > 0 ? 'counted_tool_use_blocks' : 'UNAVAILABLE'),
  captured_at: new Date().toISOString(),
  raw_result_file: path.relative(path.dirname(outPath), rawPath).replaceAll('\\', '/'),
  raw_result_sha256: rawSha256,
  normalization_rule: 'Platform total_tokens must equal input_tokens + output_tokens. If platform omits total_tokens, total is computed as input + output and explicitly marked normalized. Missing fields are UNAVAILABLE and never estimated. Extra platform fields are preserved without merging.'
};

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(record, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(record, null, 2));
process.exit(exitCode);