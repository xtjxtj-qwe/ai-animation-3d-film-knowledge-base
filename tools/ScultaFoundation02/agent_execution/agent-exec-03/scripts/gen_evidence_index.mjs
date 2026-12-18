#!/usr/bin/env node
/** Generate EVIDENCE_INDEX.md with byte size + SHA256 for all task files.
 *  Usage: node scripts/gen_evidence_index.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const TASK_REL = 'tools/ScultaFoundation02/agent_execution/agent-exec-03';
const TASK = path.join(ROOT, TASK_REL);
const files = [];
function walk(dir, base = '') {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    // EVIDENCE_INDEX.md is the index itself; validation_run.json is a dynamic
    // verification output rewritten on every validate run (timestamp changes),
    // so it is excluded to keep the index hash-stable.
    if (e.name === 'EVIDENCE_INDEX.md' || e.name === 'validation_run.json') continue;
    const rel = base ? `${base}/${e.name}` : e.name;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!['.git', 'node_modules', '.local', '__pycache__'].includes(e.name)) walk(full, rel);
    } else {
      const buf = fs.readFileSync(full);
      files.push({ rel, size: buf.length, sha: crypto.createHash('sha256').update(buf).digest('hex') });
    }
  }
}
walk(TASK);
files.sort((a, b) => a.rel.localeCompare(b.rel));

let out = '# EVIDENCE_INDEX — 证据清单（字节数 + SHA256）\n\n';
out += `任务：TASK-SCULTA-02-AGENT-EXEC-03\n\n`;
out += `说明：本任务为 BLOCKED 交付，仅含环境核查与阻塞证据；无 Agent 会话、无 usage、无 GLB。下表覆盖本任务目录全部交付文件。`;
out += `不含本索引自身，也不含 \`evidence/validation_run.json\`（该文件为验证脚本每次运行动态重写、含时间戳，为保证索引哈希稳定而排除；其结果见 \`VALIDATION_REPORT.md\`）。\n\n`;
out += `| 路径（相对任务目录） | 字节数 | SHA256 |\n| --- | ---: | --- |\n`;
for (const f of files) out += `| \`${f.rel}\` | ${f.size} | ${f.sha} |\n`;
out += `\n合计：${files.length} 个文件，${files.reduce((s, f) => s + f.size, 0)} 字节。\n`;
fs.writeFileSync(path.join(TASK, 'EVIDENCE_INDEX.md'), out, 'utf8');
console.log(`indexed ${files.length} files`);
