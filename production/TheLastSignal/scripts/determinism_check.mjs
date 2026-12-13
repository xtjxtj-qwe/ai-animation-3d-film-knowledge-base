// 确定性验证：同一帧在两个独立浏览器实例中渲染，比较**解码后的像素**（不是 PNG 文件字节）。
// PNG 字节可能因编码器状态不同而不同，只有解码像素一致才算"同一个渲染结果"。
// 不安装任何新依赖：渲染复用 render.mjs，解码用系统 ffmpeg 输出 rawvideo。
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROJECT = path.resolve(HERE, '..');
const FRAMES = process.env.DET_FRAMES ? process.env.DET_FRAMES.split(',').map(Number) : [600, 1500];

function run(cmd, args, env) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { env: { ...process.env, ...env }, shell: false });
    let out = '', err = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} exit ${code}: ${err.slice(-500)}`))));
  });
}

function hashPixels(pngPath) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', ['-loglevel', 'error', '-i', pngPath, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
    const h = crypto.createHash('sha256');
    let bytes = 0;
    p.stdout.on('data', (d) => { h.update(d); bytes += d.length; });
    p.stderr.on('data', () => {});
    p.on('close', (code) => (code === 0 ? resolve({ sha256: h.digest('hex'), bytes }) : reject(new Error('ffmpeg decode failed ' + pngPath))));
  });
}

const results = [];
for (const frame of FRAMES) {
  const dirs = { a: `02_Render/determinism/a`, b: `02_Render/determinism/b` };
  for (const [tag, dir] of Object.entries(dirs)) {
    await run('node', [
      path.join(PROJECT, 'scripts/render.mjs'),
      '--width', '1920', '--height', '1080',
      '--from', String(frame), '--to', String(frame),
      '--port', String(tag === 'a' ? 8190 : 8191),
      '--out', dir, '--metrics', `02_Render/determinism/${tag}-metrics.json`
    ], { CHROME_PATH: process.env.CHROME_PATH || '' });
  }
  const name = `frame-${String(frame).padStart(4, '0')}.png`;
  const a = await hashPixels(path.join(PROJECT, dirs.a, name));
  const b = await hashPixels(path.join(PROJECT, dirs.b, name));
  results.push({
    frame,
    bytes: a.bytes,
    sha256_a: a.sha256,
    sha256_b: b.sha256,
    identical: a.sha256 === b.sha256 && a.bytes === b.bytes
  });
}

const allIdentical = results.every((r) => r.identical);
const out = {
  schema: 'determinism-check/v1',
  method: 'twice-rendered in separate browser instances, sha256 of decoded rgb24 pixels',
  frames: results,
  verdict: allIdentical ? 'DETERMINISTIC' : 'NON_DETERMINISTIC'
};
await fs.writeFile(path.join(PROJECT, '02_Render/determinism/determinism.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out));
process.exit(allIdentical ? 0 : 1);
