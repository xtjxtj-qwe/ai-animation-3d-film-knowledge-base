// Stage35 presentation-layer adapter common utilities.
// Adapters are strictly read-only towards upstream scientific data: they parse, verify,
// re-shape into stage35-visualization-v1 and never write back to upstream files.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  canonicalStringify,
  computePayloadHash,
  sha256Hex,
  validatePayload,
} from '../../visualization/schema/validate_payload.mjs';

export const ADAPTER_VERSION = 'stage35-adapter-1.0.0';
export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const EXPERIMENT_ROOT = path.resolve(HERE, '../..');
export const REPO_ROOT = path.resolve(HERE, '../../../..');

export class AdapterError extends Error {
  constructor(code, message, details = undefined) {
    super(message);
    this.name = 'AdapterError';
    this.code = code;
    this.details = details;
  }
}

export function assertCondition(cond, code, message, details = undefined) {
  if (!cond) throw new AdapterError(code, message, details);
}

export function sha256Buffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function sha256JsonString(value) {
  // Upstream internal hashes (Stage31 grid.dataHash, Stage32 grid.dataHash) are
  // defined as sha256(JSON.stringify(array)). Keep the exact same serialization.
  return sha256Hex(JSON.stringify(value));
}

export function repoRelative(absPath) {
  return path.relative(REPO_ROOT, absPath).split(path.sep).join('/');
}

/**
 * Read an upstream file, compute its SHA256 and parse JSON.
 * If opts.expected_sha256 is given and differs from the actual bytes hash,
 * the adapter refuses the input (hash tamper / stale source).
 */
export function readUpstream(filePath, opts = {}) {
  if (!fs.existsSync(filePath)) {
    throw new AdapterError('SOURCE_NOT_FOUND', `upstream file not found: ${filePath}`);
  }
  const raw = fs.readFileSync(filePath);
  const sha256 = sha256Buffer(raw);
  if (opts.expected_sha256 && opts.expected_sha256 !== sha256) {
    throw new AdapterError('HASH_MISMATCH', `upstream sha256 ${sha256} != expected ${opts.expected_sha256}`, {
      actual: sha256,
      expected: opts.expected_sha256,
    });
  }
  let json;
  try {
    json = JSON.parse(raw.toString('utf8'));
  } catch (e) {
    throw new AdapterError('INVALID_JSON', `upstream file is not valid JSON: ${filePath}: ${e.message}`);
  }
  return { path: filePath, relative_path: repoRelative(filePath), sha256, bytes: raw.length, json };
}

export function requireContext(ctx, requiredKeys) {
  assertCondition(ctx && typeof ctx === 'object', 'MISSING_CONTEXT', 'adapter context object is required');
  for (const k of requiredKeys) {
    assertCondition(
      typeof ctx[k] === 'string' && ctx[k].length > 0,
      'MISSING_CONTEXT_FIELD',
      `adapter context requires non-empty string field: ${k}`,
    );
  }
  assertCondition(/^[0-9a-f]{64}$/.test(ctx.file_sha256), 'INVALID_CONTEXT_HASH', 'context.file_sha256 must be 64-char lowercase hex sha256');
  assertCondition(/^[0-9a-f]{7,40}$/.test(ctx.commit_sha), 'INVALID_CONTEXT_COMMIT', 'context.commit_sha must be 7-40 char lowercase hex');
  if (ctx.expected_sha256 !== undefined) {
    assertCondition(
      ctx.expected_sha256 === ctx.file_sha256,
      'HASH_MISMATCH',
      `context.file_sha256 ${ctx.file_sha256} != expected_sha256 ${ctx.expected_sha256}`,
    );
  }
}

export function assertNumber(v, code, label) {
  assertCondition(typeof v === 'number' && Number.isFinite(v), code, `${label} must be a finite number, got ${JSON.stringify(v)}`);
  return v;
}

export function assertNumberArray(arr, expectedLength, code, label) {
  assertCondition(Array.isArray(arr), code, `${label} must be an array`);
  if (expectedLength !== undefined) {
    assertCondition(arr.length === expectedLength, code, `${label} length ${arr.length} != expected ${expectedLength}`);
  }
  assertCondition(arr.every((v) => typeof v === 'number' && Number.isFinite(v)), code, `${label} contains non-finite/non-number value`);
  return arr;
}

export function assertString(v, code, label) {
  assertCondition(typeof v === 'string' && v.length > 0, code, `${label} must be a non-empty string`);
  return v;
}

export function assertTruthLabel(actual, expected, code = 'TRUTH_DRIFT') {
  assertCondition(
    actual === expected,
    code,
    `truth label drift: upstream ${JSON.stringify(actual)} != expected ${JSON.stringify(expected)}`,
    { actual, expected },
  );
}

export function assertNotModifiedByDisplay(input) {
  if (Object.prototype.hasOwnProperty.call(input, 'scientific_data_modified_by_display')) {
    assertCondition(
      input.scientific_data_modified_by_display === false,
      'DISPLAY_MODIFIED_SCIENCE',
      'upstream payload declares scientific_data_modified_by_display !== false',
    );
  }
}

export function roundRect(s, decimals = 9) {
  return Number(s.toFixed(decimals));
}

/**
 * Attach provenance hash, run the executable stage35 validator and throw on failure.
 */
export function finalizePayload(payload, opts = {}) {
  assertCondition(payload && typeof payload === 'object', 'INVALID_PAYLOAD', 'payload must be an object');
  payload.provenance = payload.provenance || {};
  payload.provenance.exporter_version = payload.provenance.exporter_version || ADAPTER_VERSION;
  payload.provenance.generated_at = opts.generated_at || payload.provenance.generated_at || new Date().toISOString();
  payload.provenance.payload_hash = computePayloadHash(payload);
  const result = validatePayload(payload);
  if (result.status !== 'PASS') {
    throw new AdapterError('PAYLOAD_VALIDATION_FAILED', `generated payload failed stage35 validation: ${result.errors.slice(0, 8).join('; ')}`, {
      errors: result.errors,
      checks: result.checks,
    });
  }
  return payload;
}

export function buildSource({ stage, branch, commit_sha, source_path, source_schema, file_sha256, truth_label }) {
  return {
    stage,
    branch,
    commit_sha,
    source_path,
    source_schema,
    source_data_hash: file_sha256,
    truth_label,
  };
}

export function buildProvenance(file_sha256) {
  return {
    parent_hash: file_sha256,
    payload_hash: '',
    exporter_version: ADAPTER_VERSION,
    generated_at: '',
    upstream_file_sha256: file_sha256,
  };
}

export function buildGeometry1D({ gridLayout, width, dx_m, originX = 0, originY = 0, extentX, verticalMin, verticalMax, coordinateSystem, verticalExaggeration = 1 }) {
  assertCondition(verticalMax >= verticalMin, 'GEOMETRY_EXTENT_ORDER', 'vertical max < min');
  return {
    grid_layout: gridLayout,
    width,
    height: 1,
    dx_m,
    dy_m: 0,
    origin: { x_m: originX, y_m: originY },
    horizontal_extent_m: { x: extentX, y: 0 },
    vertical_extent_m: { min: verticalMin, max: verticalMax },
    coordinate_system: coordinateSystem,
    vertical_exaggeration: verticalExaggeration,
  };
}

export function scanMinMax(arrays) {
  let min = Infinity;
  let max = -Infinity;
  for (const arr of arrays) {
    for (const v of arr) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  return { min, max };
}

export function summarizeValidation(payload) {
  const res = validatePayload(payload);
  return { status: res.status, errors: res.errors, checks: res.checks.length, payload_hash: res.payload_hash, frames: res.frames };
}

export { computePayloadHash, validatePayload, canonicalStringify, sha256Hex };
