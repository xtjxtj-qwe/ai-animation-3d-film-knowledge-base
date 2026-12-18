#!/usr/bin/env node
/**
 * Read-only validation for TASK-SCULTA-02-AGENT-EXEC-03 (BLOCKED delivery).
 * FIX-02:
 *  - Item 11 now does a TWO-WAY index check: every indexed file exists with
 *    correct size/SHA256, no duplicate paths, AND every file that should be
 *    indexed is indexed (no omissions / no unregistered deliverables).
 *  - Item 13 checks protected dirs via GIT COMMIT DIFF from the task baseline
 *    (46b66c1...) to current HEAD, not just working-tree git status.
 * BLOCKED semantics preserved: session/usage/GLB/Blender/Three stay NOT_TESTED.
 * Usage: node scripts/validate_agent_exec_03.mjs
 * Exit 0 if no FAIL.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const TASK_REL = 'tools/ScultaFoundation02/agent_execution/agent-exec-03';
const BASE_SHA = '46b66c1e58b73bec920f71b046e33089d86164b9';
const TASK = path.join(ROOT, TASK_REL);
const results = [];
const add = (id, name, status, detail) => results.push({ id, name, status, detail });
const frel = (rel) => path.join(TASK, rel);
const exists = (rel) => fs.existsSync(frel(rel));
const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' });

// Same exclusion rules as gen_evidence_index.mjs (FIX-01).
const EXCLUDED_FILES = new Set(['EVIDENCE_INDEX.md', 'validation_run.json']);
const EXCLUDED_DIRS = new Set(['.git', 'node_modules', '.local', '__pycache__']);
function listExpectedFiles(dir, base = '', out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (!EXCLUDED_DIRS.has(e.name)) listExpectedFiles(path.join(dir, e.name), base ? `${base}/${e.name}` : e.name, out);
    } else if (!EXCLUDED_FILES.has(e.name)) {
      out.push(base ? `${base}/${e.name}` : e.name);
    }
  }
  return out;
}

// 1. required deliverable files exist
const required = [
  'README.md', 'TASK_REPORT.md', 'AGENT_EXECUTION.md', 'TOKEN_USAGE.md',
  'GEOMETRY_VALIDATION.md', 'BLENDER_VALIDATION.md', 'THREEJS_VALIDATION.md',
  'GAP.md', 'EVIDENCE_INDEX.md', 'VALIDATION_REPORT.md', 'POST_COMMIT_VALIDATION.md',
  'evidence/environment/baseline_check.json', 'evidence/environment/headless_probe.json'
];
const missing = required.filter((r) => !exists(r));
add('1', '必需交付文件存在', missing.length ? 'FAIL' : 'PASS',
  missing.length ? `缺失: ${missing.join(', ')}` : `${required.length} 项齐全`);

// 2. blocked-state probe JSON parseable
let probeOk = false;
try { JSON.parse(fs.readFileSync(frel('evidence/environment/headless_probe.json'), 'utf8')); probeOk = true; } catch {}
add('2', 'Agent 会话记录可解析', probeOk ? 'NOT_TESTED' : 'FAIL',
  probeOk ? '无 Agent 会话（BLOCKED）；阻塞探针 JSON 可解析' : '探针 JSON 不可解析');

add('3', 'session_id 非空', 'NOT_TESTED', '本次会话未建立，session_id=UNAVAILABLE');
add('4', '实际 model_id 有证据支持', 'NOT_TESTED', '本次无会话；历史 READY 探针 hy4-flash 仅环境证据，不计入本次');
add('5', 'usage 与原始记录一致', 'NOT_TESTED', '本次 usage=UNAVAILABLE，无原始 usage');
add('6', 'input+output 与 total 关系正确', 'NOT_TESTED', '本次无 usage 数据；历史探针口径见 TOKEN_USAGE.md（26302=26281+21）');

// 7. no fabricated GLB
const glbFiles = listExpectedFiles(TASK).filter((r) => r.toLowerCase().endsWith('.glb'));
add('7', 'GLB 有效且可复核', glbFiles.length ? 'FAIL' : 'NOT_TESTED',
  glbFiles.length ? `意外出现 GLB（需核查来源）: ${glbFiles.join(', ')}` : 'BLOCKED：无 GLB，未伪造');

add('8', '几何验证数据完整', 'NOT_TESTED', '无几何数值证据');
add('9', 'Blender 验证有真实执行记录', 'NOT_TESTED', '无 Blender 执行记录');
add('10', 'Three.js 验证有真实执行记录', 'NOT_TESTED', '无 Three.js 执行记录');

// 11. TWO-WAY evidence index integrity (FIX-02)
let indexOk = false;
const indexProblems = [];
let indexedCount = 0;
if (exists('EVIDENCE_INDEX.md')) {
  const txt = fs.readFileSync(frel('EVIDENCE_INDEX.md'), 'utf8');
  const rows = [...txt.matchAll(/\|\s*`?([^`|]+?)`?\s*\|\s*(\d+)\s*\|\s*([0-9a-f]{64})\s*\|/g)];
  const indexed = new Map();
  for (const m of rows) {
    const rel = m[1].trim().replace(/^\.\//, '');
    if (indexed.has(rel)) indexProblems.push(`duplicate:${rel}`);
    indexed.set(rel, { size: Number(m[2]), sha: m[3] });
    const full = frel(rel);
    if (!fs.existsSync(full)) { indexProblems.push(`indexed_missing:${rel}`); continue; }
    if (fs.statSync(full).size !== Number(m[2])) indexProblems.push(`indexed_size:${rel}`);
    if (sha256(full) !== m[3]) indexProblems.push(`indexed_sha256:${rel}`);
  }
  indexedCount = indexed.size;
  const expected = new Set(listExpectedFiles(TASK));
  for (const rel of expected) if (!indexed.has(rel)) indexProblems.push(`omitted:${rel}`);
  for (const rel of indexed.keys()) if (!expected.has(rel)) indexProblems.push(`unregistered:${rel}`);
  indexOk = rows.length > 0 && indexProblems.length === 0;
} else {
  indexProblems.push('EVIDENCE_INDEX.md missing');
}
add('11', '证据索引可复核（双向完整）', indexOk ? 'PASS' : 'FAIL',
  `索引 ${indexedCount} 项；问题 ${indexProblems.length}${indexProblems.length ? ': ' + indexProblems.join(', ') : '（无遗漏/重复/幽灵条目）'}`);

// 12. no credentials tracked
const secretRe = /(sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|Bearer\s+[A-Za-z0-9._-]{20,})/;
const secretHits = [];
if (fs.existsSync(TASK)) {
  const tracked = git(['ls-files', TASK_REL]).trim().split('\n').filter(Boolean);
  for (const t of tracked) {
    const abs = path.join(ROOT, t);
    if (!fs.existsSync(abs) || fs.statSync(abs).size > 2_000_000) continue;
    if (secretRe.test(fs.readFileSync(abs, 'utf8'))) secretHits.push(t);
  }
}
add('12', '无提交认证凭据', secretHits.length ? 'FAIL' : 'PASS',
  secretHits.length ? `命中: ${secretHits.join(', ')}` : '已跟踪文件未发现凭据模式');

// 13. protected dirs via GIT COMMIT DIFF (baseline .. HEAD), not working tree
const changedPaths = git(['diff', '--name-only', `${BASE_SHA}..HEAD`]).trim().split('\n').filter(Boolean);
const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']).trim();
const protectedPatterns = [
  { name: 'main 分支', test: (p) => p === 'main' || branch === 'main' },
  { name: 'ScultaFoundation01', test: (p) => /^tools\/ScultaFoundation01\//.test(p) },
  { name: 'ScultaFoundation02 已验收文件', test: (p) => /^tools\/ScultaFoundation02\//.test(p) && !p.startsWith(TASK_REL + '/') },
  { name: 'Stage26～Stage32', test: (p) => /stage[\/_-]?(2[6-9]|3[0-2])(\/|$)/i.test(p) },
  { name: '豆包专项', test: (p) => /doubao|豆包/i.test(p) }
];
const protectedHits = [];
const outsideTask = [];
for (const p of changedPaths) {
  if (!p.startsWith(TASK_REL + '/')) outsideTask.push(p);
  for (const pat of protectedPatterns) if (pat.test(p)) protectedHits.push(`${pat.name}:${p}`);
}
const protectedOk = protectedHits.length === 0 && outsideTask.length === 0 && branch !== 'main';
const protectedDetail = protectedOk
  ? `diff ${BASE_SHA.slice(0, 7)}..HEAD 共 ${changedPaths.length} 项，全部位于本任务目录；保护目录 0 变更；当前分支=${branch}`
  : `保护命中: ${protectedHits.join(', ')}；目录外变更: ${outsideTask.join(', ')}；分支=${branch}`;
add('13', '保护目录未被本任务修改（Git 提交差异）', protectedOk ? 'PASS' : 'FAIL', protectedDetail);

const counts = results.reduce((a, r) => { a[r.status] = (a[r.status] || 0) + 1; return a; }, {});
const head = git(['rev-parse', 'HEAD']).trim();
const summary = {
  task: 'TASK-SCULTA-02-AGENT-EXEC-03',
  delivery_status: 'BLOCKED',
  head_sha_at_run: head,
  baseline_sha: BASE_SHA,
  started_at: new Date().toISOString(),
  counts,
  checks: results,
  index: { indexed_count: indexedCount, problems: indexProblems },
  protected_dirs: { changed_path_count: changedPaths.length, protected_hits: protectedHits, outside_task: outsideTask, branch },
  overall: (counts.FAIL || 0) > 0 ? 'FAIL' : 'BLOCKED_CONSISTENT'
};
summary.finished_at = new Date().toISOString();
console.log(JSON.stringify(summary, null, 2));
fs.writeFileSync(frel('evidence/validation_run.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
process.exit((counts.FAIL || 0) > 0 ? 1 : 0);
