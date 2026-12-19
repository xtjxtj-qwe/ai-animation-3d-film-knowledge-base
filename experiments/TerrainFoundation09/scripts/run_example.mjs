// 生成示例输出：默认配置 + 波向变化配置，供 Three.js/Blender 同源消费。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, validateConfig } from '../src/config.js';
import { runSimulation, exportFrame, exportSeries } from '../src/simulate.js';
import { buildProfile, conditionalBruunGeometry } from '../src/beach/profile.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(ROOT, 'outputs');
fs.mkdirSync(OUT, { recursive: true });

function merge(a, b) { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') ? merge(a[k], v) : v; return o; }

function make(configFile, outName, extra = {}) {
  const cfg = loadConfig(path.join(ROOT, 'configs', configFile));
  const c = validateConfig(merge(cfg, extra));
  // 降低 nsteps 以控制可视化数据量（可在 CLI 覆盖）
  if (extra.nsteps) c.nsteps = extra.nsteps;
  const result = runSimulation(c, { every: 1, snapshots: true });
  const series = exportSeries(result);
  const bundle = {
    schema: 'stage34-coastal-v1',
    config_id: c.config_id,
    truth_label: 'P2_EMPIRICAL_PROCESS',
    frames: series,
    xs_initial: result.xs_initial,
    xs_final: result.xs_final,
    ledger: result.ledger,
    metadata: {
      generator: 'stage34-scripts/run_example.mjs',
      grid: c.grid, Dc: c.Dc, dy: c.grid.dy, nsteps: c.nsteps,
      y_axis: 'alongshore +y (m)', xs_axis: 'cross-shore, seaward positive (m)',
      note: 'synthetic teaching data; uncalibrated; not engineering prediction'
    }
  };
  fs.writeFileSync(path.join(OUT, outName), JSON.stringify(bundle, null, 2));
  console.log(`wrote ${outName}: ${series.length} frames, V_error=${result.ledger.V_error.toExponential(3)}`);
  return bundle;
}

make('default.json', 'example_full.json');
make('wave_shift.json', 'example_wave_shift.json');
// 剖面/海平面条件性几何样例
const cfg = loadConfig(path.join(ROOT, 'configs/default.json'));
const profile = buildProfile(cfg, [0], 0);
fs.writeFileSync(path.join(OUT, 'example_profile.json'), JSON.stringify({
  profile,
  conditional_bruun: conditionalBruunGeometry(cfg, 1, 1000, 6),
  note: 'profile is one-line-driven geometry; Bruun relation is conditional only'
}, null, 2));
console.log('wrote example_profile.json');
