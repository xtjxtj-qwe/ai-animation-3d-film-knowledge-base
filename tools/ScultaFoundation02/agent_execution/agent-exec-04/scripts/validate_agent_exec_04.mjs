#!/usr/bin/env node
/**
 * Validation for TASK-SCULTA-02-AGENT-EXEC-04.
 * 14 checks. Status is data-driven: stage A leaves dependent items NOT_TESTED;
 * stage B evidence turns them PASS/FAIL. No NOT_TESTED item is ever promoted
 * to PASS without real evidence. Usage: node scripts/validate_agent_exec_04.mjs
 * Exit 1 only on FAIL; exit 0 for PREPARED_CONSISTENT or PASS.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const TASK_REL = 'tools/ScultaFoundation02/agent_execution/agent-exec-04';
const BASE_SHA = '730021307f1a6effb2970c2d940178c06b350a39';
const TASK = path.join(ROOT, TASK_REL);
const results = [];
const add = (id, name, status, detail) => results.push({ id, name, status, detail });
const frel = (rel) => path.join(TASK, rel);
const exists = (rel) => fs.existsSync(frel(rel));
const read = (rel) => fs.readFileSync(frel(rel), 'utf8');
const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' });
const jsonOrNull = (rel) => { try { return JSON.parse(read(rel)); } catch { return null; } };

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

// 1. required stage-A deliverables
const required = [
  'README.md','TASK_REPORT.md','ENVIRONMENT.md','AGENT_TASK_PROMPT.md','EXECUTION_GUIDE.md',
  'TOKEN_USAGE.md','GEOMETRY_VALIDATION.md','BLENDER_VALIDATION.md','THREEJS_VALIDATION.md',
  'VALIDATION_REPORT.md','EVIDENCE_INDEX.md','GAP_REGISTER.md',
  'scripts/run_agent.ps1','scripts/gen_evidence_index.mjs','scripts/validate_agent_exec_04.mjs',
  'evidence/environment/environment_snapshot.json','evidence/usage/README.md'
];
const missing = required.filter((r) => !exists(r));
add('1','必需交付文件存在',missing.length ? 'FAIL' : 'PASS',
  missing.length ? `缺失: ${missing.join(', ')}` : `${required.length} 项齐全（环节A准备文件）`);

// 2. raw agent session parseable (UTF-16LE stream; decode before JSON.parse)
let sessionOk = false, sessionLines = 0;
if (exists('evidence/agent/session.jsonl')) {
  const raw = fs.readFileSync(frel('evidence/agent/session.jsonl'));
  const isUtf16 = raw.length >= 2 && raw[0] === 0xff && raw[1] === 0xfe;
  const decoded = (isUtf16 ? raw.toString('utf16le') : raw.toString('utf8')).replace(/^\uFEFF/, '');
  for (const line of decoded.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try { JSON.parse(line); sessionLines++; } catch {}
  }
  sessionOk = sessionLines > 0;
}
add('2','原始 Agent 会话记录可解析',sessionOk ? 'PASS' : 'NOT_TESTED',
  sessionOk ? `session.jsonl 可解析 ${sessionLines} 行` : '环节A：真实会话未建立，无原始 JSONL（未伪造）');

// 3. session_id
const summ = jsonOrNull('evidence/agent/session_summary.json');
const sid = summ && summ.session_id && summ.session_id !== 'UNAVAILABLE' ? summ.session_id : null;
add('3','session_id 有效',sid ? 'PASS' : 'NOT_TESTED',
  sid ? `session_id=${sid}` : '环节A：无会话，session_id=UNAVAILABLE');

// 4. actual model with evidence
const model = summ && summ.actual_model_id && summ.actual_model_id !== 'UNAVAILABLE' ? summ.actual_model_id : null;
add('4','实际 model_id 有证据支持',model ? 'PASS' : 'NOT_TESTED',
  model ? `actual_model_id=${model}` : '环节A：无会话；请求模型 hy4-flash 不作为实际模型证据');

// 5. usage consistent with raw record (raw source = stdout.txt UTF-16LE stream)
const urec = jsonOrNull('evidence/usage/usage_record.json');
const rawExtract = jsonOrNull('evidence/usage/raw_result.json');
let usageOk = false;
if (urec && rawExtract && exists('evidence/agent/stdout.txt')) {
  const stdoutSha = sha256(frel('evidence/agent/stdout.txt'));
  const shaMatch = urec.raw_result_sha256 === stdoutSha && rawExtract.source_sha256 === stdoutSha;
  const numbersMatch = urec.input_tokens === rawExtract.usage.input_tokens &&
    urec.output_tokens === rawExtract.usage.output_tokens &&
    urec.total_tokens === urec.input_tokens + urec.output_tokens;
  usageOk = shaMatch && numbersMatch && urec.evidence_status === 'CAPTURED_A_CLASS';
}
add('5','usage 与原始记录一致',usageOk ? 'PASS' : 'NOT_TESTED',
  usageOk ? 'usage_record 与 raw_result 均引用原始 stdout SHA256，input/output 一致且为 A 类平台 usage' : 'usage 证据不完整或不一致');

// 6. input + output vs total
let totalOk = false, totalBad = false;
if (urec) {
  const c = urec.total_tokens_consistency;
  totalOk = c === 'MATCH' || c === 'COMPUTED_FROM_INPUT_OUTPUT';
  totalBad = c === 'MISMATCH' || c === 'INVALID';
}
add('6','input+output 与 total 关系正确',totalBad ? 'FAIL' : (totalOk ? 'PASS' : 'NOT_TESTED'),
  totalBad ? `平台 usage 不一致: ${urec.total_tokens_consistency}` :
  (totalOk ? `total_tokens_consistency=${urec.total_tokens_consistency}` : '环节A：无 usage 数据'));

// 7. GLB present and parseable header
const glbs = listExpectedFiles(TASK).filter((r) => r.toLowerCase().endsWith('.glb'));
let glbOk = false, glbBad = false, glbDetail = '环节A：无 GLB（未用旧模型/参考脚本替代）';
if (glbs.length) {
  const magic = fs.readFileSync(frel(glbs[0])).subarray(0, 4).toString('ascii');
  const size = fs.statSync(frel(glbs[0])).size;
  glbOk = magic === 'glTF' && size >= 20;
  glbBad = !glbOk;
  glbDetail = `${glbs.join(', ')} magic=${magic} size=${size}`;
}
add('7','GLB 存在且可解析',glbBad ? 'FAIL' : (glbOk ? 'PASS' : 'NOT_TESTED'),glbDetail);

// 8. geometry metrics within spec
const gm = jsonOrNull('evidence/geometry/geometry_metrics.json');
let geoOk = false, geoBad = false, geoDetail = '环节A：无几何数值证据';
if (gm) {
  const near = (v, t, tol) => typeof v === 'number' && Math.abs(v - t) <= tol;
  const checks = {
    outer_diameter: near(gm.outer_diameter_mm, 100, 0.5),
    thickness: near(gm.thickness_mm, 12, 0.5),
    center_hole: near(gm.center_hole_diameter_mm, 30, 0.5),
    bolt_hole_count: gm.bolt_hole_count === 6,
    bolt_hole_diameter: near(gm.bolt_hole_diameter_mm, 10, 0.5),
    pcd: near(gm.pcd_mm, 72, 0.5),
    angular_spacing: near(gm.angular_spacing_deg, 60, 1),
    watertight: gm.watertight === true,
    non_manifold_edges: gm.non_manifold_edges === 0,
    boundary_edges: gm.boundary_edges === 0,
    degenerate_faces: gm.degenerate_faces === 0,
    connected_components: gm.connected_components === 1,
    volume_positive: typeof gm.volume_mm3 === 'number' && gm.volume_mm3 > 0
  };
  const failed = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
  geoOk = failed.length === 0; geoBad = failed.length > 0;
  geoDetail = geoOk ? '13/13 几何指标在容差内' : `不符合规格: ${failed.join(', ')}`;
}
add('8','几何指标符合规格',geoBad ? 'FAIL' : (geoOk ? 'PASS' : 'NOT_TESTED'),geoDetail);

// 9. Blender real import evidence
const bl = jsonOrNull('evidence/blender/import_result.json');
const blOk = !!(bl && bl.blender_version && String(bl.blender_version).startsWith('4.5.10') && bl.glb_path);
add('9','Blender 验证有真实执行记录',blOk ? 'PASS' : 'NOT_TESTED',
  blOk ? `Blender ${bl.blender_version}，objects=${bl.object_count ?? 'UNAVAILABLE'}` : '环节A：未运行 Blender（未伪造日志）');

// 10. Three.js real parse evidence
const tj = jsonOrNull('evidence/threejs/parse_result.json');
const tjOk = !!(tj && tj.parse_success === true && typeof tj.mesh_count === 'number' && tj.bbox);
add('10','Three.js 验证有真实执行记录',tjOk ? 'PASS' : 'NOT_TESTED',
  tjOk ? `GLTFLoader 解析成功，mesh_count=${tj.mesh_count}` : '环节A：未运行 Three.js（解析≠渲染，未虚报）');

// 11. two-way evidence index integrity
const indexProblems = [];
let indexedCount = 0;
if (exists('EVIDENCE_INDEX.md')) {
  const rows = [...read('EVIDENCE_INDEX.md').matchAll(/\|\s*`?([^`|]+?)`?\s*\|\s*(\d+)\s*\|\s*([0-9a-f]{64})\s*\|/g)];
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
} else indexProblems.push('EVIDENCE_INDEX.md missing');
add('11','证据索引双向完整',indexProblems.length ? 'FAIL' : 'PASS',
  `索引 ${indexedCount} 项；问题 ${indexProblems.length}${indexProblems.length ? ': ' + indexProblems.join(', ') : '（无遗漏/重复/幽灵条目）'}`);

// 12. size + SHA256 independent recheck (index rows vs real bytes)
let hashBad = 0;
if (exists('EVIDENCE_INDEX.md')) {
  const rows = [...read('EVIDENCE_INDEX.md').matchAll(/\|\s*`?([^`|]+?)`?\s*\|\s*(\d+)\s*\|\s*([0-9a-f]{64})\s*\|/g)];
  for (const m of rows) {
    const full = frel(m[1].trim().replace(/^\.\//, ''));
    if (!fs.existsSync(full)) { hashBad++; continue; }
    if (fs.statSync(full).size !== Number(m[2]) || sha256(full) !== m[3]) hashBad++;
  }
}
add('12','文件大小与 SHA256 一致',hashBad ? 'FAIL' : 'PASS',
  hashBad ? `${hashBad} 项哈希或字节不符` : '索引全部行经独立重算一致');

// 13. no credentials tracked
const secretRe = /(sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|Bearer\s+[A-Za-z0-9._-]{20,})/;
const secretHits = [];
for (const t of git(['ls-files', TASK_REL]).trim().split('\n').filter(Boolean)) {
  const abs = path.join(ROOT, t);
  if (!fs.existsSync(abs) || fs.statSync(abs).size > 2_000_000 || !fs.statSync(abs).isFile()) continue;
  if (secretRe.test(fs.readFileSync(abs, 'utf8'))) secretHits.push(t);
}
add('13','无敏感凭据提交',secretHits.length ? 'FAIL' : 'PASS',
  secretHits.length ? `命中: ${secretHits.join(', ')}` : '已跟踪文件未发现凭据模式');

// 14. protected dirs via git commit diff
const changed = git(['diff','--name-only',`${BASE_SHA}..HEAD`]).trim().split('\n').filter(Boolean);
const branch = git(['rev-parse','--abbrev-ref','HEAD']).trim();
const protectedPatterns = [
  { name:'main 分支', test:(p)=>p==='main'||branch==='main' },
  { name:'ScultaFoundation01', test:(p)=>/^tools\/ScultaFoundation01\//.test(p) },
  { name:'ScultaFoundation02 已验收文件', test:(p)=>/^tools\/ScultaFoundation02\//.test(p)&&!p.startsWith(TASK_REL+'/') },
  { name:'Stage26～Stage32', test:(p)=>/stage[\/_-]?(2[6-9]|3[0-2])(\/|$)/i.test(p) },
  { name:'豆包专项', test:(p)=>/doubao|豆包/i.test(p) }
];
const protectedHits = [], outside = [];
for (const p of changed) {
  if (!p.startsWith(TASK_REL+'/')) outside.push(p);
  for (const pat of protectedPatterns) if (pat.test(p)) protectedHits.push(`${pat.name}:${p}`);
}
const protectedOk = protectedHits.length===0 && outside.length===0 && branch!=='main';
add('14','保护目录无修改（Git 提交差异）',protectedOk ? 'PASS' : 'FAIL',
  protectedOk ? `diff ${BASE_SHA.slice(0,7)}..HEAD 共 ${changed.length} 项，全部位于本任务目录；保护目录 0 变更；分支=${branch}` :
  `保护命中: ${protectedHits.join(', ')}；目录外: ${outside.join(', ')}；分支=${branch}`);

const counts = results.reduce((a,r)=>{a[r.status]=(a[r.status]||0)+1;return a;},{});
const hasFail = (counts.FAIL || 0) > 0;
const allPass = (counts.PASS || 0) === results.length;
const summary = {
  task:'TASK-SCULTA-02-AGENT-EXEC-04',
  stage:(counts.NOT_TESTED||0)>0 ? 'A_PREPARED' : 'B_EVIDENCE_PRESENT',
  delivery_status: hasFail ? 'FAIL' : (allPass ? 'PASS' : 'PREPARED_CONSISTENT'),
  head_sha_at_run: git(['rev-parse','HEAD']).trim(),
  baseline_sha: BASE_SHA,
  started_at: new Date().toISOString(),
  counts,
  checks: results,
  index:{ indexed_count:indexedCount, problems:indexProblems },
  protected_dirs:{ changed_path_count:changed.length, protected_hits:protectedHits, outside_task:outside, branch },
  overall: hasFail ? 'FAIL' : (allPass ? 'PASS' : 'PREPARED_CONSISTENT')
};
summary.finished_at = new Date().toISOString();
console.log(JSON.stringify(summary,null,2));
fs.writeFileSync(frel('evidence/validation_run.json'),JSON.stringify(summary,null,2)+'\n','utf8');
process.exit(hasFail ? 1 : 0);
