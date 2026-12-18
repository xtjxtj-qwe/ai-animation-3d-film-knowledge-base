#!/usr/bin/env node
/**
 * Read-only checks for TASK-SCULTA-03-FOUNDATION-01 deliverables.
 * Verifies: required docs exist, ONLY the four legal status words are used in the matrix,
 * referenced PKG source paths exist, version string consistency, no fabricated test-result
 * claims, and change scope limited to this task dir. No network, no modeling, no Token.
 * Usage: node scripts/check_foundation03.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const TASK_REL = 'tools/ScultaFoundation03';
const TASK = path.join(ROOT, TASK_REL);
const PKG = path.join(ROOT, 'tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d');

const results = [];
const add = (id, name, status, detail) => results.push({ id, name, status, detail });
const read = (rel) => fs.existsSync(path.join(TASK, rel)) ? fs.readFileSync(path.join(TASK, rel), 'utf8') : null;

// 1. required docs
const REQUIRED = ['README.md','SCULTA_047_CAPABILITY_MATRIX.md','SCULTA_047_API_REFERENCE.md','SCULTA_047_LIMITATIONS.md','NEXT_GEOMETRY_TEST_PLAN.md','EVIDENCE_INDEX.md','TASK_REPORT.md'];
const missing = REQUIRED.filter((f) => !fs.existsSync(path.join(TASK, f)));
add('1','必需交付文档齐全', missing.length ? 'FAIL':'PASS', missing.length ? 'missing: '+missing.join(', ') : `${REQUIRED.length}/${REQUIRED.length}`);

// 2. status vocabulary in capability matrix: only SUPPORTED/PARTIAL/UNSUPPORTED/UNVERIFIED in table status columns
const matrix = read('SCULTA_047_CAPABILITY_MATRIX.md') || '';
const statusesFound = [...matrix.matchAll(/\|\s*(SUPPORTED|PARTIAL|UNSUPPORTED|UNVERIFIED|原生支持|支持|不支持|待验证|部分支持)\s*\|/g)].map(m=>m[1]);
const illegal = [...new Set(statusesFound.filter(s=>!['SUPPORTED','PARTIAL','UNSUPPORTED','UNVERIFIED'].includes(s)))];
add('2','能力状态词符合四态定义', illegal.length ? 'FAIL':'PASS', `statuses=${JSON.stringify([...new Set(statusesFound)])} illegal=${JSON.stringify(illegal)}`);

// 3. referenced PKG paths exist
const PKG_REFS = ['package.json','bin/sculta.mjs','bin/sculta-mcp.mjs','lib/index.mjs','lib/index.d.ts','lib/edge.mjs','lib/workerd.mjs','lib/wasm.d.ts','wasm/sculta.wasm','grammar/sculta_pipe.gbnf','docs/reference/apis.md','docs/reference/cli.md','docs/reference/language-and-formats.md','SKILL.md','README.md','LICENSE'];
const pkgMissing = PKG_REFS.filter((f)=>!fs.existsSync(path.join(PKG,f)));
add('3','引用源码/文档路径真实存在', pkgMissing.length ? 'FAIL':'PASS', pkgMissing.length ? 'missing: '+pkgMissing.join(', ') : `${PKG_REFS.length}/${PKG_REFS.length}`);

// 4. version consistency: every core doc names 0.4.7 as the studied version;
//    historical version lists (npm versions) are legitimate provenance and are allowed.
const docs = REQUIRED.map(read).filter(Boolean).join('\n');
const core = ['README.md','SCULTA_047_CAPABILITY_MATRIX.md','SCULTA_047_API_REFERENCE.md','SCULTA_047_LIMITATIONS.md'];
const coreMissing047 = core.filter(f => !(read(f)||'').includes('0.4.7'));
// "studied/test version is X" must be 0.4.7, never another number
const wrongStudy = [...docs.matchAll(/(研究对象|测试版本|固定版本|研究版本|版本固定)[^\n]{0,12}0\.(?!4\.7)(4\.[0-9]|[0-3]\.[0-9])/g)].map(m=>m[0]);
add('4','版本信息一致（0.4.7）', coreMissing047.length===0 && wrongStudy.length===0 ? 'PASS':'FAIL',
  `coreMissing047=${JSON.stringify(coreMissing047)} wrongStudyClaim=${JSON.stringify(wrongStudy)}`);

// 5. no fabricated results: test plan must not assert PASS of candidate models; docs must not claim WebGL rendered
const plan = read('NEXT_GEOMETRY_TEST_PLAN.md') || '';
const claimedModelPass = /(法兰|轴承座|管道弯头|机械壳体)[^\n]{0,40}(实测通过|PASS|已生成)/.test(plan);
const allDocs = docs;
const webglClaim = /WebGL\s*(已渲染|渲染通过|PASS)/.test(allDocs);
add('5','无虚构测试结果', (!claimedModelPass && !webglClaim) ? 'PASS':'FAIL', `candidateModelClaim=${claimedModelPass} webglClaim=${webglClaim}`);

// 6. internal links to local files resolve
const links = [...allDocs.matchAll(/\]\(([^)]+\.md)\)/g)].map(m=>m[1]).filter(h=>!/^https?:/.test(h));
const broken = links.filter(h=>{
  const t = h.split('#')[0];
  if(!t) return false;
  // relative links inside task docs resolve against TASK; FOUND links use tools/... from root
  const p1 = path.join(TASK, t), p2 = path.join(ROOT, t);
  return !fs.existsSync(p1) && !fs.existsSync(p2);
});
add('6','文档内部链接有效', broken.length ? 'FAIL':'PASS', `links=${links.length} broken=${JSON.stringify(broken)}`);

// 7. change scope limited to task dir (committed + worktree + staged vs baseline parent HEAD)
const git=(a)=>execFileSync('git',a,{cwd:ROOT,encoding:'utf8'});
const changed=new Set();
for(const p of [
  ...git(['diff','--name-only','eb53339..HEAD']).trim().split('\n'),
  ...git(['diff','--name-only']).trim().split('\n'),
  ...git(['diff','--cached','--name-only']).trim().split('\n')
]) if(p) changed.add(p);
const outside=[...changed].filter(p=>!p.startsWith(TASK_REL+'/'));
add('7','修改范围受控（仅本任务目录）', outside.length===0?'PASS':'FAIL', `changed=${changed.size} outside=${JSON.stringify(outside)}`);

// 8. no large binaries in task dir
const big=[];
(function walk(d,b=''){for(const e of fs.readdirSync(d,{withFileTypes:true})){const rel=b?b+'/'+e.name:e.name;const f=path.join(d,e.name);if(e.isDirectory())walk(f,rel);else if(fs.statSync(f).size>1_000_000)big.push(rel);}})(TASK);
add('8','无不必要大型二进制', big.length?'FAIL':'PASS', big.length?big.join(', '):'无 >1MB 文件');

const counts=results.reduce((a,r)=>{a[r.status]=(a[r.status]||0)+1;return a;},{});
const fail=(counts.FAIL||0)>0;
const summary={task:'TASK-SCULTA-03-FOUNDATION-01',mode:'research-doc-check',counts,checks:results,overall:fail?'FAIL':'PASS'};
console.log(JSON.stringify(summary,null,2));
process.exit(fail?1:0);
