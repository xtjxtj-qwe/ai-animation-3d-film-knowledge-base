#!/usr/bin/env node
/**
 * Read-only verifier for TASK-SCULTA-02-AGENT-EXEC-04-LOCAL-EXEC-01 (stages A-C).
 * Verifies: baseline, input SHA256 equality, CLI evidence, command/script safety,
 * four-set index integrity, no GLB/rebuild produced by Agent, protection scope.
 * No Agent, no Sculta eval, no Blender, no Three.js. Read-only except validation_run.json.
 * Usage: node scripts/validate_local_exec_01.mjs [--pre-commit]
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const TASK_REL = 'tools/ScultaFoundation02/agent_execution/agent-exec-04-local-exec-01';
const TASK = path.join(ROOT, TASK_REL);
const BASE_SHA = '7ec7d8ea211815fd19b89ff1a253f4b3978f95ee';
const SRC_REL = 'tools/ScultaFoundation02/agent_execution/agent-exec-04/evidence/agent/flange_model.sculta';
const EXPECTED_SHA = 'f32643432943da2d29066cab8c6ec68774e34c29c7e2bf5e8ea0d3b9dd31edd3';
const STRICT = !process.argv.includes('--pre-commit');
const EXCLUDED = new Set(['EVIDENCE_INDEX.md', 'evidence/validation_run.json']);

const results = [];
const add = (id, name, status, detail) => results.push({ id, name, status, detail });
const git = (a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' });
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const jf = (rel) => { try { return JSON.parse(fs.readFileSync(path.join(TASK, rel), 'utf8')); } catch { return null; } };

// 1. baseline / branch
const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']).trim();
const head = git(['rev-parse', 'HEAD']).trim();
const isAncestor = (() => { try { git(['merge-base', '--is-ancestor', BASE_SHA, 'HEAD']); return true; } catch { return false; } })();
add('1', '基线与分支正确', (isAncestor && branch === 'tools/sculta-foundation-02-agent-exec-04-local-exec-01' && branch !== 'main') ? 'PASS' : 'FAIL',
  `branch=${branch}, head=${head.slice(0, 7)}, baseline=${BASE_SHA.slice(0, 7)} ancestor=${isAncestor}`);

// 2. input SHA256 source vs copy
const src = path.join(ROOT, SRC_REL), dst = path.join(TASK, 'input/flange_model.sculta');
const srcSha = fs.existsSync(src) ? sha(src) : 'MISSING';
const dstSha = fs.existsSync(dst) ? sha(dst) : 'MISSING';
add('2', '输入副本与源文件 SHA256 一致', (srcSha === EXPECTED_SHA && dstSha === EXPECTED_SHA) ? 'PASS' : 'FAIL',
  `source=${srcSha}, copy=${dstSha}, expected=${EXPECTED_SHA}`);

// 3. CLI location + version evidence (from ENVIRONMENT.md text; do not re-run engine)
const cliMjs = path.join(ROOT, 'tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta.mjs');
const pkg = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/package.json'), 'utf8')); } catch { return null; } })();
const cliOk = fs.existsSync(cliMjs) && pkg && pkg.version === '0.4.7';
add('3', 'Sculta CLI 0.4.7 存在且版本匹配', cliOk ? 'PASS' : 'FAIL',
  `cli=${fs.existsSync(cliMjs)}, package.version=${pkg && pkg.version}`);

// 4. command/script safety: no Start-Process, no Invoke-WebRequest, no credential reads, no other engine
const ps1 = fs.existsSync(path.join(TASK, 'run_sculta_local.ps1')) ? fs.readFileSync(path.join(TASK, 'run_sculta_local.ps1'), 'utf8') : '';
const forbidden = ['Start-Process', 'Invoke-WebRequest', 'Invoke-RestMethod', 'curl', 'wget', 'npm ', 'Install-', 'Set-ExecutionPolicy', 'blender', 'three'];
const hits = forbidden.filter((k) => ps1.toLowerCase().includes(k.toLowerCase()));
const hasEval = /eval\s+--strict/.test(ps1) && /--out/.test(ps1);
const ascii = [...ps1].every((c) => c.charCodeAt(0) < 128);
add('4', '执行脚本安全可读', (hits.length === 0 && hasEval && ascii) ? 'PASS' : 'FAIL',
  `forbidden hits=${JSON.stringify(hits)}, hasVerifiedCommand=${hasEval}, asciiOnly=${ascii}`);

// 5. no GLB / no agent rerun artifacts produced by this task
const glbs = [];
(function walk(d, b = '') {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.isDirectory()) walk(path.join(d, e.name), b ? `${b}/${e.name}` : e.name);
    else if (e.name.toLowerCase().endsWith('.glb')) glbs.push(b ? `${b}/${e.name}` : e.name);
  }
})(TASK);
const GLB_SHA_EXPECTED = '8b681a2dc840b502fa47b94170d381a83815c76b511286e4511cf07649262837';
const ALLOWED_GLBS = new Set(['output/flange_model.glb', 'evidence/raw/sculta/flange_model.glb']);
const glbAllShaOk = glbs.every((g) => ALLOWED_GLBS.has(g) && sha(path.join(TASK, g)) === GLB_SHA_EXPECTED);
const glbOk = glbs.length === 0 || (glbs.length <= 2 && glbAllShaOk);
add('5', 'GLB 来源合规（无 GLB 或用户回传 SHA 一致）', glbOk ? 'PASS' : 'FAIL',
  glbs.length === 0 ? '无 GLB；Agent 未执行建模命令（阶段 A～C 状态）' :
    `GLB: ${glbs.join(', ')} 全部SHA一致=${glbAllShaOk} expected=${GLB_SHA_EXPECTED.slice(0, 12)}`);

// 6. four-set index integrity (index file / local package / git index / HEAD tree)
const problems = [];
let indexedCount = 0;
if (fs.existsSync(path.join(TASK, 'EVIDENCE_INDEX.md'))) {
  const rows = [...fs.readFileSync(path.join(TASK, 'EVIDENCE_INDEX.md'), 'utf8').matchAll(/\|\s*`?([^`|]+?)`?\s*\|\s*(\d+)\s*\|\s*([0-9a-f]{64})\s*\|/g)];
  const indexed = new Map();
  for (const m of rows) {
    const rel = m[1].trim();
    if (indexed.has(rel)) problems.push(`duplicate:${rel}`);
    indexed.set(rel, { size: Number(m[2]), sha: m[3] });
    const full = path.join(TASK, rel);
    if (!fs.existsSync(full)) { problems.push(`indexed_missing:${rel}`); continue; }
    if (fs.statSync(full).size !== Number(m[2])) problems.push(`indexed_size:${rel}`);
    if (sha(full) !== m[3]) problems.push(`indexed_sha256:${rel}`);
  }
  indexedCount = indexed.size;
  const tracked = new Set(git(['ls-files', TASK_REL]).trim().split('\n').filter(Boolean).map((p) => p.slice(TASK_REL.length + 1)).filter((p) => !EXCLUDED.has(p)));
  let headSet;
  try { headSet = new Set(git(['ls-tree', '-r', '--name-only', 'HEAD', '--', TASK_REL]).trim().split('\n').filter(Boolean).map((p) => p.slice(TASK_REL.length + 1)).filter((p) => !EXCLUDED.has(p))); }
  catch { headSet = new Set(); }
  const local = new Set([...tracked].filter((r) => fs.existsSync(path.join(TASK, r))));
  for (const r of indexed.keys()) { if (!tracked.has(r)) problems.push(`ghost_not_tracked:${r}`); if (!local.has(r)) problems.push(`indexed_local_missing:${r}`); }
  for (const r of tracked) if (!indexed.has(r)) problems.push(`not_indexed:${r}`);
  for (const r of local) if (!indexed.has(r)) problems.push(`local_unregistered:${r}`);
  const pending = [...tracked].filter((r) => !headSet.has(r));
  const stale = [...headSet].filter((r) => !tracked.has(r));
  if (stale.length) problems.push(...stale.map((r) => `stale_head:${r}`));
  if (STRICT && pending.length) problems.push(...pending.map((r) => `pending_commit:${r}`));
  if (!STRICT) problems.push(...[]); // pre-commit tolerates pending only
  add('6', '索引四集合双向完整', problems.length ? 'FAIL' : 'PASS',
    `indexed=${indexedCount}, tracked=${tracked.size}, head=${headSet.size}, local=${local.size}, problems=${problems.length}${problems.length ? ': ' + problems.slice(0, 8).join(', ') : ''}`);
} else add('6', '索引四集合双向完整', 'FAIL', 'EVIDENCE_INDEX.md missing');

// 7. protection scope (git diff from baseline, incl. worktree/staged)
const changed = new Set();
for (const p of [
  ...git(['diff', '--name-only', `${BASE_SHA}..HEAD`]).trim().split('\n'),
  ...git(['diff', '--name-only']).trim().split('\n'),
  ...git(['diff', '--cached', '--name-only']).trim().split('\n')
]) if (p) changed.add(p);
const outside = [...changed].filter((p) => !p.startsWith(TASK_REL + '/'));
add('7', '保护目录无修改', (outside.length === 0 && branch !== 'main') ? 'PASS' : 'FAIL',
  `changed=${changed.size}, outside=${outside.length}${outside.length ? ': ' + outside.slice(0, 6).join(', ') : ''}`);

// 8. no credential patterns tracked
const secretRe = /(sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|Bearer\s+[A-Za-z0-9._-]{20,})/;
const hits2 = [];
for (const t of git(['ls-files', TASK_REL]).trim().split('\n').filter(Boolean)) {
  const abs = path.join(ROOT, t);
  if (fs.existsSync(abs) && fs.statSync(abs).isFile() && fs.statSync(abs).size < 2_000_000 && secretRe.test(fs.readFileSync(abs, 'utf8'))) hits2.push(t);
}
add('8', '无敏感凭据', hits2.length ? 'FAIL' : 'PASS', hits2.length ? hits2.join(', ') : '已跟踪文件无凭据模式');

// 9. stage D artifacts: if present, must be consistent with the user-generated GLB SHA.
//    (After the user's manual run, stage D is expected; a wrong/absent GLB SHA is a FAIL.)
const glbPath = path.join(TASK, 'output/flange_model.glb');
const STAGE_D_GLB_SHA = '8b681a2dc840b502fa47b94170d381a83815c76b511286e4511cf07649262837';
if (fs.existsSync(glbPath)) {
  const gsha = sha(glbPath);
  add('9', '阶段 D GLB 与用户回传 SHA256 一致', gsha === STAGE_D_GLB_SHA ? 'PASS' : 'FAIL',
    `glb_bytes=${fs.statSync(glbPath).size} sha=${gsha} expected=${STAGE_D_GLB_SHA}`);
} else {
  add('9', '阶段 D GLB 待用户生成', 'PASS',
    '用户尚未执行；output/ 为空，符合阶段 A～C 交付状态（阶段 D 属可选后续）');
}

// summary
const counts = results.reduce((a, r) => { a[r.status] = (a[r.status] || 0) + 1; return a; }, {});
const hasFail = (counts.FAIL || 0) > 0;
const summary = {
  task: 'TASK-SCULTA-02-AGENT-EXEC-04-LOCAL-EXEC-01 (stages A-C)',
  mode: STRICT ? 'final-head' : 'pre-commit',
  head_sha_at_run: head,
  baseline_sha: BASE_SHA,
  counted_at: new Date().toISOString(),
  counts,
  checks: results,
  index: { indexed_count: indexedCount, problems },
  status_note: 'Stages A-C preparation only. No Agent rerun, no Sculta eval, no GLB, no Blender/Three.js. Stage D stays NOT_TESTED until the user generates the GLB.',
  overall: hasFail ? 'FAIL' : 'PASS'
};
console.log(JSON.stringify(summary, null, 2));
fs.writeFileSync(path.join(TASK, 'evidence/validation_run.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
process.exit(hasFail ? 1 : 0);
