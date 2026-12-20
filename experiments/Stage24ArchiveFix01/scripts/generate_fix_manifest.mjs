import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const BASE = '64695f2ce0a5394559ef5afaeb89d3544ab83136';
const MANIFEST_REL = 'experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_MANIFEST.json';
const FIX_SCHEMA = 'stage24-official-archive-manifest-v2';
const FIX_TASK = 'TASK-STAGE24-ARCHIVE-FIX-01';
const now = new Date().toISOString();
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
const gitBuf = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 64 * 1024 * 1024 });
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const stagedBlob = (p) => {
  const buf = gitBuf('show', `:${p}`);
  return { bytes: buf.length, sha256: sha256(buf) };
};

const manifestAbs = path.join(root, MANIFEST_REL);
const m = JSON.parse(fs.readFileSync(manifestAbs, 'utf8'));
const old = JSON.parse(git('show', `${BASE}:${MANIFEST_REL}`));
const oldByPath = new Map();
for (const key of ['stage24_original_course_assets', 'stage24_independent_review_assets', 'archive_status_revision_files', 'files']) {
  for (const row of old[key] || []) oldByPath.set(row.path, row);
}

const originalGeneratedAt = m.generated_at_utc;

function refreshExistingRows(rows) {
  return rows.map((row) => {
    const cur = stagedBlob(row.path);
    const oldRow = oldByPath.get(row.path);
    const changed = !oldRow || oldRow.bytes !== cur.bytes || oldRow.sha256 !== cur.sha256;
    const out = { ...row, ...cur };
    if (changed) {
      out.fix_task_modified = true;
      out.original_bytes_before_fix = oldRow ? oldRow.bytes : null;
      out.original_sha256_before_fix = oldRow ? oldRow.sha256 : null;
      out.original_generated_at_utc = oldRow ? oldRow.generated_at_utc : null;
      out.original_archive_version = oldRow ? oldRow.archive_version : null;
      out.archive_version = `${oldRow ? oldRow.archive_version : row.archive_version} + ${FIX_TASK} final-head/manifest consistency revision`;
      out.archive_source = `${row.archive_source}; final SHA/byte/hash consistency revision by ${FIX_TASK} on fix/stage24-archive-fix-01 based on ${BASE}`;
      out.generated_at_utc = now;
    } else {
      out.fix_task_modified = false;
    }
    return out;
  });
}

m.stage24_original_course_assets = refreshExistingRows(m.stage24_original_course_assets || []);
m.stage24_independent_review_assets = refreshExistingRows(m.stage24_independent_review_assets || []);
m.archive_status_revision_files = refreshExistingRows(m.archive_status_revision_files || []);
m.files = refreshExistingRows(m.files || []);

const fixExcluded = new Set([
  'experiments/Stage24ArchiveFix01/STAGE24_MANIFEST_CONSISTENCY.json',
  'experiments/Stage24ArchiveFix01/STAGE24_MANIFEST_CONSISTENCY_REPORT.md',
]);
const policyPath = '00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md';
const stagedFiles = git('ls-files').trim().split(/\r?\n/).filter(Boolean);
if (!stagedFiles.includes(policyPath)) {
  throw new Error('Workspace policy file not staged; stage it before generating manifest.');
}
const fixPaths = [
  ...stagedFiles.filter((p) => p.startsWith('experiments/Stage24ArchiveFix01/') && !fixExcluded.has(p)),
  policyPath,
];

function classifyFixRow(p) {
  if (p === '00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md') {
    return {
      category: 'workspace_storage_policy_document',
      asset_group: 'project_workspace_policy',
      stage: 'Project-wide',
      archive_source: `${FIX_TASK} WP-B04; workspace storage policy for all subsequent Agent tasks`,
    };
  }
  if (p.includes('/evidence/legacy_external/')) {
    return {
      category: 'transferred_legacy_evidence_file',
      asset_group: 'historical_external_verification_output',
      stage: 'Stage24-archive-fix',
      archive_source: `Historical Stage24 predecessor verification output transferred from E: drive to project drive by ${FIX_TASK}; hash-verified transfer, not newly executed in this fix task`,
    };
  }
  if (p.startsWith('experiments/Stage24ArchiveFix01/scripts/')) {
    return {
      category: 'archive_fix_script',
      asset_group: 'reproducible_audit_or_manifest_script',
      stage: 'Stage24-archive-fix',
      archive_source: `${FIX_TASK}; branch fix/stage24-archive-fix-01 based on archive HEAD ${BASE}`,
    };
  }
  if (p.includes('/evidence/')) {
    if (p.endsWith('.json')) {
      return {
        category: 'archive_fix_machine_readable_evidence',
        asset_group: 'fix_evidence_json',
        stage: 'Stage24-archive-fix',
        archive_source: `${FIX_TASK}; branch fix/stage24-archive-fix-01 based on archive HEAD ${BASE}`,
      };
    }
    return {
      category: 'archive_fix_evidence_file',
      asset_group: 'fix_evidence_text',
      stage: 'Stage24-archive-fix',
      archive_source: `${FIX_TASK}; branch fix/stage24-archive-fix-01 based on archive HEAD ${BASE}`,
    };
  }
  if (p.endsWith('/README.md')) {
    return {
      category: 'archive_fix_readme',
      asset_group: 'fix_directory_readme',
      stage: 'Stage24-archive-fix',
      archive_source: `${FIX_TASK}; branch fix/stage24-archive-fix-01 based on archive HEAD ${BASE}`,
    };
  }
  if (p.endsWith('.md')) {
    return {
      category: 'archive_fix_report_or_ledger',
      asset_group: 'fix_report_markdown',
      stage: 'Stage24-archive-fix',
      archive_source: `${FIX_TASK}; branch fix/stage24-archive-fix-01 based on archive HEAD ${BASE}`,
    };
  }
  if (p.endsWith('.json')) {
    return {
      category: 'archive_fix_machine_readable_evidence',
      asset_group: 'fix_audit_json',
      stage: 'Stage24-archive-fix',
      archive_source: `${FIX_TASK}; branch fix/stage24-archive-fix-01 based on archive HEAD ${BASE}`,
    };
  }
  throw new Error(`Unclassified fix path: ${p}`);
}

m.stage24_archive_fix01_evidence = fixPaths.map((p) => {
  const cur = stagedBlob(p);
  const meta = classifyFixRow(p);
  return {
    path: p,
    bytes: cur.bytes,
    sha256: cur.sha256,
    category: meta.category,
    asset_group: meta.asset_group,
    revision_type: null,
    stage: meta.stage,
    archive_source: meta.archive_source,
    archive_version: FIX_TASK,
    generated_at_utc: now,
    hash_method: m.hash_method,
    fix_task_modified: true,
  };
});

m.manifest_schema = FIX_SCHEMA;
m.task_id = 'TASK-STAGE24-OFFICIAL-ARCHIVE-01';
m.fix_task_id = FIX_TASK;
m.archive_date_local = '2026-12-20';
m.timezone = 'Asia/Shanghai (UTC+8)';
m.archive_branch = 'archive/stage24-bridge-foundation-01';
m.archive_source = `archive/stage24-bridge-foundation-01@${BASE}`;
m.archive_content_commit_sha = 'ebe4d408d339a29fbe5749613dafdecf2e9ce7c3';
m.finalization_predecessor_commit_sha = BASE;
m.archive_commit_sha = 'ebe4d408d339a29fbe5749613dafdecf2e9ce7c3';
m.archive_commit_sha_semantics = 'First-stage archive content commit ebe4d408d339a29fbe5749613dafdecf2e9ce7c3; NOT the final archive branch HEAD and NOT used as final_archive_head.';
m.final_archive_head = BASE;
m.final_archive_head_semantics = 'Verified remote HEAD of archive/stage24-bridge-foundation-01; this is the second-stage finalization/metadata-sync commit (child of archive content commit ebe4d40...), verified externally in experiments/Stage24ArchiveFix01/STAGE24_FINAL_REMOTE_HEAD_VERIFICATION.md.';
m.archive_branch_remote_head_verified_sha = BASE;
m.archive_branch_remote_head_verification_report = 'experiments/Stage24ArchiveFix01/STAGE24_FINAL_REMOTE_HEAD_VERIFICATION.md';
m.fix_branch = 'fix/stage24-archive-fix-01';
m.fix_branch_base_sha = BASE;
m.fix_branch_final_head_policy = 'The fix commit SHA is not written inside files of the same commit to avoid Git self-reference; it is verified and recorded externally after push, never fabricated inside this manifest.';
m.manifest_consistency_result_path = 'experiments/Stage24ArchiveFix01/STAGE24_MANIFEST_CONSISTENCY.json';
m.original_manifest_generated_at_utc = originalGeneratedAt;
m.generated_at_utc = now;
m.fix_manifest_generated_at_utc = now;

m.protected_remote_reference_shas = {
  ...m.protected_remote_reference_shas,
  'archive/stage24-bridge-foundation-01': BASE,
  'learning/bridge-foundation-02': '7af74da443627712e10b94d992b08f886a38a01f',
  'audit/stage24-status-verification-01': '91135816a9c46475521b7c9d4c33eec468550478',
};

m.category_definitions = {
  ...m.category_definitions,
  archive_fix_readme: 'README added by TASK-STAGE24-ARCHIVE-FIX-01 under experiments/Stage24ArchiveFix01/; archive-fix evidence, never original Stage24 course asset.',
  archive_fix_report_or_ledger: 'Reports, verification records, audit tables or ledger added by TASK-STAGE24-ARCHIVE-FIX-01; archive-fix evidence, never original Stage24 course asset.',
  archive_fix_machine_readable_evidence: 'Machine-readable JSON evidence produced by TASK-STAGE24-ARCHIVE-FIX-01 (disk audit, protection recheck, transfer hash check); archive-fix evidence.',
  archive_fix_evidence_file: 'Text command-output evidence captured by TASK-STAGE24-ARCHIVE-FIX-01; archive-fix evidence.',
  archive_fix_script: 'Audit/manifest scripts committed by TASK-STAGE24-ARCHIVE-FIX-01 for reproducibility.',
  transferred_legacy_evidence_file: 'Historical predecessor Stage24 verification output originally created outside project drive, transferred byte-identically with SHA-256 verification during TASK-STAGE24-ARCHIVE-FIX-01. Historical evidence, not a new run in this fix task.',
  workspace_storage_policy_document: 'Project-wide workspace/storage policy document added under 00_Overview by TASK-STAGE24-ARCHIVE-FIX-01 WP-B04; not a Stage24 course asset.',
};

m.excluded = [
  'experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_MANIFEST.json (manifest self; cannot compute and embed its own SHA-256/bytes without self-reference; existing archive version is externally verifiable at Git commit 64695f2ce0a5394559ef5afaeb89d3544ab83136; fix-branch version hash is externally recorded after commit/push)',
  'experiments/Stage24ArchiveFix01/STAGE24_MANIFEST_CONSISTENCY.json (machine-readable consistency result generated AFTER this manifest from this manifest; excluded to avoid manifest<->result circular hash dependence)',
  'experiments/Stage24ArchiveFix01/STAGE24_MANIFEST_CONSISTENCY_REPORT.md (human-readable report derived from STAGE24_MANIFEST_CONSISTENCY.json and generated after this manifest; excluded to avoid circular dependence)',
];

function summarizeRows(rows) {
  const byCategory = {};
  let bytes = 0;
  for (const r of rows) {
    bytes += r.bytes;
    const c = r.category;
    if (!byCategory[c]) byCategory[c] = { files: 0, bytes: 0 };
    byCategory[c].files += 1;
    byCategory[c].bytes += r.bytes;
  }
  return { files: rows.length, bytes, by_category: byCategory };
}

m.summary = {
  stage24_original_course_assets: summarizeRows(m.stage24_original_course_assets),
  stage24_independent_review_assets: summarizeRows(m.stage24_independent_review_assets),
  archive_status_revision_files: summarizeRows(m.archive_status_revision_files),
  official_archive_report_and_evidence: summarizeRows(m.files),
  stage24_archive_fix01_evidence: summarizeRows(m.stage24_archive_fix01_evidence),
};

const allRows = [
  ...m.stage24_original_course_assets,
  ...m.stage24_independent_review_assets,
  ...m.archive_status_revision_files,
  ...m.files,
  ...m.stage24_archive_fix01_evidence,
];
m.all_registered_file_count = allRows.length;
m.all_registered_total_bytes = allRows.reduce((s, r) => s + r.bytes, 0);
m.summary.all_registered = {
  files: m.all_registered_file_count,
  bytes: m.all_registered_total_bytes,
  by_stage_group: Object.fromEntries(
    [
      ['stage24_original_course_assets', m.stage24_original_course_assets],
      ['stage24_independent_review_assets', m.stage24_independent_review_assets],
      ['archive_status_revision_files', m.archive_status_revision_files],
      ['official_archive_report_and_evidence', m.files],
      ['stage24_archive_fix01_evidence', m.stage24_archive_fix01_evidence],
    ].map(([k, rows]) => [k, { files: rows.length, bytes: rows.reduce((s, r) => s + r.bytes, 0) }]),
  ),
};

m.fix_update_note = 'TASK-STAGE24-ARCHIVE-FIX-01 recalculated every registered file byte length and SHA-256 from staged Git index blobs after authorized archive-status/evidence edits. Historical test logs/results were NOT rerun or rewritten; only documentation/evidence metadata changed. Rows with fix_task_modified=true record their pre-fix bytes/SHA-256 explicitly. Original course and independent review arrays remain byte-identical to archive HEAD 64695f2.';
m.bytes_definition = 'Git blob byte length (staged index canonical bytes; equals git show <commit>:<path> bytes)';
m.hash_method = 'SHA-256 over Git blob canonical bytes (LF-normalized text, binary unchanged)';
m.hash_basis = 'Git staged index blob bytes for every registered path; externally equals remote git show <commit>:<path> bytes after push, independent of local CRLF checkout';
m.manifest_self_note = 'Manifest 自身不列入任何行数组；无法在自身内部嵌入自身 SHA-256/字节数。归档分支版本的 Manifest 位于提交 64695f2ce0a5394559ef5afaeb89d3544ab83136，可由远程外部计算；本修正分支 Manifest 与两份一致性输出由外部 WP-07 检查计算并记录，不在提交内部伪造自身或后续提交 SHA。';

fs.writeFileSync(manifestAbs, JSON.stringify(m, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({
  manifest: MANIFEST_REL,
  all_registered_file_count: m.all_registered_file_count,
  all_registered_total_bytes: m.all_registered_total_bytes,
  groups: Object.fromEntries(Object.entries(m.summary).filter(([k]) => k !== 'all_registered').map(([k, v]) => [k, { files: v.files, bytes: v.bytes }])),
}, null, 2));