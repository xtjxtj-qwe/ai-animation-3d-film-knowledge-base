#!/usr/bin/env node
/**
 * Read-only validation for TASK-SCULTA-02-AGENT-EXEC-03 (BLOCKED delivery).
 * Checks the 13 task-book validation items; in BLOCKED state, items that
 * require a real Agent session are reported NOT_TESTED (not PASS, not FAIL).
 * Usage: node scripts/validate_agent_exec_03.mjs
 * Exit 0 if all applicable checks pass and no fabricated data detected.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const TASK_REL = 'tools/ScultaFoundation02/agent_execution/agent-exec-03';
const TASK = path.join(ROOT, TASK_REL);
const results = [];
function add(id, name, status, detail) {
  results.push({ id, name, status, detail });
}
function frel(rel) { return path.join(TASK, rel); }
function exists(rel) { return fs.existsSync(frel(rel)); }
function sha256(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }

// 1. required deliverable files exist
const required = [
  'README.md', 'TASK_REPORT.md', 'AGENT_EXECUTION.md', 'TOKEN_USAGE.md',
  'GEOMETRY_VALIDATION.md', 'BLENDER_VALIDATION.md', 'THREEJS_VALIDATION.md',
  'GAP.md', 'EVIDENCE_INDEX.md', 'VALIDATION_REPORT.md',
  'evidence/environment/baseline_check.json', 'evidence/environment/headless_probe.json'
];
const missing = required.filter((r) => !exists(r));
add('1', '必需交付文件存在', missing.length ? 'FAIL' : 'PASS', missing.length ? `缺失: ${missing.join(', ')}` : `${required.length} 项齐全`);

// 2. Agent session record parseable -> BLOCKED: no session, probe record must be valid JSON
let probeOk = false;
try { JSON.parse(fs.readFileSync(frel('evidence/environment/headless_probe.json'), 'utf8')); probeOk = true; } catch {}
add('2', 'Agent 会话记录可解析', probeOk ? 'NOT_TESTED' : 'FAIL',
  probeOk ? '无 Agent 会话（BLOCKED）；阻塞探针 JSON 可解析' : '探针 JSON 不可解析');

// 3. session_id non-empty
add('3', 'session_id 非空', 'NOT_TESTED', '本次会话未建立，session_id=UNAVAILABLE');

// 4. actual model_id evidenced
add('4', '实际 model_id 有证据支持', 'NOT_TESTED', '本次无会话；历史 READY 探针 hy4-flash 仅环境证据，不计入本次');

// 5/6. usage consistency
add('5', 'usage 与原始记录一致', 'NOT_TESTED', '本次 usage=UNAVAILABLE，无原始 usage');
add('6', 'input+output 与 total 关系正确', 'NOT_TESTED', '本次无 usage 数据；历史探针口径见 TOKEN_USAGE.md（26302=26281+21）');

// 7. GLB valid + bytes + SHA256 -> must be absent, not fabricated
const glbFiles = [];
function walk(dir, base = '') {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (!['.git', 'node_modules', '.local'].includes(e.name)) walk(full, rel); }
    else if (e.name.toLowerCase().endsWith('.glb')) glbFiles.push(rel);
  }
}
if (fs.existsSync(TASK)) walk(TASK);
add('7', 'GLB 有效且可复核', glbFiles.length ? 'FAIL' : 'NOT_TESTED',
  glbFiles.length ? `意外出现 GLB（需核查来源）: ${glbFiles.join(', ')}` : 'BLOCKED：无 GLB，未伪造');

// 8/9/10. geometry / blender / three
add('8', '几何验证数据完整', 'NOT_TESTED', '无几何数值证据');
add('9', 'Blender 验证有真实执行记录', 'NOT_TESTED', '无 Blender 执行记录');
add('10', 'Three.js 验证有真实执行记录', 'NOT_TESTED', '无 Three.js 执行记录');

// 11. evidence index verifiable
let indexOk = false, indexDetail = 'EVIDENCE_INDEX 缺失或不可解析';
if (exists('EVIDENCE_INDEX.md')) {
  const txt = fs.readFileSync(frel('EVIDENCE_INDEX.md'), 'utf8');
  const rows = [...txt.matchAll(/\|\s*`?([^`|]+?)`?\s*\|\s*(\d+)\s*\|\s*([0-9a-f]{64})\s*\|/g)];
  let bad = [];
  for (const m of rows) {
    const rel = m[1].trim().replace(/^\.\//, '');
    const full = frel(rel);
    if (!fs.existsSync(full)) { bad.push(`${rel}:missing`); continue; }
    const sz = fs.statSync(full).size;
    if (sz !== Number(m[2])) bad.push(`${rel}:size`);
    if (sha256(full) !== m[3]) bad.push(`${rel}:sha256`);
  }
  indexOk = rows.length > 0 && bad.length === 0;
  indexDetail = `${rows.length} 项索引，校验失败 ${bad.length}${bad.length ? ': ' + bad.join(', ') : ''}`;
}
add('11', '证据索引可复核', indexOk ? 'PASS' : 'FAIL', indexDetail);

// 12. no credentials tracked
const secretRe = /(sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|Bearer\s+[A-Za-z0-9._-]{20,})/;
let secretHits = [];
if (fs.existsSync(TASK)) {
  const tracked = execFileSync('git', ['ls-files', TASK_REL], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').filter(Boolean);
  for (const t of tracked) {
    const abs = path.join(ROOT, t);
    if (!fs.existsSync(abs) || fs.statSync(abs).size > 2_000_000) continue;
    const c = fs.readFileSync(abs, 'utf8');
    if (secretRe.test(c)) secretHits.push(t);
  }
}
add('12', '无提交认证凭据', secretHits.length ? 'FAIL' : 'PASS',
  secretHits.length ? `命中: ${secretHits.join(', ')}` : '已跟踪文件未发现凭据模式');

// 13. no protected dir changes
let protectedStatus = execFileSync('git', ['status', '--porcelain', '--untracked-files=no', '--',
  'tools/ScultaFoundation01/', 'tools/ScultaFoundation02/'], { cwd: ROOT, encoding: 'utf8' }).trim();
if (protectedStatus) protectedStatus = protectedStatus.split('\n').filter((l) => !l.includes(TASK_REL)).join('\n').trim();
add('13', '未修改保护目录', protectedStatus ? 'FAIL' : 'PASS',
  protectedStatus ? `变更: ${protectedStatus}` : 'ScultaFoundation01 / ScultaFoundation02 原有文件无改动');

const counts = results.reduce((a, r) => { a[r.status] = (a[r.status] || 0) + 1; return a; }, {});
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
const summary = {
  task: 'TASK-SCULTA-02-AGENT-EXEC-03',
  delivery_status: 'BLOCKED',
  head_sha_at_run: head,
  started_at: new Date().toISOString(),
  counts,
  checks: results,
  overall: (counts.FAIL || 0) > 0 ? 'FAIL' : 'BLOCKED_CONSISTENT'
};
summary.finished_at = new Date().toISOString();
console.log(JSON.stringify(summary, null, 2));
fs.writeFileSync(frel('evidence/validation_run.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
process.exit((counts.FAIL || 0) > 0 ? 1 : 0);
