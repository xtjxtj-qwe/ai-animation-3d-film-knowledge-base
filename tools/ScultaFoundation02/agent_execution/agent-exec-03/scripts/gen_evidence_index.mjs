#!/usr/bin/env node
/**
 * Generate EVIDENCE_INDEX.md with byte size + SHA256 for all task files.
 * FIX-01: explicit exclusion rules; POST_COMMIT_VALIDATION.md and every other
 * tracked deliverable (including post-commit evidence) are indexed. No hash
 * is ever hand-written — all values are computed from real file bytes.
 * Usage: node scripts/gen_evidence_index.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const TASK_REL = 'tools/ScultaFoundation02/agent_execution/agent-exec-03';
const TASK = path.join(ROOT, TASK_REL);

// Files excluded by rule (documented in EVIDENCE_INDEX.md):
//  - EVIDENCE_INDEX.md: the index itself (self-reference would be unstable).
//  - evidence/validation_run.json: dynamic verification output rewritten on
//    every validate run (contains timestamps); excluded to keep hashes stable.
const EXCLUDED_FILES = new Set(['EVIDENCE_INDEX.md', 'validation_run.json']);
const EXCLUDED_DIRS = new Set(['.git', 'node_modules', '.local', '__pycache__']);

const files = [];
function walk(dir, base = '') {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (!EXCLUDED_DIRS.has(e.name)) walk(path.join(dir, e.name), base ? `${base}/${e.name}` : e.name);
      continue;
    }
    if (EXCLUDED_FILES.has(e.name)) continue;
    const rel = base ? `${base}/${e.name}` : e.name;
    const buf = fs.readFileSync(path.join(dir, e.name));
    files.push({ rel, size: buf.length, sha: crypto.createHash('sha256').update(buf).digest('hex') });
  }
}
walk(TASK);
files.sort((a, b) => a.rel.localeCompare(b.rel));

let out = '# EVIDENCE_INDEX — 证据清单（字节数 + SHA256）\n\n';
out += '任务：TASK-SCULTA-02-AGENT-EXEC-03\n\n';
out += '本任务为 BLOCKED 交付（原始 BLOCKED 语义未因 FIX-01 改变）：仅含环境核查与阻塞证据；无 Agent 会话、无 usage、无 GLB。\n\n';
out += '排除规则（仅此两项，均已明确）：\n';
out += '- `EVIDENCE_INDEX.md`：索引文件自身（自引用会导致哈希不稳定）。\n';
out += '- `evidence/validation_run.json`：验证脚本每次运行动态重写、含时间戳的输出文件，为保证索引哈希稳定而排除；其验证结果见 `VALIDATION_REPORT.md` 与 `POST_COMMIT_VALIDATION.md`。\n\n';
out += '除以上两项外，本任务目录内所有需跟踪的交付文件（含 `POST_COMMIT_VALIDATION.md` 及本 FIX-01 新增证据）均已纳入。所有字节数与 SHA256 均由脚本从真实文件字节计算，未手工编造。\n\n';
out += '| 路径（相对任务目录） | 字节数 | SHA256 |\n| --- | ---: | --- |\n';
for (const f of files) out += `| \`${f.rel}\` | ${f.size} | ${f.sha} |\n`;
out += `\n合计：${files.length} 个文件，${files.reduce((s, f) => s + f.size, 0)} 字节。\n`;
fs.writeFileSync(path.join(TASK, 'EVIDENCE_INDEX.md'), out, 'utf8');
console.log(`indexed ${files.length} files; POST_COMMIT_VALIDATION included=${files.some((f) => f.rel === 'POST_COMMIT_VALIDATION.md')}`);
