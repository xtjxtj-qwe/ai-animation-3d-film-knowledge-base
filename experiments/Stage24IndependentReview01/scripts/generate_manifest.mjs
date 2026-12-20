// 生成 Stage24 独立审核 Manifest：按 staged Git blob 规范字节计算字节数与 SHA-256，与远程提交内容一致
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REV = path.resolve(__dirname, '..');
const WT = path.resolve(REV, '..', '..');
const REL_ROOT = 'experiments/Stage24IndependentReview01';
const MANIFEST_REL = `${REL_ROOT}/STAGE24_REVIEW_MANIFEST.json`;
const TARGET = '7af74da443627712e10b94d992b08f886a38a01f';
const BASE = '5429362daebf063a882e64a8dc5763cfd698e835';
const STATUS_VER = '91135816a9c46475521b7c9d4c33eec468550478';
const STAGE25 = '0deb0e13a17fe498653f23408901c6418c5f27a3';
const STAGE35 = '0047d59087b8266cf361a6a3bf7d58ee4e126fc0';
const MAIN = '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f';

const git = (...args) => execFileSync('git', ['-C', WT, ...args], { encoding: 'buffer', maxBuffer: 1024 * 1024 * 64 });
const stagedPaths = git('ls-files', '-z', '--cached', '--', REL_ROOT).toString('utf8').split('\0').filter(Boolean).sort();
const rows = [];
for (const rel of stagedPaths) {
  if (rel === MANIFEST_REL) continue;
  const buf = git('show', `:${rel}`);
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  let category;
  if (/^experiments\/Stage24IndependentReview01\/(README\.md|STAGE24_[^/]+\.md)$/.test(rel)) category = rel.endsWith('README.md') ? 'readme' : 'review_report';
  else if (rel.includes('/evidence/logs/')) category = 'raw_test_log';
  else if (rel.includes('/evidence/results/')) category = 'rerun_result_json';
  else if (rel.includes('/evidence/screenshots/')) category = 'screenshot_or_video_frame';
  else if (rel.includes('/scripts/')) category = 'reproducibility_script';
  else category = 'evidence_metadata';
  rows.push({ path: rel, category, bytes: buf.length, sha256 });
}
const totalBytes = rows.reduce((s, r) => s + r.bytes, 0);
const byCategory = {};
for (const r of rows) {
  byCategory[r.category] = byCategory[r.category] || { files: 0, bytes: 0 };
  byCategory[r.category].files++;
  byCategory[r.category].bytes += r.bytes;
}
const manifest = {
  manifest_schema: 'stage24-independent-review-manifest-v1',
  review_id: 'TASK-STAGE24-INDEPENDENT-REVIEW-01',
  review_branch: 'audit/stage24-independent-review-01',
  reviewed_branch: 'learning/bridge-foundation-02',
  reviewed_sha: TARGET,
  development_baseline: BASE,
  status_verification_branch: 'audit/stage24-status-verification-01',
  status_verification_sha: STATUS_VER,
  protected_reference_shas: {
    'archive/stage25-bridge-foundation-01': STAGE25,
    'archive/stage35-ero-07': STAGE35,
    main: MAIN,
  },
  conclusion: 'ACCEPTED_WITH_DISCLOSED_LIMITATIONS',
  archival_eligibility: true,
  review_date_local: '2026-12-20',
  timezone: 'Asia/Shanghai (UTC+8)',
  reviewer: '独立审核 Agent（TASK-STAGE24-INDEPENDENT-REVIEW-01）',
  generated_at_utc: new Date().toISOString(),
  manifest_path: MANIFEST_REL,
  statistics_scope: {
    included_directory: REL_ROOT,
    included_files: '上述目录下全部已暂存新增文件（报告、README、日志、结果 JSON、截图、元数据与脚本），不含 Manifest 自身',
    excluded: [MANIFEST_REL + '（Manifest 自身不列入 files，避免自引用）'],
    file_count: rows.length,
    total_bytes: totalBytes,
    hash_algorithm: 'SHA-256',
    hash_basis: 'Git staged blob 规范字节（文本 LF 归一化、二进制原样；等于推送后远程 git show <commit>:<path> 的字节，不依赖本地 CRLF 检出）',
    bytes_definition: 'Git blob 字节长度合计',
    category_summary: byCategory,
    note: 'Manifest 自身 SHA-256/字节数在提交推送后由 WP-08 归档后自检独立计算并记录于最终交付说明。',
  },
  files: rows,
};
const outPath = path.join(WT, MANIFEST_REL);
fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2) + '\n');
console.log(`MANIFEST_WRITTEN files=${rows.length} total_bytes=${totalBytes} path=${outPath}`);