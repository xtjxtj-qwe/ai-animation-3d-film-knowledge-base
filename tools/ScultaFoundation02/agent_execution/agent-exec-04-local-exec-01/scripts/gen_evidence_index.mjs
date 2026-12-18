#!/usr/bin/env node
/**
 * EVIDENCE_INDEX generator for TASK-SCULTA-02-AGENT-EXEC-04-LOCAL-EXEC-01 (+FIX-01).
 * Authority: `git ls-files <TASK_REL>` (tracked files only), minus two exclusions.
 * Byte size + SHA256 computed from real file bytes. No hand-written hashes.
 * Columns: path | bytes | SHA256 | evidence type | source note.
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

// Evidence classification: raw execution / generated validation / human report / config or input.
function classify(rel) {
  if (rel.startsWith('evidence/raw/sculta/')) return ['原始执行证据', '用户本机 PowerShell 执行 Sculta CLI 的真实原始产物（从 output/、run/ 复制，未改动）'];
  if (rel.startsWith('evidence/raw/blender/')) return ['原始执行证据', 'Blender 4.5.10 导入验证的真实 stdout 原始日志'];
  if (rel.startsWith('evidence/raw/threejs/')) return ['原始执行证据', 'Three.js 0.160 GLTFLoader 解析的真实 stdout 原始日志'];
  if (rel === 'evidence/raw/raw_evidence_validation.json') return ['自动生成的校验结果', 'validate_raw_evidence.mjs 对原始证据的只读校验输出（非原始执行日志）'];
  if (rel.startsWith('evidence/geometry/')) return ['自动生成的校验结果', 'validate_glb_geometry.mjs 的真实运行输出'];
  if (rel.startsWith('evidence/blender/')) return ['自动生成的校验结果', 'import_blender.py 导入结果 JSON（非原始 stdout；原始日志见 evidence/raw/blender/）'];
  if (rel.startsWith('evidence/threejs/')) return ['自动生成的校验结果', 'parse_threejs.mjs 解析结果 JSON（非原始 stdout；原始日志见 evidence/raw/threejs/）'];
  if (rel === 'evidence/stage_d_summary.json') return ['自动生成的校验结果', '阶段 D 汇总（三项独立验证结果的机器可读汇总）'];
  if (rel === 'input/flange_model.sculta') return ['原始输入', '从 EXEC-04 真实 Agent 产物逐字节复制；SHA256 与源文件一致'];
  if (rel.startsWith('scripts/')) return ['人工撰写的工具脚本', '任务内只读校验 / 索引生成脚本（不执行建模）'];
  if (rel === '.gitignore') return ['项目配置', '排除动态输出、本机原始产物与凭据'];
  return ['人工撰写的说明报告', '人工撰写的任务说明 / 验收报告'];
}

const files = [];
for (const rel of tracked) {
  if (EXCLUDED.has(rel)) continue;
  const full = path.join(TASK, rel);
  if (!fs.existsSync(full)) { console.error(`ERROR: tracked file missing: ${rel}`); process.exit(2); }
  const buf = fs.readFileSync(full);
  const [type, source] = classify(rel);
  files.push({ rel, size: buf.length, sha: crypto.createHash('sha256').update(buf).digest('hex'), type, source });
}
files.sort((a, b) => a.rel.localeCompare(b.rel));
const totalBytes = files.reduce((s, f) => s + f.size, 0);

let out = '# EVIDENCE_INDEX — 证据清单（路径 / 字节数 / SHA256 / 类型 / 来源）\n\n';
out += '任务：TASK-SCULTA-02-AGENT-EXEC-04-LOCAL-EXEC-01（阶段 A～D）+ FIX-01 原始证据补交\n\n';
out += '文件集合 = 本任务目录 Git 跟踪文件 − 下列明确排除项；字节数与 SHA256 由真实文件字节重算。\n\n';
out += '排除项（仅此两项）：\n';
out += '- `EVIDENCE_INDEX.md`：索引文件自身（自引用导致哈希不稳定）。\n';
out += '- `evidence/validation_run.json`：验证脚本动态输出（含时间戳）。\n\n';
out += '证据类型口径：\n';
out += '- **原始执行证据**：用户本机 / 验证引擎真实运行产生的原始二进制或 stdout 日志，内容未被改写。\n';
out += '- **自动生成的校验结果**：校验脚本对原始证据计算得到的 JSON，含时间戳或校验元数据，非原始日志。\n';
out += '- **人工撰写的说明报告**：人工撰写的过程说明、验收结论与任务报告。\n';
out += '- **原始输入**：从上游真实产物逐字节复制的建模输入。\n';
out += '- **人工撰写的工具脚本 / 项目配置**：校验脚本与忽略规则。\n\n';
out += '注意：`output/`、`run/` 为本机原始产物目录（.gitignore 排除），其逐字节副本存放于 `evidence/raw/`，以本索引为准；报告中的推测数据不得当作原始日志。\n\n';
out += '| 路径（相对任务目录） | 字节数 | SHA256 | 证据类型 | 来源说明 |\n| --- | ---: | --- | --- | --- |\n';
for (const f of files) out += `| \`${f.rel}\` | ${f.size} | ${f.sha} | ${f.type} | ${f.source} |\n`;
out += `\n合计：${files.length} 个文件，${totalBytes} 字节。\n`;
fs.writeFileSync(path.join(TASK, 'EVIDENCE_INDEX.md'), out, 'utf8');
console.log(`indexed ${files.length} tracked files, ${totalBytes} bytes`);
