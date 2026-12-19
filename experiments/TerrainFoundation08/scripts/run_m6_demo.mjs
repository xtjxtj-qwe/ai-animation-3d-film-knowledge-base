// M6 演示数据生成：真实求解器 → simulation_result.json → 可视化数据。
// 用法: node scripts/run_m6_demo.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { normalizeConfig, requireValid } from '../src/config.mjs';
import { Glacier1D } from '../src/solver.mjs';
import { exportFromResult, validatePayload } from '../visualization/exporters/export_visualization.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const cfgPath = path.resolve(ROOT, 'configs/example_m6_demo.json');
const outSim = path.resolve(ROOT, 'outputs/visualization/m6_demo_simulation.json');
const outViz = path.resolve(ROOT, 'outputs/visualization/m6_demo_visualization.json');

const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const { config, alias_notes } = normalizeConfig(raw);
requireValid(config);
const solver = new Glacier1D(config);
// 每主步都快照：t_end=12000 / dt=200 = 60 步 ⇒ 60+ 帧真实时间序列。
solver.run({ snapshotEvery: 1 });
const result = { ...solver.result(), config_used: config, alias_notes };

let commit = 'WORKTREE';
try { commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { /* keep WORKTREE */ }

fs.mkdirSync(path.dirname(outSim), { recursive: true });
fs.writeFileSync(outSim, JSON.stringify(result, null, 2), 'utf8');
const viz = exportFromResult(result, { solverCommit: commit, frameDurationS: 0.2 });
validatePayload(viz);
fs.writeFileSync(outViz, JSON.stringify(viz, null, 2), 'utf8');

const hash = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const frames = viz.frames;
const first = frames[0], last = frames[frames.length - 1];
console.log(JSON.stringify({
  config: cfgPath, simulation: outSim, visualization: outViz,
  solver_commit: commit, frames: frames.length,
  t_start_s: first.physical_time_s, t_end_s: last.physical_time_s,
  H_center_first_m: first.channels.H[Math.floor(viz.grid_definition.n / 2)],
  H_center_last_m: last.channels.H[Math.floor(viz.grid_definition.n / 2)],
  delta_z_b_mean_last_m: last.channels.delta_z_b.reduce((a, b) => a + b, 0) / viz.grid_definition.n,
  V_deposit_last_m3: last.channels.V_deposit,
  V_transit_last_m3: last.channels.V_transit,
  ice_residual_m3: solver.iceLedger.ice_residual_m3,
  sediment_residual_m3: solver.sedLedger.sediment_residual_m3,
  viz_sha256: hash(outViz)
}, null, 2));
