#!/usr/bin/env node
/**
 * EVIDENCE_INDEX generator for TASK-SCULTA-02-AGENT-EXEC-04-LOCAL-EXEC-01.
 * Authority: `git ls-files <TASK_REL>` (tracked files only), minus two exclusions.
 * Byte size + SHA256 are computed from real file bytes. No hand-written hashes.
 * Usage: node scripts/gen_evidence_index.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const TASK_REL = 'tools/ScultaFoundation02/agent_execution/agent-exec-04-local-exec-01';
const TASK = path.join(ROOT, TASK_REL);
const EXCLUDED = new Set(['EVIDENCE_INDEX.md', 'evidence/validation_run.json']);

const tracked = execFileSync('git', ['ls-files', TASK_REL], { cwd: ROOT, encoding: 'utf8' })
  .trim().split('\n').filter(Boolean).map((p) => p.slice(TASK_REL.length + 1));

const files = [];
for (const rel of tracked) {
  if (EXCLUDED.has(rel)) continue;
  const full = path.join(TASK, rel);
  if (!fs.existsSync(full)) { console.error(`ERROR: tracked file missing: ${rel}`); process.exit(2); }
  const buf = fs.readFileSync(full);
  files.push({ rel, size: buf.length, sha: crypto.createHash('sha256').update(buf).digest('hex') });
}
files.sort((a, b) => a.rel.localeCompare(b.rel));
const totalBytes = files.reduce((s, f) => s + f.size, 0);

let out = '# EVIDENCE_INDEX — 证据清单（字节数 + SHA256）\n\n';
out += '任务：TASK-SCULTA-02-AGENT-EXEC-04-LOCAL-EXEC-01（阶段 A～C 准备包）\n\n';
out += '文件集合 = 本任务目录 Git 跟踪文件 − 下列明确排除项；字节数与 SHA256 由真实文件字节重算。\n\n';
out += '排除项（仅此两项）：\n';
out += '- `EVIDENCE_INDEX.md`：索引文件自身（自引用导致哈希不稳定）。\n';
out += '- `evidence/validation_run.json`：验证脚本动态输出（含时间戳）。\n\n';
out += '口径：本索引证明准备包文件的存在性与完整性，不代表建模成功。\n';
out += '用户手动执行后产生的 GLB/日志不在阶段 A～C 索引内，将在阶段 D 另行核验。\n\n';
out += '| 路径（相对任务目录） | 字节数 | SHA256 |\n| --- | ---: | --- |\n';
for (const f of files) out += `| \`${f.rel}\` | ${f.size} | ${f.sha} |\n`;
out += `\n合计：${files.length} 个文件，${totalBytes} 字节。\n`;
fs.writeFileSync(path.join(TASK, 'EVIDENCE_INDEX.md'), out, 'utf8');
console.log(`indexed ${files.length} tracked files, ${totalBytes} bytes`);
