import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const ev = path.join(taskDir, 'evidence');
const read = (n) => JSON.parse(fs.readFileSync(path.join(ev, n), 'utf8'));
const readTask = (n) => JSON.parse(fs.readFileSync(path.join(taskDir, n), 'utf8'));
const audit = readTask('STORAGE_AUDIT.json');
const pre = read('pre_cleanup_snapshot.json');
const post = read('post_cleanup_snapshot.json');
const wt = read('WORKTREE_CLEANUP_ACTIONS.json');
const rootActs = read('ROOT_CLEANUP_ACTIONS.json');
const ext = read('EXTERNAL_RESIDUAL_ACTIONS.json');
const transfers = read('FILE_TRANSFER_HASH_REPORT.json');
const deletedManifest = read('deleted_intermediate_files_manifest.json');
const preserved = readTask('PRESERVED_ASSETS_MANIFEST.json');
const b = (n) => Number(n).toLocaleString('en-US');
const GB = (n) => (n / 1e9).toFixed(3);
const GiB = (n) => (n / 2 ** 30).toFixed(3);
const sizeBoth = (n) => `${b(n)} B（${GB(n)} GB / ${GiB(n)} GiB）`;
const externalFiles = ext.transfers.length;
const externalBytes = ext.transfers.reduce((a, t) => a + t.bytes, 0);
const externalMatch = ext.transfers.every((t) => t.match);
const wtStage25 = wt.actions.filter((a) => a.worktree.startsWith('stage25'));
const wtStage24 = wt.actions.filter((a) => !a.worktree.startsWith('stage25'));
const sumWt = (arr, k) => arr.reduce((s, a) => s + a[k], 0);
const totalRemovedBytes = wt.summary.total_bytes_removed_worktree + rootActs.summary.total_bytes_deleted;
const totalRemovedFiles = wt.summary.total_files_removed_worktree + rootActs.summary.total_files_deleted;
const postWithTaskWt = post.total_bytes;
const postNoTaskWt = post.total_bytes - (post.top_level.find((x) => x.name === '.worktrees')?.bytes || 0);

// ---------- CLEANUP_ACTIONS.json ----------
const cleanupActions = {
  schema: 'project-storage-cleanup-actions-v1',
  task_id: 'TASK-PROJECT-STORAGE-CLEANUP-01',
  generated_at_utc: new Date().toISOString(),
  project_root: pre.project_root,
  branch: 'maintenance/project-storage-cleanup-01',
  branch_base_main_sha: '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f',
  distinction: 'All deletion counts below are actual executed actions recorded by cleanup scripts and post-action filesystem checks. Values in STORAGE_AUDIT.json are from the initial pre-cleanup audit.',
  summary: {
    worktrees_removed: wt.summary.worktrees_removed,
    worktree_bytes_removed: wt.summary.total_bytes_removed_worktree,
    worktree_files_removed: wt.summary.total_files_removed_worktree,
    stage25_worktrees_removed: wtStage25.length,
    stage25_worktree_bytes: sumWt(wtStage25, 'bytes_before'),
    stage24_worktrees_removed: wtStage24.length,
    stage24_worktree_bytes: sumWt(wtStage24, 'bytes_before'),
    dirty_worktrees_processed: wt.summary.dirty_worktrees_processed,
    rescued_stage25_unique_files: wt.summary.rescued_unique_files,
    rescued_runtime_agent_work_files: transfers.summary.runtime_agent_work_files,
    total_stage25_runtime_rescue_transfers: transfers.summary.transfer_count,
    total_stage25_runtime_rescue_bytes: transfers.summary.total_bytes,
    stage25_runtime_rescue_all_hashes_match: transfers.summary.all_hashes_match,
    local_rescue_refs_created: wt.summary.local_rescue_refs_created,
    ignored_cache_backup_frames_removed_inside_dirty_worktrees_files: wt.summary.ignored_cache_backup_frame_files_removed_inside_dirty_worktrees,
    ignored_cache_backup_frames_removed_inside_dirty_worktrees_bytes: wt.summary.ignored_cache_backup_frame_bytes_removed_inside_dirty_worktrees,
    root_actions_executed: rootActs.summary.actions,
    root_files_deleted: rootActs.summary.total_files_deleted,
    root_bytes_deleted: rootActs.summary.total_bytes_deleted,
    root_by_category: rootActs.summary.by_category,
    total_executed_deletion_actions_files: totalRemovedFiles,
    total_executed_deletion_actions_bytes: totalRemovedBytes,
    external_residual_transfer_files: externalFiles,
    external_residual_bytes: externalBytes,
    external_residual_all_hashes_match: externalMatch,
    external_residual_paths_removed: ext.removed_from_non_project_disks.length,
    deleted_intermediate_manifest_files: deletedManifest.summary.files,
    deleted_intermediate_manifest_bytes: deletedManifest.summary.bytes,
    retained_unconfirmed_blend1_files: preserved.retained_unique_blender_backups.length,
    retained_unconfirmed_blend1_bytes: preserved.retained_unique_blender_backups.reduce((a, f) => a + f.bytes, 0),
    root_working_tree_protected_entries: post.git_root_status.entries.length,
    root_working_tree_modified_tracked: post.git_root_status.entries.filter((e) => e.status !== '??').length,
    root_working_tree_untracked_preserved: post.git_root_status.entries.filter((e) => e.status === '??').length,
  },
  source_evidence: [
    'evidence/WORKTREE_CLEANUP_ACTIONS.json',
    'evidence/ROOT_CLEANUP_ACTIONS.json',
    'evidence/EXTERNAL_RESIDUAL_ACTIONS.json',
    'evidence/FILE_TRANSFER_HASH_REPORT.json',
    'evidence/deleted_intermediate_files_manifest.json',
    'evidence/pre_cleanup_snapshot.json',
    'evidence/post_cleanup_snapshot.json',
    'STORAGE_AUDIT.json',
    'PRESERVED_ASSETS_MANIFEST.json',
  ],
  worktree_actions: wt.actions,
  root_actions: rootActs.actions,
  external_residual_actions: ext,
  deleted_intermediate_manifest_summary: deletedManifest.summary,
  file_transfer_hash_summary: transfers.summary,
  retained_unconfirmed_items: preserved.retained_unique_blender_backups,
  root_working_tree_untracked_preserved: post.git_root_status.entries.filter((e) => e.status === '??').map((e) => ({ path: e.path, bytes: e.bytes, sha256: e.sha256 })),
  execution_note: wt.execution_note,
};
fs.writeFileSync(path.join(taskDir, 'CLEANUP_ACTIONS.json'), JSON.stringify(cleanupActions, null, 2) + '\n', 'utf8');

// ---------- STORAGE_AUDIT.md ----------
{
  const top = audit.top_level.map((x) => `| \`${x.name}\` | ${x.type} | ${b(x.bytes || 0)} | ${b(x.files || 0)} |`).join('\n');
  const md = `# STORAGE_AUDIT — 项目存储空间审计（清理前基线）

- 任务：\`TASK-PROJECT-STORAGE-CLEANUP-01\`
- 项目根目录：\`${audit.project_root}\`
- 机器可读结果：\`STORAGE_AUDIT.json\`（本报告的权威数值来源）
- 审计时点：清理前初始扫描；\`generated_at_utc = ${audit.generated_at_utc}\`
- 说明：本报告摘录初始审计结果，用于记录清理前真实基线；清理动作与清理后数值见 \`STORAGE_BEFORE_AFTER.md\`、\`CLEANUP_ACTIONS.json\`。数值均为实际文件系统遍历统计，非按文件数量估算。

## 1. 总量

| 口径 | 字节数 | 十进制 GB | GiB | 文件数 | 说明 |
|---|---:|---:|---:|---:|---|
| 初始审计扫描（已包含所有 13 个既有 Worktree） | ${b(audit.total.bytes)} | ${audit.total.GB_decimal} | ${audit.total.GiB} | ${b(audit.total.files)} | 清理前初始审计 |
| 初始任务基线（创建清理任务 Worktree 前） | ${b(audit.pre_task_baseline_measured_before_creating_cleanup_worktree.bytes)} | ${GB(audit.pre_task_baseline_measured_before_creating_cleanup_worktree.bytes)} | ${GiB(audit.pre_task_baseline_measured_before_creating_cleanup_worktree.bytes)} | ${b(audit.pre_task_baseline_measured_before_creating_cleanup_worktree.files)} | 见 JSON 字段 \`pre_task_baseline_measured_before_creating_cleanup_worktree\` |
| 清理前快照（创建清理任务 Worktree 并写入审计脚本/JSON 后） | ${b(pre.total_bytes)} | ${GB(pre.total_bytes)} | ${GiB(pre.total_bytes)} | ${b(pre.total_files)} | \`evidence/pre_cleanup_snapshot.json\`；14 个 Worktree |

- 审计时既有 Worktree 数：${audit.worktree_count}（根工作区 + 12 个历史任务 Worktree + 新建的清理任务 Worktree = 14）。
- 扫描 symlink 数：${audit.symlink_count}；扫描文件数：${b(audit.scanned_file_count)}；walk errors：${audit.scan_errors?.length || 0}。

## 2. 顶级目录（初始审计，按字节数）

| 路径/名称 | 类型 | 字节数 | 文件数 |
|---|---|---:|---:|
${top}

## 3. 清理前主要占用（实测）

- \`.worktrees\`：约 5.78 GB（13 个既有 Worktree 中 9 个 Stage25 + 3 个 Stage24 为完整仓库副本，另有清理任务 Worktree）。
- \`experiments\`：约 4.29 GB，其中大量为 \`node_modules\`、Remotion webpack 缓存、中间帧序列、\`__pycache__\`、旧渲染/plates。
- \`tools\`：约 2.05 GB，其中 \`tools/DoubaoWorkFoundation02/.local\` 运行/浏览器 profile 约 1.54 GB。
- \`production\`：约 1.91 GB，其中 \`production/TheLastSignal/02_Render/frames\` 约 1.72 GB 为已由最终 MP4/正式 QC 资产覆盖的中间帧。
- \`.git\`：约 0.81 GB（只做诊断，未清理、未重写历史）。
- 缓存专项统计：
  - Runtime profile / local state：${audit.cache_summary.runtime_profile_or_local_state.dirs} 目录，${sizeBoth(audit.cache_summary.runtime_profile_or_local_state.bytes)}，${b(audit.cache_summary.runtime_profile_or_local_state.files)} 文件。
  - \`node_modules\`：${audit.cache_summary.node_modules.dirs} 目录，${sizeBoth(audit.cache_summary.node_modules.bytes)}，${b(audit.cache_summary.node_modules.files)} 文件。
  - Python 缓存：${audit.cache_summary.python_cache.dirs} 目录，${sizeBoth(audit.cache_summary.python_cache.bytes)}，${b(audit.cache_summary.python_cache.files)} 文件。
- 超过 100MB 文件、超过 500MB 目录、重复文件摘要见 \`LARGE_FILE_DUPLICATE_REPORT.md\`。
- Git 对象库诊断见 \`LARGE_FILE_DUPLICATE_REPORT.md\` 与 \`GIT_AND_ARCHIVE_PROTECTION.md\`；WP-05 仅诊断，未删除任何 Git 历史或对象。
`;
  fs.writeFileSync(path.join(taskDir, 'STORAGE_AUDIT.md'), md, 'utf8');
}

// ---------- WORKTREE_CLEANUP_REPORT.md ----------
{
  const rows = wt.actions.map((a) => {
    const ignored = a.ignored_removed?.length ? a.ignored_removed.map((i) => `${i.kind}(${i.files}文件/${b(i.bytes)}B)`).join('；') : '无';
    return `| \`${a.worktree}\` | ${a.branch} | \`${a.head_before}\` | ${b(a.bytes_before)} | ${b(a.files_before)} | ${a.dirty_entries_before} | ${a.rescued_files} | ${ignored} | ${a.removed_untracked_files?.map((x) => x.path).join('<br>') || '无'} | ${a.removed ? '已移除' : '未移除'} / 原路径存在=${a.path_after_exists} |`;
  }).join('\n');
  const rescueRefs = wt.summary.local_rescue_refs_created.map((r) => `- \`${r.ref}\` = \`${r.sha}\`（来源 Worktree：\`${r.worktree}\`；仅本地救援引用，未推送远程）`).join('\n');
  const md = `# WORKTREE_CLEANUP_REPORT — Worktree 清理与救援报告

- 任务：\`TASK-PROJECT-STORAGE-CLEANUP-01\`
- 结果来源：\`evidence/WORKTREE_CLEANUP_ACTIONS.json\`、\`evidence/FILE_TRANSFER_HASH_REPORT.json\`、\`evidence/dirty_worktree_inspection.json\`
- 说明：清理后清单为实际执行结果；清理前状态来自任务开始时的 \`git worktree list --porcelain\` 与 \`git status\` 实测。

## 1. 汇总

- 清理前 Worktree 总数：13 个既有（根工作区 + 9 个 Stage25 + 3 个 Stage24）＋清理任务新建 1 个 = 14。
- 本次移除旧 Worktree：**${wt.summary.worktrees_removed} 个**（Stage25 ${wtStage25.length} 个、Stage24 ${wtStage24.length} 个），合计 **${b(wt.summary.total_bytes_removed_worktree)} B（${GB(wt.summary.total_bytes_removed_worktree)} GB / ${GiB(wt.summary.total_bytes_removed_worktree)} GiB） / ${b(wt.summary.total_files_removed_worktree)} 文件**。
- 根主工作区（\`learning/terrain-foundation-10-fix-01\` @ \`74f77af2eca7b81d2d181afb4d8d58d8c0731647\`）未删除、未改写。
- Dirty Worktree：${wt.summary.dirty_worktrees_processed} 个；移除前逐项提取已修改/未跟踪文件实际副本 **${wt.summary.rescued_unique_files} 个**；从 \`tools/DoubaoWorkFoundation02/.local/agent-work\` 另救援 **${transfers.summary.runtime_agent_work_files} 个小文件**；总救援转移 **${transfers.summary.transfer_count} 文件 / ${b(transfers.summary.total_bytes)} B / 全部 SHA-256 一致=${transfers.summary.all_hashes_match}**。
- Dirty Worktree 内已分类 ignored 缓存/备份/中间帧移除：**${wt.summary.ignored_cache_backup_frame_files_removed_inside_dirty_worktrees} 文件 / ${b(wt.summary.ignored_cache_backup_frame_bytes_removed_inside_dirty_worktrees)} B**（属于对应 Worktree 总字节数的一部分，不重复计入总删除量）。
- 救援副本目录：\`experiments/ProjectStorageCleanup01/evidence/rescued_dirty_files/\`、\`evidence/rescued_runtime_agent_work/\`；逐文件哈希：\`evidence/FILE_TRANSFER_HASH_REPORT.json\`。
- 未使用 \`git clean -fdx\`、\`git reset --hard\` 或强删；移除命令为在确认救援哈希一致、定向 \`git restore --worktree -- <paths>\`（仅恢复已救援的 tracked 修改）及移除已救援 untracked 文件后执行普通 \`git worktree remove <path>\`（无 \`--force\`）。
- 执行细节：${wt.execution_note}

## 2. Detached HEAD 与分支保护

以下 5 个 Stage25 Worktree 为 detached HEAD；其中 2 个提交不被任何远程分支包含，已建立本地救援分支；另 3 个可由远程分支追溯：

${rescueRefs}

- \`stage25-archive01-verify-wt\` @ \`8bf328994d8c024d49f0d32062cf1129d49fd131\`：可由 \`origin/archive/stage25-bridge-foundation-01\` 追溯（提交是归档分支历史祖先）。
- \`stage25-archive01-verify-wt2\` @ \`0deb0e13a17fe498653f23408901c6418c5f27a3\`：可由 \`origin/archive/stage25-bridge-foundation-01\` 追溯。
- \`stage25-review02-test-wt\` @ \`c6724800350ec4b1cc909396a5e24240e6b4f1e6\`：可由 \`origin/audit/stage25-review-fix-01\` 等远程分支追溯。

所有非 detached 的 Worktree 分支引用在移除后核对 HEAD 不变且仍指向原分支。Stage25 归档、审核分支远程引用保持原样。

## 3. 逐项结果

| Worktree | 分支（清理前） | HEAD（清理前） | 清理前字节数 | 清理前文件数 | dirty 条目 | 救援文件数 | 已移除 ignored 分类 | 已移除未跟踪文件（均已救援） | 状态 |
|---|---|---|---:|---:|---:|---:|---|---|---|
${rows}

## 4. 清理后 Worktree 登记

清理后仅剩根工作区（本清理任务自身 Worktree 在提交、推送、验证完成后再执行 \`git worktree remove\` 自清理，最终结果见交付说明及最终扫描）。没有 Worktree 位于 \`E:\` 或其他非 G 盘。

## 5. 保留项

- 根工作区 5 个已修改 tracked 文件（\`experiments/TerrainFoundation10/outputs/\` 下 JSON）与 18 个 untracked 用户/其他任务文件均保留，未纳入本次清理，SHA-256 记录在 \`PRESERVED_ASSETS_MANIFEST.json\`。
- 7 个唯一 \`.blend1\`：它们与当前 \`.blend\` 及同路径历史 Git blob 均不同，无法确认可被覆盖，按「不确定先保留」保留，见 \`PRESERVED_ASSETS_MANIFEST.json\` 与 \`CLEANUP_ACTIONS.json\`。
`;
  fs.writeFileSync(path.join(taskDir, 'WORKTREE_CLEANUP_REPORT.md'), md, 'utf8');
}

// ---------- LARGE_FILE_DUPLICATE_REPORT.md ----------
{
  const largeFiles = audit.large_files_over_100MB.map((f) => `| \`${f.path.replace(/G:\/mywork\/AI\/Project\/AI代码动画与3D影视制作知识库\//, '')}\` | ${b(f.bytes)} | ${/\.git\//.test(f.path) ? '保留（Git 历史对象，WP-05 不清理）' : '已清理（可再生的 node_modules/webpack 缓存或 runtime profile 缓存）'} |`).join('\n');
  const largeDirs = audit.large_dirs_over_500MB.slice(0, 20).map((d) => `| \`${d.path.replace(/G:\/mywork\/AI\/Project\/AI代码动画与3D影视制作知识库\//, '')}\` | ${b(d.bytes)} |`).join('\n');
  const dupGroups = [...audit.duplicate_summary.groups].sort((x, y) => y.wasted_bytes - x.wasted_bytes).slice(0, 15).map((g, i) => `| ${i + 1} | ${b(g.bytes)} | ${g.count} | ${b(g.wasted_bytes)} | \`${g.paths[0].replace(/G:\/mywork\/AI\/Project\/AI代码动画与3D影视制作知识库\//, '')}\` |`).join('\n');
  const topBlobs = audit.git_object_diagnostics.object_counts.top_blobs.slice(0, 10).map((x, i) => `| ${i + 1} | \`${x.oid}\` | ${b(x.bytes)} |`).join('\n');
  const md = `# LARGE_FILE_DUPLICATE_REPORT — 大型文件、重复文件与 Git 对象诊断

- 任务：\`TASK-PROJECT-STORAGE-CLEANUP-01\`
- 数据来源：\`STORAGE_AUDIT.json\`（清理前初始审计，非清理后重扫）。
- 说明：本节数值为清理前审计事实；处置结果来自 \`CLEANUP_ACTIONS.json\` / \`ROOT_CLEANUP_ACTIONS.json\` / \`WORKTREE_CLEANUP_ACTIONS.json\`。清理后未重新执行全量重复内容扫描，不伪造清理后重复率。

## 1. 超过 100MB 的文件（清理前共 ${audit.large_files_over_100MB.length} 个）

| 路径（相对项目根） | 字节数 | 处置 |
|---|---:|---|
${largeFiles}

## 2. 超过 500MB 的目录（清理前共 ${audit.large_dirs_over_500MB.length} 个，列前 20）

| 路径（相对项目根） | 字节数 |
|---|---:|
${largeDirs}

处理说明：
- \`.worktrees\` 下 12 个已完成任务 Worktree 已清理（保留根工作区和任务自清理前的清理任务 Worktree）。
- \`experiments/*/node_modules\`、webpack/remotion 生产缓存、\`__pycache__\`、Chrome profile 缓存、中间帧序列与 \`.blend1\` 历史重复备份已按 \`ROOT_CLEANUP_ACTIONS.json\` 删除。
- \`production/TheLastSignal/02_Render/frames\` 等中间帧序列已删除 ignored 中间文件，保留最终成片、音频、tracked QC/确定性资产与父目录。
- \`tools/DoubaoWorkFoundation02/.local\` 与 \`tools/ScultaFoundation02/agent_execution/agent-exec-02/.local\` 为运行/浏览器/依赖缓存；其中 5 个小型 \`agent-work\` 文件已先救援并校验 SHA-256 一致，再删除缓存目录。
- \`.git\` 为唯一保留的 >500MB 目录（WP-05 仅诊断，未重写历史、未激进 GC）。

## 3. 重复文件（清理前 SHA-256 全量比对，≥10KB，排除 .git 与缓存目录）

- 重复组数：**${b(audit.duplicate_summary.duplicate_group_count)}**
- 重复文件数：**${b(audit.duplicate_summary.duplicate_file_count)}**
- 理论浪费空间（bytes × (count-1)）：**${sizeBoth(audit.duplicate_summary.wasted_bytes)}**
- 方法：${audit.duplicate_summary.method}
- 主要重复来源是 12 个完整历史 Worktree 中重复存在的同一份正式成片、音频、\`.blend\`、渲染图、帧序列与依赖缓存；清理 Worktree 后这些副本已实际释放。
- 清理后保留的相同内容主要是 Git 跟踪文件与其自身合法副本/同一正式交付的多路径引用（例如不同实验中的相同 \`three.module.js\` vendored 文件、接触表与最终成片等），未因“存在重复哈希”而误删正式资产。

浪费空间最大的 15 个重复组（清理前）：

| # | 单体字节数 | 份数 | 浪费字节数 | 示例路径（相对项目根，首份） |
|---:|---:|---:|---:|---|
${dupGroups}

## 4. .git 对象库与历史诊断（WP-05，仅诊断未清理）

- \`.git\` 总大小：${sizeBoth(audit.git_object_diagnostics.git_dir_size.bytes)}，文件数 ${b(audit.git_object_diagnostics.git_dir_size.files)}。
- \`git count-objects -vH\`：${audit.git_object_diagnostics.count_objects_vH.join('；')}。
- Git LFS：\`lfs_dir_bytes = ${audit.git_object_diagnostics.lfs_dir_bytes}\`，\`lfs_dir_files = ${audit.git_object_diagnostics.lfs_dir_files}\`（无 LFS 对象）。
- 对象统计：blobs ${audit.git_object_diagnostics.object_counts.blobs}，commits ${audit.git_object_diagnostics.object_counts.commits}，trees ${audit.git_object_diagnostics.object_counts.trees}，tags ${audit.git_object_diagnostics.object_counts.tags}，total ${audit.git_object_diagnostics.object_counts.total_objects}（解压总字节 ${sizeBoth(audit.git_object_diagnostics.object_counts.total_bytes)}）。
- 分支关系（初始审计时）：本地分支 ${audit.git_object_diagnostics.local_branch_count} 个，远程分支 ${audit.git_object_diagnostics.remote_branch_count} 个；仅本地分支只有本条任务的新分支 \`maintenance/project-storage-cleanup-01\`；无远程独有分支、无未发布本地分支头。
- 诊断结论：.git 约 0.81 GB，主要来自 3 个 pack（size-pack 681.17 MiB）及少量松散对象；未见损坏/垃圾 pack（garbage 0、prune-packable 0）。本次只做诊断，不删除 Git 历史、不重写历史、不删除远程分支、未执行激进 GC。若未来需减小对象库，应由独立维护任务评估（如仅删已合并的 unreachable 对象或外部迁移大 blob 并重写历史的方案），本次不自行执行。

### 最大 Git blob（解压大小 Top 10）

| # | OID | 字节数 |
|---:|---|---:|
${topBlobs}
`;
  fs.writeFileSync(path.join(taskDir, 'LARGE_FILE_DUPLICATE_REPORT.md'), md, 'utf8');
}

// ---------- STORAGE_BEFORE_AFTER.md ----------
{
  const preTop = pre.top_level.slice().sort((a, b) => (b.bytes || 0) - (a.bytes || 0)).slice(0, 12).map((x) => `| \`${x.name}\` | ${b(x.bytes || 0)} | ${b(x.files || 0)} |`).join('\n');
  const postTop = post.top_level.slice().sort((a, b) => (b.bytes || 0) - (a.bytes || 0)).slice(0, 14).map((x) => `| \`${x.name}\` | ${b(x.bytes || 0)} | ${b(x.files || 0)} |`).join('\n');
  const cats = Object.entries(rootActs.summary.by_category).map(([k, v]) => `| \`${k}\` | ${v.actions} | ${b(v.files)} | ${b(v.bytes)} |`).join('\n');
  const extFilesTable = ext.transfers.map((t) => `| \`${t.source_path}\` | ${b(t.bytes)} | \`${t.sha256_before}\` | ${t.match ? '一致' : '不一致'} |`).join('\n');
  const md = `# STORAGE_BEFORE_AFTER — 清理前后空间对比与外部残留处置

- 任务：\`TASK-PROJECT-STORAGE-CLEANUP-01\`
- 数据来源：\`evidence/pre_cleanup_snapshot.json\`、\`evidence/post_cleanup_snapshot.json\`、\`evidence/ROOT_CLEANUP_ACTIONS.json\`、\`evidence/WORKTREE_CLEANUP_ACTIONS.json\`、\`evidence/EXTERNAL_RESIDUAL_ACTIONS.json\`。
- 区分：清理前/后快照为实际磁盘遍历；删除动作合计为各动作实际记录之和。清理后快照测量时，清理任务自身 Worktree（\`.worktrees/project-storage-cleanup-01\`）仍存在；该 Worktree 将在提交、推送并核验后按任务要求自清理。

## 1. 清理前后总空间

| 时点 | 总字节 | 十进制 GB | GiB | 文件数 | 说明 |
|---|---:|---:|---:|---:|---|
| 清理前初始审计 | ${b(audit.total.bytes)} | ${GB(audit.total.bytes)} | ${GiB(audit.total.bytes)} | ${b(audit.total.files)} | 初始扫描，含全部既有 Worktree |
| 清理前快照 | ${b(pre.total_bytes)} | ${GB(pre.total_bytes)} | ${GiB(pre.total_bytes)} | ${b(pre.total_files)} | \`pre_cleanup_snapshot.json\`（含清理任务 Worktree） |
| 清理后快照（含清理任务 Worktree） | ${b(post.total_bytes)} | ${GB(post.total_bytes)} | ${GiB(post.total_bytes)} | ${b(post.total_files)} | \`post_cleanup_snapshot.json\`；${b(post.git_worktrees?.length || 2)} 个 Worktree 登记，symlink 0，walk errors 0 |
| 清理后快照扣除 \`.worktrees\` 后的项目本体参考值 | ${b(postNoTaskWt)} | ${GB(postNoTaskWt)} | ${GiB(postNoTaskWt)} | — | 供自清理参考；最终值以自清理完成后实测为准 |

- 清理动作实际删除合计：**${b(totalRemovedFiles)} 文件 / ${sizeBoth(totalRemovedBytes)}**（Worktree ${b(wt.summary.total_bytes_removed_worktree)} B + 根工作区 ${b(rootActs.summary.total_bytes_deleted)} B）。
- 清理前快照与清理后快照差值：**${b(pre.total_bytes - post.total_bytes)} B（${GB(pre.total_bytes - post.total_bytes)} GB / ${GiB(pre.total_bytes - post.total_bytes)} GiB）**；差值小于删除动作之和，原因是救援副本（Stage25/runtime 43 文件 32,423,649 B；E 盘残留 ${externalFiles} 文件 ${b(externalBytes)} B）、审计证据与 JSON 保留在任务目录中，且快照时刻不同。不得把快照差值等同于净释放动作量。
- 项目体量从约 ${GB(pre.total_bytes)} GB 降至约 ${GB(post.total_bytes)} GB（清理后快照，含任务 Worktree）；删除动作累计释放约 ${GB(totalRemovedBytes)} GB。

## 2. 清理前顶级目录（前 12，按字节）

| 顶层项 | 字节数 | 文件数 |
|---|---:|---:|
${preTop}

## 3. 清理后顶级目录（前 14，按字节）

| 顶层项 | 字节数 | 文件数 |
|---|---:|---:|
${postTop}

## 4. 根工作区删除动作分类（${rootActs.summary.actions} 个动作）

| 分类 | 动作数 | 删除文件数 | 删除字节数 |
|---|---:|---:|---:|
${cats}

- 4 个 \`node_modules\` junction 仅删除链接本身（0 文件 / 0 B），不删除共享目标（其中共享目标对应真实 \`node_modules\` 在各自路径按独立动作清理）。
- 删除的 3 个 \`.blend1\` 均与同路径 Git 历史 blob 相同（\`basement_library.blend1\`、\`TERRAIN01_stage26_library.blend1\`、\`TERRAIN02_stage27_library.blend1\`）。
- 6973 个中间帧/plates/ignored 渲染文件及 3 个 \`.blend1\` 删除前 SHA-256 记录在 \`evidence/deleted_intermediate_files_manifest.json\`（${b(deletedManifest.summary.files)} 文件 / ${b(deletedManifest.summary.bytes)} B）。

## 5. 项目外残留迁移（E:\\Temp，非 G 盘）

系统环境变量 \`TEMP=TMP=E:\\Temp\`。项目相关残留先复制到 \`experiments/ProjectStorageCleanup01/evidence/external_residual_rescued/E_Temp/\` 并逐文件核对 SHA-256，再删除原路径。共迁移 **${externalFiles} 文件 / ${b(externalBytes)} B**，全部哈希一致=${externalMatch}；移除路径动作 ${ext.removed_from_non_project_disks.length} 项（含 3 个重复 Remotion 临时目录与 4 个空 Remotion webpack bundle 目录）。E 盘原 \`E:\\stage25-*\`、\`E:\\stage25-review02-logs\`、\`E:\\Temp\\bridge_scene_8892_autosave.blend\`、\`quit.blend\`、\`remotion-v4.0.550-assets*\`、\`tmp.D1TRVY9zZt\`、\`tmp.hgCuP9yrgc\`、\`tmp.xXYdx1EliR\`、项目空 CodeBuddy 目录均已不存在。

| 原路径 | 字节数 | SHA-256（迁移前） | 迁移后校验 |
|---|---:|---|---|
${extFilesTable}

- 最终项目外扫描：E/C/D/F 根目录与目标目录、用户桌面/下载/文档、TEMP 定向扫描未发现其他本项目工作目录、Worktree、日志、渲染或脚本残留；项目外残留数量：**0**。框架运行时元数据（如空 \`E:\\Temp\\codebuddy-lms89\` 运行时目录、当前会话自身临时文件）按策略作为不可配置运行时例外，不属于项目成果。\`C:\\t131_stage\`、\`F:\\t131_r3_models\`、\`D:\\知识库\` 等经名称与内容判断为无关项目/用户文件，未触碰。
`;
  fs.writeFileSync(path.join(taskDir, 'STORAGE_BEFORE_AFTER.md'), md, 'utf8');
}

// ---------- GIT_AND_ARCHIVE_PROTECTION.md ----------
{
  const p = preserved.protected_refs.map((r) => `| \`${r.branch}\` | \`${r.local_sha || '—'}\` | \`${r.remote_sha || '—'}\` | ${r.local_sha === r.remote_sha ? '一致/未变' : '不一致'} |`).join('\n');
  const localRescue = wt.summary.local_rescue_refs_created.map((r) => `| \`${r.ref}\` | \`${r.sha}\` | 仅本地，未推送 |`).join('\n');
  const modified = preserved.root_working_tree_protected_entries.modified_tracked.map((e) => `| \`${e.path}\` | ${e.status} | ${b(e.bytes)} | \`${e.sha256}\` |`).join('\n');
  const preRefs = Object.keys(pre.git_refs.remote_heads).length;
  const postRefs = Object.keys(post.git_refs.remote_heads).length;
  const refsIdentical = JSON.stringify(pre.git_refs.remote_heads) === JSON.stringify(post.git_refs.remote_heads);
  const md = `# GIT_AND_ARCHIVE_PROTECTION — Git、归档与用户成果保护核验

- 任务：\`TASK-PROJECT-STORAGE-CLEANUP-01\`
- 清理任务分支：\`maintenance/project-storage-cleanup-01\`，从 \`main\` 精确 SHA \`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f\` 创建，位于 \`.worktrees/project-storage-cleanup-01\`；\`main\` 未被切换、未被提交修改。
- 核验来源：\`evidence/pre_cleanup_snapshot.json\` / \`post_cleanup_snapshot.json\` 的 \`git_refs\`、\`git_root_status\`；\`git ls-remote --heads origin\` 实测；\`git worktree list --porcelain\` 实测。

## 1. 受保护远程分支（清理前后一致）

| 分支 | 本地 SHA（快照） | 远程 SHA（快照） | 状态 |
|---|---|---|---|
${p}

- 清理前后远程引用快照：${preRefs} 个远程 head，${refsIdentical ? '逐引用完全一致' : '存在差异'}（清理后快照 ${postRefs} 个；任务分支当时尚未推送）。
- 本地仅新增清理任务分支与 2 个救援分支；没有删除或改写远程分支，没有强推，没有重写历史。
- 任务分支提交并推送后，仅新增 \`refs/heads/maintenance/project-storage-cleanup-01\` 远程引用；推送后实测远程 HEAD 记录在最终交付回复中（报告无法预先写入自身提交 SHA）。
- 未创建 Stage36 分支：本地/远程扫描 stage36 引用数 = ${preserved.stage36_refs_found.length}。
- GAP 状态未改：本任务只做工作区/缓存清理、存储规则补充和报告交付，未编辑 GAP 文件、未关闭/合并/重编号任何 GAP；未宣称审核通过。
- 原始课程文档、源码、正式模型/视频/最终渲染、独立审核证据、正式归档 Manifest 未被修改或删除；清理新提交仅位于任务分支，不改变历史归档分支内容。

## 2. 本地救援引用（未推送）

| 引用 | SHA | 说明 |
|---|---|---|
${localRescue}

## 3. 根工作区保护

- 根工作区当前分支：\`${post.git_root_status.branch || 'learning/terrain-foundation-10-fix-01'}\` @ \`${post.git_root_status.head || '74f77af2eca7b81d2d181afb4d8d58d8c0731647'}\`。
- 跟踪文件修改（5 个，清理前后 SHA-256 一致，未改动/未还原）：
| 路径 | 状态 | 字节 | SHA-256 |
|---|---|---:|---|
${modified}
- 根工作区 18 个 untracked 文件（用户/其他任务文件）全部保留，完整路径与 SHA-256 见 \`PRESERVED_ASSETS_MANIFEST.json\` 的 \`root_working_tree_protected_entries\`。
- 正式媒体资产保留实测：64 个 \`.mp4\`（83,240,611 B）、46 个 \`.blend\`（83,669,998 B）、2 个 \`.wav\`（15,360,088 B）、7 个保留的唯一 \`.blend1\`（16,525,794 B）；逐文件 SHA-256 见 \`PRESERVED_ASSETS_MANIFEST.json\`。
- 救援资产：Stage25 dirty/untracked 38 文件 + runtime agent-work 5 文件 = 43 文件 / 32,423,649 B 全部哈希一致；E 盘项目残留 ${externalFiles} 文件 / ${b(externalBytes)} B 全部哈希一致。

## 4. 清理任务自身 Worktree

- 提交、推送并核验远程分支后，从项目根执行 \`git worktree remove .worktrees/project-storage-cleanup-01\`（普通移除、无 \`--force\`；当前步骤在最终交付前执行）。
- 任务分支引用在 Worktree 删除后仍保留在本地与远程；所有交付报告、证据与救援文件已随提交进入 Git 远程分支，不因本地 Worktree 删除而丢失。
- \`.worktrees/\` 在上述移除后不含任何旧任务 Worktree；后续新任务不得在其他盘重新创建项目工作目录。
`;
  fs.writeFileSync(path.join(taskDir, 'GIT_AND_ARCHIVE_PROTECTION.md'), md, 'utf8');
}

// ---------- STORAGE_POLICY_UPDATE.md ----------
{
  const policyPath = path.resolve(taskDir, '../../00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md');
  const policy = fs.readFileSync(policyPath, 'utf8');
  const md = `# STORAGE_POLICY_UPDATE — 长期存储与任务后清理规则更新

- 任务：\`TASK-PROJECT-STORAGE-CLEANUP-01\`
- 更新文件：\`00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md\`
- 更新来源：从现有分支 \`origin/fix/stage24-finalize-and-storage-migration-01\` 读取现有规则文件（\`main\` 基线不存在该文件，仅在历史归档/修正分支中），复制到本次清理分支后追加第 7 节；不修改其他分支。
- 校验：更新后文件大小 ${fs.statSync(policyPath).size} B，行数 ${policy.split(/\r?\n/).length}，包含 \`## 7. 任务后清理与长期存储治理\`=${policy.includes('## 7. 任务后清理与长期存储治理')}。

## 新增第 7 节规则要点（原文 9 条）

1. 每个 Agent 任务完成后，必须清理该任务创建的临时工作区、临时渲染、测试缓存和浏览器缓存；不得把已结束任务的完整运行现场作为默认长期资产保留。
2. 正式归档阶段不再永久保留多个完整验证 Worktree；阶段完成后只保留正式成果、必要复现环境、复现脚本、Manifest/哈希和具有独立学习或审核价值的证据；其余本地 Worktree 在确认分支、HEAD、远程可追溯性和未提交成果均已保护后清理。
3. 每个阶段原则上只保留一份正式成果与必要的独立证据；任务结束报告必须记录新增空间占用、清理动作、实际释放空间、保留清单和待确认项。
4. 临时渲染、测试缓存、浏览器 CDP profile、Blender 自动备份和依赖目录必须有明确生命周期；任务结束或阶段归档后按「先保存唯一成果与哈希证据、再清理」顺序处理。
5. 不允许每次任务都复制一整套历史项目资产并永久保存；历史成果优先用 Git 提交、Manifest、SHA-256、测试/审核报告和必要独立资产保留。
6. 只可清理已确认可再生的缓存、临时输出、被正式成果替代的中间产物或已由 Git 历史/正式归档覆盖的副本；不得为减少占用删除真正有学习价值的源码、实验过程、失败案例、正式模型/视频、独立审核证据和用户文件。
7. 清理前保存清理前空间快照与 Git 状态；对需保留/救援的二进制文件与唯一成果复制实际文件并逐文件校验 SHA-256；清理后核对保留文件哈希、Worktree 登记、受保护分支与远程引用未变化。
8. 每次任务结束必须执行项目外残留扫描并输出结果；框架自身不可配置的运行时元数据可作为例外，但不得借例外存放项目脚本、报告、缓存、渲染/测试输出或临时文件。
9. 本规则适用于仓库全部历史阶段、当前任务和后续所有 Agent 任务，不因目录属于 Stage25、Stage24 或其他阶段而豁免。

## 与原有规则的关系

- 原第 1–6 节（唯一允许写入 G 盘、Worktree 必须在项目盘、临时文件不得落其他盘、任务前后检查、清理记录、保护用户文件）保持不变并继续生效；第 7 节仅补充阶段归档后的长期清理与生命周期约束。
- 本次清理自身遵循该规则：先快照/Git 状态/救援哈希，再删除；删除后验证保留哈希和受保护 refs；最终报告包含项目外残留扫描结果（0 项项目残留）。
`;
  fs.writeFileSync(path.join(taskDir, 'STORAGE_POLICY_UPDATE.md'), md, 'utf8');
}

// ---------- README.md ----------
const readme = `# ProjectStorageCleanup01 — 项目存储治理与冗余资产清理

- 任务编号：\`TASK-PROJECT-STORAGE-CLEANUP-01\`
- 执行分支：\`maintenance/project-storage-cleanup-01\`（从 \`main\` \`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f\` 创建）
- 项目根目录：\`G:\\mywork\\AI\\Project\\AI代码动画与3D影视制作知识库\`
- 唯一允许写入磁盘：\`G:\`

## 结果摘要

- 清理前快照：${sizeBoth(pre.total_bytes)} / ${b(pre.total_files)} 文件（14 个 Worktree 登记）。
- 清理后快照（含清理任务 Worktree）：${sizeBoth(post.total_bytes)} / ${b(post.total_files)} 文件（2 个 Worktree 登记，symlink 0，walk error 0）。
- 实际执行删除动作合计：**${b(totalRemovedFiles)} 文件 / ${sizeBoth(totalRemovedBytes)}**：
  - 移除旧 Worktree **12 个**（9 个 Stage25 + 3 个 Stage24）：${b(wt.summary.total_bytes_removed_worktree)} B / ${b(wt.summary.total_files_removed_worktree)} 文件。
  - 根工作区缓存/中间帧/重复备份等 48 个动作：${b(rootActs.summary.total_bytes_deleted)} B / ${b(rootActs.summary.total_files_deleted)} 文件。
- 救援与迁移：
  - Stage25 dirty/untracked 38 文件 + runtime agent-work 5 文件 = 43 文件 / 32,423,649 B，SHA-256 全部一致，位于 \`evidence/rescued_dirty_files/\`、\`evidence/rescued_runtime_agent_work/\`。
  - Detached HEAD 本地救援分支 2 个（未推送）：\`rescue/stage25-archive01-test-wt-147962d6\`、\`rescue/stage25-archive01-test2-wt-d000e845\`。
  - E 盘 TEMP 项目残留 ${externalFiles} 文件 / ${b(externalBytes)} B 已迁移到 \`evidence/external_residual_rescued/E_Temp/\` 并逐文件 SHA-256 一致，原路径已移除。
- 保留：根主工作区；5 个已修改 tracked JSON + 18 个 untracked 用户/其他任务文件；64 个正式 MP4、46 个正式 .blend、2 个正式 WAV、7 个无法确认覆盖的唯一 .blend1；全部课程文档、源码、正式归档 Manifest/审核证据保持原样。
- 受保护远程分支 \`main\`、Stage24/25/35 归档、Stage24/25 开发/审核分支清理前后 SHA 未变；未创建 Stage36，未改 GAP，未强推/重写历史。
- 项目外残留：最终定向扫描未发现其他本项目文件/Worktree/缓存/日志残留（项目相关残留数 0；框架不可配置运行时元数据除外）。

## 交付文件

| 文件 | 内容 |
|---|---|
| \`STORAGE_AUDIT.md\` / \`STORAGE_AUDIT.json\` | WP-01 清理前完整空间审计（JSON 为权威原始数据） |
| \`WORKTREE_CLEANUP_REPORT.md\` | WP-02 / WP-03 12 个旧 Worktree 核验、救援与移除逐项报告 |
| \`LARGE_FILE_DUPLICATE_REPORT.md\` | WP-04 / WP-05 大文件、重复文件与 Git 对象库诊断 |
| \`CLEANUP_ACTIONS.json\` | WP-06 实际执行的清理动作汇总（Worktree、根目录、外部残留、救援哈希、保留项） |
| \`PRESERVED_ASSETS_MANIFEST.json\` | 保留资产与保护文件清单（正式媒体 SHA-256、受保护 refs、救援文件、根工作区受保护条目、保留 .blend1） |
| \`STORAGE_BEFORE_AFTER.md\` | 清理前后空间对比、根目录删除分类、E 盘残留迁移明细 |
| \`GIT_AND_ARCHIVE_PROTECTION.md\` | Git 分支/归档/GAP/根工作区保护核验与自清理说明 |
| \`STORAGE_POLICY_UPDATE.md\` | \`00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md\` 第 7 节规则更新记录 |
| \`README.md\` | 本文件（索引与摘要） |
| \`scripts/\` | 本次审计、快照、救援、清理、迁移与报告生成脚本（可复现） |
| \`evidence/\` | 清理前/后快照、动作记录、逐文件哈希与救援实际文件 |

## 证据边界

- \`STORAGE_AUDIT.json\` 与其中大文件/目录/重复/Git 诊断反映清理前状态；实际清理结果以 \`CLEANUP_ACTIONS.json\`、\`evidence/*_ACTIONS.json\` 与快照为准。
- \`post_cleanup_snapshot.json\` 为清理后、提交与清理任务 Worktree 自清理前的实测值；清理任务 Worktree 约 59 MB（含救援证据）在提交推送后移除，项目最终体积会进一步略降（任务提交会使 \`.git\` 略增）。
- 本任务完成后停止，等待独立审核；不自行宣布审核通过，不启动 Stage36。
`;
fs.writeFileSync(path.join(taskDir, 'README.md'), readme, 'utf8');
console.log('generated', fs.readdirSync(taskDir).filter((x) => /\.(md|json)$/.test(x)).sort().join(', '));
console.log('cleanup totals', totalRemovedFiles, totalRemovedBytes, 'external', externalFiles, externalBytes, externalMatch);