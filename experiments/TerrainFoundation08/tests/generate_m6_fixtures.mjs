// 从真实 M6 可视化载荷生成 FIX-02 共享测试样本。
// 只允许：复制真实数据 + 定点结构/契约修改；不伪造新的物理模拟结果。
// JSON 标准没有 NaN/Infinity 字面量：非有限值样本用 null 或字符串哨兵表示，
// JS validatePayloadDetailed 与 Blender Python validate_payload 都必须将其拒绝。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(__dirname, 'fixtures', 'm6_validation');
const SRC = path.resolve(ROOT, 'outputs/visualization/m6_demo_visualization.json');

const payload = JSON.parse(fs.readFileSync(SRC, 'utf8'));

function subset(count) {
  const p = structuredClone(payload);
  p.frames = p.frames.slice(0, count);
  const last = p.frames[p.frames.length - 1];
  last.is_final = true;
  p.physical_time.t_end_s = last.physical_time_s;
  p.animation_time.frame_count = count;
  p.animation_time.total_duration_s = count * p.animation_time.frame_duration_s;
  return p;
}

function write(name, data) {
  fs.writeFileSync(path.join(OUT, name), JSON.stringify(data, null, 2) + '\n', 'utf8');
}

fs.mkdirSync(OUT, { recursive: true });
write('valid_payload.json', payload);

const nf = subset(3);
const f0 = nf.frames[0], f1 = nf.frames[1], f2 = nf.frames[2];
f0.channels.q_def[2] = null;          // NaN 哨兵
f0.channels.SMB[0] = null;            // NaN 哨兵
f0.channels.delta_z_b[0] = null;      // NaN 哨兵
f0.channels.V_transit = null;         // NaN 哨兵
f0.channels.V_ice = null;             // NaN 哨兵
f0.channels.V_deposit.ground = null;  // NaN 哨兵
f1.channels.q_slide[3] = 1e999;       // Infinity（JSON.parse 得到 Infinity）
f1.channels.erosion_rate[1] = 1e999;
f2.channels.V_export = 1e999;
write('invalid_nonfinite.json', nf);

const sp = subset(3);
sp.frames[0].channel_sources.z_b = 'contract-zero:smb_disabled';
sp.frames[1].channel_sources.SMB = 'not-a-policy';
sp.frames[2].channel_sources.unknown_channel = 'solver-field';
write('invalid_source_policy.json', sp);

const ci = subset(3);
ci.data_channels[0].name = 's';            // 重复
ci.data_channels[1].units = 'cm';          // 单位错误
ci.data_channels[3].layout = 'cell';       // 布局错误
ci.data_channels.pop();                     // 遗漏
write('invalid_channel_identity.json', ci);

const tm = subset(3);
tm.frames[1].animation_time_s *= 2;
tm.frames[2].source_step = tm.frames[1].source_step - 1;
write('invalid_time_mapping.json', tm);

const ip = subset(3);
ip.frames[0].interpolated = true;           // 来源仍为真实来源 → display-only 不完整
ip.frames[1].interpolated = false;
for (const key of Object.keys(ip.frames[1].channel_sources)) {
  ip.frames[1].channel_sources[key] = 'interpolated:display-only'; // 非插值帧误标
}
write('invalid_interpolation.json', ip);

console.log(JSON.stringify({ output: OUT, files: fs.readdirSync(OUT), source_frames: payload.frames.length }, null, 2));
