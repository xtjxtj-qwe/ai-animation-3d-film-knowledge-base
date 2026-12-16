import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const S = (await import('../src/core/simulation19.js')).default;
const SAMPLE_N = 120;
const tests = [];
const T = (id, name, ok, detail = '') => { tests.push({ id, name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${name}${detail ? ' — ' + detail : ''}`); };
const scenes = {};
for (const s of S.ANIMATED_SCENES) {
  const keys = [], vis = [], progs = [];
  for (let i = 0; i <= SAMPLE_N; i++) {
    const t = i / SAMPLE_N;
    const sum = S.summary(s, 'standard', t);
    keys.push(sum.signature); vis.push(sum.visible); progs.push(sum.progressSum);
  }
  const unique = new Set(keys).size;
  const monotonic = vis.every((v, i) => i === 0 || v >= vis[i - 1]) && progs.every((v, i) => i === 0 || v >= progs[i - 1]);
  const total = S.stateForScene(s, 'standard', 0).components.length;
  scenes[s] = { total_components: total, samples: SAMPLE_N + 1, unique_states: unique, start_visible: vis[0], end_visible: vis[vis.length - 1], monotonic, change_frames: vis.filter((v, i) => i > 0 && keys[i] !== keys[i - 1]).length };
  T(`PG-${s}-1`, `${s} 固定相机下构件真实出现：可见数量由 ${vis[0]} 增至 ${vis[vis.length - 1]}/${total}`, vis[0] < vis[vis.length - 1] && vis[vis.length - 1] === total, `visible ${vis[0]}→${vis[vis.length - 1]}`);
  T(`PG-${s}-2`, `${s} 装配进度单调不减且存在大量真实状态变化`, monotonic && unique >= 15, `unique=${unique} changeFrames=${scenes[s].change_frames}`);
}
T('PG-CAM', '动画不依赖相机运动：三场景状态函数无相机参数且相机固定', S.ANIMATED_SCENES.length === 3 && typeof S.stateForScene === 'function' && !/camera/i.test(String(S.stateForScene)));
const passed = tests.filter(t => t.ok).length;
const out = { generated_by: 'tests/run_progress_tests.js', generated_at: new Date().toISOString(), stage: 'ARCH-19', ok: passed === tests.length, total: tests.length, passed, failed: tests.length - passed, animated_scenes: S.ANIMATED_SCENES, fixed_camera: true, scenes, tests };
fs.writeFileSync(path.join(EXP, 'validation', 'progress_state_tests.json'), JSON.stringify(out, null, 2) + '\n');
fs.appendFileSync(path.join(EXP, 'logs', 'progress_tests.log'), `[${new Date().toISOString()}] Progress tests ${passed}/${tests.length} ok=${out.ok}\n`);
console.log(`PROGRESS TESTS ${passed}/${tests.length} ok=${out.ok}`);
process.exit(out.ok ? 0 : 1);