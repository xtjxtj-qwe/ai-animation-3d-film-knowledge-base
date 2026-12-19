// Stage30 / ERO-02 research adapter: R0_RESEARCH stage -> stage35-visualization-v1 (research_only).
// Stage30 has NO solver and NO numeric outputs. This adapter only exposes research catalog metadata
// (documents, algorithms, tools, GAPs, capability status). It refuses numeric channels/grids so that
// no solver result can be manufactured by the presentation layer.
import fs from 'node:fs';
import path from 'node:path';
import {
  ADAPTER_VERSION,
  assertCondition,
  assertTruthLabel,
  buildProvenance,
  buildSource,
  finalizePayload,
  readUpstream,
  requireContext,
  sha256Buffer,
} from './common.mjs';

export const PROCESS_ID = 'stage30';
export const PROCESS_NAME = 'Stage30 / ERO-02 hydraulic erosion and fluvial geomorphology research (R0 research only)';
export const EXPECTED_TRUTH = 'R0_RESEARCH';
export const EXPECTED_SOURCE_SCHEMA = 'stage30-docs-check-json';
export const DEFAULT_BRANCH = 'learning/terrain-foundation-05';
export const DEFAULT_COMMIT = 'ac61dabbaf710233470267dbb91a32dc57e4b43f';
export const DEFAULT_SOURCE_PATH = 'experiments/TerrainFoundation05/validation/stage30_docs_check.json';

export const REQUIRED_DOCUMENTS = [
  'README.md',
  'STAGE30_REPORT.md',
  'STAGE30_RUNOFF_RESEARCH.md',
  'STAGE30_RIVER_GEOMORPHOLOGY.md',
  'STAGE30_EROSION_MODELS.md',
  'STAGE30_TOOLS_RESEARCH.md',
  'STAGE30_3D_VISUALIZATION_DESIGN.md',
  'STAGE30_TECHNICAL_ASSESSMENT.md',
  'STAGE30_REFERENCES.md',
  'STAGE30_GAP.md',
  'evidence/EVIDENCE_INDEX.md',
];

const TOOL_CATALOG = ['Landlab', 'CAESAR-Lisflood', 'CHILD', 'Badlands', 'FastScape', 'GRASS', 'WhiteboxTools', 'Whitebox Next Gen'];
const ALGORITHM_KEYWORDS = [
  { key: 'USLE/RUSLE', pattern: /USLE|RUSLE/ },
  { key: 'Stream Power Law (SPL)', pattern: /Stream Power|SPL/ },
  { key: 'Shields / Meyer-Peter-Muller', pattern: /Shields|Meyer-Peter|MPM/ },
  { key: 'Exner equation', pattern: /Exner/ },
  { key: 'Shallow-water / overland flow', pattern: /浅水|overland|Saint Venant/i },
  { key: 'Manning roughness closure', pattern: /Manning/ },
];

function parseGaps(gapDocContent) {
  const gaps = [];
  const lines = gapDocContent.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!/^\|\s*GAP-\d+\s*\|/.test(trimmed)) continue;
    const parts = trimmed.split('|').map((s) => s.trim());
    // ['', 'GAP-208', title, domain, date, priority, status, detail, '']
    const id = parts[1];
    if (!id || gaps.some((g) => g.id === id)) continue;
    gaps.push({
      id,
      title: parts[2] || '',
      domain: parts[3] || '',
      date: parts[4] || '',
      priority: parts[5] || '',
      status: parts[6] || '',
      detail: parts[7] || '',
    });
  }
  return gaps;
}

function docByPath(documents, p) {
  return documents.find((d) => d.path === p) || null;
}

export function adapt(input, context = {}) {
  requireContext(context, ['branch', 'commit_sha', 'source_path', 'file_sha256']);
  assertCondition(input && typeof input === 'object', 'INVALID_INPUT', 'Stage30 input must be an object');

  // Explicitly refuse numeric claims: R0 research cannot emit channels, frames or a numeric grid.
  if (Array.isArray(input.declared_channels) && input.declared_channels.length > 0) {
    assertCondition(false, 'RESEARCH_NO_NUMERIC_CHANNELS', 'R0_RESEARCH payload must not declare numeric channels');
  }
  if (input.declared_geometry && input.declared_geometry.grid_layout !== 'none') {
    assertCondition(false, 'RESEARCH_LAYOUT_MUST_BE_NONE', `R0_RESEARCH payload grid_layout must be none, got ${JSON.stringify(input.declared_geometry.grid_layout)}`);
  }

  const dc = input.docs_check;
  assertCondition(dc && typeof dc === 'object', 'MISSING_FIELD', 'Stage30 docs_check is missing');
  for (const k of ['stage', 'truthfulness_level', 'total', 'passed', 'failed', 'ok', 'checks', 'checked_branch', 'checked_content_head', 'baseline', 'scope']) {
    assertCondition(Object.prototype.hasOwnProperty.call(dc, k), 'MISSING_FIELD', `docs_check missing required field ${k}`);
  }
  assertTruthLabel(dc.truthfulness_level, EXPECTED_TRUTH);
  assertCondition(Array.isArray(dc.checks), 'MISSING_FIELD', 'docs_check.checks must be an array');
  assertCondition(
    dc.ok === true && dc.failed === 0 && dc.total === dc.passed && dc.checks.length === dc.total,
    'INCONSISTENT_RESEARCH_CHECK',
    `docs_check not consistent: total=${dc.total} passed=${dc.passed} failed=${dc.failed} ok=${dc.ok} checks=${dc.checks.length}`,
  );

  const documents = input.documents;
  assertCondition(Array.isArray(documents) && documents.length > 0, 'MISSING_FIELD', 'Stage30 documents array is missing');
  const docMeta = [];
  for (const rel of REQUIRED_DOCUMENTS) {
    const doc = docByPath(documents, rel);
    assertCondition(doc && typeof doc.content === 'string' && doc.content.length > 0, 'MISSING_FIELD', `Stage30 required document missing or empty: ${rel}`);
    assertCondition(/^[0-9a-f]{64}$/.test(doc.sha256 || ''), 'MISSING_FIELD', `Stage30 document sha256 missing: ${rel}`);
    const computed = sha256Buffer(Buffer.from(doc.content, 'utf8'));
    assertCondition(computed === doc.sha256, 'DOC_HASH_MISMATCH', `Stage30 document ${rel} content hash ${computed} != recorded ${doc.sha256}`, { actual: computed, recorded: doc.sha256 });
    docMeta.push({ path: `experiments/TerrainFoundation05/${rel}`, bytes: Buffer.byteLength(doc.content, 'utf8'), sha256: doc.sha256 });
  }

  const gapDoc = docByPath(documents, 'STAGE30_GAP.md').content;
  const toolsDoc = docByPath(documents, 'STAGE30_TOOLS_RESEARCH.md').content;
  const modelsDoc = docByPath(documents, 'STAGE30_EROSION_MODELS.md').content;
  const readmeDoc = docByPath(documents, 'README.md').content;

  const gaps = parseGaps(gapDoc);
  assertCondition(gaps.length > 0, 'MISSING_FIELD', 'no GAP rows parsed from STAGE30_GAP.md');
  for (const id of ['GAP-208', 'GAP-209', 'GAP-210', 'GAP-211', 'GAP-212', 'GAP-213', 'GAP-214']) {
    assertCondition(gaps.some((g) => g.id === id), 'MISSING_FIELD', `Stage30 GAP ${id} not found in STAGE30_GAP.md`);
  }

  const tools = TOOL_CATALOG.map((name) => ({
    name,
    documented: toolsDoc.toLowerCase().includes(name.toLowerCase()),
    runtime_status: 'not_installed_not_run_in_stage30',
  }));

  const algorithms = ALGORITHM_KEYWORDS.map(({ key, pattern }) => ({
    name: key,
    documented: pattern.test(modelsDoc),
    implementation_status: 'research_documented_not_implemented',
  }));

  const payload = {
    schema_version: 'stage35-visualization-v1',
    scene_id: 'stage30-research-catalog',
    process_id: PROCESS_ID,
    process_name: PROCESS_NAME,
    status: 'research_only',
    source: buildSource({
      stage: 30,
      branch: context.branch,
      commit_sha: context.commit_sha,
      source_path: context.source_path,
      source_schema: EXPECTED_SOURCE_SCHEMA,
      file_sha256: context.file_sha256,
      truth_label: EXPECTED_TRUTH,
    }),
    geometry: {
      grid_layout: 'none',
      width: 0,
      height: 0,
      dx_m: 0,
      dy_m: 0,
      origin: { x_m: 0, y_m: 0 },
      horizontal_extent_m: { x: 0, y: 0 },
      vertical_extent_m: { min: 0, max: 0 },
      coordinate_system: 'not_applicable_research_only',
      vertical_exaggeration: 1,
    },
    physical_time: {
      start_s: 0,
      end_s: 0,
      dt_s: 0,
      time_scale: 1,
      frame_count: 0,
      time_basis: 'no_numeric_time_series_research_only',
    },
    animation_time: { fps: 0, frame_count: 0, duration_s: 0 },
    channels: [],
    frames: [],
    ledger: {
      status: 'unavailable',
      unit: null,
      initial: null,
      input: null,
      output: null,
      erosion: null,
      deposition: null,
      final: null,
      residual: null,
      closure_equation: null,
      note: 'Stage30 is R0_RESEARCH: no solver, no mass ledger, no numeric outputs. Only research catalog metadata is exposed.',
    },
    authenticity: {
      truth_label: EXPECTED_TRUTH,
      calibration_status: 'NOT_APPLICABLE_RESEARCH_STAGE',
      limitations: [
        'Stage30 is R0_RESEARCH (research / knowledge organization / tool assessment); no erosion solver was implemented.',
        'No numeric fields, time series, grids or solver outputs exist in Stage30 and none are fabricated here.',
        'Tools (Landlab / CAESAR-Lisflood / CHILD / Badlands / FastScape / GRASS / Whitebox) were documented only, not installed or run.',
        'GAP-208 to GAP-214 remain OPEN; research completion does not close or upgrade any capability.',
        'No physical validation or engineering validation.',
      ],
    },
    provenance: buildProvenance(context.file_sha256),
    process_metadata: {
      adapter: { name: 'stage30_research_adapter', version: ADAPTER_VERSION },
      capability_status: {
        solver_implemented: false,
        numerical_validation: false,
        tool_install_or_run: false,
        numeric_channels_emitted: false,
        stage_status: 'archived_research_stage',
        note: 'Stage30 is a research stage; Stage35 only re-exposes its research catalog. No solver result is manufactured.',
      },
      docs_check_summary: {
        stage: dc.stage,
        task: dc.task ?? null,
        checked_at_utc: dc.checked_at_utc ?? null,
        checked_content_head: dc.checked_content_head,
        checked_branch: dc.checked_branch,
        baseline: dc.baseline,
        scope: dc.scope,
        truthfulness_level: dc.truthfulness_level,
        total: dc.total,
        passed: dc.passed,
        failed: dc.failed,
        ok: dc.ok,
        scope_note: dc.scope_note ?? null,
      },
      research_documents: docMeta,
      algorithms,
      tools,
      gaps,
      boundary_notes: [
        'D8 contributing area is geometric catchment area, not water discharge.',
        'Height-field change is not sediment transport without explicit volume-solid mass conversion and conservation boundaries.',
        'Geometry deformation is not real hydraulic erosion simulation.',
        'GIS hydrological tools are not landscape evolution models (LEM).',
        'Stage30 must not be used as numeric input for Stage35 terrain animation.',
      ],
      readme_boundary_detected: {
        has_R0_RESEARCH: readmeDoc.includes('R0_RESEARCH'),
        has_no_solver_statement: /不开发完整侵蚀算法/.test(readmeDoc),
      },
    },
  };

  return finalizePayload(payload, { generated_at: context.generated_at });
}

export function loadStage30Documents(stageDir) {
  const documents = [];
  for (const rel of REQUIRED_DOCUMENTS) {
    const abs = path.join(stageDir, rel);
    assertCondition(fs.existsSync(abs), 'SOURCE_NOT_FOUND', `Stage30 document not found: ${abs}`);
    const raw = fs.readFileSync(abs);
    documents.push({ path: rel, sha256: sha256Buffer(raw), content: raw.toString('utf8') });
  }
  return documents;
}

export function adaptFromFile(docsCheckPath, context = {}) {
  const up = readUpstream(docsCheckPath, { expected_sha256: context.expected_sha256 });
  const stageDir = context.stage_dir || path.resolve(path.dirname(docsCheckPath), '..');
  const documents = context.documents || loadStage30Documents(stageDir);
  return adapt({ docs_check: up.json, documents }, {
    ...context,
    branch: context.branch || DEFAULT_BRANCH,
    commit_sha: context.commit_sha || DEFAULT_COMMIT,
    source_path: context.source_path || up.relative_path,
    file_sha256: up.sha256,
    expected_sha256: undefined,
  });
}
