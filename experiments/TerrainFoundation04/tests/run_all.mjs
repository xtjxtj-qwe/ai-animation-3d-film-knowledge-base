#!/usr/bin/env node
/**
 * Stage 29 全量测试入口（Node 侧）。
 * 本地 Node 实际执行：算法 22 → 真实 DEM 6 → TASK-06 节点权重/汇流 8 → TASK-06 几何负向 15
 *   → Three.js 浏览器验证 10（Node 包装器启动 headless Chrome，并生成 threejs_report.json）
 *   → 文档/引用/保护 21。
 * 读取已有 validation JSON（不在本入口重新运行）：TASK-06 节点体积账本 7、Landlab 4、WhiteboxTools、Blender。
 * Three.js 浏览器测试由下方 browser_threejs 实际执行；其 JSON 仅在测试完成后被汇总读取。
 * 文档检查绑定运行时的实际 HEAD（checked_head）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const REPO = path.resolve(ROOT, '..', '..');
const VALIDATION = path.join(ROOT, 'validation');

function run(name, args) {
  const started = new Date().toISOString();
  const res = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const record = {
    name,
    command: `node ${args.join(' ')}`,
    started_at_utc: started,
    exit_code: res.status,
    stdout_tail: (res.stdout || '').trim().split('\n').slice(-3).join('\n'),
    stderr_tail: (res.stderr || '').trim().split('\n').slice(-3).join('\n'),
  };
  console.log(`[${res.status === 0 ? 'PASS' : 'FAIL'}] ${name}: ${record.stdout_tail.split('\n').slice(-1)[0]}`);
  if (res.status !== 0 && record.stderr_tail) console.log(record.stderr_tail);
  return record;
}

function readJson(rel) {
  const full = path.join(VALIDATION, rel);
  if (!fs.existsSync(full)) return null;
  try { return JSON.parse(fs.readFileSync(full, 'utf8')); } catch { return null; }
}
function loadSummary(rel) {
  const j = readJson(rel);
  if (!j) return { file: rel, available: false, total: null, passed: null, failed: null, ok: false };
  const c = j.summary || j;
  return { file: rel, available: true, total: c.total ?? null, passed: c.passed ?? null, failed: c.failed ?? null, ok: j.ok ?? null };
}

const runs = [];
runs.push(run('algorithms', ['tests/test_terrain_algorithms.mjs']));
runs.push(run('real_dem', ['tests/test_real_dem.mjs']));
runs.push(run('node_area_weights', ['tests/test_node_area_weights.mjs']));
runs.push(run('geometry_mismatch', ['tests/test_geometry_mismatch.mjs']));
runs.push(run('browser_threejs', ['tests/test_browser_qa.mjs']));
runs.push(run('documents_references_protection', ['tests/test_documents.mjs']));

function git(args) {
  try {
    return spawnSync('git', args, { cwd: REPO, encoding: 'utf8' }).stdout.trim();
  } catch { return ''; }
}

const summary = {
  stage: 'Stage 29 / ERO-01',
  generated_at_utc: new Date().toISOString(),
  checked_head: git(['rev-parse', 'HEAD']),
  checked_branch: git(['rev-parse', '--abbrev-ref', 'HEAD']),
  scope: 'node-tests-plus-existing-validation-json-summary-not-physics-validation',
  scope_note: '汇总仅统计测试结构与运行结果；不代表物理验证，不证明水文/侵蚀/泥沙模型已实现或校准时。Three.js 浏览器测试由 browser_threejs 实际启动 headless Chrome 并生成 threejs_report.json；Landlab / WhiteboxTools 对照、Blender 报告及节点体积账本仅读取已有 validation JSON，本脚本未重新运行这些项目。',
  runs,
  node_tests_all_passed: runs.every((r) => r.exit_code === 0),
  suites: {
    algorithms: loadSummary('stage29_algorithm_tests.json'),
    real_dem: loadSummary('stage29_real_dem_check.json'),
    node_area_weights: loadSummary('stage29_node_area_weights.json'),
    node_volume_ledger: loadSummary('stage29_node_volume_ledger.json'),
    geometry_mismatch: loadSummary('stage29_geometry_mismatch_tests.json'),
    landlab: loadSummary('landlab_comparison.json'),
    whitebox: loadSummary('whitebox_comparison.json'),
    blender: loadSummary('blender_report.json'),
    threejs: loadSummary('threejs_report.json'),
    documents: loadSummary('stage29_docs_check.json'),
  },
};
const labels = Object.keys(summary.suites);
summary.totals = {
  suites: labels.length,
  total_checks: labels.reduce((n, k) => n + (summary.suites[k].total || 0), 0),
  passed: labels.reduce((n, k) => n + (summary.suites[k].passed || 0), 0),
  failed: labels.reduce((n, k) => n + (summary.suites[k].failed || 0), 0),
  all_ok: labels.every((k) => {
    const s = summary.suites[k];
    return s.ok === true && Number.isFinite(s.total) && s.total > 0 && s.passed === s.total && s.failed === 0;
  }),
};
fs.mkdirSync(VALIDATION, { recursive: true });
fs.writeFileSync(path.join(VALIDATION, 'stage29_test_summary.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ totals: summary.totals, checked_head: summary.checked_head, node_tests_all_passed: summary.node_tests_all_passed }));
process.exit(summary.node_tests_all_passed && summary.totals.all_ok ? 0 : 1);