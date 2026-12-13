// 合并分段渲染的 metrics：全片一次渲染在机器休眠后会中断（本次已发生：第 883 帧停摆 5h45m）。
// 分段渲染既避免"全部重来"，也保持确定性——每帧都是 frame 的纯函数，分段与整段结果一致。
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROJECT = path.resolve(HERE, '..');
const chunks = process.argv.slice(2);
if (!chunks.length) {
  console.error('usage: node merge_metrics.mjs 02_Render/metrics-a.json 02_Render/metrics-b.json ...');
  process.exit(2);
}

const all = [];
const errors = [];
for (const rel of chunks) {
  const d = JSON.parse(await fs.readFile(path.join(PROJECT, rel), 'utf8'));
  if (!Array.isArray(d.metrics)) throw new Error(`${rel}: no metrics array`);
  all.push(...d.metrics);
  if (Array.isArray(d.consoleErrors)) errors.push(...d.consoleErrors);
}
all.sort((a, b) => a.frame - b.frame);

// 连续性/唯一性必须自己验，不能假设分段没重叠
const frames = all.map((m) => m.frame);
const uniq = new Set(frames);
const dup = frames.length - uniq.size;
const missing = [];
for (let i = 0; i < frames.length; i++) if (frames[i] !== i) { missing.push(i); break; }

const out = { consoleErrors: errors, metrics: all };
await fs.writeFile(path.join(PROJECT, '02_Render/metrics.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify({
  entries: all.length, unique: uniq.size, dup,
  first: frames[0], last: frames[frames.length - 1],
  firstGapAt: missing[0] ?? null, consoleErrors: errors.length
}));
if (dup || missing.length) process.exit(1);
