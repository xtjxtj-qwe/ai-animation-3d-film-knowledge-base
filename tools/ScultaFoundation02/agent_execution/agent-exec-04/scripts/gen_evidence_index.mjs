#!/usr/bin/env node
/**
 * EVIDENCE_INDEX generator for TASK-SCULTA-02-AGENT-EXEC-04.
 * Computes byte size + SHA256 from real file bytes. No hand-written hashes.
 * Exclusion rules (documented in the index):
 *   - EVIDENCE_INDEX.md            : the index itself (self-reference unstable)
 *   - evidence/validation_run.json : dynamic verification output with timestamps
 * All other files in the task directory are indexed, including files produced
 * by stage B (session JSONL, GLB, usage, geometry/Blender/Three.js evidence).
 * Stage A index is a snapshot; regenerate after stage B evidence is written.
 * Usage: node scripts/gen_evidence_index.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const TASK_REL = 'tools/ScultaFoundation02/agent_execution/agent-exec-04';
const TASK = path.join(ROOT, TASK_REL);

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
out += '任务：TASK-SCULTA-02-AGENT-EXEC-04\n\n';
out += '当前阶段：环节A（WorkBuddy 准备）。本索引为准备阶段快照；环节B 真实 Agent 会话完成后必须重新运行本脚本并重新验证。\n';
out += '交付状态：PREPARED（未执行真实 Agent；会话/usage/GLB/几何/Blender/Three.js 均为 NOT_TESTED，未伪造）。\n\n';
out += '排除规则（仅此两项）：\n';
out += '- `EVIDENCE_INDEX.md`：索引文件自身（自引用导致哈希不稳定）。\n';
out += '- `evidence/validation_run.json`：验证脚本每次运行动态重写、含时间戳的输出文件；结果见 `VALIDATION_REPORT.md`。\n\n';
out += '除以上两项外，任务目录内所有文件均按真实字节计算字节数与 SHA256，未手工编造。\n\n';
out += '| 路径（相对任务目录） | 字节数 | SHA256 |\n| --- | ---: | --- |\n';
for (const f of files) out += `| \`${f.rel}\` | ${f.size} | ${f.sha} |\n`;
out += `\n合计：${files.length} 个文件，${files.reduce((s, f) => s + f.size, 0)} 字节。\n`;
fs.writeFileSync(path.join(TASK, 'EVIDENCE_INDEX.md'), out, 'utf8');
console.log(`indexed ${files.length} files, ${files.reduce((s, f) => s + f.size, 0)} bytes`);
