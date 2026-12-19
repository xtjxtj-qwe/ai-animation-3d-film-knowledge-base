// 生成可视化专用短岸段数据集：缩短沿岸跨度以获得可读纵横比（真实 SI 尺度，非显示夸张）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, validateConfig } from '../src/config.js';
import { runSimulation, exportSeries } from '../src/simulate.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(ROOT, 'outputs');
const base = loadConfig(path.join(ROOT, 'configs/default.json'));
// 1000 m 岸段（41 单元 × 25 m），保持 Dc=8 m、dy=25 m，横岸带宽约 80 m → 纵横比 ~12:1。
const cfg = validateConfig({ ...base, config_id: 'stage34_viz_short_segment', grid: { ...base.grid, n: 41, dy: 25 }, time: { ...base.time, nsteps: 20, dt: 21600, adaptive_dt: true }, initial: { ...base.initial, xs_bump_center_y_m: 500, xs_bump_sigma_m: 120 } });
const result = runSimulation(cfg, { every: 1 });
const bundle = {
  schema: 'stage34-coastal-v1', config_id: cfg.config_id, truth_label: 'P2_EMPIRICAL_PROCESS',
  frames: exportSeries(result), xs_initial: result.xs_initial, xs_final: result.xs_final, ledger: result.ledger,
  metadata: {
    generator: 'stage34-scripts/run_visualization_example.mjs', grid: cfg.grid, Dc: cfg.Dc,
    note: 'shorter 1000 m alongshore segment for readable aspect ratio; real SI scale, no vertical exaggeration; synthetic teaching data, uncalibrated'
  }
};
fs.writeFileSync(path.join(OUT, 'example_viz_short.json'), JSON.stringify(bundle, null, 2));
console.log(`wrote example_viz_short.json: ${bundle.frames.length} frames, V_error=${result.ledger.V_error.toExponential(3)}`);
