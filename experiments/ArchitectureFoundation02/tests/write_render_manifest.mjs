// ArchitectureFoundation02 / 渲染清单：关键帧 + 体系图 + 样片，逐个 SHA256 与尺寸。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { EXP_DIR } from './browser_harness.mjs';

function entry(rel) {
  const abs = path.join(EXP_DIR, rel);
  if (!fs.existsSync(abs)) return { file: rel, missing: true };
  const buf = fs.readFileSync(abs);
  const png = rel.endsWith('.png');
  let dim = null;
  if (png) {
    // PNG IHDR: width/height at byte 16..24
    dim = { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  return { file: rel, bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex'), ...(dim || {}) };
}

const kf = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'validation', 'keyframe_manifest.json'), 'utf8'));
const enc = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'validation', 'render_encode.json'), 'utf8'));
const checks = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'validation', 'model_checks.json'), 'utf8'));

const keyframes = kf.keyframes.map(k => entry(k.file));
const systems = kf.systems.map(s2 => entry(s2.file));
const video = entry(enc.file);

const errors = [];
for (const e of keyframes.concat(systems, [video])) if (e.missing) errors.push(e.file);
if (video.bytes !== enc.bytes) errors.push('样片字节数与编码记录不一致');
if (video.sha256 !== enc.sha256) errors.push('样片 SHA256 与编码记录不一致');
if (keyframes.length < 7) errors.push('关键帧少于 7 张');
if (systems.length !== 6) errors.push('体系图不是 6 张');

const payload = {
  generated_by: 'tests/write_render_manifest.mjs',
  model: { hash: kf.model.hash, components: kf.model.components, relations: kf.model.relations },
  checks: checks.summary,
  keyframes, systems, video,
  errors,
  ok: errors.length === 0
};
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'render_manifest.json'), JSON.stringify(payload, null, 2) + '\n');
console.log(`MANIFEST keyframes=${keyframes.length} systems=${systems.length} video=${video.bytes}B ok=${payload.ok}`);
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }