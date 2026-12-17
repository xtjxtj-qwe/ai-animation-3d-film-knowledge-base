#!/usr/bin/env node
/**
 * Synthetic parser tests for scripts/capture_usage.mjs.
 *
 * All fixtures are created in the OS temporary directory and deleted afterwards.
 * They test parser behavior only and must NEVER be treated as real usage records
 * or written into evidence/usage/.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const captureScript = path.join(scriptDir, 'capture_usage.mjs');
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sculta-capture-usage-test-'));

const results = [];
function runCapture(caseName, rawContent, isJson = true) {
  const caseDir = path.join(tmpRoot, caseName);
  fs.mkdirSync(caseDir, { recursive: true });
  const rawPath = path.join(caseDir, 'raw.json');
  const outPath = path.join(caseDir, 'record.json');
  const rawBytes = Buffer.from(rawContent, 'utf8');
  fs.writeFileSync(rawPath, rawBytes);
  const proc = spawnSync(process.execPath, [captureScript, rawPath, `synthetic-${caseName}`, outPath], {
    encoding: 'utf8'
  });
  let record = null;
  if (fs.existsSync(outPath)) {
    record = JSON.parse(fs.readFileSync(outPath, 'utf8'));
  }
  return {
    rawSha256: crypto.createHash('sha256').update(rawBytes).digest('hex'),
    outExists: fs.existsSync(outPath),
    exitCode: proc.status,
    stdout: proc.stdout || '',
    stderr: proc.stderr || '',
    record
  };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function testCase(name, fn) {
  try {
    const detail = fn();
    results.push({ name, passed: true, detail });
    console.log(`PASS | ${name} | ${detail}`);
  } catch (error) {
    results.push({ name, passed: false, detail: error.message });
    console.log(`FAIL | ${name} | ${error.message}`);
  }
}

try {
  testCase('01_consistent_input_output_total', () => {
    const raw = JSON.stringify({
      session_id: 'synthetic-session-01',
      model: 'synthetic-model',
      usage: { input_tokens: 120, output_tokens: 45, total_tokens: 165, cache_read_input_tokens: 7, reasoning_tokens: 3 }
    });
    const r = runCapture('consistent', raw);
    assert(r.exitCode === 0, `exit code expected 0, got ${r.exitCode}`);
    assert(r.record && r.record.evidence_status === 'CAPTURED_A_CLASS', 'expected CAPTURED_A_CLASS');
    assert(r.record.usage_class === 'A_CLASS', 'expected usage_class A_CLASS');
    assert(r.record.input_tokens === 120 && r.record.output_tokens === 45 && r.record.total_tokens === 165, 'token values mismatch');
    assert(r.record.total_tokens_source === 'platform_field', 'expected platform_field source');
    assert(r.record.total_tokens_is_platform_raw === true && r.record.total_tokens_is_normalized_computed === false, 'platform raw flags mismatch');
    assert(r.record.total_tokens_consistency === 'MATCH', 'expected MATCH');
    assert(r.record.extra_usage_fields.cache_read_input_tokens === 7 && r.record.extra_usage_fields.reasoning_tokens === 3, 'extra usage fields not preserved');
    assert(r.record.raw_result_sha256 === r.rawSha256, 'raw SHA256 mismatch');
    return 'exit=0 status=CAPTURED_A_CLASS total=165 source=platform_field consistency=MATCH';
  });

  testCase('02_platform_total_mismatch', () => {
    const raw = JSON.stringify({
      session_id: 'synthetic-session-02',
      usage: { input_tokens: 120, output_tokens: 45, total_tokens: 166 }
    });
    const r = runCapture('mismatch', raw);
    assert(r.exitCode === 5, `exit code expected 5, got ${r.exitCode}`);
    assert(r.record && r.record.evidence_status === 'USAGE_TOTAL_MISMATCH', 'expected USAGE_TOTAL_MISMATCH');
    assert(r.record.usage_class === 'D_CLASS', 'mismatch must not be A_CLASS');
    assert(r.record.total_tokens_consistency === 'MISMATCH', 'expected MISMATCH');
    assert(r.record.total_tokens === 'UNAVAILABLE', 'mismatch total_tokens must be UNAVAILABLE');
    assert(r.record.platform_total_tokens === 166 && r.record.computed_total_tokens === 165, 'observed/computed mismatch diagnostics wrong');
    assert(r.record.usage_source.startsWith('D_CLASS: INVALID_TOTAL_MISMATCH'), 'usage_source should flag invalid mismatch');
    return 'exit=5 status=USAGE_TOTAL_MISMATCH consistency=MISMATCH platform_total=166 computed=165';
  });

  testCase('03_missing_input_tokens', () => {
    const raw = JSON.stringify({ usage: { output_tokens: 45, total_tokens: 45 } });
    const r = runCapture('missing_input', raw);
    assert(r.exitCode === 3, `exit code expected 3, got ${r.exitCode}`);
    assert(r.record && r.record.evidence_status === 'USAGE_UNAVAILABLE', 'expected USAGE_UNAVAILABLE');
    assert(r.record.input_tokens === 'UNAVAILABLE', 'input_tokens must be UNAVAILABLE');
    assert(r.record.output_tokens === 'UNAVAILABLE' && r.record.total_tokens === 'UNAVAILABLE', 'standard fields must be UNAVAILABLE when not captured');
    assert(r.record.platform_input_tokens === 'UNAVAILABLE' && r.record.platform_output_tokens === 45, 'platform diagnostics wrong');
    assert(r.record.consistency_detail.includes('input_tokens'), 'missing input not explained');
    return 'exit=3 status=USAGE_UNAVAILABLE input_tokens=UNAVAILABLE';
  });

  testCase('04_missing_output_tokens', () => {
    const raw = JSON.stringify({ usage: { input_tokens: 120, total_tokens: 120 } });
    const r = runCapture('missing_output', raw);
    assert(r.exitCode === 3, `exit code expected 3, got ${r.exitCode}`);
    assert(r.record && r.record.evidence_status === 'USAGE_UNAVAILABLE', 'expected USAGE_UNAVAILABLE');
    assert(r.record.output_tokens === 'UNAVAILABLE', 'output_tokens must be UNAVAILABLE');
    assert(r.record.platform_input_tokens === 120 && r.record.platform_output_tokens === 'UNAVAILABLE', 'platform diagnostics wrong');
    assert(r.record.consistency_detail.includes('output_tokens'), 'missing output not explained');
    return 'exit=3 status=USAGE_UNAVAILABLE output_tokens=UNAVAILABLE';
  });

  testCase('05_platform_omits_total_computes_normalized', () => {
    const raw = JSON.stringify({ usage: { input_tokens: 120, output_tokens: 45, cache_read_input_tokens: 7 } });
    const r = runCapture('no_total', raw);
    assert(r.exitCode === 0, `exit code expected 0, got ${r.exitCode}`);
    assert(r.record && r.record.evidence_status === 'CAPTURED_A_CLASS', 'expected CAPTURED_A_CLASS');
    assert(r.record.total_tokens === 165, 'expected computed total 165');
    assert(r.record.total_tokens_source === 'normalized_sum_of_platform_input_output', 'expected normalized source');
    assert(r.record.total_tokens_is_platform_raw === false && r.record.total_tokens_is_normalized_computed === true, 'normalized flags wrong');
    assert(r.record.total_tokens_consistency === 'COMPUTED_FROM_INPUT_OUTPUT', 'expected COMPUTED_FROM_INPUT_OUTPUT');
    assert(r.record.platform_total_tokens === 'UNAVAILABLE' && r.record.computed_total_tokens === 165, 'platform total should be UNAVAILABLE');
    assert(r.record.extra_usage_fields.cache_read_input_tokens === 7, 'extra field not preserved');
    return 'exit=0 status=CAPTURED_A_CLASS total=165 source=normalized_sum_of_platform_input_output platform_raw=false';
  });

  testCase('06_invalid_json', () => {
    const r = runCapture('invalid_json', '{not valid json');
    assert(r.exitCode === 4, `exit code expected 4, got ${r.exitCode}`);
    assert(r.outExists === false, 'no output record should be written for invalid JSON');
    assert(r.stderr.includes('Invalid JSON'), 'stderr should explain invalid JSON');
    return 'exit=4 output_file=absent stderr_contains=Invalid JSON';
  });

  testCase('07_usage_missing', () => {
    const raw = JSON.stringify({ session_id: 'synthetic-session-07', messages: [] });
    const r = runCapture('usage_missing', raw);
    assert(r.exitCode === 3, `exit code expected 3, got ${r.exitCode}`);
    assert(r.record && r.record.evidence_status === 'USAGE_UNAVAILABLE', 'expected USAGE_UNAVAILABLE');
    assert(r.record.input_tokens === 'UNAVAILABLE' && r.record.output_tokens === 'UNAVAILABLE' && r.record.total_tokens === 'UNAVAILABLE', 'all token fields must be UNAVAILABLE');
    assert(r.record.total_tokens_source === 'UNAVAILABLE' && r.record.total_tokens_consistency === 'UNAVAILABLE', 'source/consistency must be UNAVAILABLE');
    assert(r.record.usage_source.startsWith('D_CLASS: UNAVAILABLE'), 'expected D-class unavailable source');
    assert(r.record.raw_result_sha256 === r.rawSha256, 'raw SHA256 mismatch');
    return 'exit=3 status=USAGE_UNAVAILABLE all_token_fields=UNAVAILABLE';
  });

  testCase('08_total_string_rejected', () => {
    const raw = JSON.stringify({ usage: { input_tokens: 120, output_tokens: 45, total_tokens: '165' } });
    const r = runCapture('total_string', raw);
    assert(r.exitCode === 6, `exit code expected 6, got ${r.exitCode}`);
    assert(r.record && r.record.evidence_status === 'USAGE_TOTAL_INVALID', 'expected USAGE_TOTAL_INVALID');
    assert(r.record.usage_class === 'D_CLASS', 'string total must not be A_CLASS');
    assert(r.record.total_tokens === 'UNAVAILABLE' && r.record.total_tokens_consistency === 'INVALID', 'standard total/consistency wrong');
    assert(r.record.platform_total_tokens === 'UNAVAILABLE' && r.record.platform_total_tokens_raw === '165', 'raw invalid total diagnostics wrong');
    assert(r.record.invalid_total_tokens_reason.includes('string'), 'invalid reason should mention string');
    assert(r.record.usage_source.startsWith('D_CLASS: INVALID_TOTAL_FIELD'), 'usage_source should flag invalid total field');
    return 'exit=6 status=USAGE_TOTAL_INVALID raw="165" consistency=INVALID';
  });

  testCase('09_total_negative_rejected', () => {
    const raw = JSON.stringify({ usage: { input_tokens: 120, output_tokens: 45, total_tokens: -1 } });
    const r = runCapture('total_negative', raw);
    assert(r.exitCode === 6, `exit code expected 6, got ${r.exitCode}`);
    assert(r.record && r.record.evidence_status === 'USAGE_TOTAL_INVALID', 'expected USAGE_TOTAL_INVALID');
    assert(r.record.usage_class === 'D_CLASS', 'negative total must not be A_CLASS');
    assert(r.record.platform_total_tokens_raw === -1 && r.record.total_tokens === 'UNAVAILABLE', 'negative total diagnostics wrong');
    assert(r.record.invalid_total_tokens_reason.includes('negative'), 'invalid reason should mention negative');
    return 'exit=6 status=USAGE_TOTAL_INVALID raw=-1 consistency=INVALID';
  });

  testCase('10_total_decimal_rejected', () => {
    const raw = JSON.stringify({ usage: { input_tokens: 120, output_tokens: 45, total_tokens: 165.5 } });
    const r = runCapture('total_decimal', raw);
    assert(r.exitCode === 6, `exit code expected 6, got ${r.exitCode}`);
    assert(r.record && r.record.evidence_status === 'USAGE_TOTAL_INVALID', 'expected USAGE_TOTAL_INVALID');
    assert(r.record.usage_class === 'D_CLASS', 'decimal total must not be A_CLASS');
    assert(r.record.platform_total_tokens_raw === 165.5 && r.record.total_tokens === 'UNAVAILABLE', 'decimal total diagnostics wrong');
    assert(r.record.invalid_total_tokens_reason.includes('non-integer'), 'invalid reason should mention non-integer');
    return 'exit=6 status=USAGE_TOTAL_INVALID raw=165.5 consistency=INVALID';
  });

  testCase('11_total_null_rejected_not_omitted', () => {
    const raw = JSON.stringify({ usage: { input_tokens: 120, output_tokens: 45, total_tokens: null } });
    const r = runCapture('total_null', raw);
    assert(r.exitCode === 6, `exit code expected 6, got ${r.exitCode}`);
    assert(r.record && r.record.evidence_status === 'USAGE_TOTAL_INVALID', 'null total must be USAGE_TOTAL_INVALID, not omitted/normalized');
    assert(r.record.usage_class === 'D_CLASS', 'null total must not be A_CLASS');
    assert(r.record.total_tokens === 'UNAVAILABLE' && r.record.total_tokens_source === 'UNAVAILABLE', 'null total must not produce normalized total');
    assert(r.record.platform_total_tokens_raw === null && r.record.invalid_total_tokens_reason.includes('null'), 'null total diagnostics wrong');
    return 'exit=6 status=USAGE_TOTAL_INVALID raw=null not_normalized';
  });

  testCase('12_total_non_finite_rejected', () => {
    const raw = '{"usage":{"input_tokens":120,"output_tokens":45,"total_tokens":1e400}}';
    const r = runCapture('total_non_finite', raw);
    assert(r.exitCode === 6, `exit code expected 6, got ${r.exitCode}`);
    assert(r.record && r.record.evidence_status === 'USAGE_TOTAL_INVALID', 'expected USAGE_TOTAL_INVALID');
    assert(r.record.usage_class === 'D_CLASS', 'non-finite total must not be A_CLASS');
    assert(r.record.platform_total_tokens_raw === 'Infinity', 'non-finite total diagnostic wrong');
    assert(r.record.invalid_total_tokens_reason.includes('Infinity'), 'invalid reason should mention Infinity');
    return 'exit=6 status=USAGE_TOTAL_INVALID raw=Infinity consistency=INVALID';
  });
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}

const failed = results.filter((r) => !r.passed);
console.log(`SUMMARY total=${results.length} passed=${results.length - failed.length} failed=${failed.length} note="synthetic parser tests only; not real usage records"`);
process.exit(failed.length === 0 ? 0 : 1);