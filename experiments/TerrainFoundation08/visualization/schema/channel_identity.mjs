// Stage33 M6 通道身份唯一定义（FIX-02 / FIX-03）。
// JSON 文件是唯一事实源：JS 导出器、JS schema 语义校验器、Blender Python 导入器共用。
// 禁止在 exporter / validator / Python 中另行维护第二份通道定义或来源策略。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const CHANNEL_IDENTITY_PATH = path.resolve(__dirname, 'CHANNEL_IDENTITY.json');

export const CHANNEL_IDENTITY = Object.freeze(JSON.parse(fs.readFileSync(CHANNEL_IDENTITY_PATH, 'utf8')));
export const CHANNEL_IDENTITY_VERSION = CHANNEL_IDENTITY.identity_version;
export const SOURCE_POLICY_VERSION = CHANNEL_IDENTITY.source_policy_version;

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

// FIX-03：每个通道的合法来源策略集合直接来自唯一身份文件。
export const ALLOWED_SOURCE_POLICIES = Object.freeze(Object.fromEntries(
  CHANNELS.map(c => [c.name, Object.freeze([...(c.allowed_source_policies || [])])])
));

// 载荷 data_channels 只携带身份字段；来源策略属于契约规则，不重复写入载荷。
export const IDENTITY_FIELDS = Object.freeze(['name', 'source_field', 'units', 'layout', 'meaning', 'truth']);
export const DATA_CHANNELS = Object.freeze(CHANNELS.map(c =>
  Object.freeze(Object.fromEntries(IDENTITY_FIELDS.map(k => [k, c[k]])))
));

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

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
    if (typeof name !== 'string' || name.length === 0) {
      errs.push(`CHANNEL_IDENTITY: [${i}] name 必须为非空字符串`);
      continue;
    }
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

/** Schema 层无上下文来源策略校验：13 通道齐全且每项符合唯一身份定义。 */
export function validateSourcePolicySemantic(sources) {
  const errs = [];
  if (!isPlainObject(sources)) return [`SOURCE_POLICY: channel_sources 非对象`];
  const keys = Object.keys(sources);
  for (const name of CHANNEL_NAMES) if (!keys.includes(name)) errs.push(`SOURCE_POLICY: 缺少来源 ${name}`);
  for (const name of keys) if (!CHANNEL_NAMES.includes(name)) errs.push(`SOURCE_POLICY: 未知来源通道 ${name}`);
  if (keys.length !== CHANNEL_NAMES.length) errs.push(`SOURCE_POLICY: 来源通道数 ${keys.length} ≠ ${CHANNEL_NAMES.length}`);
  for (const [name, policy] of Object.entries(sources)) {
    const allowed = ALLOWED_SOURCE_POLICIES[name];
    if (!allowed) { errs.push(`SOURCE_POLICY: ${name} 无来源策略定义`); continue; }
    if (!allowed.includes(policy)) errs.push(`SOURCE_POLICY: ${name} 来源策略 ${policy} 未在身份定义中允许`);
  }
  return errs;
}

/** 校验单帧 channel_sources 与模块/插值状态/通道数值的一致性。 */
export function validateChannelSources(sources, { interpolated, modules, channels, frameIndex }) {
  const errs = [];
  const label = `frame ${frameIndex}`;
  if (!isPlainObject(sources)) return [`SOURCE_POLICY: ${label}: channel_sources 非对象`];
  errs.push(...validateSourcePolicySemantic(sources).map(e => e.replace('SOURCE_POLICY:', `SOURCE_POLICY: ${label}:`)));

  for (const [name, policy] of Object.entries(sources)) {
    if (typeof policy !== 'string' || !SOURCE_POLICIES.includes(policy)) {
      errs.push(`SOURCE_POLICY: ${label}: ${name} 非法来源标签 ${policy}`);
      continue;
    }
    const allowed = ALLOWED_SOURCE_POLICIES[name];
    if (!allowed || !allowed.includes(policy)) {
      errs.push(`SOURCE_POLICY: ${label}: ${name} 来源策略 ${policy} 未在身份定义中允许`);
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
  if (version === CHANNEL_IDENTITY_VERSION) return validateChannelIdentity;
  if (version === SOURCE_POLICY_VERSION) return validateSourcePolicySemantic;
  throw new Error(`未知语义版本: ${version}（身份 ${CHANNEL_IDENTITY_VERSION} / 来源 ${SOURCE_POLICY_VERSION}）`);
}
