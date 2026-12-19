// 全量自动化验证入口。输出真实执行日志与残差报告（禁止预填 PASS）。
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { TestSuite } from './helpers.mjs';
import { registerV1toV8 } from './v1_v8_core.mjs';
import { registerM2toM5 } from './m2_m5_processes.mjs';
import { registerFix02A } from './fix02_stability_timestep.mjs';
import { registerFix02BE } from './fix02_ledger_series.mjs';
import { registerFix03 } from './fix03_stability.mjs';
import { registerFix04 } from './fix04_jacobian.mjs';
import { registerFix04Scan } from './fix04_timestep_scan.mjs';
import { registerFix05Boundary } from './fix05_boundary.mjs';
import { registerFix05SmbSource } from './fix05_smb_source.mjs';
import { registerFix06SmbContract } from './fix06_smb_contract.mjs';
import { registerV12 } from './v12_bueler_similarity.mjs';
import { registerM6 } from './m6_visualization.mjs';
import { registerBlenderStatic } from './blender_static.mjs';
import { registerM6Dual } from './m6_dual_validation.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'outputs');
fs.mkdirSync(outDir, { recursive: true });

const env = {
  node: process.version,
  platform: process.platform,
  arch: process.arch,
  cpus: os.cpus().length,
  date: new Date().toISOString(),
  solver_sha_note: '由提交 SHA 绑定，见 STAGE33_TEST_REPORT.md',
  external_deps: 'none (Node.js built-ins only)'
};

const suite = new TestSuite({ stage: 'Stage33 ERO-05', truth_label: 'P2_TEACHING_APPROXIMATION', status: 'IMPLEMENTED_NOT_PHYSICS_VALIDATED', env });
registerV1toV8(suite);
registerM2toM5(suite);
registerFix02A(suite);
registerFix02BE(suite);
registerFix03(suite);
registerFix04(suite);
registerFix04Scan(suite);
registerFix05Boundary(suite);
registerFix05SmbSource(suite);
registerFix06SmbContract(suite);
registerV12(suite);
registerM6(suite);
registerBlenderStatic(suite);
registerM6Dual(suite);

const result = suite.summary();
const logPath = path.join(outDir, 'test_log.json');
fs.writeFileSync(logPath, JSON.stringify(result, null, 2), 'utf8');

// 人类可读摘要
const lines = [];
lines.push('# Stage33 测试执行摘要（自动生成）');
lines.push('');
lines.push(`- 环境: Node ${env.node} / ${env.platform} / ${env.arch}`);
lines.push(`- 时间: ${env.date}`);
lines.push(`- 总计: ${result.total} 项`);
for (const [status, count] of Object.entries(result.byStatus)) lines.push(`- ${status}: ${count}`);
lines.push('');
lines.push('| 编号 | 名称 | 状态 | 检查数 | 失败数 |');
lines.push('|---|---|---|---|---|');
for (const r of result.records) {
  const fail = r.checks.filter(c => !c.pass).length;
  lines.push(`| ${r.id} | ${r.name} | ${r.status} | ${r.checks.length} | ${fail} |`);
}
const summaryPath = path.join(outDir, 'test_summary.md');
fs.writeFileSync(summaryPath, lines.join('\n') + '\n', 'utf8');

console.log(lines.join('\n'));
console.log('\n日志:', logPath);
console.log('摘要:', summaryPath);
process.exitCode = result.byStatus.FAIL ? 1 : 0;
