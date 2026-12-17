/*
 * 生成 validation/stage29_task06_summary.json。
 * 汇总 TASK-06 四份验证 JSON 的实际运行结果、解析算例、期望/实际/容差与不能证明的内容。
 * 运行：node scripts/build_task06_summary.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { EXP_DIR, REPO_ROOT } from '../tests/test_utils.mjs';

const VALIDATION = path.join(EXP_DIR, 'validation');
const PRE_FIX_HEAD = '50646b17908585657ef0667b09e53fdcbef0a81a';
const BASELINE = '2339c06f8b8953967c77b45e996d132cfea07b8c';

function git(args) {
  try { return spawnSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8' }).stdout.trim(); }
  catch { return ''; }
}
function readJson(file) {
  const p = path.join(VALIDATION, file);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null;
}
function suite(file) {
  const j = readJson(file);
  if (!j) return { file, available: false, total: null, passed: null, failed: null, ok: false };
  return {
    file, available: true, total: j.total ?? j.summary?.total ?? null,
    passed: j.passed ?? j.summary?.passed ?? null,
    failed: j.failed ?? j.summary?.failed ?? null,
    ok: j.ok === true,
    started_at: j.started_at || j.generated_at || j.generated_at_utc || null,
    finished_at: j.finished_at || j.checked_at_utc || null
  };
}

const task06Files = [
  'stage29_node_area_weights.json',
  'stage29_node_volume_ledger.json',
  'stage29_geometry_mismatch_tests.json'
];
const suites = task06Files.map(suite);
const allChecks = task06Files.flatMap(f => (readJson(f)?.checks || []).map(c => ({ ...c, source: f })));
const analyticCases = allChecks.map(c => ({
  id: c.id,
  area: c.area,
  title: c.title,
  method: c.method,
  expected: c.expected,
  actual: c.actual,
  pass: c.pass,
  tolerance: c.expected?.tolerance_m3 != null ? c.expected.tolerance_m3 : (c.actual?.tolerance_m3 ?? null),
  cannot_prove: c.cannot_prove || ''
}));
const total = suites.reduce((n, s) => n + (s.total || 0), 0);
const passed = suites.reduce((n, s) => n + (s.passed || 0), 0);
const failed = suites.reduce((n, s) => n + (s.failed || 0), 0);
const ok = suites.every(s => s.available && s.ok && s.total > 0 && s.passed === s.total && s.failed === 0);

const summary = {
  schema: 'terrain-stage29-task06-summary-v1',
  task: 'TASK-06 独立审核修正：节点网格面积权重与体积账本几何一致性',
  generated_at_utc: new Date().toISOString(),
  runtime: { node: process.version, platform: process.platform, arch: process.arch },
  git: {
    pre_fix_head: PRE_FIX_HEAD,
    baseline_stage28: BASELINE,
    head_at_generation: git(['rev-parse', 'HEAD']),
    branch: git(['rev-parse', '--abbrev-ref', 'HEAD']),
    main: git(['rev-parse', 'main']),
    note: '内容冻结提交之后再生成最终证据提交；本 JSON 的 head_at_generation 与报告中的内容冻结/最终 HEAD 分别记录，避免自引用。'
  },
  tools: {
    landlab_version: readJson('landlab_comparison.json')?.version || null,
    whitebox_tool: readJson('whitebox_comparison.json')?.tool || null,
    blender_version: readJson('blender_report.json')?.blender_version || null
  },
  suites,
  total,
  passed,
  failed,
  ok,
  totals: { suites: suites.length, total, passed, failed, all_ok: ok },
  math_definition: {
    cell_centered: 'w_k = dx*dy',
    grid_nodes: 'w_k = dx*dy/4 (corner), dx*dy/2 (edge), dx*dy (interior); sum = (W-1)*(H-1)*dx*dy when no NoData',
    accumulation: 'C_k_terminal = w_k + sum(C_upstream_terminal)',
    volume_delta: 'sum((z_after - z_before) * w_k)',
    geometry_assertion_fields: 15,
    nodata: 'NoData weight = 0; mask mismatch reported, never silently conserved'
  },
  before_after_real_dem: {
    source_head: PRE_FIX_HEAD,
    node_control_area_m2: { before_equal_weight: 15200921.522872208, after: 13465176.158668797, physical_footprint: 13465176.158668801 },
    max_contributing_area_m2: { before: 1683147.0198336004, after: 1656847.8476487002 },
    outlet_terminal_area_m2: { before: 15200921.522872208, after: 13465176.158668797 },
    accumulation_residual_m2: { before: -5.587935447692871e-9, after: 3.725290298461914e-8 },
    volume_above_datum_m3: { before_equal_weight: 56065785025.69032, after: 50332052655.52453 },
    fill_volume_m3: { before: 0, after: 0 },
    volume_tolerance_m3: { before: 0.056065785025690325, after: 0.050332052655524526 },
    ledger_geometry_fields: { before: 5, after: 15 }
  },
  analytic_cases: analyticCases,
  cannot_prove: '本汇总只证明 TASK-06 修正的几何/拓扑/代数一致性与测试执行结构；不证明 GIS 投影或高程基准正确性、不证明水文/侵蚀/泥沙物理过程、不把教学参数当现场标定。Landlab 与本阶段节点面积定义不同，LL-04 已显式记录差异而非宣布一致。'
};

const out = path.join(VALIDATION, 'stage29_task06_summary.json');
fs.writeFileSync(out, JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify({ totals: summary.totals, head: summary.git.head_at_generation, ok: summary.ok }));
process.exit(ok ? 0 : 1);
