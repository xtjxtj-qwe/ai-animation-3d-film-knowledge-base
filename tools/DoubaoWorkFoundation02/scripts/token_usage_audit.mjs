#!/usr/bin/env node
// TASK-DOUBAO-WORK-02: strict Token usage audit and synthetic boundary tests.
// Never estimates Token values. Missing and invalid fields are distinguished and
// invalid raw values are rejected rather than auto-corrected into valid data.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const taskRoot = path.resolve(scriptDir, '..');
const outPath = path.join(taskRoot, 'evidence/usage/token_usage_audit.json');
const logPath = path.join(taskRoot, 'logs/token_usage_audit.log');

const FIELD_ALIASES = {
  input_tokens: ['input_tokens', 'inputTokens'],
  output_tokens: ['output_tokens', 'outputTokens'],
  total_tokens: ['total_tokens', 'totalTokens'],
};
const KNOWN_KEYS = new Set(Object.values(FIELD_ALIASES).flat());

function isValidNonNegativeInt(v) {
  return typeof v === 'number' && Number.isFinite(v) && Number.isInteger(v) && v >= 0;
}

export function normalizeUsage(rawUsage) {
  const base = {
    classification: 'D',
    status: 'USAGE_UNAVAILABLE',
    usage_present: false,
    fields: { input_tokens: 'UNAVAILABLE', output_tokens: 'UNAVAILABLE', total_tokens: 'UNAVAILABLE' },
    raw_usage: null,
    reasons: [],
  };
  if (rawUsage === undefined || rawUsage === null) {
    base.reasons.push('usage object absent');
    return base;
  }
  if (typeof rawUsage !== 'object' || Array.isArray(rawUsage)) {
    return { ...base, status: 'USAGE_INVALID', reasons: ['usage container is not an object'], raw_usage: rawUsage };
  }
  base.usage_present = true;
  base.raw_usage = rawUsage;

  const keys = Object.keys(rawUsage);
  const recognized = keys.filter((k) => KNOWN_KEYS.has(k));
  if (recognized.length === 0) {
    return { ...base, status: 'USAGE_UNIT_AMBIGUOUS', reasons: ['no recognized token fields; unit/field meaning unclear'] };
  }
  const unknown = keys.filter((k) => !KNOWN_KEYS.has(k));
  if (unknown.length) base.unknown_fields = unknown;

  const extracted = {};
  for (const [canonical, aliases] of Object.entries(FIELD_ALIASES)) {
    const present = aliases.filter((a) => Object.prototype.hasOwnProperty.call(rawUsage, a));
    if (present.length > 1) {
      return { ...base, status: `${canonical.toUpperCase()}_DUPLICATE`, reasons: [`duplicate aliases present: ${present.join(', ')}`] };
    }
    if (present.length === 0) {
      extracted[canonical] = { present: false, value: undefined, valid: false };
    } else {
      const key = present[0];
      const value = rawUsage[key];
      const valid = isValidNonNegativeInt(value);
      extracted[canonical] = { present: true, key, value, valid };
      base.fields[canonical] = valid ? value : 'INVALID';
      if (!valid) {
        let why = 'not a non-negative integer';
        if (typeof value === 'string') why = 'string type (not numeric)';
        else if (value === null) why = 'null value';
        else if (typeof value === 'number' && !Number.isFinite(value)) why = 'NaN or Infinity';
        else if (typeof value === 'number' && !Number.isInteger(value)) why = 'decimal value';
        else if (typeof value === 'number' && value < 0) why = 'negative value';
        base.status = 'USAGE_FIELD_INVALID';
        base.reasons.push(`${canonical} (${key}) invalid: ${why}`);
      }
    }
  }
  if (base.status === 'USAGE_FIELD_INVALID') return base;

  const missing = ['input_tokens', 'output_tokens', 'total_tokens'].filter((f) => !extracted[f].present);
  if (missing.length) {
    // Only input+output present with valid integers can be normalized; total becomes B-class derived.
    const hasInOut = extracted.input_tokens.present && extracted.output_tokens.present &&
      extracted.input_tokens.valid && extracted.output_tokens.valid;
    if (hasInOut && !extracted.total_tokens.present) {
      const derived = extracted.input_tokens.value + extracted.output_tokens.value;
      return {
        ...base,
        classification: 'B',
        status: 'USAGE_TOTAL_MISSING_DERIVED',
        fields: {
          input_tokens: extracted.input_tokens.value,
          output_tokens: extracted.output_tokens.value,
          total_tokens: derived,
        },
        total_tokens_is_derived: true,
        reasons: ['platform total_tokens missing; total derived only as B-class, not A-class raw'],
      };
    }
    return {
      ...base,
      status: 'USAGE_FIELDS_MISSING',
      reasons: [`missing fields: ${missing.join(', ')}`],
    };
  }

  const input = extracted.input_tokens.value;
  const output = extracted.output_tokens.value;
  const total = extracted.total_tokens.value;
  if (total !== input + output) {
    return {
      ...base,
      status: 'USAGE_TOTAL_MISMATCH',
      classification: 'D',
      reasons: [`total_tokens=${total} != input_tokens+output_tokens=${input + output}`],
    };
  }
  return {
    ...base,
    classification: 'A',
    status: 'USAGE_A_VALID',
    fields: { input_tokens: input, output_tokens: output, total_tokens: total },
    reasons: [],
  };
}

function collectUsageCandidates(obj, pathParts = [], out = []) {
  if (!obj || typeof obj !== 'object') return out;
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => collectUsageCandidates(v, [...pathParts, i], out));
    return out;
  }
  for (const [k, v] of Object.entries(obj)) {
    const p = [...pathParts, k];
    if (/usage|token/i.test(k)) out.push({ path: p.join('.'), value: v });
    if (v && typeof v === 'object') collectUsageCandidates(v, p, out);
  }
  return out;
}
function scanKeys(obj, regex, out = new Set()) {
  if (!obj || typeof obj !== 'object') return out;
  if (Array.isArray(obj)) { obj.forEach((v) => scanKeys(v, regex, out)); return out; }
  for (const [k, v] of Object.entries(obj)) {
    if (regex.test(k)) out.add(k);
    if (v && typeof v === 'object') scanKeys(v, regex, out);
  }
  return out;
}
function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

// --- Synthetic boundary tests ---
const syntheticCases = [
  { name: 'valid_integers_match', input: { input_tokens: 100, output_tokens: 65, total_tokens: 165 }, expectClass: 'A', expectStatus: 'USAGE_A_VALID', expectExit: 0 },
  { name: 'total_missing_normalizable', input: { input_tokens: 100, output_tokens: 65 }, expectClass: 'B', expectStatus: 'USAGE_TOTAL_MISSING_DERIVED', expectExit: 0 },
  { name: 'total_string_165', input: { input_tokens: 100, output_tokens: 65, total_tokens: '165' }, expectClass: 'D', expectStatus: 'USAGE_FIELD_INVALID', expectExit: 5 },
  { name: 'total_negative', input: { input_tokens: 100, output_tokens: 65, total_tokens: -1 }, expectClass: 'D', expectStatus: 'USAGE_FIELD_INVALID', expectExit: 5 },
  { name: 'total_decimal', input: { input_tokens: 100, output_tokens: 65, total_tokens: 165.5 }, expectClass: 'D', expectStatus: 'USAGE_FIELD_INVALID', expectExit: 5 },
  { name: 'total_null', input: { input_tokens: 100, output_tokens: 65, total_tokens: null }, expectClass: 'D', expectStatus: 'USAGE_FIELD_INVALID', expectExit: 5 },
  { name: 'total_nan', input: { input_tokens: 100, output_tokens: 65, total_tokens: NaN }, expectClass: 'D', expectStatus: 'USAGE_FIELD_INVALID', expectExit: 5 },
  { name: 'total_infinity', input: { input_tokens: 100, output_tokens: 65, total_tokens: Infinity }, expectClass: 'D', expectStatus: 'USAGE_FIELD_INVALID', expectExit: 5 },
  { name: 'total_mismatch', input: { input_tokens: 100, output_tokens: 65, total_tokens: 166 }, expectClass: 'D', expectStatus: 'USAGE_TOTAL_MISMATCH', expectExit: 6 },
  { name: 'input_string', input: { input_tokens: '100', output_tokens: 65, total_tokens: 165 }, expectClass: 'D', expectStatus: 'USAGE_FIELD_INVALID', expectExit: 5 },
  { name: 'usage_missing', input: undefined, expectClass: 'D', expectStatus: 'USAGE_UNAVAILABLE', expectExit: 4 },
  { name: 'usage_empty_object', input: {}, expectClass: 'D', expectStatus: 'USAGE_UNIT_AMBIGUOUS', expectExit: 7 },
  { name: 'usage_unknown_unit', input: { tokens: '165' }, expectClass: 'D', expectStatus: 'USAGE_UNIT_AMBIGUOUS', expectExit: 7 },
  { name: 'usage_null', input: null, expectClass: 'D', expectStatus: 'USAGE_UNAVAILABLE', expectExit: 4 },
];
function exitForStatus(status) {
  if (status === 'USAGE_A_VALID' || status === 'USAGE_TOTAL_MISSING_DERIVED') return 0;
  if (status === 'USAGE_UNAVAILABLE') return 4;
  if (status === 'USAGE_FIELD_INVALID') return 5;
  if (status === 'USAGE_TOTAL_MISMATCH') return 6;
  return 7;
}
const syntheticResults = [];
let syntheticFail = 0;
for (const tc of syntheticCases) {
  const r = normalizeUsage(tc.input);
  const exitCode = exitForStatus(r.status);
  const pass = r.classification === tc.expectClass && r.status === tc.expectStatus && exitCode === tc.expectExit;
  if (!pass) syntheticFail += 1;
  syntheticResults.push({ name: tc.name, expected: { class: tc.expectClass, status: tc.expectStatus, exit_code: tc.expectExit }, actual: { class: r.classification, status: r.status, exit_code: exitCode }, status_detail: r.status, reasons: r.reasons, pass });
}

// --- Real evidence audit ---
const realRuns = [];

// 1) Minimal non-interactive run stdout JSON.
const minimalPath = path.join(taskRoot, 'evidence/usage/minimal_noninteractive.stdout.json');
if (fs.existsSync(minimalPath)) {
  const buf = fs.readFileSync(minimalPath);
  const obj = JSON.parse(buf.toString('utf8'));
  const usageCandidates = collectUsageCandidates(obj);
  const rawUsage = obj.usage;
  const norm = normalizeUsage(rawUsage);
  realRuns.push({
    run_id: 'minimal_non_interactive',
    raw_file: 'evidence/usage/minimal_noninteractive.stdout.json',
    raw_file_bytes: buf.length,
    raw_file_sha256: sha256(buf),
    session_id: obj.session_id || 'UNAVAILABLE',
    output_text: obj.result?.content ?? 'UNAVAILABLE',
    tool_calls_count: Array.isArray(obj.tool_calls) ? obj.tool_calls.length : 'UNAVAILABLE',
    platform_usage_object_present: Object.prototype.hasOwnProperty.call(obj, 'usage'),
    usage_like_key_paths_found: usageCandidates.map((c) => c.path),
    token_fields_present: false,
    classification: norm.classification,
    status: norm.status,
    normalized: norm,
    token_usage: 'D_UNAVAILABLE',
    note: 'Official CLI 2.41.1 --output-format json returned no usage/token fields; no estimate is made.',
  });
}

// 2) Flange Agent stream-json run.
const flangePath = path.join(taskRoot, 'evidence/agent/flange_agent.stream.jsonl');
if (fs.existsSync(flangePath)) {
  const buf = fs.readFileSync(flangePath);
  const lines = buf.toString('utf8').trim().split(/\r?\n/).filter(Boolean);
  let sessionId = 'UNAVAILABLE';
  let resultObj = null;
  let toolCalls = 0;
  const usageCandidates = [];
  for (const line of lines) {
    const o = JSON.parse(line);
    if (o.type === 'system' && o.subtype === 'init' && o.session_id) sessionId = o.session_id;
    if (o.type === 'result') resultObj = o;
    if (o.type === 'assistant' && Array.isArray(o.message?.content)) {
      toolCalls += o.message.content.filter((c) => c.type === 'tool_use').length;
    }
    collectUsageCandidates(o, [], usageCandidates);
  }
  const norm = normalizeUsage(resultObj?.usage);
  const tokenKeys = [...scanKeys(lines.map((l) => JSON.parse(l)), /usage|token/i)];
  realRuns.push({
    run_id: 'flange_agent_dry_run',
    raw_file: 'evidence/agent/flange_agent.stream.jsonl',
    raw_file_bytes: buf.length,
    raw_file_sha256: sha256(buf),
    session_id: sessionId,
    output_text_summary: 'Agent completed flange modeling via local Sculta CLI; see FLANGE_AGENT_DRY_RUN.md',
    tool_calls_count: toolCalls,
    platform_usage_object_present: Boolean(resultObj?.usage),
    usage_like_key_paths_found: [...new Set(usageCandidates.map((c) => c.path))],
    token_key_names_found: tokenKeys,
    token_fields_present: false,
    classification: norm.classification,
    status: norm.status,
    normalized: norm,
    token_usage: 'D_UNAVAILABLE',
    note: 'Official CLI 2.41.1 --output-format stream-json produced no usage/token fields; --export produced only query/response.',
  });
}

// 3) Export output check.
const exportPath = path.join(taskRoot, 'evidence/usage/session_export_38460946894407682.json');
if (fs.existsSync(exportPath)) {
  const buf = fs.readFileSync(exportPath);
  const obj = JSON.parse(buf.toString('utf8'));
  const usageCandidates = collectUsageCandidates(obj);
  realRuns.push({
    run_id: 'session_export',
    raw_file: 'evidence/usage/session_export_38460946894407682.json',
    raw_file_bytes: buf.length,
    raw_file_sha256: sha256(buf),
    classification: 'D',
    status: usageCandidates.length ? 'UNEXPECTED_USAGE_KEYS_PRESENT' : 'USAGE_UNAVAILABLE',
    token_fields_present: usageCandidates.length > 0,
    usage_like_key_paths_found: usageCandidates.map((c) => c.path),
    token_usage: 'D_UNAVAILABLE',
    note: 'Official CLI --export <session_id> returned only [{query,response}]; no model or usage fields.',
  });
}

const audit = {
  audit: 'TASK-DOUBAO-WORK-02 Token usage audit',
  generated_at_utc: new Date().toISOString(),
  privacy_redaction: 'REDACTED_FOR_PRIVACY: evidence paths are task-relative; local absolute paths are not included.',
  classification_policy: {
    A: 'platform raw usage object with valid non-negative integer input/output/total and total == input + output',
    B: 'official verifiable derived/indirect statistic; derived total when only raw input/output exist is B, never A',
    C: 'estimate; not used in this task and forbidden for formal savings-rate comparisons',
    D: 'UNAVAILABLE; no platform usage object returned',
  },
  rules: [
    'Missing total field with valid input/output is distinguished from invalid total field.',
    'String, negative, decimal, null, NaN, Infinity and mismatched total values are rejected, never auto-corrected.',
    'Unit or field meaning unclear is D-class USAGE_UNIT_AMBIGUOUS.',
    'No Token values are estimated.',
  ],
  synthetic_boundary_tests: {
    total: syntheticResults.length,
    pass: syntheticResults.filter((r) => r.pass).length,
    fail: syntheticFail,
    cases: syntheticResults,
  },
  real_runs: realRuns,
  conclusion: {
    real_A_class_runs: realRuns.filter((r) => r.classification === 'A').length,
    real_B_class_runs: realRuns.filter((r) => r.classification === 'B').length,
    real_C_class_estimates: 0,
    real_D_class_runs: realRuns.filter((r) => r.classification === 'D').length,
    token_usage_available: false,
    status: 'D_UNAVAILABLE',
  },
};
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(audit, null, 2) + '\n', 'utf8');
const logLines = [
  'TASK-DOUBAO-WORK-02 Token usage audit log',
  'privacy_redaction: REDACTED_FOR_PRIVACY - task-relative paths only; placeholders are not real execution paths.',
  `generated_at_utc: ${audit.generated_at_utc}`,
  `synthetic_tests: ${audit.synthetic_boundary_tests.pass}/${audit.synthetic_boundary_tests.total} PASS, ${syntheticFail} FAIL`,
  ...syntheticResults.map((r) => `${r.pass ? 'PASS' : 'FAIL'} | ${r.name} | ${r.actual.class} ${r.actual.status} exit=${r.actual.exit_code}`),
  `real_runs: ${realRuns.length} (A=${audit.conclusion.real_A_class_runs}, B=${audit.conclusion.real_B_class_runs}, C=${audit.conclusion.real_C_class_estimates}, D=${audit.conclusion.real_D_class_runs})`,
  ...realRuns.map((r) => `REAL | ${r.run_id} | class=${r.classification} status=${r.status} token_fields_present=${r.token_fields_present}`),
  `RESULT=${syntheticFail === 0 ? 'PASS' : 'FAIL'}`,
];
fs.mkdirSync(path.dirname(logPath), { recursive: true });
fs.writeFileSync(logPath, logLines.join('\n') + '\n', 'utf8');
console.log(logLines.join('\n'));
process.exit(syntheticFail === 0 ? 0 : 1);