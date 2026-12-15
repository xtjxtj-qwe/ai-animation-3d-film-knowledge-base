// ArchitectureFoundation02 / 渲染清单负向测试（STAGE17-FIX）。
//
// 目的：证明“模型元数据缺失/为 0/与 model_checks 不一致”时，渲染清单确实判失败，
// 而不是像修正前那样带着 null/0 继续返回 ok=true。
//
// 做法：从真实 keyframe_manifest.json 派生三份坏清单（写到 validation/_negative/），
// 逐个调用 write_render_manifest.mjs（--keyframes / --out 指向临时文件），期望退出码为 1；
// 最后用真实清单跑一次，期望退出码为 0。任一不符合预期即退出码 1。
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { EXP_DIR } from './browser_harness.mjs';

const VAL = path.join(EXP_DIR, 'validation');
const NEG = path.join(VAL, '_negative');
fs.mkdirSync(NEG, { recursive: true });

const real = JSON.parse(fs.readFileSync(path.join(VAL, 'keyframe_manifest.json'), 'utf8'));
const checks = JSON.parse(fs.readFileSync(path.join(VAL, 'model_checks.json'), 'utf8'));

const cases = [
  {
    id: 'M1-NULL-MODEL', desc: 'model 整体置空',
    mutate: m => { m.model = null; }
  },
  {
    id: 'M2-ZERO-COUNTS', desc: 'components/relations 置 0',
    mutate: m => { m.model = { hash: m.model.hash, components: 0, relations: 0 }; }
  },
  {
    id: 'M3-HASH-MISMATCH', desc: 'hash 与 model_checks 不一致',
    mutate: m => { m.model = { ...m.model, hash: '00000000' }; }
  },
  {
    id: 'M4-COUNT-MISMATCH', desc: '构件数与 model_checks 不一致',
    mutate: m => { m.model = { ...m.model, components: m.model.components - 1 }; }
  }
];

function runManifest(kfPath, outPath) {
  return spawnSync(process.execPath, [
    path.join(EXP_DIR, 'tests', 'write_render_manifest.mjs'),
    `--keyframes=${kfPath}`, `--out=${outPath}`
  ], { encoding: 'utf8' });
}

const rows = [];
let ok = true;
for (const c of cases) {
  const m = JSON.parse(JSON.stringify(real));
  c.mutate(m);
  const kfPath = path.join(NEG, `${c.id}.keyframe_manifest.json`);
  const outPath = path.join(NEG, `${c.id}.render_manifest.json`);
  fs.writeFileSync(kfPath, JSON.stringify(m, null, 2) + '\n');
  const r = runManifest(kfPath, outPath);
  const verdict = r.status === 1 ? 'detected' : 'MISSED';
  if (verdict !== 'detected') ok = false;
  let reported = [];
  try { reported = JSON.parse(fs.readFileSync(outPath, 'utf8')).errors || []; } catch (e) { reported = ['(无输出)']; }
  rows.push({ id: c.id, desc: c.desc, exit: r.status, verdict, errors: reported });
  console.log(`${verdict === 'detected' ? 'PASS' : 'FAIL'} ${c.id} ${c.desc} :: exit=${r.status} ${reported.slice(0, 2).join(' | ')}`);
}

const positiveOut = path.join(NEG, 'M0-POSITIVE.render_manifest.json');
const pos = runManifest(path.join(VAL, 'keyframe_manifest.json'), positiveOut);
const posOk = pos.status === 0;
if (!posOk) ok = false;
console.log(`${posOk ? 'PASS' : 'FAIL'} M0-POSITIVE 真实清单应通过 :: exit=${pos.status}`);

fs.writeFileSync(path.join(VAL, 'manifest_negative_results.json'), JSON.stringify({
  generated_by: 'tests/manifest_negative.mjs',
  model_expected: { hash: checks.model.hash, components: checks.model.components, relations: checks.model.relations },
  cases: rows,
  positive_exit: pos.status,
  ok
}, null, 2) + '\n');

console.log(`SUMMARY manifest negative ${ok ? 'all detected' : 'MISSED CASES'}`);
if (!ok) process.exitCode = 1;