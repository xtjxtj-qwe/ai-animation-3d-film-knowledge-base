// Stage 26 一键运行全部 Node/浏览器测试并生成汇总 validation/stage26_test_summary.json + reports/STAGE26_TEST_REPORT.md
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const EXP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const suites = [
  { name: 'TERR-01', script: 'tests/test_terrain01.mjs', report: 'validation/terrain01_tests.json' },
  { name: 'TERR-02', script: 'tests/test_terrain02.mjs', report: 'validation/terrain02_tests.json' },
  { name: 'TERR-03', script: 'tests/test_terrain03.mjs', report: 'validation/terrain03_tests.json' },
  { name: 'GEN-TER 回归', script: 'tests/test_generic_regression.mjs', report: 'validation/generic_regression.json' },
  { name: 'Three.js 浏览器 QA', script: 'tests/test_browser_qa.mjs', report: 'validation/browser_qa_report.json' },
  { name: '文档与索引检查', script: 'tests/test_documents.mjs', report: 'validation/document_check_report.json' }
];
const results = [];
function runSuite(s) {
  const r = spawnSync(process.execPath, [path.join(EXP_DIR, s.script)], { cwd: EXP_DIR, encoding: 'utf8', timeout: 300000 });
  let report = null;
  try { report = JSON.parse(fs.readFileSync(path.join(EXP_DIR, s.report), 'utf8')); } catch {}
  const item = { suite: s.name, script: s.script, report: s.report, exit_code: r.status, stdout_tail: (r.stdout || '').trim().split('\n').slice(-2), stderr_tail: (r.stderr || '').trim().split('\n').slice(-2), total: report ? report.total : 0, passed: report ? report.passed : 0, failed: report ? report.failed : 0, ok: !!(r.status === 0 && report && report.ok === true), checks: report ? report.checks : [] };
  console.log(`[run_all] ${s.name}: exit=${r.status} total=${item.total} pass=${item.passed} fail=${item.failed} ok=${item.ok}`);
  return item;
}
function emit() {
  const summary = {
    schema: 'terrain-stage26-test-summary-v1', generated_at: new Date().toISOString(), node_version: process.version, branch: 'learning/terrain-foundation-01',
    suites: results.map(r => ({ suite: r.suite, script: r.script, report: r.report, exit_code: r.exit_code, total: r.total, passed: r.passed, failed: r.failed, ok: r.ok })),
    totals: { suites: results.length, suites_ok: results.filter(r => r.ok).length, checks: results.reduce((s, r) => s + r.total, 0), passed: results.reduce((s, r) => s + r.passed, 0), failed: results.reduce((s, r) => s + r.failed, 0) },
    all_ok: results.every(r => r.ok), reports: results.map(r => ({ suite: r.suite, checks: r.checks.map(c => ({ id: c.id, pass: c.pass, target: c.target, cannot_prove: c.cannot_prove })) }))
  };
  fs.mkdirSync(path.join(EXP_DIR, 'validation'), { recursive: true });
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage26_test_summary.json'), JSON.stringify(summary, null, 2) + '\n');
  fs.mkdirSync(path.join(EXP_DIR, 'reports'), { recursive: true });
  const md = [];
  md.push('# Stage 26 自动化测试报告（TERR-01～03）');
  md.push('');
  md.push(`> 分支：\`learning/terrain-foundation-01\` · 生成时间：${summary.generated_at} · Node ${summary.node_version}`);
  md.push('> 权威机器可读汇总：`validation/stage26_test_summary.json`；各分项报告见 `validation/*.json`；每条测试的 `cannot_prove` 字段说明“不能证明什么”。');
  md.push('');
  md.push(`## 总览：**${summary.totals.suites_ok}/${summary.totals.suites} 测试套件通过；${summary.totals.passed}/${summary.totals.checks} 检查项 PASS，失败 ${summary.totals.failed}**`);
  md.push('');
  md.push('| 测试套件 | 脚本 | 报告 | 检查数 | PASS | FAIL | 结果 |');
  md.push('|---|---|---|---:|---:|---:|---|');
  for (const r of results) md.push(`| ${r.suite} | \`${r.script}\` | \`${r.report}\` | ${r.total} | ${r.passed} | ${r.failed} | ${r.ok ? 'PASS' : 'FAIL'} |`);
  md.push('');
  md.push('## 分项检查清单（含检查内容与不能证明的边界）');
  for (const r of results) {
    md.push(''); md.push(`### ${r.suite}`); md.push('');
    md.push('| ID | 检查项 | 通过 | 不能证明 |'); md.push('|---|---|---|---|');
    for (const c of r.checks) md.push(`| ${c.id} | ${String(c.target).replace(/\|/g, '/')} | ${c.pass ? 'PASS' : 'FAIL'} | ${String(c.cannot_prove || '').replace(/\|/g, '/')} |`);
  }
  md.push('');
  md.push('## 说明与限制');
  md.push('');
  md.push('- 测试通过只证明教学级公式、数据清洗/栅格/网格拓扑、9 地貌形态规则、Blender/Three.js 单机表达链与索引一致性；不关闭任何真实数据、测绘、工程、性能或跨平台缺口（GAP-182～190 全部 OPEN）。');
  md.push('- 浏览器 QA 为 Windows Chrome headless + SwiftShader 单机验证；Blender 检查为 4.5 LTS 后台构建并重开验证；均不代表跨 GPU/移动端兼容或成片质量。');
  md.push('- 真实性等级上限：`GEOMETRY_VALIDATED`（教学合成数据）；不得声称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。');
  fs.writeFileSync(path.join(EXP_DIR, 'reports', 'STAGE26_TEST_REPORT.md'), md.join('\n') + '\n');
  return summary;
}
const firstFive = suites.filter(s => s.name !== '文档与索引检查');
const docSuite = suites.find(s => s.name === '文档与索引检查');
for (const s of firstFive) results.push(runSuite(s));
// 先生成阶段测试报告，供文档检查 DOC-01 验证；随后运行文档检查并重新生成最终汇总/报告
emit();
results.push(runSuite(docSuite));
emit();
console.log('[run_all] summary written:', results.every(r => r.ok) ? 'ALL_OK' : 'FAILED', JSON.stringify({ suites: results.length, suites_ok: results.filter(r => r.ok).length, checks: results.reduce((s, r) => s + r.total, 0), passed: results.reduce((s, r) => s + r.passed, 0), failed: results.reduce((s, r) => s + r.failed, 0) }));
process.exit(results.every(r => r.ok) ? 0 : 1);