// 可复现示例运行：固定配置+固定初值 => 确定性输出。
// 用法: node scripts/run_example.mjs [configs/example_full.json] [outputs/example_full]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { normalizeConfig, requireValid } from '../src/config.mjs';
import { Glacier1D } from '../src/solver.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const configPath = path.resolve(root, process.argv[2] || 'configs/example_full.json');
const outDir = path.resolve(root, process.argv[3] || 'outputs/example_full');
fs.mkdirSync(outDir, { recursive: true });

const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const { config, alias_notes } = normalizeConfig(raw);
requireValid(config);

const solver = new Glacier1D(config);
solver.run({ snapshotEvery: 10 });
const result = solver.result();

// 确定性校验：同配置再跑一次，逐字段比对结果哈希
const verify = new Glacier1D(config);
verify.run({ snapshotEvery: 10 });
const result2 = verify.result();
const hashOf = (obj) => crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
const h1 = hashOf({ fields: result.fields, ledgers: result.ledgers, history: result.history });
const h2 = hashOf({ fields: result2.fields, ledgers: result2.ledgers, history: result2.history });
const deterministic = h1 === h2;

const exportPayload = {
  ...result,
  config_used: config,
  alias_notes,
  reproducibility: {
    deterministic,
    sha256_fields_ledgers_history: h1,
    second_run_sha256: h2,
    note: '同配置两次独立运行的场/账本/历史哈希一致；时间字段(执行日期)不纳入哈希。'
  }
};

const outPath = path.join(outDir, 'simulation_result.json');
fs.writeFileSync(outPath, JSON.stringify(exportPayload, null, 2), 'utf8');

// 机器可读的导出字段清单（遵循数据契约）
const fieldManifest = {
  state_fields: ['bed_elevation_m', 'ice_thickness_m', 'surface_elevation_m'],
  velocity_fields: ['ub_magnitude_m_s', 'ux_velocity_m_s', 'uy_velocity_m_s'],
  flux_fields: ['flux_def_x_m2_s', 'flux_def_y_m2_s', 'flux_slide_x_m2_s', 'flux_slide_y_m2_s', 'flux_total_x_m2_s'],
  process_fields: ['smb_m_s', 'basal_melt_m_s', 'erosion_rate_m_s', 'effective_pressure_Pa', 'slope_x'],
  ledgers: ['ice', 'erosion', 'sediment'],
  history_snapshot: ['time_s', 'bed_elevation_m', 'ice_thickness_m', 'surface_elevation_m', 'volume_m3', 'ice_residual_now_m3', 'ledgers', 'diagnostics', 'final'],
  stability: ['dtLimitInitial', 'dtLimitMin_s', 'dtActualMax_s', 'nSubstepsTotal', 'maxSubstepsPerStep', 'substepEvents', 'maxDtToLimitRatio', 'failed', 'failureReason'],
  time: ['t_s', 'dt_s', 't_end_s', 'time_acceleration_ratio'],
  truth: ['truth_label', 'status', 'param_metadata', 'source_refs'],
  note: '显示缩放字段(display_vertical_exaggeration/real_scale_m)由可视化层管理，不参与物理解算，见数据契约 §6。快照账本为当前时刻累计值，末帧账本=总账。'
};
fs.writeFileSync(path.join(outDir, 'field_manifest.json'), JSON.stringify(fieldManifest, null, 2), 'utf8');

console.log(JSON.stringify({
  config: configPath,
  output: outPath,
  deterministic,
  sha256: h1,
  steps: solver.stepIndex,
  ice_residual_m3: solver.iceLedger.ice_residual_m3,
  sediment_residual_m3: solver.sedLedger.sediment_residual_m3,
  modules: config.modules
}, null, 2));
process.exitCode = deterministic ? 0 : 1;
