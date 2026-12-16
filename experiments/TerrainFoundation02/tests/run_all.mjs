// Stage 27 一键运行全部测试并生成 validation/stage27_test_summary.json + reports/STAGE27_TEST_REPORT.md
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const EXP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const suites = [
  { name: 'TERR-04 峡谷/悬崖/陡坡', script: 'tests/test_terr04.mjs', report: 'validation/terr04_tests.json' },
  { name: 'TERR-05 河流/湖泊/海岸', script: 'tests/test_terr05.mjs', report: 'validation/terr05_tests.json' },
  { name: 'TERR-06 岩石/土壤/地表材质', script: 'tests/test_terr06.mjs', report: 'validation/terr06_tests.json' },
  { name: 'TASK-A 真实 DEM 接入', script: 'tests/test_dem.mjs', report: 'validation/dem_tests.json' },
  { name: 'TASK-B 地形网格进阶', script: 'tests/test_mesh_advanced.mjs', report: 'validation/mesh_advanced_tests.json' },
  { name: 'GEN-TER 通用回归', script: 'tests/test_generic_regression.mjs', report: 'validation/generic_regression.json' },
  { name: 'TASK-C 跨模块组合', script: 'tests/test_cross_module.mjs', report: 'validation/cross_module_tests.json' },
  { name: 'Three.js 浏览器 QA', script: 'tests/test_browser_qa.mjs', report: 'validation/browser_qa_report.json' },
  { name: '文档/索引/证据检查', script: 'tests/test_documents.mjs', report: 'validation/document_check_report.json' }
];
const results = [];
function runSuite(s) {
  const r = spawnSync(process.execPath, [path.join(EXP_DIR, s.script)], { cwd: EXP_DIR, encoding: 'utf8', timeout: 420000 });
  let report = null;
  try { report = JSON.parse(fs.readFileSync(path.join(EXP_DIR, s.report), 'utf8')); } catch {}
  const item = { suite: s.name, script: s.script, report: s.report, exit_code: r.status, stdout_tail: (r.stdout || '').trim().split('\n').slice(-2), stderr_tail: (r.stderr || '').trim().split('\n').slice(-2), total: report ? report.total : 0, passed: report ? report.passed : 0, failed: report ? report.failed : 0, ok: !!(r.status === 0 && report && report.ok === true), checks: report ? report.checks : [] };
  console.log(`[run_all] ${s.name}: exit=${r.status} total=${item.total} pass=${item.passed} fail=${item.failed} ok=${item.ok}`);
  if (r.status !== 0 && r.stderr) console.log((r.stderr || '').slice(-800));
  return item;
}
function emit(preliminary) {
  const summary = {
    schema: 'terrain-stage27-test-summary-v1', generated_at: new Date().toISOString(), node_version: process.version, branch: 'learning/terrain-foundation-02', preliminary: !!preliminary,
    suites: results.map(r => ({ suite: r.suite, script: r.script, report: r.report, exit_code: r.exit_code, total: r.total, passed: r.passed, failed: r.failed, ok: r.ok })),
    totals: { suites: results.length, suites_ok: results.filter(r => r.ok).length, checks: results.reduce((s, r) => s + r.total, 0), passed: results.reduce((s, r) => s + r.passed, 0), failed: results.reduce((s, r) => s + r.failed, 0) },
    all_ok: results.length === suites.length && results.every(r => r.ok),
    reports: results.map(r => ({ suite: r.suite, checks: r.checks.map(c => ({ id: c.id, pass: c.pass, target: c.target, cannot_prove: c.cannot_prove })) }))
  };
  fs.mkdirSync(path.join(EXP_DIR, 'validation'), { recursive: true });
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage27_test_summary.json'), JSON.stringify(summary, null, 2) + '\n');
  fs.mkdirSync(path.join(EXP_DIR, 'reports'), { recursive: true });
  const md = [];
  md.push('# Stage 27 自动化测试报告（TERR-04～06 + TASK-A/B/C）');
  md.push('');
  md.push(`> 分支：\`learning/terrain-foundation-02\` · 基线：\`bb775ff7ad267064d7d2550829d5de1f02264aad\` · 生成时间：${summary.generated_at} · Node ${summary.node_version}`);
  md.push('> 权威机器可读汇总：`validation/stage27_test_summary.json`；各分项报告见 `validation/*.json`；每条测试的 `cannot_prove` 字段说明“不能证明什么”。');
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
  md.push('- 测试通过只证明教学级峡谷/悬崖/坡面、河流/湖泊/海岸形态、材质混合、真实 DEM 采样读取管线、网格进阶实验、跨模块组合、Blender/Three.js 单机表达链与文档/索引一致性；不关闭任何 GAP（GAP-182～190 全部 OPEN）。');
  md.push('- 浏览器 QA 为 Windows Chrome headless + SwiftShader 单机验证；Blender 检查为 4.5.10 LTS 后台构建并重开验证；均不代表跨 GPU/移动端兼容或成片质量。');
  md.push('- 真实性等级上限：`GEOMETRY_VALIDATED`；TASK-A 真实 DEM 仅验证采样/坐标/网格/可视化管线，不代表测绘或工程精度；河流/湖泊/海岸/材质为教学形态/参数表达；不得声称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。');
  md.push('- 阶段状态：开发完成，等待独立审核；未归档；未启动 Stage 28。提交 SHA 与最终 HEAD 由提交后回填，不预先猜测。');
  fs.writeFileSync(path.join(EXP_DIR, 'reports', 'STAGE27_TEST_REPORT.md'), md.join('\n') + '\n');
  return summary;
}
// 先运行除文档外的 8 个套件，生成阶段测试报告供文档检查 DOC-01/10 验证；再运行文档检查并生成最终汇总/报告
const firstEight = suites.filter(s => s.name !== '文档/索引/证据检查');
const docSuite = suites.find(s => s.name === '文档/索引/证据检查');
for (const s of firstEight) results.push(runSuite(s));
emit(true);
results.push(runSuite(docSuite));
const finalSum = emit(false);
const totals = finalSum.totals;
console.log('[run_all] summary written:', finalSum.all_ok ? 'ALL_OK' : 'FAILED', JSON.stringify({ suites: totals.suites, suites_ok: totals.suites_ok, checks: totals.checks, passed: totals.passed, failed: totals.failed }));
process.exit(finalSum.all_ok ? 0 : 1);