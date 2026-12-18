#!/usr/bin/env node
/**
 * EVIDENCE_INDEX generator for TASK-SCULTA-02-AGENT-EXEC-04 (FIX-02).
 *
 * Authority rule (FIX-02): the index must equal the Git-tracked delivery set
 * minus documented exclusions. It is built from `git ls-files <TASK_REL>`, not
 * from a directory walk, so an on-disk-but-untracked file (e.g. the original
 * permission_blocker.log) can never become a ghost entry again.
 *
 * Exclusion rules (documented in the generated index):
 *   - EVIDENCE_INDEX.md               : the index itself (self-reference)
 *   - evidence/validation_run.json    : dynamic verification output (timestamps)
 * Everything else tracked by Git under the task directory is indexed with real
 * byte size and SHA256 computed from file bytes. No hand-written hashes.
 *
 * Usage: node scripts/gen_evidence_index.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const TASK_REL = 'tools/ScultaFoundation02/agent_execution/agent-exec-04';
const TASK = path.join(ROOT, TASK_REL);

// Files tracked by Git but deliberately excluded from the evidence index.
const EXCLUDED = new Set([
  'EVIDENCE_INDEX.md',
  'evidence/validation_run.json'
]);

// Authoritative source: files Git actually tracks in this task directory.
const tracked = execFileSync('git', ['ls-files', TASK_REL], { cwd: ROOT, encoding: 'utf8' })
  .trim().split('\n').filter(Boolean)
  .map((p) => p.slice(TASK_REL.length + 1)); // -> relative to task dir

const files = [];
for (const rel of tracked) {
  if (EXCLUDED.has(rel)) continue;
  const full = path.join(TASK, rel);
  if (!fs.existsSync(full)) {
    console.error(`ERROR: tracked file missing on disk: ${rel}`);
    process.exit(2);
  }
  const buf = fs.readFileSync(full);
  files.push({ rel, size: buf.length, sha: crypto.createHash('sha256').update(buf).digest('hex') });
}
files.sort((a, b) => a.rel.localeCompare(b.rel));

const totalBytes = files.reduce((s, f) => s + f.size, 0);
let out = '# EVIDENCE_INDEX — 证据清单（字节数 + SHA256）\n\n';
out += '任务：TASK-SCULTA-02-AGENT-EXEC-04\n\n';
out += '本索引记录当前提交中的实际证据文件。文件集合 = 本任务目录的 Git 跟踪文件 − 下列明确排除项；\n';
out += '字节数与 SHA256 均由真实文件字节重新计算，未手工编造。\n\n';
out += '排除项（仅此两项）：\n';
out += '- `EVIDENCE_INDEX.md`：索引文件自身（自引用导致哈希不稳定）。\n';
out += '- `evidence/validation_run.json`：验证脚本每次运行动态重写、含时间戳的输出文件；结果见 `VALIDATION_REPORT.md`。\n\n';
out += '口径说明：未跟踪的本地原始文件（如 `evidence/agent/permission_blocker.log`）不属于本索引；\n';
out += '其可提交等价证据为 `evidence/agent/permission_blocker.txt`（已纳入下表，见 FIX-01）。\n';
out += '端到端建模状态见 `TASK_REPORT.md`；索引仅证明证据文件的存在性与完整性，不代表端到端 PASS。\n\n';
out += '| 路径（相对任务目录） | 字节数 | SHA256 |\n| --- | ---: | --- |\n';
for (const f of files) out += `| \`${f.rel}\` | ${f.size} | ${f.sha} |\n`;
out += `\n合计：${files.length} 个文件，${totalBytes} 字节。\n`;
fs.writeFileSync(path.join(TASK, 'EVIDENCE_INDEX.md'), out, 'utf8');
console.log(`indexed ${files.length} tracked files, ${totalBytes} bytes`);
