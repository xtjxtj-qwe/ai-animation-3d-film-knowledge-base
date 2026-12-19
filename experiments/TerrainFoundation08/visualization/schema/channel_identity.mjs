// Stage33 M6 通道身份、来源策略与布局的唯一定义读取入口（FIX-02 / FIX-03 / FIX-04）。
// JSON 文件是唯一事实源：JS 导出器、JS schema 语义校验器、Blender Python 导入器共用。
// 禁止在 exporter / validator / Python 中另行维护第二份通道定义、来源策略或布局分类。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_IDENTITY_PATH = path.resolve(__dirname, 'CHANNEL_IDENTITY.json');
export const CHANNEL_IDENTITY_PATH = process.env.STAGE33_CHANNEL_IDENTITY_PATH
  ? path.resolve(process.env.STAGE33_CHANNEL_IDENTITY_PATH)
  : DEFAULT_IDENTITY_PATH;

export const CHANNEL_IDENTITY = Object.freeze(JSON.parse(fs.readFileSync(CHANNEL_IDENTITY_PATH, 'utf8')));
export const CHANNEL_IDENTITY_VERSION = CHANNEL_IDENTITY.identity_version;
export const SOURCE_POLICY_VERSION = CHANNEL_IDENTITY.source_policy_version;
export const LAYOUT_VERSION = CHANNEL_IDENTITY.layout_contract_version;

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

// FIX-04：布局契约、13 通道布局与 Schema 独立字段均由唯一身份文件派生。
export const LAYOUT_CONTRACT = Object.freeze(
  Object.fromEntries(Object.entries(CHANNEL_IDENTITY.layout_contract || {})
    .map(([k, v]) => [k, Object.freeze(Array.isArray(v) ? [...v] : { ...v })]))
);
export const CHANNEL_LAYOUTS = Object.freeze(Object.fromEntries(
  CHANNELS.map(c => [c.name, c.layout])
));
export const EXTRA_CHANNEL_SPECS = Object.freeze(
  Object.fromEntries(Object.entries(CHANNEL_IDENTITY.extra_channels || {})
    .map(([k, v]) => [k, Object.freeze({ ...v })]))
);
export const EXTRA_CHANNEL_NAMES = Object.freeze(Object.keys(EXTRA_CHANNEL_SPECS));
export const ALL_VALUE_CHANNEL_NAMES = Object.freeze([...CHANNEL_NAMES, ...EXTRA_CHANNEL_NAMES]);

// 载荷 data_channels 只携带身份字段；来源策略与布局规则属于契约规则，不重复写入载荷。
export const IDENTITY_FIELDS = Object.freeze(['name', 'source_field', 'units', 'layout', 'meaning', 'truth']);
export const DATA_CHANNELS = Object.freeze(CHANNELS.map(c =>
  Object.freeze(Object.fromEntries(IDENTITY_FIELDS.map(k => [k, c[k]])))
));

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const finiteNumber = (v) => typeof v === 'number' && Number.isFinite(v);

/** 按唯一身份文件返回某布局应有的数组长度；非数组布局返回 null。 */
export function expectedArrayLength(layout, n) {
  const spec = LAYOUT_CONTRACT[layout];
  if (!spec || spec.kind !== 'array') return null;
  if (spec.length === 'n') return n;
  if (spec.length === 'n+1') return n + 1;
  throw new Error(`身份文件含未知数组长度规则: ${layout}`);
}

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

function validateOneLayout(name, layout, spec, value, n, errs) {
  const at = `channels.${name}`;
  const rule = LAYOUT_CONTRACT[layout];
  if (!rule) { errs.push(`LAYOUT: ${at} 布局 ${layout} 未在身份定义中登记`); return; }
  const minimum = spec && spec.minimum;
  if (rule.kind === 'array') {
    const len = expectedArrayLength(layout, n);
    if (!Array.isArray(value)) { errs.push(`LAYOUT: ${at} 非数组`); return; }
    if (value.length !== len) errs.push(`LAYOUT: ${at} 长度 ${value.length} ≠ ${len}`);
    if (!value.every(finiteNumber)) { errs.push(`NONFINITE: ${at} 含非有限或非数值元素`); return; }
    if (minimum !== undefined && !value.every(v => v >= minimum)) errs.push(`LEDGER: ${at} 存在低于 ${minimum} 的元素`);
    return;
  }
  if (rule.kind === 'number') {
    if (!finiteNumber(value)) { errs.push(`NONFINITE: ${at} 非有限或非数值`); return; }
    if (minimum !== undefined && value < minimum) errs.push(`LEDGER: ${at} 低于 ${minimum}`);
    return;
  }
  if (rule.kind === 'object') {
    if (!isPlainObject(value)) { errs.push(`LAYOUT: ${at} 非对象`); return; }
    const keys = Object.keys(value);
    const required = [...rule.keys];
    if (keys.length !== required.length || !required.every(k => keys.includes(k))) {
      errs.push(`LAYOUT: ${at} 必须且仅含 ${required.join(',')}`);
      return;
    }
    for (const k of required) {
      const v = value[k];
      if (!finiteNumber(v)) { errs.push(`NONFINITE: ${at}.${k} 非有限或非数值`); continue; }
      if (rule.minimum !== undefined && v < rule.minimum) errs.push(`LEDGER: ${at}.${k} 低于 ${rule.minimum}`);
    }
  }
}

/** Schema 层 channels 语义校验：布局和数值约束全部从 CHANNEL_IDENTITY.json 派生。 */
export function validateChannelLayouts(channels, n) {
  const errs = [];
  if (!isPlainObject(channels)) return [`STRUCTURE: channels 非对象`];
  const allowed = new Set(ALL_VALUE_CHANNEL_NAMES);
  for (const name of allowed) if (!(name in channels)) errs.push(`STRUCTURE: channels 缺少 ${name}`);
  for (const name of Object.keys(channels)) if (!allowed.has(name)) errs.push(`STRUCTURE: channels 额外字段 ${name}`);
  for (const name of CHANNEL_NAMES) {
    validateOneLayout(name, CHANNEL_LAYOUTS[name], CHANNEL_BY_NAME[name], channels[name], n, errs);
  }
  for (const name of EXTRA_CHANNEL_NAMES) {
    validateOneLayout(name, EXTRA_CHANNEL_SPECS[name].layout, EXTRA_CHANNEL_SPECS[name], channels[name], n, errs);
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
        const categoryKeys = LAYOUT_CONTRACT.categories?.keys || Object.keys(v || {});
        const allZero = Array.isArray(v) ? v.every(x => x === 0)
          : isPlainObject(v) ? categoryKeys.every(k => v[k] === 0)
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
  if (version === LAYOUT_VERSION) {
    return (channels, context) => validateChannelLayouts(
      channels,
      context && context.root && context.root.grid_definition ? context.root.grid_definition.n : undefined
    );
  }
  throw new Error(`未知语义版本: ${version}（身份 ${CHANNEL_IDENTITY_VERSION} / 来源 ${SOURCE_POLICY_VERSION} / 布局 ${LAYOUT_VERSION}）`);
}
