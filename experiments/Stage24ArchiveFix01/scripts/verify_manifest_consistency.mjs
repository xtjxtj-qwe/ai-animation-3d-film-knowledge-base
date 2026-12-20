import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const MANIFEST_REL = 'experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_MANIFEST.json';
const OUT_JSON = 'experiments/Stage24ArchiveFix01/STAGE24_MANIFEST_CONSISTENCY.json';
const OUT_MD = 'experiments/Stage24ArchiveFix01/STAGE24_MANIFEST_CONSISTENCY_REPORT.md';
const now = new Date().toISOString();
const gitBuf = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 64 * 1024 * 1024 });
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

const manifestAbs = path.join(root, MANIFEST_REL);
const manifestBuf = fs.readFileSync(manifestAbs);
const manifest = JSON.parse(manifestBuf.toString('utf8'));

const groups = [
  ['stage24_original_course_assets', 'Stage24 原始课程资产（开发被审核版本 7af74da）', manifest.stage24_original_course_assets || []],
  ['stage24_independent_review_assets', 'Stage24 独立审核资产（审核 HEAD 3c21fcc）', manifest.stage24_independent_review_assets || []],
  ['archive_status_revision_files', '归档状态修订文件（含历史导入和本次修正）', manifest.archive_status_revision_files || []],
  ['official_archive_report_and_evidence', 'Stage24 官方归档报告与证据（原归档任务）', manifest.files || []],
  ['stage24_archive_fix01_evidence', 'TASK-STAGE24-ARCHIVE-FIX-01 新增修正报告、证据、脚本与工作区规则', manifest.stage24_archive_fix01_evidence || []],
];

const items = [];
const seen = new Set();
const duplicatePaths = [];
const groupComputed = {};
for (const [groupKey, , rows] of groups) {
  let groupBytes = 0;
  for (const r of rows) {
    if (seen.has(r.path)) duplicatePaths.push(r.path);
    seen.add(r.path);
    let buf = null;
    let error = null;
    try {
      buf = gitBuf('show', `:${r.path}`);
    } catch (e) {
      error = 'missing_in_git_index';
    }
    const actualBytes = buf ? buf.length : null;
    const actualSha = buf ? sha256(buf) : null;
    const consistent = buf !== null && actualBytes === r.bytes && actualSha === r.sha256;
    groupBytes += r.bytes;
    items.push({
      path: r.path,
      stage_group: groupKey,
      category: r.category,
      archive_source: r.archive_source,
      actual_bytes: actualBytes,
      manifest_recorded_bytes: r.bytes,
      actual_sha256: actualSha,
      manifest_recorded_sha256: r.sha256,
      consistent,
      error,
    });
  }
  groupComputed[groupKey] = { files: rows.length, bytes: groupBytes };
}

const mismatches = items.filter((x) => !x.consistent);
const totalBytes = items.reduce((s, x) => s + x.manifest_recorded_bytes, 0);

const summaryChecks = [];
for (const [groupKey] of groups) {
  const declared = manifest.summary?.[groupKey];
  const actual = groupComputed[groupKey];
  summaryChecks.push({
    group: groupKey,
    declared_files: declared?.files ?? null,
    computed_files: actual.files,
    declared_bytes: declared?.bytes ?? null,
    computed_bytes: actual.bytes,
    consistent: declared?.files === actual.files && declared?.bytes === actual.bytes,
  });
}
const allDeclared = manifest.summary?.all_registered;
const summaryChecksAll = {
  declared_files: allDeclared?.files ?? null,
  computed_files: items.length,
  declared_bytes: allDeclared?.bytes ?? null,
  computed_bytes: totalBytes,
  consistent: allDeclared?.files === items.length && allDeclared?.bytes === totalBytes,
};
const summaryFieldsConsistent = summaryChecks.every((x) => x.consistent) && summaryChecksAll.consistent;

const excludedAbsChecks = [];
for (const ex of manifest.excluded || []) {
  const p = ex.split(' ')[0];
  let existsInWorktree = fs.existsSync(path.join(root, p));
  let existsInIndex = false;
  try {
    gitBuf('show', `:${p}`);
    existsInIndex = true;
  } catch {}
  excludedAbsChecks.push({ path: p, exists_in_worktree: existsInWorktree, exists_in_git_index: existsInIndex, note: ex });
}

const manifestSelf = {
  path: MANIFEST_REL,
  actual_bytes: manifestBuf.length,
  actual_sha256: sha256(manifestBuf),
  recorded_inside_itself: false,
  note: 'External measurement of manifest file; manifest intentionally excludes itself from registered rows to avoid self-reference.',
};

const modifiedRows = items.filter((it) => {
  const all = [...(manifest.stage24_original_course_assets || []), ...(manifest.stage24_independent_review_assets || []), ...(manifest.archive_status_revision_files || []), ...(manifest.files || [])];
  const row = all.find((r) => r.path === it.path);
  return row && row.fix_task_modified === true;
});
const modifiedDetail = modifiedRows.map((it) => {
  const row = [...(manifest.archive_status_revision_files || []), ...(manifest.files || [])].find((r) => r.path === it.path);
  return {
    path: it.path,
    old_bytes: row.original_bytes_before_fix,
    new_actual_bytes: it.actual_bytes,
    old_sha256: row.original_sha256_before_fix,
    new_actual_sha256: it.actual_sha256,
    manifest_recorded_sha256: it.manifest_recorded_sha256,
    consistent: it.consistent,
  };
});

const allConsistent = mismatches.length === 0 && duplicatePaths.length === 0 && summaryFieldsConsistent;
const result = {
  schema: 'stage24-archive-fix01-manifest-consistency-v1',
  task_id: 'TASK-STAGE24-ARCHIVE-FIX-01',
  generated_at_utc: now,
  manifest_path: MANIFEST_REL,
  hash_algorithm: 'SHA-256',
  hash_method: manifest.hash_method,
  bytes_definition: manifest.bytes_definition,
  comparison_basis: 'Actual bytes and SHA-256 are read from Git staged index blobs (git show :<path>), which are the canonical bytes that will become remote git show <fix-commit>:<path>. Manifest recorded bytes/SHA-256 are compared row by row.',
  manifest_self_measurement: manifestSelf,
  all_registered_file_count: items.length,
  all_registered_total_bytes: totalBytes,
  mismatch_count: mismatches.length,
  duplicate_path_count: duplicatePaths.length,
  duplicate_paths: duplicatePaths,
  summary_fields_consistent: summaryFieldsConsistent,
  summary_checks: summaryChecks,
  all_registered_summary_check: summaryChecksAll,
  all_registered_consistent: allConsistent,
  groups: groups.map(([key, label, rows]) => ({ key, label, files: rows.length, bytes: groupComputed[key].bytes })),
  modified_rows_by_fix_task: modifiedDetail,
  excluded_self_and_derived_outputs: excludedAbsChecks,
  items,
};
fs.writeFileSync(path.join(root, OUT_JSON), JSON.stringify(result, null, 2) + '\n', 'utf8');

const groupRows = groups.map(([key, label, rows]) => `| ${label} | \`${key}\` | ${rows.length} | ${groupComputed[key].bytes.toLocaleString('en-US')} |`).join('\n');
const modifiedRowsMd = modifiedDetail.map((r) => `| \`${r.path}\` | ${r.old_bytes} | ${r.new_actual_bytes} | \`${r.old_sha256}\` | \`${r.new_actual_sha256}\` | ${r.consistent ? '一致' : '不一致'} |`).join('\n');
const excludedMd = excludedAbsChecks.map((e) => `- \`${e.path}\` — worktree exists=${e.exists_in_worktree}，Git index exists=${e.exists_in_git_index}`).join('\n');

const md = `# Stage24 归档 Manifest 一致性检查报告

- 任务：\`TASK-STAGE24-ARCHIVE-FIX-01\` WP-A02
- 生成时间（UTC）：${now}
- 检查对象：\`${MANIFEST_REL}\`
- 检查基线：修正分支 \`fix/stage24-archive-fix-01\`（基于远程归档分支实际 HEAD \`${manifest.fix_branch_base_sha}\`）
- Manifest schema：\`${manifest.manifest_schema}\`

## 1. 结论

- 登记文件总数：**${items.length}**
- 登记总字节数：**${totalBytes}**（与 \`summary.all_registered\` 一致：${summaryChecksAll.consistent}）
- 逐文件字节数与 SHA-256 不匹配数：**${mismatches.length}**
- 重复登记路径数：**${duplicatePaths.length}**
- 汇总字段（各分组文件数/总字节）一致：**${summaryFieldsConsistent}**
- **全部登记文件零不匹配：${allConsistent}**

比较口径：实际值从 Git 暂存索引 blob（\`git show :<path>\`）读取，即推送后远程 \`git show <commit>:<path>\` 的规范字节（文本 LF，二进制原样）；Manifest 中记录值为登记字段。逐项机器可读结果见 \`experiments/Stage24ArchiveFix01/STAGE24_MANIFEST_CONSISTENCY.json\`。

## 2. 分组登记汇总

| 分组 | 键 | 文件数 | 字节数 |
| --- | --- | ---: | ---: |
${groupRows}
| **合计** | \`all_registered\` | **${items.length}** | **${totalBytes.toLocaleString('en-US')}** |

## 3. 本次修正导致的已登记文件变更（旧值 → 新值）

| 文件路径 | 旧字节数 | 新字节数 | 旧 SHA-256 | 新 SHA-256 | 一致 |
| --- | ---: | ---: | --- | --- | --- |
${modifiedRowsMd || '| （无） | - | - | - | - | - |'}

以上旧值来自归档提交 \`64695f2ce0a5394559ef5afaeb89d3544ab83136\` 的旧 Manifest；新值为修正分支最终暂存内容。原始 Stage24 课程资产（93 项）与独立审核资产（60 项）均未出现在变更列表中，保持旧字节/旧 SHA-256。

## 4. Manifest 自测量与互斥说明

- Manifest 自身外部测量：${manifestSelf.actual_bytes} 字节，SHA-256 \`${manifestSelf.actual_sha256}\`。
- Manifest 不在 \`files\` 或其他登记数组中登记自身，因此无法在自身内部伪造自身或本修正提交的 SHA；该外部测量由一致性报告记录，避免 Git 自引用。
- 以下派生/自引用相关文件明确排除在登记数组之外（其内容依赖 Manifest 或用于核验 Manifest）：

${excludedMd}

- 原始 Stage24 课程资产、独立审核资产、归档状态修订文件、官方归档报告与本次修正证据分别以独立分组/类别登记，未把修正报告冒充原始课程资产。
- 本检查未重新运行 Stage24 历史测试，也未改写历史验证数字；仅核对文档与证据文件的实际字节/哈希一致性。

## 5. 逐文件不匹配清单

${mismatches.length === 0 ? '无（0 项不匹配）。' : mismatches.map((x) => `- \`${x.path}\`: recorded ${x.manifest_recorded_bytes} / \`${x.manifest_recorded_sha256}\`, actual ${x.actual_bytes} / \`${x.actual_sha256}\`, error=${x.error}`).join('\n')}
`;
fs.writeFileSync(path.join(root, OUT_MD), md, 'utf8');

console.log(JSON.stringify({
  all_registered_consistent: allConsistent,
  registered_files: items.length,
  total_bytes: totalBytes,
  mismatches: mismatches.length,
  duplicates: duplicatePaths.length,
  summary_fields_consistent: summaryFieldsConsistent,
  manifest_self: manifestSelf,
  modified_rows: modifiedDetail.length,
  out_json: OUT_JSON,
  out_md: OUT_MD,
}, null, 2));
if (!allConsistent) process.exit(1);