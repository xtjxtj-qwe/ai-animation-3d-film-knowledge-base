// Stage35 adapter registry. Each adapter reads its upstream archive read-only and emits a
// validated stage35-visualization-v1 payload.
import path from 'node:path';
import { REPO_ROOT } from './common.mjs';
import * as stage29 from './stage29_adapter.mjs';
import * as stage30 from './stage30_research_adapter.mjs';
import * as stage31 from './stage31_adapter.mjs';
import * as stage32 from './stage32_adapter.mjs';
import * as stage33 from './stage33_adapter.mjs';
import * as stage34 from './stage34_adapter.mjs';

export const ADAPTERS = {
  stage29: {
    module: stage29,
    process_id: stage29.PROCESS_ID,
    expected_truth: stage29.EXPECTED_TRUTH,
    default_source_path: stage29.DEFAULT_SOURCE_PATH,
    output_file: 'stage29_payload.json',
  },
  stage30: {
    module: stage30,
    process_id: stage30.PROCESS_ID,
    expected_truth: stage30.EXPECTED_TRUTH,
    default_source_path: stage30.DEFAULT_SOURCE_PATH,
    output_file: 'stage30_research_payload.json',
  },
  stage31: {
    module: stage31,
    process_id: stage31.PROCESS_ID,
    expected_truth: stage31.EXPECTED_TRUTH,
    default_source_path: stage31.DEFAULT_SOURCE_PATH,
    output_file: 'stage31_payload.json',
  },
  stage32: {
    module: stage32,
    process_id: stage32.PROCESS_ID,
    expected_truth: stage32.EXPECTED_TRUTH,
    default_source_path: stage32.DEFAULT_SOURCE_PATH,
    output_file: 'stage32_payload.json',
  },
  stage33: {
    module: stage33,
    process_id: stage33.PROCESS_ID,
    expected_truth: stage33.EXPECTED_TRUTH,
    default_source_path: stage33.DEFAULT_SOURCE_PATH,
    output_file: 'stage33_payload.json',
  },
  stage34: {
    module: stage34,
    process_id: stage34.PROCESS_ID,
    expected_truth: stage34.EXPECTED_TRUTH,
    default_source_path: stage34.DEFAULT_SOURCE_PATH,
    output_file: 'stage34_payload.json',
  },
};

export function buildAllPayloads(context = {}) {
  const results = [];
  for (const [key, entry] of Object.entries(ADAPTERS)) {
    const sourceFile = path.join(REPO_ROOT, entry.default_source_path);
    const payload = entry.module.adaptFromFile(sourceFile, { generated_at: context.generated_at });
    results.push({
      key,
      process_id: entry.process_id,
      adapter_version: payload.provenance.exporter_version,
      source_path: entry.default_source_path,
      source_sha256: payload.source.source_data_hash,
      status: payload.status,
      truth_label: payload.authenticity.truth_label,
      frames: payload.frames.length,
      channels: payload.channels.length,
      payload_hash: payload.provenance.payload_hash,
      payload,
    });
  }
  return results;
}
