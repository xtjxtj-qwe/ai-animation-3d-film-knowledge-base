#!/usr/bin/env node
/**
 * Read-only checks for TASK-SCULTA-03-FOUNDATION-01-FIX-01 deliverables.
 * Verifies: required docs exist, capability-matrix status columns are strictly one of the four
 * legal states (row-by-row table parsing), curve-offset consistency, external-tool / agent-permission
 * separation, flange topology metric, self-intersection ownership, package provenance fields,
 * referenced PKG paths exist, version consistency, no fabricated test-result claims, internal links,
 * change scope limited to this task dir, no large binaries.
 * Items that cannot be verified statically are reported under `manual_review` / `unverified`,
 * never as PASS. No network, no modeling, no Token.
 * Usage: node scripts/check_foundation03.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const TASK_REL = 'tools/ScultaFoundation03';
const TASK = path.join(ROOT, TASK_REL);
const PKG = path.join(ROOT, 'tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d');
const ENV_LOCK = path.join(ROOT, 'tools/ScultaFoundation01/.sculta-env/package-lock.json');
const OVERVIEW = path.join(ROOT, 'tools/ScultaFoundation01/SCULTA_OVERVIEW.md');

const FOUR = ['SUPPORTED', 'PARTIAL', 'UNSUPPORTED', 'UNVERIFIED'];
const results = [];
const add = (id, name, status, detail) => results.push({ id, name, status, detail });
const read = (rel) => fs.existsSync(path.join(TASK, rel)) ? fs.readFileSync(path.join(TASK, rel), 'utf8') : null;

// ---------- helpers ----------
function splitRow(line) {
  const s = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells = [];
  let cur = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\' && s[i + 1] === '|') { cur += '|'; i++; continue; }
    if (ch === '|') { cells.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

function parseTables(md) {
  const lines = md.split(/\r?\n/);
  const tables = [];
  let section = '';
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const h = /^##\s+(.+)$/.exec(l);
    if (h) { section = h[1].trim(); continue; }
    if (/^\|.*\|$/.test(l.trim()) && i + 1 < lines.length && /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())) {
      const header = splitRow(l);
      const rows = [];
      let j = i + 2;
      while (j < lines.length && /^\|.*\|$/.test(lines[j].trim())) {
        rows.push(splitRow(lines[j]));
        j++;
      }
      tables.push({ section, header, rows });
      i = j - 1;
    }
  }
  return tables;
}

// ---------- 1. required docs ----------
const REQUIRED = ['README.md', 'SCULTA_047_CAPABILITY_MATRIX.md', 'SCULTA_047_API_REFERENCE.md', 'SCULTA_047_LIMITATIONS.md', 'NEXT_GEOMETRY_TEST_PLAN.md', 'EVIDENCE_INDEX.md', 'TASK_REPORT.md'];
const missing = REQUIRED.filter((f) => !fs.existsSync(path.join(TASK, f)));
add('1', '必需交付文档齐全', missing.length ? 'FAIL' : 'PASS', missing.length ? 'missing: ' + missing.join(', ') : `${REQUIRED.length}/${REQUIRED.length}`);

// ---------- 2. legacy status-vocabulary scan (kept) ----------
const matrix = read('SCULTA_047_CAPABILITY_MATRIX.md') || '';
const statusesFound = [...matrix.matchAll(/\|\s*(SUPPORTED|PARTIAL|UNSUPPORTED|UNVERIFIED|原生支持|支持|不支持|待验证|部分支持)\s*\|/g)].map((m) => m[1]);
const illegal = [...new Set(statusesFound.filter((s) => !FOUR.includes(s)))];
add('2', '能力状态词符合四态定义', illegal.length ? 'FAIL' : 'PASS', `statuses=${JSON.stringify([...new Set(statusesFound)])} illegal=${JSON.stringify(illegal)}`);

// ---------- 3. referenced PKG paths exist ----------
const PKG_REFS = ['package.json', 'bin/sculta.mjs', 'bin/sculta-mcp.mjs', 'lib/index.mjs', 'lib/index.d.ts', 'lib/edge.mjs', 'lib/workerd.mjs', 'lib/wasm.d.ts', 'wasm/sculta.wasm', 'grammar/sculta_pipe.gbnf', 'docs/reference/apis.md', 'docs/reference/cli.md', 'docs/reference/language-and-formats.md', 'SKILL.md', 'README.md', 'LICENSE'];
const pkgMissing = PKG_REFS.filter((f) => !fs.existsSync(path.join(PKG, f)));
add('3', '引用源码/文档路径真实存在', pkgMissing.length ? 'FAIL' : 'PASS', pkgMissing.length ? 'missing: ' + pkgMissing.join(', ') : `${PKG_REFS.length}/${PKG_REFS.length}`);

// ---------- 4. version consistency ----------
const docs = REQUIRED.map(read).filter(Boolean).join('\n');
const core = ['README.md', 'SCULTA_047_CAPABILITY_MATRIX.md', 'SCULTA_047_API_REFERENCE.md', 'SCULTA_047_LIMITATIONS.md'];
const coreMissing047 = core.filter((f) => !(read(f) || '').includes('0.4.7'));
const wrongStudy = [...docs.matchAll(/(研究对象|测试版本|固定版本|研究版本|版本固定)[^\n]{0,12}0\.(?!4\.7)(4\.[0-9]|[0-3]\.[0-9])/g)].map((m) => m[0]);
add('4', '版本信息一致（0.4.7）', coreMissing047.length === 0 && wrongStudy.length === 0 ? 'PASS' : 'FAIL',
  `coreMissing047=${JSON.stringify(coreMissing047)} wrongStudyClaim=${JSON.stringify(wrongStudy)}`);

// ---------- 5. no fabricated results ----------
const plan = read('NEXT_GEOMETRY_TEST_PLAN.md') || '';
const claimedModelPass = /(法兰|轴承座|管道弯头|机械壳体)[^\n]{0,40}(实测通过|PASS|已生成)/.test(plan);
const webglClaim = /WebGL\s*(已渲染|渲染通过|PASS)/.test(docs);
add('5', '无虚构测试结果', (!claimedModelPass && !webglClaim) ? 'PASS' : 'FAIL', `candidateModelClaim=${claimedModelPass} webglClaim=${webglClaim}`);

// ---------- 6. internal links resolve ----------
const links = [...docs.matchAll(/\]\(([^)]+\.md)\)/g)].map((m) => m[1]).filter((h) => !/^https?:/.test(h));
const broken = links.filter((h) => {
  const t = h.split('#')[0];
  if (!t) return false;
  const p1 = path.join(TASK, t), p2 = path.join(ROOT, t);
  return !fs.existsSync(p1) && !fs.existsSync(p2);
});
add('6', '文档内部链接有效', broken.length ? 'FAIL' : 'PASS', `links=${links.length} broken=${JSON.stringify(broken)}`);

// ---------- 7. change scope ----------
const git = (a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' });
const changed = new Set();
for (const p of [
  ...git(['diff', '--name-only', 'eb53339..HEAD']).trim().split('\n'),
  ...git(['diff', '--name-only']).trim().split('\n'),
  ...git(['diff', '--cached', '--name-only']).trim().split('\n')
]) if (p) changed.add(p);
const outside = [...changed].filter((p) => !p.startsWith(TASK_REL + '/'));
add('7', '修改范围受控（仅本任务目录）', outside.length === 0 ? 'PASS' : 'FAIL', `changed=${changed.size} outside=${JSON.stringify(outside)}`);

// ---------- 8. no large binaries ----------
const big = [];
(function walk(d, b = '') {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const rel = b ? b + '/' + e.name : e.name;
    const f = path.join(d, e.name);
    if (e.isDirectory()) walk(f, rel);
    else if (fs.statSync(f).size > 1_000_000) big.push(rel);
  }
})(TASK);
add('8', '无不必要大型二进制', big.length ? 'FAIL' : 'PASS', big.length ? big.join(', ') : '无 >1MB 文件');

// ---------- 9. strict four-state status columns (row-by-row table parsing) ----------
const tables = parseTables(matrix);
const statusTables = tables.filter((t) => t.header.includes('状态'));
const statusIdxInfo = [];
const badStatusRows = [];
let statusRowTotal = 0;
for (const t of statusTables) {
  const idx = t.header.indexOf('状态');
  for (const r of t.rows) {
    statusRowTotal++;
    const cell = (r[idx] ?? '').trim();
    if (!FOUR.includes(cell)) {
      badStatusRows.push({ section: t.section, capability: r[0], cell });
    }
  }
  statusIdxInfo.push({ section: t.section, rows: t.rows.length });
}
// summary count line must match actual parsed table rows per section
const sectionCounts = {};
for (const t of tables) {
  const key = t.section.replace(/^4\.(\d).*/, '4.$1');
  if (!/^4\.\d$/.test(key)) continue;
  if (key === '4.7') { sectionCounts[key] = (sectionCounts[key] || 0) + t.rows.length; continue; }
  if (!t.header.includes('状态')) continue;
  sectionCounts[key] = (sectionCounts[key] || 0) + t.rows.length;
}
const summaryLine = (matrix.match(/^- 基础几何[^\n]*$/m) || [''])[0];
const expectedLabels = [
  ['4.1', /基础几何 (\d+) 项/], ['4.2', /曲线曲面 (\d+) 项/], ['4.3', /实体建模 (\d+) 项/],
  ['4.4', /参数化 (\d+) 项/], ['4.5', /拓扑质量 (\d+) 项/], ['4.6', /装配 (\d+) 项/],
  ['4.7', /导入导出 (\d+) 行/], ['4.8', /CLI\/WASM\/MCP (\d+) 项/], ['4.9', /材质动画渲染 (\d+) 项/]
];
const countMismatch = [];
for (const [sec, re] of expectedLabels) {
  const m = re.exec(summaryLine);
  const claimed = m ? Number(m[1]) : null;
  const actual = sectionCounts[sec] ?? null;
  if (claimed === null || claimed !== actual) countMismatch.push({ sec, claimed, actual });
}
add('9', '能力矩阵状态列逐行严格四态 + 汇总计数与表格一致',
  (statusTables.length >= 8 && statusRowTotal >= 90 && badStatusRows.length === 0 && countMismatch.length === 0) ? 'PASS' : 'FAIL',
  `statusTables=${statusTables.length} statusRows=${statusRowTotal} illegal=${JSON.stringify(badStatusRows)} countMismatch=${JSON.stringify(countMismatch)}`);

// ---------- 10. curve offset consistency ----------
const limits = read('SCULTA_047_LIMITATIONS.md') || '';
let curveStatus = null;
for (const t of statusTables) {
  const idx = t.header.indexOf('状态');
  const r = t.rows.find((row) => row[0] === '曲线偏移');
  if (r) { curveStatus = (r[idx] || '').trim(); break; }
}
const unsupportedSummaryLine = (matrix.match(/^- `UNSUPPORTED` 明确项：[^\n]*$/m) || [''])[0];
const unsupportedHasCurve = unsupportedSummaryLine.includes('曲线偏移');
const limitsPartial = /## 2\. [^\n]*\n([\s\S]*?)## 3\./.exec(limits)?.[1] || '';
const limitsUnver = /## 4\. [^\n]*\n([\s\S]*?)## 5\./.exec(limits)?.[1] || '';
const partialHasCurve = /^\|\s*曲线偏移\s*\||[^\n]*\|[^\n]*曲线偏移[^\n]*\|/m.test(limitsPartial);
const unverHasCurve = limitsUnver.includes('曲线偏移');
const apiRef = read('SCULTA_047_API_REFERENCE.md') || '';
const evidenceIndex = read('EVIDENCE_INDEX.md') || '';
const apiCurveOk = /未发现曲线 `offset` API/.test(apiRef) && /UNVERIFIED/.test(apiRef) && !/无独立 `fillet`、曲线 `offset`/.test(apiRef);
const evCurveOk = /曲线 offset API（属 UNVERIFIED/.test(evidenceIndex);
add('10', '曲线偏移状态一致性（UNVERIFIED）',
  (curveStatus === 'UNVERIFIED' && !unsupportedHasCurve && !partialHasCurve && unverHasCurve && apiCurveOk && evCurveOk) ? 'PASS' : 'FAIL',
  `matrixStatus=${curveStatus} unsupportedSummaryHasCurve=${unsupportedHasCurve} partialTableHasCurve=${partialHasCurve} unverifiedSectionHasCurve=${unverHasCurve} apiRefOk=${apiCurveOk} evidenceIndexOk=${evCurveOk}`);

// ---------- 11. external tool / agent-permission separation ----------
const allStatusCells = statusTables.flatMap((t) => {
  const idx = t.header.indexOf('状态');
  return t.rows.map((r) => ({ cap: r[0], cell: (r[idx] || '').trim() }));
});
const weirdStatus = allStatusCells.filter((x) => /外部工具|环境限制|非能力|Native|WASM|括号|（/.test(x.cell));
const externalSectionOk = /外部工具检查（非 Sculta 能力/.test(matrix) && /Blender/.test(matrix) && /three\.js/.test(matrix) && /不计入能力状态/.test(matrix);
const envSectionOk = /环境说明（非 Sculta 能力/.test(matrix) && /Agent 工具权限/.test(matrix) && /不是 Sculta 引擎能力缺失/.test(matrix);
const legacyRowsGone = !/\|\s*外部 GLB 检查\s*\|\s*外部工具\s*\|/.test(matrix) && !/\|\s*Agent 工具权限阻止执行\s*\|\s*环境限制/.test(matrix);
add('11', '外部工具检查与 Agent 权限阻塞不混入能力状态',
  (weirdStatus.length === 0 && externalSectionOk && envSectionOk && legacyRowsGone) ? 'PASS' : 'FAIL',
  `nonFourInStatus=${JSON.stringify(weirdStatus)} externalSectionOk=${externalSectionOk} envSectionOk=${envSectionOk} legacyRowsGone=${legacyRowsGone}`);

// ---------- 12. flange topology metric ----------
const flangeOk = /中心通孔/.test(plan) && /6 个 Ø10 螺栓通孔/.test(plan) && /理论预期值\s*=\s*7/.test(plan) && /不是实测结果/.test(plan) && /以真实模型拓扑与观测值为准/.test(plan) && !/genus=孔数/.test(plan);
add('12', '法兰拓扑指标明确孔数口径（1 中心通孔 + 6 螺栓通孔 → 理论预期 genus=7，非实测）', flangeOk ? 'PASS' : 'FAIL',
  `hasCenterHole=${/中心通孔/.test(plan)} hasSixBolts=${/6 个 Ø10 螺栓通孔/.test(plan)} hasExpected7=${/理论预期值\s*=\s*7/.test(plan)} markedNotMeasured=${/不是实测结果/.test(plan)} ` +
  `usesObservations=${/以真实模型拓扑与观测值为准/.test(plan)} bareGenusEqualsHoles=${/genus=孔数/.test(plan)}`);

// ---------- 13. SELF_INTERSECTION ownership ----------
const selfOk = /SELF_INTERSECTION/.test(plan) && /原生/.test(plan) && /归属与方法/.test(plan) && /--strict/.test(plan) && /留待后续测试阶段确定/.test(plan) && /仅补充计划，不执行自交检测|本次不执行/.test(plan) && /SELF_INTERSECTION/.test(evidenceIndex);
add('13', 'SELF_INTERSECTION 标注检测归属与方法（原生 lint 码 + strict 门禁；外部复检待定）', selfOk ? 'PASS' : 'FAIL',
  `planHasCode=${/SELF_INTERSECTION/.test(plan)} hasNative=${/原生/.test(plan)} hasOwnership=${/归属与方法/.test(plan)} hasStrict=${/--strict/.test(plan)} externalTbd=${/留待后续测试阶段确定/.test(plan)} noRunDeclared=${/仅补充计划，不执行自交检测|本次不执行/.test(plan)} evidenceHasCode=${/SELF_INTERSECTION/.test(evidenceIndex)}`);

// ---------- 14. package provenance (verified against local lockfile + Foundation01 record) ----------
const lock = fs.existsSync(ENV_LOCK) ? JSON.parse(fs.readFileSync(ENV_LOCK, 'utf8')) : null;
const lockEntry = lock?.packages?.['node_modules/sculta-3d'] || {};
const lockIntegrity = lockEntry.integrity || '';
const overview = fs.existsSync(OVERVIEW) ? fs.readFileSync(OVERVIEW, 'utf8') : '';
const tagMatch = /v0\.4\.7[^\n]*?([0-9a-f]{40})/.exec(overview);
const recordedTag = tagMatch ? tagMatch[1] : '';
const TARBALL = 'https://registry.npmjs.org/sculta-3d/-/sculta-3d-0.4.7.tgz';
const INTEGRITY = 'sha512-oeWFnEh7Hopje/6h5GTnkAQCjExSiFHFs/9YKz3mlsMg93T00QEtr/w9lucLIJvlmY+zWeDGt5iK+vtElJ0lOg==';
const TAG = '72f85d57e766fcaab7cf7d23e638c77cd653566a';
const provOkIn = (doc) => doc.includes(TARBALL) && doc.includes(INTEGRITY) && doc.includes(TAG) &&
  /tarball SHA256[^\n]*UNVERIFIED/.test(doc) && !/tarball[^\n]*\b[0-9a-f]{64}\b/.test(doc);
const provEv = provOkIn(evidenceIndex);
const provApi = provOkIn(apiRef);
const provConsistent = INTEGRITY === lockIntegrity && TAG === recordedTag && /sculta-3d@0\.4\.7/.test(evidenceIndex) && /sculta-3d@0\.4\.7/.test(apiRef);
add('14', '0.4.7 软件包来源字段真实可复核（npm tarball/integrity、GitHub tag SHA、tarball SHA256 标 UNVERIFIED）',
  (provEv && provApi && provConsistent) ? 'PASS' : 'FAIL',
  `evidenceIndexOk=${provEv} apiRefOk=${provApi} integrityMatchesLock=${INTEGRITY === lockIntegrity} tagMatchesFoundation01=${TAG === recordedTag} recordedTag=${recordedTag.slice(0, 12) || 'n/a'}`);

// ---------- manual review / unverified (never PASS) ----------
const manual_review = [
  { id: 'MR-1', item: '能力状态语义判断（SUPPORTED / PARTIAL / UNSUPPORTED / UNVERIFIED 归类是否符合 0.4.7 源码与实测）', reason: '自动脚本只校验状态列形式、四态一致性、引用真实性与关键措辞，不能证明技术判断本身正确' },
  { id: 'MR-2', item: '外部工具检查与 Agent 权限环境说明移出能力矩阵后的归属表述是否恰当', reason: '静态检查只能确认已单列与措辞存在，语义恰当性需人工复核' },
  { id: 'MR-3', item: 'SELF_INTERSECTION 原生能力归属及“无独立数值 API”表述与 0.4.7 文档是否一致', reason: '静态检查确认措辞与证据文件存在，未重新运行 lint' },
  { id: 'MR-4', item: 'npm registry / GitHub tag 来源信息与官方页面长期一致性', reason: '在线元数据会变化，本次仅记录 2026-12-18 只读查询结果' }
];
const unverified = [
  { id: 'UV-1', item: 'sculta-3d-0.4.7.tgz 原始 tarball SHA256', reason: '本地无原始 tarball，本任务不重新下载/安装' },
  { id: 'UV-2', item: '曲线偏移（curve offset）是否绝对不存在', reason: '0.4.7 未发现对应 API，按 UNVERIFIED 记录' },
  { id: 'UV-3', item: 'SELF_INTERSECTION 精确面级相交计数/位置的独立数值 API', reason: '0.4.7 lib/index.d.ts invariants 无该字段，仅 lint 码与 strict 门禁' }
];

const counts = results.reduce((a, r) => { a[r.status] = (a[r.status] || 0) + 1; return a; }, {});
const fail = (counts.FAIL || 0) > 0;
const summary = {
  task: 'TASK-SCULTA-03-FOUNDATION-01-FIX-01',
  mode: 'research-doc-check',
  script_version: '2.0',
  counts,
  checks: results,
  manual_review,
  unverified,
  overall: fail ? 'FAIL' : 'PASS'
};
console.log(JSON.stringify(summary, null, 2));
process.exit(fail ? 1 : 0);
