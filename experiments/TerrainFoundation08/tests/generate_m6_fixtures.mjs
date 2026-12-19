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

// FIX-03 新增 13 类共享负向样本：全部来自真实 M6 载荷的复制 + 定点结构/契约修改。
function writeInvalid(name, mutate) {
  const p = subset(3);
  mutate(p);
  write(name, p);
}
writeInvalid('channel_name_array.json', o => { o.data_channels[0].name = ['z_b']; });
writeInvalid('channel_name_object.json', o => { o.data_channels[0].name = { name: 'z_b' }; });
writeInvalid('channel_name_boolean.json', o => { o.data_channels[0].name = true; });
writeInvalid('numeric_string.json', o => { o.frames[0].channels.H[0] = '3.0'; });
writeInvalid('numeric_boolean.json', o => { o.frames[0].channels.V_ice = true; });
writeInvalid('frame_index_boolean.json', o => { o.frames[1].frame_index = true; });
writeInvalid('malformed_last_frame.json', o => { o.frames[2] = null; });
writeInvalid('missing_physical_time_start.json', o => { delete o.physical_time.t_start_s; });
writeInvalid('missing_physical_time_end.json', o => { delete o.physical_time.t_end_s; });
writeInvalid('invalid_animation_duration.json', o => {
  o.animation_time.total_duration_s = o.animation_time.frame_count * o.animation_time.frame_duration_s + 0.5;
});
writeInvalid('invalid_acceleration_ratio.json', o => { o.time_scale.acceleration_ratio = 0; });
writeInvalid('wrong_but_allowed_source_policy.json', o => { o.frames[0].channel_sources.z_ELA = 'contract-zero:smb_disabled'; });
writeInvalid('malformed_channel_sources.json', o => { o.frames[1].channel_sources = []; });

// FIX-04 新增 11 类共享负向样本：仍为真实载荷复制后的定点结构/契约修改。
writeInvalid('missing_dt_ice.json', o => { delete o.physical_time.dt_ice_s; });
writeInvalid('missing_dt_ero.json', o => { delete o.physical_time.dt_ero_s; });
writeInvalid('invalid_dt_ice.json', o => { o.physical_time.dt_ice_s = 0; });
writeInvalid('invalid_dt_ero.json', o => { o.physical_time.dt_ero_s = -1; });
writeInvalid('missing_time_interpretation.json', o => { delete o.time_scale.interpretation; });
writeInvalid('invalid_vertical_exaggeration.json', o => { o.time_scale.vertical_exaggeration = 0.5; });
writeInvalid('extra_top_level_field.json', o => { o.unexpected_top_field = 'x'; });
writeInvalid('extra_frame_field.json', o => { o.frames[1].unexpected_frame_field = 1; });
writeInvalid('extra_channel_value_field.json', o => { o.frames[1].channels.unexpected_value = 1; });
writeInvalid('layout_contract_mismatch.json', o => {
  // q_def 身份布局为 face(n+1)；此处按 cell(n) 截断，双端必须拒绝。
  o.frames[1].channels.q_def = o.frames[1].channels.q_def.slice(0, o.grid_definition.n);
});

// 超大整数必须作为真实 JSON 数字字面量写入；JSON.stringify 无法直接序列化超大 BigInt。
const BIG_INTEGER_LITERAL = '9'.repeat(400);
function writeOversizedInteger(name, place) {
  const p = subset(3);
  place(p, '__OVERSIZED_INTEGER__');
  const text = JSON.stringify(p, null, 2).replace('"__OVERSIZED_INTEGER__"', BIG_INTEGER_LITERAL);
  if (text.includes('__OVERSIZED_INTEGER__')) throw new Error(`未写入超大整数: ${name}`);
  fs.writeFileSync(path.join(OUT, name), text + '\n', 'utf8');
}
writeOversizedInteger('oversized_integer.json', (o, marker) => { o.physical_time.dt_ice_s = marker; });
writeOversizedInteger('oversized_integer_nested.json', (o, marker) => { o.frames[0].channels.H[0] = marker; });

// FIX-05 新增：整数字段的超大值样本。JS JSON.parse 得到 Infinity（Number.isInteger=false），
// Python 必须以有限 JS Number 语义同步拒绝，否则双端判断不一致。
function writeOversizedIntegers(name, spec) {
  const p = subset(3);
  const set = spec.__set;
  const entries = Object.entries(spec).filter(([k]) => k !== '__set'); // marker -> 数字字面量
  set(p, entries.map(([marker]) => marker));
  let text = JSON.stringify(p, null, 2);
  for (const [marker, literal] of entries) {
    const token = '"' + marker + '"';
    if (!text.includes(token)) throw new Error(`未写入超大整数标记: ${marker} in ${name}`);
    text = text.replace(token, literal);
  }
  fs.writeFileSync(path.join(OUT, name), text + '\n', 'utf8');
}
const BIG_A = '9'.repeat(400);
const BIG_B = '1' + '0'.repeat(400);
const BIG_C = '2' + '0'.repeat(400);
writeOversizedIntegers('oversized_source_step.json', {
  __BIG_STEP_0: BIG_A,
  __set: (o, [m0]) => { o.frames[0].source_step = m0; }
});
writeOversizedIntegers('oversized_source_step_sequence.json', {
  __BIG_STEP_0: BIG_A,
  __BIG_STEP_1: BIG_B,
  __BIG_STEP_2: BIG_C,
  __set: (o, [m0, m1, m2]) => {
    o.frames[0].source_step = m0;
    o.frames[1].source_step = m1;
    o.frames[2].source_step = m2;
  }
});
writeOversizedIntegers('oversized_frame_index.json', {
  __BIG_INDEX: BIG_A,
  __set: (o, [m]) => { o.frames[1].frame_index = m; }
});
writeOversizedIntegers('oversized_grid_n.json', {
  __BIG_N: BIG_A,
  __set: (o, [m]) => { o.grid_definition.n = m; }
});

console.log(JSON.stringify({ output: OUT, files: fs.readdirSync(OUT), source_frames: payload.frames.length }, null, 2));
