#!/usr/bin/env node
/**
 * Read-only verifier for TASK-SCULTA-02-AGENT-EXEC-04-FIX-02.
 *
 * FIX-02 corrections:
 *   - pendingCommit and staleHead now feed indexProblems (and therefore the exit code).
 *   - Default mode is strict FINAL HEAD: pendingCommit.length === 0 && staleHead.length === 0.
 *   - `--pre-commit` is an explicit opt-in that only tolerates pendingCommit (working-tree
 *     modifications), for verification before the final commit. staleHead is never tolerated.
 *   - Index exclusion set is exactly two paths: EVIDENCE_INDEX.md and
 *     evidence/validation_run.json. No ad-hoc per-file name exclusions.
 *   - Four sets are compared two-way: index file / local evidence package / Git index / HEAD tree.
 *     "Local evidence package" is defined as Git-tracked paths that exist in the working tree;
 *     untracked local artifacts (e.g. permission_blocker.log, post-commit acceptance files)
 *     are reported but are not members of the evidence package.
 *   - Added check 17: working tree has no tracked modifications/staged changes in strict mode.
 *
 * No Agent rerun. No Sculta. No Blender / Three.js. Only reads files and git.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const TASK_REL = 'tools/ScultaFoundation02/agent_execution/agent-exec-04';
const TASK = path.join(ROOT, TASK_REL);
const STRICT_FINAL = !process.argv.includes('--pre-commit');

const BASE_SHA = '685e807f53012e575be5db1df2ed96346efb3bf8'; // FIX-02 baseline
const EXEC04_BASE_SHA = '730021307f1a6effb2970c2d940178c06b350a39'; // original EXEC-04 baseline
const startedAt = new Date().toISOString();
const results = [];

// Exactly two documented exclusions. Nothing else may be excluded from the four sets.
const INDEX_EXCLUDED = new Set(['EVIDENCE_INDEX.md', 'evidence/validation_run.json']);
const EXCLUDED_DIRS = new Set(['.git', 'node_modules', '.local', '__pycache__']);

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' });
}
function relFromGit(p) {
  return p.slice(TASK_REL.length + 1);
}
function gitSet(mode) {
  const raw = mode === 'head'
    ? git(['ls-tree', '-r', '--name-only', 'HEAD', '--', TASK_REL])
    : git(['ls-files', '--', TASK_REL]);
  return new Set(raw.trim().split('\n').filter(Boolean)
    .map(relFromGit)
    .filter((p) => !INDEX_EXCLUDED.has(p)));
}
// Evidence-package local set: tracked paths that still exist on disk.
function localFiles() {
  return [...gitSet('ls-files')].filter((r) => fs.existsSync(path.join(TASK, r))).sort();
}
// Physical walk, used only to detect GLB and to report untracked local artifacts.
function walkLocal(dir = TASK, base = '', out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (!EXCLUDED_DIRS.has(e.name)) walkLocal(path.join(dir, e.name), base ? `${base}/${e.name}` : e.name, out);
    } else {
      out.push(base ? `${base}/${e.name}` : e.name);
    }
  }
  return out.sort();
}

// ---- Raw session stream: decode UTF-16LE, parse what can be parsed ----
const RAW = 'evidence/agent/stdout.txt';
let rawText = '', parsedObjs = [], parsedLines = 0, unparsedLines = 0;
if (fs.existsSync(path.join(TASK, RAW))) {
  const raw = fs.readFileSync(path.join(TASK, RAW));
  const isUtf16 = raw.length >= 2 && raw[0] === 0xff && raw[1] === 0xfe;
  rawText = (isUtf16 ? raw.toString('utf16le') : raw.toString('utf8')).replace(/^\uFEFF/, '');
  for (const line of rawText.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try { parsedObjs.push(JSON.parse(line)); parsedLines++; } catch { unparsedLines++; }
  }
}
const crossScope = { parsed_lines: parsedLines, unparsed_lines: unparsedLines,
  note: 'UTF-16LE stream with GBK-mojibake string values; unparsed lines excluded from message.model cross-check. Numeric result fields extracted by anchored regex in extract_agent_evidence.mjs.' };

// 1. required deliverables
const required = [
  'README.md', 'TASK_REPORT.md', 'ENVIRONMENT.md', 'AGENT_TASK_PROMPT.md', 'EXECUTION_GUIDE.md',
  'TOKEN_USAGE.md', 'GEOMETRY_VALIDATION.md', 'BLENDER_VALIDATION.md', 'THREEJS_VALIDATION.md',
  'VALIDATION_REPORT.md', 'EVIDENCE_INDEX.md', 'GAP_REGISTER.md',
  'scripts/run_agent.ps1', 'scripts/gen_evidence_index.mjs', 'scripts/validate_agent_exec_04.mjs',
  'scripts/extract_agent_evidence.mjs',
  'evidence/environment/environment_snapshot.json', 'evidence/usage/README.md',
  'evidence/agent/permission_blocker.txt'
];
const missing = required.filter((r) => !fs.existsSync(path.join(TASK, r)));
add('1', '必需交付文件存在', missing.length ? 'FAIL' : 'PASS',
  missing.length ? `缺失: ${missing.join(', ')}` : `${required.length} 项齐全（含 permission_blocker.txt）`);

// 2. raw session stream
const summ = jsonOrNull('evidence/agent/session_summary.json');
const sid = summ && summ.session_id && summ.session_id !== 'UNAVAILABLE' ? summ.session_id : null;
const sidInRaw = !!(sid && rawText.includes(sid));
add('2', '原始 Agent 会话记录可解析', (parsedLines > 0 && sidInRaw) ? 'PASS' : 'NOT_TESTED',
  `stdout.txt UTF-16LE：可解析 ${parsedLines} 行，未解析 ${unparsedLines} 行；原始流含 session_id=${sidInRaw}`);

// 3. session_id consistency
const rawRes = jsonOrNull('evidence/usage/raw_result.json');
const urec = jsonOrNull('evidence/usage/usage_record.json');
const tc = jsonOrNull('evidence/agent/tool_calls.json');
const sids = [sid, rawRes && rawRes.session_id, urec && urec.session_id, tc && tc.session_id].filter(Boolean);
const sidConsistent = sids.length === 4 && sids.every((s) => s === sid) && sidInRaw;
add('3', 'session_id 有效且一致', sidConsistent ? 'PASS' : 'FAIL',
  sidConsistent ? `${sid}（summary/raw_result/usage_record/tool_calls 四处一致，原始流可定位）` :
    `不一致或原始缺失: ${JSON.stringify(sids)} raw=${sidInRaw}`);

// 4. actual model
const modelUsageKeys = rawRes && rawRes.model_usage ? Object.keys(rawRes.model_usage) : [];
const modelFromUsage = modelUsageKeys.length === 1 ? modelUsageKeys[0] : null;
const msgModels = new Set();
for (const o of parsedObjs) if (o.message && o.message.model) msgModels.add(o.message.model);
const msgList = [...msgModels];
const modelOk = !!(modelFromUsage && summ && summ.actual_model_id === modelFromUsage &&
  msgList.length > 0 && msgList.every((m) => m === modelFromUsage));
add('4', '实际 model_id 有证据支持', modelOk ? 'PASS' : 'FAIL',
  modelOk ? `${modelFromUsage}（result.modelUsage 键 + assistant.message.model 交叉一致；请求参数不单独作为证据）` :
    `modelUsageKeys=${JSON.stringify(modelUsageKeys)} message.model=${JSON.stringify(msgList)} summary=${summ && summ.actual_model_id}`);

// 5. usage consistency
let usageOk = false, usageDetail = [];
if (urec && rawRes && fs.existsSync(path.join(TASK, RAW))) {
  const stdoutSha = sha256(path.join(TASK, RAW));
  const checks = {
    'raw_result.source_sha256=stdout': rawRes.source_sha256 === stdoutSha,
    'usage_record.raw_result_sha256=stdout': urec.raw_result_sha256 === stdoutSha,
    'input 一致': urec.input_tokens === rawRes.usage.input_tokens,
    'output 一致': urec.output_tokens === rawRes.usage.output_tokens,
    'total=input+output': urec.total_tokens === urec.input_tokens + urec.output_tokens,
    'total 非平台原值': urec.total_tokens_is_platform_raw === false && urec.platform_total_tokens === 'UNAVAILABLE',
    'cache_read 不并入 total': urec.total_tokens === urec.input_tokens + urec.output_tokens &&
      urec.extra_usage_fields.cache_read_input_tokens === rawRes.usage.cache_read_input_tokens
  };
  usageDetail = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
  usageOk = usageDetail.length === 0 && urec.evidence_status === 'CAPTURED_A_CLASS';
}
add('5', 'usage 与原始记录一致', usageOk ? 'PASS' : 'FAIL',
  usageOk ? 'SHA 双引用 stdout、input/output 一致、total 归一化非平台原值、cache_read 未重复累加' :
    `未通过: ${usageDetail.join(', ') || '证据缺失'}`);

// 6. modelUsage arithmetic
let modelUsageOk = false, muDetail = [];
if (rawRes && modelFromUsage && rawRes.model_usage[modelFromUsage]) {
  const mu = rawRes.model_usage[modelFromUsage], u = rawRes.usage;
  const chk = {
    '非缓存input+cache_read=平台input': mu.input_tokens + mu.cache_read_input_tokens === u.input_tokens,
    'modelUsage output=result output': mu.output_tokens === u.output_tokens,
    'cache_creation=0': u.cache_creation_input_tokens === 0
  };
  muDetail = Object.entries(chk).filter(([, v]) => !v).map(([k]) => k);
  modelUsageOk = muDetail.length === 0;
}
add('6', 'modelUsage 与平台 usage 口径一致', modelUsageOk ? 'PASS' : 'FAIL',
  modelUsageOk ? `${modelFromUsage}: ${rawRes.model_usage[modelFromUsage].input_tokens}+${rawRes.model_usage[modelFromUsage].cache_read_input_tokens}=${rawRes.usage.input_tokens}，output ${rawRes.usage.output_tokens} 一致` :
    `未通过: ${muDetail.join(', ') || '证据缺失'}`);

// 7. terminal session state
const resultStateOk = !!(rawRes && rawRes.subtype === 'success' && rawRes.is_error === false);
add('7', '会话终结状态有证据', resultStateOk ? 'PASS' : 'FAIL',
  resultStateOk ? `result.subtype=${rawRes.subtype}, is_error=${rawRes.is_error}（会话成功结束；不代表建模成功）` :
    `result=${JSON.stringify({ subtype: rawRes && rawRes.subtype, is_error: rawRes && rawRes.is_error })}`);

// 8. tool calls / permission denials
const blockerTxt = fs.existsSync(path.join(TASK, 'evidence/agent/permission_blocker.txt'))
  ? fs.readFileSync(path.join(TASK, 'evidence/agent/permission_blocker.txt'), 'utf8') : '';
const denialEntries = (blockerTxt.match(/^\[\d+\]/gm) || []).length;
const denialTextHits = (rawText.match(/permission prompts are not available/g) || []).length;
const toolOk = !!(tc && typeof tc.counted_tool_use_blocks === 'number' && /lower bound/i.test(tc.note || '') &&
  denialEntries === 7 && denialTextHits > 0);
add('8', '工具调用/权限拒绝记录可追溯', toolOk ? 'PASS' : 'FAIL',
  toolOk ? `工具调用下限 ${tc.counted_tool_use_blocks}；权限拒绝 7 次，原始流拒绝文本 ${denialTextHits} 处` :
    `tool_calls=${JSON.stringify(tc && tc.counted_tool_use_blocks)} blocker条目=${denialEntries} 原始拒绝文本=${denialTextHits}`);

// 9. GLB structural check
function checkGlb(file) {
  try {
    const b = fs.readFileSync(file);
    if (b.length < 20) return { ok: false, why: 'size<20' };
    const magic = b.toString('ascii', 0, 4), version = b.readUInt32LE(4), declared = b.readUInt32LE(8);
    if (magic !== 'glTF') return { ok: false, why: `magic=${magic}` };
    if (version !== 2) return { ok: false, why: `version=${version}` };
    if (declared !== b.length) return { ok: false, why: `declared=${declared} actual=${b.length}` };
    let off = 12, jsonSeen = false, binSeen = false;
    while (off + 8 <= b.length) {
      const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4);
      if (len % 4 !== 0 || off + 8 + len > b.length) return { ok: false, why: `chunk boundary at ${off} len=${len}` };
      if (type === 0x4e4f534a) { if (jsonSeen) return { ok: false, why: 'duplicate JSON chunk' }; JSON.parse(b.toString('utf8', off + 8, off + 8 + len)); jsonSeen = true; }
      else if (type === 0x004e4942) binSeen = true;
      off += 8 + len;
    }
    if (!jsonSeen || off !== b.length) return { ok: false, why: `jsonSeen=${jsonSeen} off=${off} size=${b.length}` };
    return { ok: true, detail: `magic=${magic} v${version} size=${b.length} json=true bin=${binSeen}` };
  } catch (e) { return { ok: false, why: `exception: ${e.message}` }; }
}
const glbFiles = walkLocal().filter((r) => r.toLowerCase().endsWith('.glb'));
let glbOk = false, glbDetail = '无 GLB（Sculta CLI 被工具权限拒绝；未用旧模型/参考脚本替代）';
if (glbFiles.length) {
  const r = checkGlb(path.join(TASK, glbFiles[0]));
  glbOk = r.ok; glbDetail = `${glbFiles[0]} ${r.ok ? r.detail : '结构检查失败: ' + r.why}`;
}
add('9', 'GLB 结构有效', glbOk ? 'PASS' : (glbFiles.length ? 'FAIL' : 'NOT_TESTED'), glbDetail);

// 10. geometry
const gm = jsonOrNull('evidence/geometry/geometry_metrics.json');
const geoRequired = ['outer_diameter_mm', 'thickness_mm', 'center_hole_diameter_mm', 'bolt_hole_count',
  'bolt_hole_diameter_mm', 'pcd_mm', 'angular_spacing_deg', 'watertight', 'non_manifold_edges',
  'boundary_edges', 'degenerate_faces', 'connected_components', 'volume_mm3', 'self_intersections', 'chamfer_edges'];
let geoOk = false, geoBad = false, geoDetail = '无几何数值证据（无 GLB）；未估算、未用截图替代';
if (gm) {
  const absent = geoRequired.filter((k) => gm[k] === undefined);
  if (absent.length) { geoBad = true; geoDetail = `必需字段缺失: ${absent.join(', ')}`; }
  else {
    const near = (v, t, tol) => typeof v === 'number' && Math.abs(v - t) <= tol;
    const chk = {
      outer: near(gm.outer_diameter_mm, 100, 0.5), thickness: near(gm.thickness_mm, 12, 0.5),
      center: near(gm.center_hole_diameter_mm, 30, 0.5), bolt_count: gm.bolt_hole_count === 6,
      bolt_d: near(gm.bolt_hole_diameter_mm, 10, 0.5), pcd: near(gm.pcd_mm, 72, 0.5),
      angle: near(gm.angular_spacing_deg, 60, 1), watertight: gm.watertight === true,
      non_manifold: gm.non_manifold_edges === 0, boundary: gm.boundary_edges === 0,
      degenerate: gm.degenerate_faces === 0, components: gm.connected_components === 1,
      volume: gm.volume_mm3 > 0, no_self_intersection: gm.self_intersections === false || gm.self_intersections === 0,
      chamfer_edges_documented: Array.isArray(gm.chamfer_edges) ? gm.chamfer_edges.length > 0 : typeof gm.chamfer_edges === 'string' && gm.chamfer_edges.length > 0
    };
    const failed = Object.entries(chk).filter(([, v]) => !v).map(([k]) => k);
    geoOk = failed.length === 0; geoBad = !geoOk;
    geoDetail = geoOk ? '15/15 几何字段符合规格' : `不符合: ${failed.join(', ')}`;
  }
}
add('10', '几何指标符合规格', geoBad ? 'FAIL' : (geoOk ? 'PASS' : 'NOT_TESTED'), geoDetail);

// 11. Blender
const bl = jsonOrNull('evidence/blender/import_result.json');
const blLog = fs.existsSync(path.join(TASK, 'evidence/blender/import.log'));
const blChk = bl && bl.blender_version && String(bl.blender_version).startsWith('4.5.10') &&
  bl.glb_path && bl.exit_code === 0 && typeof bl.object_count === 'number' && bl.mesh_stats && bl.bbox_mm && blLog;
add('11', 'Blender 4.5.10 真实导入证据', blChk ? 'PASS' : 'NOT_TESTED',
  blChk ? `Blender ${bl.blender_version}, glb=${bl.glb_path}, objects=${bl.object_count}, exit=0, log 存在` :
    '无 GLB 可导入，未运行 Blender；无 import_result.json / import.log（不伪造）');

// 12. Three.js
const tj = jsonOrNull('evidence/threejs/parse_result.json');
const tjChk = tj && tj.three_version === '0.160.0' && tj.glb_path && tj.parse_success === true &&
  typeof tj.mesh_count === 'number' && tj.bbox && Array.isArray(tj.warnings);
add('12', 'Three.js 0.160 GLTFLoader 真实解析证据', tjChk ? 'PASS' : 'NOT_TESTED',
  tjChk ? `three=${tj.three_version}, glb=${tj.glb_path}, mesh_count=${tj.mesh_count}（解析≠渲染）` :
    '无 GLB 可解析，未运行 Three.js；无 parse_result.json（不虚报解析/渲染）');

// 13. four-set two-way index integrity
const indexProblems = [];
let indexedCount = 0, indexedRows = [];
const tracked = gitSet('ls-files');
const head = gitSet('head');
let pendingCommit = [], staleHead = [];
if (fs.existsSync(path.join(TASK, 'EVIDENCE_INDEX.md'))) {
  const rows = [...fs.readFileSync(path.join(TASK, 'EVIDENCE_INDEX.md'), 'utf8')
    .matchAll(/\|\s*`?([^`|]+?)`?\s*\|\s*(\d+)\s*\|\s*([0-9a-f]{64})\s*\|/g)];
  const indexed = new Map();
  for (const m of rows) {
    const rel = m[1].trim().replace(/^\.\//, '');
    if (indexed.has(rel)) indexProblems.push(`duplicate:${rel}`);
    indexed.set(rel, { size: Number(m[2]), sha: m[3] });
    indexedRows.push(rel);
    const full = path.join(TASK, rel);
    if (!fs.existsSync(full)) { indexProblems.push(`indexed_missing:${rel}`); continue; }
    if (fs.statSync(full).size !== Number(m[2])) indexProblems.push(`indexed_size:${rel}`);
    if (sha256(full) !== m[3]) indexProblems.push(`indexed_sha256:${rel}`);
  }
  indexedCount = indexed.size;
  const local = new Set(localFiles());
  for (const rel of indexed.keys()) {
    if (!tracked.has(rel)) indexProblems.push(`ghost_not_in_git_index:${rel}`);
    if (!local.has(rel)) indexProblems.push(`indexed_local_missing:${rel}`);
  }
  for (const rel of tracked) if (!indexed.has(rel)) indexProblems.push(`unstaged_or_unindexed:${rel}`);
  for (const rel of local) if (!indexed.has(rel)) indexProblems.push(`local_not_indexed:${rel}`);
  // FIX-02: these two MUST affect indexProblems and the exit code in final mode.
  pendingCommit = [...tracked].filter((r) => !head.has(r));
  staleHead = [...head].filter((r) => !tracked.has(r));
  for (const r of staleHead) indexProblems.push(`stale_head:${r}`);
  if (STRICT_FINAL) for (const r of pendingCommit) indexProblems.push(`pending_commit:${r}`);
} else indexProblems.push('EVIDENCE_INDEX.md missing');
add('13', '索引四集合双向完整（本地/Git索引/HEAD/索引文件）', indexProblems.length ? 'FAIL' : 'PASS',
  `索引 ${indexedCount} 项；模式=${STRICT_FINAL ? 'final-head' : 'pre-commit'}；问题 ${indexProblems.length}` +
  (indexProblems.length ? ': ' + indexProblems.slice(0, 12).join(', ') : '（无幽灵/缺失/未提交/HEAD多余/重复）'));

// 14. independent byte + SHA256 recheck
let hashBad = 0;
for (const m of [...readIndexRows()]) {
  const full = path.join(TASK, m.rel);
  if (!fs.existsSync(full) || fs.statSync(full).size !== m.size || sha256(full) !== m.sha) hashBad++;
}
add('14', '文件大小与 SHA256 独立复核', hashBad ? 'FAIL' : 'PASS',
  hashBad ? `${hashBad} 项字节/SHA256 不符` : '索引每行经独立重算一致');

// 15. no credentials tracked
const secretRe = /(sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|Bearer\s+[A-Za-z0-9._-]{20,})/;
const secretHits = [];
for (const t of git(['ls-files', TASK_REL]).trim().split('\n').filter(Boolean)) {
  const abs = path.join(ROOT, t);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile() || fs.statSync(abs).size > 2_000_000) continue;
  if (secretRe.test(fs.readFileSync(abs, 'utf8'))) secretHits.push(t);
}
add('15', '无敏感凭据提交', secretHits.length ? 'FAIL' : 'PASS',
  secretHits.length ? `命中: ${secretHits.join(', ')}` : '已跟踪文件未发现凭据模式');

// 16. protected dirs: commit diff + working-tree diff + staged diff
const changedSet = new Set();
for (const p of [
  ...git(['diff', '--name-only', `${BASE_SHA}..HEAD`]).trim().split('\n'),
  ...git(['diff', '--name-only']).trim().split('\n'),
  ...git(['diff', '--cached', '--name-only']).trim().split('\n')
]) if (p) changedSet.add(p);
const changed = [...changedSet];
const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']).trim();
const protectedPatterns = [
  { name: 'main 分支', test: () => branch === 'main' },
  { name: 'ScultaFoundation01', test: (p) => /^tools\/ScultaFoundation01\//.test(p) },
  { name: 'ScultaFoundation02 其他目录', test: (p) => /^tools\/ScultaFoundation02\//.test(p) && !p.startsWith(TASK_REL + '/') },
  { name: 'Stage26～Stage32', test: (p) => /stage[\/_-]?(2[6-9]|3[0-2])(\/|$)/i.test(p) },
  { name: '豆包专项', test: (p) => /doubao|豆包/i.test(p) },
  { name: 'EXEC-01～03', test: (p) => /agent[-_]?exec[-_]?0[1-3]/i.test(p) && !p.startsWith(TASK_REL + '/') }
];
const protectedHits = [], outside = [];
for (const p of changed) {
  if (!p.startsWith(TASK_REL + '/')) outside.push(p);
  for (const pat of protectedPatterns) if (pat.test(p)) protectedHits.push(`${pat.name}:${p}`);
}
const protectedOk = protectedHits.length === 0 && outside.length === 0 && branch !== 'main';
add('16', '保护目录无修改', protectedOk ? 'PASS' : 'FAIL',
  protectedOk ? `基线 ${BASE_SHA.slice(0, 7)}..HEAD + 工作区/暂存区差异共 ${changed.length} 项，全部位于本任务目录；分支=${branch}` :
    `保护命中: ${protectedHits.join(', ')}；目录外: ${outside.join(', ')}`);

// 17. working tree clean (strict final mode)
const workspacePorcelain = git(['status', '--porcelain', '--untracked-files=no', '--', TASK_REL]).trim();
const workspaceClean = workspacePorcelain.length === 0;
const wsStatus = STRICT_FINAL ? (workspaceClean ? 'PASS' : 'FAIL') : 'PASS';
add('17', '工作区已跟踪文件干净', wsStatus,
  STRICT_FINAL
    ? (workspaceClean ? '任务目录 tracked 文件无修改/暂存差异' : `dirty: ${workspacePorcelain}`)
    : 'pre-commit 模式：允许未提交修改（仅用于提交前检查）');

// Untracked local artifacts (informational only; never members of the evidence package)
const physical = new Set(walkLocal());
const untrackedLocal = [...physical].filter((r) => !localFiles().includes(r)).sort();

// ---- Summary ----
const counts = results.reduce((a, r) => { a[r.status] = (a[r.status] || 0) + 1; return a; }, {});
const hasFail = (counts.FAIL || 0) > 0;
const evidenceValidationStatus = hasFail ? 'FAIL' : 'CONSISTENT';
const endToEndStatus = (['9', '10', '11', '12'].every((id) => results.find((r) => r.id === id).status === 'PASS')) ? 'PASS' : 'FAILED';
const summary = {
  task: 'TASK-SCULTA-02-AGENT-EXEC-04-FIX-02',
  mode: STRICT_FINAL ? 'final-head' : 'pre-commit',
  evidence_validation_status: evidenceValidationStatus,
  end_to_end_status: endToEndStatus,
  note: 'CONSISTENT means the evidence package is internally sound only. end_to_end_status=FAILED because no GLB exists (Sculta CLI denied by agent tool permission). Do not read CONSISTENT as end-to-end PASS.',
  head_sha_at_run: git(['rev-parse', 'HEAD']).trim(),
  baseline_sha: BASE_SHA,
  exec04_original_baseline_sha: EXEC04_BASE_SHA,
  started_at: startedAt,
  counts,
  checks: results,
  cross_validation_scope: crossScope,
  index: { indexed_count: indexedCount, problems: indexProblems, indexed_paths: indexedRows },
  git_sets: {
    git_index_count: gitSet('ls-files').size,
    head_tree_count: gitSet('head').size,
    local_package_count: localFiles().length,
    pending_commit: pendingCommit,
    stale_head: staleHead,
    strict_final: STRICT_FINAL
  },
  workspace: { clean: workspaceClean, porcelain_tracked: workspacePorcelain },
  untracked_local_artifacts: untrackedLocal,
  protected_dirs: { changed_path_count: changed.length, protected_hits: protectedHits, outside_task: outside, branch },
  overall: evidenceValidationStatus
};
summary.finished_at = new Date().toISOString();
console.log(JSON.stringify(summary, null, 2));
fs.writeFileSync(path.join(TASK, 'evidence/validation_run.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
process.exit(hasFail ? 1 : 0);

// ---- helpers ----
function add(id, name, status, detail) { results.push({ id, name, status, detail }); }
function jsonOrNull(rel) {
  const full = path.join(TASK, rel);
  try { return JSON.parse(fs.readFileSync(full, 'utf8')); } catch { return null; }
}
function sha256(full) { return crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex'); }
function readIndexRows() {
  const txt = fs.readFileSync(path.join(TASK, 'EVIDENCE_INDEX.md'), 'utf8');
  return [...txt.matchAll(/\|\s*`?([^`|]+?)`?\s*\|\s*(\d+)\s*\|\s*([0-9a-f]{64})\s*\|/g)]
    .map((m) => ({ rel: m[1].trim().replace(/^\.\//, ''), size: Number(m[2]), sha: m[3] }));
}
