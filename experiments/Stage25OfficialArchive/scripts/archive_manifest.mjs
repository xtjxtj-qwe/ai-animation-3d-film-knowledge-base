#!/usr/bin/env node
// Stage25 official archive manifest + inventory generator
// Scope: Stage25 core experiment + review/fix/archive evidence + global indices/GAP files.
// Hash basis: Git blob bytes (index/commit canonical content; LF-normalized text, raw binary).
// Therefore manifest hashes are reproducible from a remote branch checkout regardless of local CRLF settings.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../../..');
const archiveDirRel = 'experiments/Stage25OfficialArchive';
const manifestRel = `${archiveDirRel}/STAGE25_ARCHIVE_MANIFEST.json`;
const inventoryRel = `${archiveDirRel}/STAGE25_ARCHIVE_FILE_INVENTORY.md`;
const manifestAbs = path.join(root, manifestRel);
const inventoryAbs = path.join(root, inventoryRel);

const dirScope = [
  'experiments/BridgeFoundation01',
  'experiments/Stage25IndependentReview',
  'experiments/Stage25ReviewFix01',
  'experiments/Stage25IndependentReview02',
  'experiments/Stage25OfficialArchive',
];
const fileScope = [
  'README.md',
  '00_Overview/GAPS.md',
  '00_Overview/INDEX.md',
  '00_Overview/CHANGELOG.md',
  '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md',
  'experiments/BridgeFoundation01/STAGE24_GAPS.md',
  'experiments/BridgeFoundation01/STAGE25_GAPS.md',
];

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

// Canonical Git blob content: prefer staged index blob, then HEAD blob.
function gitBlob(rel) {
  try {
    return execFileSync('git', ['show', `:${rel}`], { cwd: root, maxBuffer: 128 * 1024 * 1024 });
  } catch {
    try {
      return execFileSync('git', ['show', `HEAD:${rel}`], { cwd: root, maxBuffer: 128 * 1024 * 1024 });
    } catch {
      throw new Error(`File not staged or committed (cannot read Git blob): ${rel}`);
    }
  }
}

function walk(absDir, relDir, out) {
  const entries = fs.readdirSync(absDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const e of entries) {
    const abs = path.join(absDir, e.name);
    const rel = `${relDir}/${e.name}`.replace(/\\/g, '/');
    if (e.isDirectory()) walk(abs, rel, out);
    else if (e.isFile()) out.push({ rel, abs });
  }
}

function listScope(excludes) {
  const list = [];
  for (const d of dirScope) walk(path.join(root, d), d, list);
  for (const f of fileScope) list.push({ rel: f.replace(/\\/g, '/'), abs: path.join(root, f) });
  const seen = new Set();
  const out = [];
  for (const { rel } of list) {
    if (seen.has(rel)) continue;
    if (excludes.includes(rel)) continue;
    seen.add(rel);
    out.push(rel);
  }
  out.sort((a, b) => a.localeCompare(b));
  return out;
}

function previousManifest() {
  try { return JSON.parse(fs.readFileSync(manifestAbs, 'utf8')); } catch { return null; }
}

const prev = previousManifest();
const commitSha = process.env.ARCHIVE_COMMIT_SHA || prev?.archive_commit_sha || 'PENDING_ARCHIVE_COMMIT_SHA';
const finalHead = process.env.FINAL_ARCHIVE_HEAD || prev?.final_archive_head || 'PENDING_METADATA_SYNC_COMMIT';
const status = process.env.ARCHIVE_COMPLETION_STATUS || prev?.completion_status || 'archive_in_progress';
const generatedAt = new Date().toISOString();
const version = 'stage25-bridge-foundation-01';

const contentRels = listScope([manifestRel, inventoryRel]);
const contentFiles = contentRels.map(rel => {
  const buf = gitBlob(rel);
  return { path: rel, bytes: buf.length, sha256: sha256(buf) };
});
const contentBytes = contentFiles.reduce((s, f) => s + f.bytes, 0);
const contentByDir = {};
for (const f of contentFiles) {
  const k = f.path.startsWith('experiments/BridgeFoundation01') ? 'experiments/BridgeFoundation01'
    : f.path.startsWith('experiments/Stage25IndependentReview') ? 'experiments/Stage25IndependentReview'
    : f.path.startsWith('experiments/Stage25ReviewFix01') ? 'experiments/Stage25ReviewFix01'
    : f.path.startsWith('experiments/Stage25IndependentReview02') ? 'experiments/Stage25IndependentReview02'
    : f.path.startsWith('experiments/Stage25OfficialArchive') ? 'experiments/Stage25OfficialArchive'
    : 'repository_indices_and_gaps';
  contentByDir[k] = contentByDir[k] || { files: 0, bytes: 0 };
  contentByDir[k].files += 1;
  contentByDir[k].bytes += f.bytes;
}

const invLines = [];
invLines.push('# Stage 25 正式归档文件清单（STAGE25_ARCHIVE_FILE_INVENTORY）');
invLines.push('');
invLines.push(`- 归档版本：\`${version}\``);
invLines.push(`- 归档分支：\`archive/stage25-bridge-foundation-01\``);
invLines.push(`- 生成时间（UTC）：\`${generatedAt}\``);
invLines.push(`- 统计口径：下列清单覆盖 \`experiments/BridgeFoundation01\`、两轮独立审核目录、FIX-01 目录、\`experiments/Stage25OfficialArchive\`（不含 Manifest 与清单自身）、根/总览索引与 GAP 文件；\`STAGE25_ARCHIVE_MANIFEST.json\`（记录本清单及全部文件的 SHA-256）与清单自身作为控制文件，不在清单正文中自引用。`);
invLines.push(`- 哈希口径：SHA-256 基于 Git blob 规范字节（文本 LF 归一化、二进制原样），与远程分支 \`git show HEAD:<path>\` 字节一致，不依赖本地 CRLF 检出设置。`);
invLines.push(`- 内容文件数：${contentFiles.length}；内容字节合计：${contentBytes}`);
invLines.push('');
invLines.push('## 目录统计');
invLines.push('');
invLines.push('| 目录 | 文件数 | 字节数 |');
invLines.push('|------|--------|--------|');
for (const k of Object.keys(contentByDir).sort()) invLines.push(`| \`${k}\` | ${contentByDir[k].files} | ${contentByDir[k].bytes} |`);
invLines.push('');
invLines.push('## 文件清单');
invLines.push('');
invLines.push('| # | 路径 | 字节数 | SHA-256（Git blob） |');
invLines.push('|---|------|--------|--------------------|');
contentFiles.forEach((f, i) => invLines.push(`| ${i + 1} | \`${f.path}\` | ${f.bytes} | \`${f.sha256}\` |`));
invLines.push('');
invLines.push('控制文件说明：`STAGE25_ARCHIVE_MANIFEST.json` 自身不列入其 `files` 数组；清单文件 `STAGE25_ARCHIVE_FILE_INVENTORY.md` 的字节数与 SHA-256 在 Manifest 中记录（同样为 Git blob 口径），归档后由 WP-08 远程自检复核。');
invLines.push('');
const invText = invLines.join('\n');
fs.writeFileSync(inventoryAbs, invText, 'utf8');

// Inventory blob bytes equal the UTF-8 LF text we just generated (repository stores text with LF).
const invBuf = Buffer.from(invText, 'utf8');
const allFiles = [...contentFiles, { path: inventoryRel, bytes: invBuf.length, sha256: sha256(invBuf) }]
  .sort((a, b) => a.path.localeCompare(b.path));
const allBytes = allFiles.reduce((s, f) => s + f.bytes, 0);

const manifest = {
  manifest_schema: 'stage25-official-archive-manifest-v1',
  archive_version: version,
  archive_branch: 'archive/stage25-bridge-foundation-01',
  stage: 'Stage25 — BRDG-09～14 桥梁基础第三阶段',
  repository: 'xtjxtj-qwe/ai-animation-3d-film-knowledge-base',
  completion_status: status,
  generated_at_utc: generatedAt,
  generated_by: 'Doubao MainAgent (TASK-STAGE25-OFFICIAL-ARCHIVE-01)',
  archive_commit_sha: commitSha,
  final_archive_head: finalHead,
  baseline: {
    original_development_branch: 'learning/bridge-foundation-03',
    original_development_sha: '03b745f1b84bd53221c5451332bc27abe4ed5219',
    stage24_state_verification_sha: '91135816a9c46475521b7c9d4c33eec468550478',
    stage24_stage23_baseline_sha: '7af74da443627712e10b94d992b08f886a38a01f',
    stage24_status: 'REVIEW_STATUS_UNVERIFIED',
    first_independent_review_branch: 'audit/stage25-independent-review-01',
    first_independent_review_sha: '37ba6467b851981ea9fb8cd61ce06ce1b90c3ea6',
    fix01_branch: 'audit/stage25-review-fix-01',
    fix01_sha: 'c6724800350ec4b1cc909396a5e24240e6b4f1e6',
    second_independent_review_branch: 'audit/stage25-independent-review-02',
    second_independent_review_sha: 'e062df6bbb65f604b4815eb2c83dd9c250714d43',
    second_independent_review_conclusion: 'ACCEPTED_WITH_DISCLOSED_LIMITATIONS',
    stage35_archive_branch: 'archive/stage35-ero-07',
    stage35_archive_sha: '0047d59087b8266cf361a6a3bf7d58ee4e126fc0',
    main_sha: '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f',
  },
  authenticity_levels: {
    STRUCTURE_VALIDATED: 'supported_by_evidence',
    KINEMATICS_VALIDATED: 'supported_by_evidence_programmatic_only',
    VISUAL_VALIDATED: 'partially_supported_limited_scope',
    PHYSICS_VALIDATED: 'not_reached_must_not_claim',
    ENGINEERING_VALIDATED: 'not_reached_must_not_claim',
  },
  statistics_scope: {
    included_directories: dirScope,
    included_files: fileScope,
    excluded: [
      'experiments/Stage25OfficialArchive/STAGE25_ARCHIVE_MANIFEST.json（Manifest 自身不列入 files）',
    ],
    hash_algorithm: 'SHA-256',
    hash_basis: 'Git blob 规范字节（文本文件 LF 归一化、二进制原样；等价于远程分支 `git show HEAD:<path>` 的字节，不依赖本地 CRLF 检出设置）',
    file_count_definition: 'includes 中全部普通文件，含清单文件 STAGE25_ARCHIVE_FILE_INVENTORY.md，不含 Manifest 自身',
    bytes_definition: '上述文件 Git blob 字节数总和',
    control_files_note: 'STAGE25_ARCHIVE_FILE_INVENTORY.md 列入 Manifest 哈希（Git blob 口径）；其正文不列 Manifest/清单自身以避免自引用；WP-08 归档后自检另行计算 Manifest 自身 SHA-256。',
  },
  summary: {
    total_files: allFiles.length,
    total_bytes: allBytes,
    content_files_excluding_control_inventory: contentFiles.length,
    content_bytes_excluding_control_inventory: contentBytes,
    by_area: contentByDir,
  },
  files: allFiles,
};
fs.writeFileSync(manifestAbs, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(`ARCHIVE_MANIFEST files=${allFiles.length} bytes=${allBytes} manifest=${manifestRel} inventory=${inventoryRel}`);