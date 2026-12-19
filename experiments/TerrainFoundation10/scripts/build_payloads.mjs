// Build all six Stage35 unified payloads from read-only upstream archives.
// Usage: node scripts/build_payloads.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADAPTERS, buildAllPayloads } from '../src/adapters/index.mjs';
import { EXPERIMENT_ROOT, sha256Hex, validatePayload } from '../src/adapters/common.mjs';

const OUT_DIR = path.join(EXPERIMENT_ROOT, 'outputs', 'payloads');
fs.mkdirSync(OUT_DIR, { recursive: true });

const generatedAt = process.env.STAGE35_GENERATED_AT || new Date().toISOString();
const results = buildAllPayloads({ generated_at: generatedAt });
const report = {
  schema: 'stage35-payload-build-report-v1',
  generated_at: generatedAt,
  upstream_files_modified: false,
  adapters: [],
};

for (const r of results) {
  const outPath = path.join(OUT_DIR, ADAPTERS[r.key].output_file);
  const text = JSON.stringify(r.payload, null, 2) + '\n';
  fs.writeFileSync(outPath, text, 'utf8');
  const roundTrip = JSON.parse(fs.readFileSync(outPath, 'utf8'));
  const validation = validatePayload(roundTrip);
  if (validation.status !== 'PASS') {
    console.error(`round-trip validation failed for ${r.key}:`, validation.errors.slice(0, 10));
    process.exit(1);
  }
  report.adapters.push({
    key: r.key,
    process_id: r.process_id,
    adapter_version: r.adapter_version,
    output_path: `experiments/TerrainFoundation10/outputs/payloads/${ADAPTERS[r.key].output_file}`,
    output_file_sha256: sha256Hex(text),
    payload_hash: r.payload_hash,
    source_path: r.source_path,
    source_sha256: r.source_sha256,
    status: r.status,
    truth_label: r.truth_label,
    frames: r.frames,
    channels: r.channels,
    round_trip_validation: validation.status,
    validation_checks: validation.checks.length,
  });
  console.log(`${r.key}: status=${r.status} truth=${r.truth_label} frames=${r.frames} channels=${r.channels} hash=${r.payload_hash.slice(0, 12)}… validation=${validation.status}`);
}

fs.writeFileSync(path.join(OUT_DIR, 'build_report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(`wrote ${results.length} payloads + build_report.json to ${path.relative(process.cwd(), OUT_DIR)}`);
