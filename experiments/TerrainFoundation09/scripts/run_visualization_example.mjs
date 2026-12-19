// 生成可视化专用短岸段数据集：缩短沿岸跨度以获得可读纵横比（真实 SI 尺度，非显示夸张）。
// FIX-F：额外生成 155° / 205° 数据集，用于验证波向箭头随 theta_wave_deg 变化且与 Q 箭头分离。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, validateConfig } from '../src/config.js';
import { runSimulation, exportSeries } from '../src/simulate.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(ROOT, 'outputs');
const base = loadConfig(path.join(ROOT, 'configs/default.json'));

function write(name, cfg, note) {
  const result = runSimulation(cfg, { every: 1 });
  const bundle = {
    schema: 'stage34-coastal-v1', config_id: cfg.config_id, truth_label: 'P2_EMPIRICAL_PROCESS',
    frames: exportSeries(result), xs_initial: result.xs_initial, xs_final: result.xs_final, ledger: result.ledger,
    metadata: {
      generator: 'stage34-scripts/run_visualization_example.mjs', grid: cfg.grid, Dc: cfg.Dc,
      note
    }
  };
  fs.writeFileSync(path.join(OUT, name), JSON.stringify(bundle, null, 2));
  console.log(`wrote ${name}: ${bundle.frames.length} frames, V_error=${result.ledger.V_error.toExponential(3)}`);
}

const shortGrid = { ...base.grid, n: 41, dy: 25 };
const shortInitial = { ...base.initial, xs_bump_center_y_m: 500, xs_bump_sigma_m: 120 };

write('example_viz_short.json', validateConfig({
  ...base, config_id: 'stage34_viz_short_segment', grid: shortGrid,
  time: { ...base.time, nsteps: 20, dt: 21600, adaptive_dt: true },
  initial: shortInitial
}), 'shorter 1000 m alongshore segment for readable aspect ratio; real SI scale, no vertical exaggeration; synthetic teaching data, uncalibrated');

write('example_viz_flux.json', validateConfig({
  ...base, config_id: 'stage34_viz_flux_shift', grid: { ...shortGrid, boundary_left: 'flux', q_left: 0.02, boundary_right: 'closed' },
  initial: shortInitial, wave_series: [{ t: 0, Hs: 0, T: 8, theta_wave_deg: 180, theta_shore_deg: 90 }],
  nsteps: 6,
  time: { ...base.time, nsteps: 6, dt: 21600, adaptive_dt: false }
}), 'flux boundary dataset for profile shift smoke test; real SI scale');

for (const theta of [155, 205]) {
  write(`example_viz_wave${theta}.json`, validateConfig({
    ...base, config_id: `stage34_viz_theta_${theta}`, grid: shortGrid, initial: shortInitial,
    wave_series: [{ t: 0, Hs: 1.5, T: 8, theta_wave_deg: theta, theta_shore_deg: 90 }],
    nsteps: 4,
    time: { ...base.time, nsteps: 4, dt: 21600, adaptive_dt: true }
  }), `theta_wave=${theta}deg direction smoke-test dataset; Q arrow remains model-derived; synthetic teaching data`);
}
