// Stage33 M6 通道身份唯一定义（FIX-02）。
// JSON 文件是唯一事实源：JS 导出器、JS schema 语义校验器、Blender Python 导入器共用。
// 禁止在 exporter / validator / Python 中另行维护第二份通道定义。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const CHANNEL_IDENTITY_PATH = path.resolve(__dirname, 'CHANNEL_IDENTITY.json');

export const CHANNEL_IDENTITY = Object.freeze(JSON.parse(fs.readFileSync(CHANNEL_IDENTITY_PATH, 'utf8')));
export const CHANNEL_IDENTITY_VERSION = CHANNEL_IDENTITY.identity_version;

export const CHANNELS = Object.freeze(CHANNEL_IDENTITY.channels.map(c => Object.freeze({ ...c })));
export const CHANNEL_NAMES = Object.freeze(CHANNELS.map(c => c.name));
export const CHANNEL_BY_NAME = Object.freeze(Object.fromEntries(CHANNELS.map(c => [c.name, c])));
export const MODULE_ZERO_CONTRACT = Object.freeze({ ...CHANNEL_IDENTITY.module_zero_contract });
export const SOURCE_POLICIES = Object.freeze([...CHANNEL_IDENTITY.source_policies]);
export const SOLVER_ONLY_CHANNELS = Object.freeze([...CHANNEL_IDENTITY.solver_only_channels]);
export const DERIVED_ONLY_CHANNELS = Object.freeze([...CHANNEL_IDENTITY.derived_only_channels]);
export const CONTRACT_MODULE_BY_POLICY = Object.freeze(new Map(
  Object.entries(MODULE_ZERO_CONTRACT).map(([, v]) => [v.policy, v.module])
));

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const IDENTITY_FIELDS = ['name', 'source_field', 'units', 'layout', 'meaning', 'truth'];

/** 校验 data_channels 数组身份。返回带类别的错误字符串数组。 */
export function validateChannelIdentity(channels) {
  const errs = [];
  if (!Array.isArray(channels)) return ['CHANNEL_IDENTITY: data_channels 必须为数组'];
  if (channels.length !== CHANNELS.length) {
    errs.push(`CHANNEL_IDENTITY: 通道数 ${channels.length} ≠ ${CHANNELS.length}`);
  }
  const seen = new Set();
  for (let i = 0; i < channels.length; i++) {
    const c = channels[i];
    if (!isPlainObject(c)) { errs.push(`CHANNEL_IDENTITY: [${i}] 非对象`); continue; }
    const name = c.name;
    if (seen.has(name)) errs.push(`CHANNEL_IDENTITY: 通道名称重复 ${name}`);
    seen.add(name);
    const expected = CHANNEL_BY_NAME[name];
    if (!expected) { errs.push(`CHANNEL_IDENTITY: 未知通道 ${name}`); continue; }
    for (const key of IDENTITY_FIELDS) {
      if (!Object.prototype.hasOwnProperty.call(c, key)) errs.push(`CHANNEL_IDENTITY: ${name} 缺少 ${key}`);
      else if (c[key] !== expected[key]) errs.push(`CHANNEL_IDENTITY: ${name}.${key} 与身份定义不一致`);
    }
    const extra = Object.keys(c).filter(k => !IDENTITY_FIELDS.includes(k));
    if (extra.length) errs.push(`CHANNEL_IDENTITY: ${name} 含额外字段 ${extra.join(',')}`);
  }
  for (const name of CHANNEL_NAMES) if (!seen.has(name)) errs.push(`CHANNEL_IDENTITY: 缺少通道 ${name}`);
  return errs;
}

/** 校验单帧 channel_sources 与模块/插值状态的一致性。 */
export function validateChannelSources(sources, { interpolated, modules, channels, frameIndex }) {
  const errs = [];
  const label = `frame ${frameIndex}`;
  if (!isPlainObject(sources)) return [`SOURCE_POLICY: ${label}: channel_sources 非对象`];
  const keys = Object.keys(sources);
  for (const name of CHANNEL_NAMES) if (!keys.includes(name)) errs.push(`SOURCE_POLICY: ${label}: 缺少来源 ${name}`);
  for (const name of keys) if (!CHANNEL_NAMES.includes(name)) errs.push(`SOURCE_POLICY: ${label}: 未知来源通道 ${name}`);
  if (keys.length !== CHANNEL_NAMES.length) errs.push(`SOURCE_POLICY: ${label}: 来源通道数 ${keys.length} ≠ ${CHANNEL_NAMES.length}`);

  for (const [name, policy] of Object.entries(sources)) {
    if (!SOURCE_POLICIES.includes(policy)) {
      errs.push(`SOURCE_POLICY: ${label}: ${name} 非法来源标签 ${policy}`);
      continue;
    }
    if (interpolated) {
      if (policy !== 'interpolated:display-only') errs.push(`INTERPOLATION: ${label}: 插值帧 ${name} 未标 display-only`);
      continue;
    }
    if (policy === 'interpolated:display-only') {
      errs.push(`INTERPOLATION: ${label}: 非插值帧 ${name} 误标 display-only`);
      continue;
    }
    if (SOLVER_ONLY_CHANNELS.includes(name) && policy !== 'solver-field') {
      errs.push(`SOURCE_POLICY: ${label}: ${name} 必须为 solver-field`);
    }
    if (DERIVED_ONLY_CHANNELS.includes(name) && policy !== 'derived-from-solver-fields') {
      errs.push(`SOURCE_POLICY: ${label}: ${name} 必须为 derived-from-solver-fields`);
    }
    if (policy.startsWith('contract-zero:')) {
      const contract = MODULE_ZERO_CONTRACT[name];
      if (!contract) errs.push(`SOURCE_POLICY: ${label}: ${name} 不允许使用零值契约`);
      else {
        if (contract.policy !== policy) errs.push(`SOURCE_POLICY: ${label}: ${name} 零值契约标签错误`);
        if (modules && modules[contract.module] !== false) errs.push(`SOURCE_POLICY: ${label}: 模块 ${contract.module} 未关闭，零值契约无效`);
        const v = channels && channels[name];
        const allZero = Array.isArray(v) ? v.every(x => x === 0)
          : isPlainObject(v) ? Object.values(v).every(x => x === 0)
            : v === 0;
        if (!allZero) errs.push(`ZERO_CONTRACT: ${label}: ${name} 标为零值契约但数值非零`);
      }
    }
  }
  return errs;
}

/** schema_validator 的 x-semantic 分发入口。 */
export function getSemanticValidator(version) {
  if (version !== CHANNEL_IDENTITY_VERSION) {
    throw new Error(`未知通道身份语义版本: ${version}（当前 ${CHANNEL_IDENTITY_VERSION}）`);
  }
  return validateChannelIdentity;
}
