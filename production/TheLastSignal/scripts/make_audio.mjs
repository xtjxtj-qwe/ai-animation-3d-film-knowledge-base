// THE LAST SIGNAL — 原创程序化音频（无第三方素材、无外部依赖）
// 单一时间真源：帧号来自 signal.js，所有声音事件按帧写入采样位置。
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FPS, TOTAL_FRAMES, pulsePeriod } from '../01_Production/src/signal.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROJECT = path.resolve(HERE, '..');
const SR = 48000;
const DURATION = TOTAL_FRAMES / FPS;
const N = Math.ceil(DURATION * SR);
const left = new Float32Array(N);
const right = new Float32Array(N);
const events = [];
const frameToSample = (f) => Math.round((f / FPS) * SR);

function add(startFrame, lengthFrames, fn, pan = 0) {
  const s0 = frameToSample(startFrame);
  const len = Math.round((lengthFrames / FPS) * SR);
  const gl = Math.cos(((pan + 1) / 2) * Math.PI / 2);
  const gr = Math.sin(((pan + 1) / 2) * Math.PI / 2);
  for (let i = 0; i < len && s0 + i < N; i++) {
    const v = fn(i / SR, i / len, i);
    left[s0 + i] += v * gl;
    right[s0 + i] += v * gr;
  }
}
function env(normalized, attack = 0.02, release = 0.65) {
  if (normalized < attack) return normalized / attack;
  return Math.exp(-((normalized - attack) / release) * 3.4);
}

// --- 环境：设施低频嗡鸣（全片） ---
let humPhase46 = 0, humPhase92 = 0, airSeed = 12345;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  humPhase46 += (2 * Math.PI * 46) / SR;
  humPhase92 += (2 * Math.PI * 92) / SR;
  airSeed = (Math.imul(airSeed, 1664525) + 1013904223) >>> 0;
  const air = (airSeed / 0xffffffff - 0.5) * 0.006;
  const swell = 0.75 + 0.25 * Math.sin(2 * Math.PI * 0.035 * t);
  const v = (0.052 * Math.sin(humPhase46) + 0.021 * Math.sin(humPhase92)) * swell + air;
  left[i] += v; right[i] += v * 0.96;
}
events.push({ name: 'facility_hum', frame: 0, duration_frames: TOTAL_FRAMES, level_dBFS_target: -24 });

// --- 信号脉冲：帧相位与画面完全同源 ---
const pulseFrames = [];
for (let f = 0; f < TOTAL_FRAMES; f++) if (pulsePeriod(f) && f % pulsePeriod(f) === 0) pulseFrames.push(f);
for (const f of pulseFrames) {
  add(f, 8, (t, n) => {
    const e = env(n, 0.01, 0.8);
    return e * (0.11 * Math.sin(2 * Math.PI * 186 * t) + 0.045 * Math.sin(2 * Math.PI * 372 * t));
  }, f >= 1080 ? 0.15 : -0.1);
}
events.push({ name: 'signal_pulse', frames: pulseFrames.length, period_frames: '48 / 36 (reveal)', level_dBFS_target: -15 });

// --- 脚步：行走段（200-360 / 720-900），落地压制后释放 ---
for (let f = 200; f < 360; f += 24) {
  add(f, 8, (t, n) => {
    const body = Math.sin(2 * Math.PI * 72 * t) * Math.exp(-t * 16);
    const click = (Math.sin(2 * Math.PI * 310 * t) * Math.exp(-t * 38)) * 0.3;
    return 0.12 * (body + click) * (n < 0.12 ? n / 0.12 : 1);
  }, f % 48 === 0 ? -0.25 : 0.25);
}
for (let f = 724; f < 900; f += 24) {
  add(f, 8, (t) => 0.10 * Math.sin(2 * Math.PI * 68 * t) * Math.exp(-t * 15));
}
events.push({ name: 'footsteps', frame: 200, duration_frames: 700, level_dBFS_target: -18 });

// --- 肩灯电流微响 ---
add(180, 180, (t, n) => 0.012 * Math.sin(2 * Math.PI * 940 * t) * (1 - n) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 5 * t)), -0.6);
events.push({ name: 'lamp_current', frame: 180, duration_frames: 180 });

// --- 控制台鸣叫 ---
add(560, 40, (t, n) => {
  const freq = 700 + 500 * n;
  return 0.085 * Math.sin(2 * Math.PI * freq * t) * Math.sin(Math.PI * n) ** 2;
}, -0.5);
events.push({ name: 'console_chirp', frame: 560, duration_frames: 40, level_dBFS_target: -15 });

// --- 门锁继电器咬合：给人手触门一个瞬态，避免事件只有慢起音 ---
add(900, 7, (t, n) => {
  const click = Math.sin(2 * Math.PI * 1180 * t) * Math.exp(-t * 70) * 0.16;
  const thud = Math.sin(2 * Math.PI * 92 * t) * Math.exp(-t * 26) * 0.11;
  return (click + thud) * (1 - n);
}, -0.2);
events.push({ name: "lock_relay", frame: 900, duration_frames: 7, level_dBFS_target: -14 });

// --- 门轴 / 气压 ---
add(900, 90, (t, n) => {
  let hiss = 0;
  for (let k = 0; k < 3; k++) hiss += Math.sin(2 * Math.PI * (1800 + k * 530) * t + k * 1.7);
  return (0.055 * Math.sin(2 * Math.PI * 54 * t) + 0.024 * hiss) * Math.sin(Math.PI * n) ** 1.5;
}, 0.1);
events.push({ name: 'door_pressure', frame: 900, duration_frames: 90, level_dBFS_target: -18 });

// --- 门体启动瞬态：电机咬合，保证 1000f 有可测能量 ---
// 注意：门是“次要事件”，它不能成为全片最响的东西（独立审核：声像层级倒置）。
// 降低瞬态，把动态余量留给 1506f 的指尖接触。
add(1000, 16, (t, n) => {
  const engage = Math.sin(2 * Math.PI * 640 * t) * Math.exp(-t * 40) * 0.17;
  const motor = Math.sin(2 * Math.PI * 220 * t) * Math.exp(-t * 9) * 0.14;
  const thump = Math.sin(2 * Math.PI * 58 * t) * Math.exp(-t * 14) * 0.15;
  return (engage + motor + thump) * (1 - n * 0.5);
}, -0.15);
events.push({ name: 'door_engage', frame: 1000, duration_frames: 9, level_dBFS_target: -14 });

// --- 门体滑开：视觉 1000–1072，声音必须与门板位移同帧起 ---
add(1000, 84, (t, n) => {
  const servo = Math.sin(2 * Math.PI * (140 - 40 * n) * t) * 0.06;
  const rumble = Math.sin(2 * Math.PI * 38 * t) * 0.085;
  return (servo + rumble) * Math.sin(Math.PI * n) ** 0.6;
}, -0.15);
events.push({ name: 'door_slide', frame: 1000, duration_frames: 84, level_dBFS_target: -17 });

// --- 心跳层：揭示段，先声后光 4 帧 ---
for (let f = 1076; f < 1440; f += 36) {
  for (const [off, amp] of [[0, 0.18], [7, 0.12]]) {
    add(f + off, 10, (t, n) => amp * Math.sin(2 * Math.PI * (54 - 18 * n) * t) * Math.exp(-t * 11) * (1 - n));
  }
}
events.push({ name: 'heartbeat', frame: 1080, duration_frames: 360, level_dBFS_target: -12, note: '音频先于光 4 帧' });

// --- 原创弦乐铺底（三度叠置 + 缓慢起伏） ---
const chord = [110, 164.81, 220, 329.63, 440];
add(1260, 360, (t, n) => {
  let v = 0;
  for (let k = 0; k < chord.length; k++) {
    const detune = 1 + 0.0018 * Math.sin(2 * Math.PI * (0.07 + k * 0.011) * t + k);
    v += Math.sin(2 * Math.PI * chord[k] * detune * t + k * 0.8) * (0.018 - k * 0.002);
  }
  return v * Math.sin(Math.PI * n) ** 0.7;
}, 0.05);
events.push({ name: 'original_string_pad', frame: 1260, duration_frames: 360, level_dBFS_target: -20 });

// --- 同频回应 ---
for (const f of pulseFrames.filter((x) => x >= 1440 && x < 1620)) {
  add(f, 12, (t, n) => 0.075 * Math.sin(2 * Math.PI * 880 * t) * Math.exp(-t * 7) * (1 - n), -0.35);
}
events.push({ name: 'resonant_reply', frame: 1440, duration_frames: 180 });

// --- 指尖贴玻璃：视觉 1506 起涟漪，声音同帧 ---
// 全片情绪顶点：接触声必须有“体”，不能只是一下几乎听不见的轻碰。
// 瞬时（指甲）+ 玻璃共振（1046/1568Hz，1.2s 衰减）+ 低频体温感
add(1506, 96, (t, n) => {
  const tap = Math.sin(2 * Math.PI * 2400 * t) * Math.exp(-t * 55) * 0.07;
  const chime = Math.sin(2 * Math.PI * 523.25 * t) * Math.exp(-t * 2.6) * 0.15;
  const reso = (Math.sin(2 * Math.PI * 1046.5 * t) * 0.15 + Math.sin(2 * Math.PI * 1568 * t) * 0.09)
    * Math.exp(-t * 1.35);
  const body = Math.sin(2 * Math.PI * 96 * t) * Math.exp(-t * 2.8) * 0.085;
  return (tap + chime + reso + body) * (1 - Math.min(1, n * 1.9));
}, -0.25);
events.push({ name: 'glass_contact', frame: 1506, duration_frames: 96, level_dBFS_target: -14 });

// --- 设施苏醒泛音 ---
add(1620, 120, (t, n) => {
  const fade = Math.sin(Math.PI * n) ** 1.2;
  return fade * (0.035 * Math.sin(2 * Math.PI * 138 * t) + 0.022 * Math.sin(2 * Math.PI * 276 * t) + 0.012 * Math.sin(2 * Math.PI * 414 * t));
});
events.push({ name: 'facility_awakening', frame: 1620, duration_frames: 120 });

// --- 尾音：仅一次脉冲 ---
add(1740, 60, (t, n) => 0.09 * Math.sin(2 * Math.PI * 186 * t) * Math.exp(-t * 1.6) * (1 - n));
events.push({ name: 'tail_pulse', frame: 1740, duration_frames: 60 });

// --- 软限幅 + 归一化到 -1 dBFS 峰值 ---
let peak = 0;
for (let i = 0; i < N; i++) {
  left[i] = Math.tanh(left[i] * 1.15);
  right[i] = Math.tanh(right[i] * 1.15);
  peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
}
const target = 0.891; // -1 dBFS
const gain = target / peak;
let clipped = 0;
for (let i = 0; i < N; i++) {
  left[i] *= gain; right[i] *= gain;
  if (Math.abs(left[i]) >= 1 || Math.abs(right[i]) >= 1) clipped++;
}

function writeWav(file) {
  const bytes = Buffer.alloc(44 + N * 4);
  bytes.write('RIFF', 0); bytes.writeUInt32LE(36 + N * 4, 4); bytes.write('WAVE', 8);
  bytes.write('fmt ', 12); bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(2, 22); bytes.writeUInt32LE(SR, 24); bytes.writeUInt32LE(SR * 4, 28);
  bytes.writeUInt16LE(4, 32); bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36); bytes.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) {
    bytes.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(left[i] * 32767))), 44 + i * 4);
    bytes.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(right[i] * 32767))), 46 + i * 4);
  }
  return fs.writeFile(file, bytes);
}

const wavPath = path.join(PROJECT, '02_Render/audio/soundtrack.wav');
await fs.mkdir(path.dirname(wavPath), { recursive: true });
await writeWav(wavPath);

// --- 事件实测电平：manifest 只写意图等于自述；这里写最终 wav 里真实测到的值 ---
// 峰值取“起振 8 帧内”（避免长铺底把别的事件峰算进来）；能量取整段 RMS（读感更接近听感）
const ONSET_FRAMES = 8;
for (const ev of events) {
  if (!Number.isFinite(ev.frame)) continue;
  const s0 = frameToSample(ev.frame);
  const len = Math.round(((ev.duration_frames || 1) / FPS) * SR);
  const onset = Math.round((ONSET_FRAMES / FPS) * SR);
  let pk = 0;
  for (let i = 0; i < Math.min(onset, len) && s0 + i < N; i++) {
    pk = Math.max(pk, Math.abs(left[s0 + i]), Math.abs(right[s0 + i]));
  }
  let sum = 0;
  for (let i = 0; i < len && s0 + i < N; i++) {
    sum += left[s0 + i] * left[s0 + i] + right[s0 + i] * right[s0 + i];
  }
  const rms = Math.sqrt(sum / Math.max(1, 2 * Math.min(len, N - s0)));
  ev.measured_onset_peak_dbfs = pk > 0 ? Number((20 * Math.log10(pk)).toFixed(2)) : -120;
  ev.measured_rms_dbfs = rms > 0 ? Number((20 * Math.log10(rms)).toFixed(2)) : -120;
}
const contactEv = events.find((e) => e.name === 'glass_contact');
const doorEv = events.find((e) => e.name === 'door_engage');
const hierarchy = (contactEv && doorEv)
  ? Number((contactEv.measured_rms_dbfs - doorEv.measured_rms_dbfs).toFixed(2))
  : null;

const manifest = {
  schema: 'original-audio/v1',
  project: 'THE LAST SIGNAL',
  sample_rate: SR,
  channels: 2,
  duration_seconds: Number(DURATION.toFixed(3)),
  samples: N,
  peak_dbfs: Number((20 * Math.log10(target)).toFixed(2)),
  clipped_samples: clipped,
  contact_vs_door_db: hierarchy,
  source: 'deterministic procedural synthesis; no third-party assets',
  events
};
await fs.writeFile(path.join(PROJECT, '02_Render/audio/audio_manifest.json'), JSON.stringify(manifest, null, 2));
console.log(JSON.stringify({ wav: path.relative(PROJECT, wavPath), seconds: DURATION, peak_dbfs: manifest.peak_dbfs, clipped, events: events.length }));
