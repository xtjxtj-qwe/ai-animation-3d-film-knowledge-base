// Stage33 M6 轻量 JSON Schema 验证器（draft-07 子集）。
// 固定版本：stage33-jsonschema-lite-v1。
// 目的：在无外部依赖环境下对 schema 文件本身做真实解释执行，而不是只检查版本字符串。
// 支持的验证关键字集中在 SUPPORTED_KEYWORDS；遇到未支持的关键字直接报错，避免“看起来通过”。

export const VALIDATOR_VERSION = 'stage33-jsonschema-lite-v1';

import { getSemanticValidator, CHANNEL_IDENTITY_VERSION, SOURCE_POLICY_VERSION, LAYOUT_VERSION } from './channel_identity.mjs';

// FIX-03/04：Schema 层仅接受唯一身份文件登记的语义版本；来源策略与布局不得在验证器内另建定义。
export const SEMANTIC_VERSIONS = Object.freeze([CHANNEL_IDENTITY_VERSION, SOURCE_POLICY_VERSION, LAYOUT_VERSION]);

export const SUPPORTED_KEYWORDS = Object.freeze([
  '$ref', 'type', 'const', 'enum', 'required', 'properties', 'additionalProperties',
  'items', 'minItems', 'maxItems', 'minimum', 'exclusiveMinimum', 'maximum',
  'exclusiveMaximum', 'minLength', 'uniqueItems', 'definitions',
  // FIX-02：对象数组内部字段唯一性 + 通道身份语义校验。普通 enum 不能保证对象内部字段唯一。
  'uniqueItemProperties', 'x-semantic'
]);

const ANNOTATION_KEYWORDS = new Set(['$schema', 'title', 'description', 'default', 'schema_version']);
const VALID_TYPES = new Set(['object', 'array', 'string', 'number', 'integer', 'boolean', 'null']);

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function typeOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (Number.isInteger(v)) return 'integer';
  if (typeof v === 'number') return 'number';
  return typeof v;
}

function matchesType(value, type) {
  const actual = typeOf(value);
  if (actual === type) return true;
  return type === 'number' && actual === 'integer';
}

function resolveRef(ref, root) {
  if (typeof ref !== 'string' || !ref.startsWith('#/')) throw new Error(`不支持的 $ref: ${ref}`);
  let node = root;
  for (const part of ref.slice(2).split('/')) {
    const key = part.replace(/~1/g, '/').replace(/~0/g, '~');
    if (!isPlainObject(node) || !(key in node)) throw new Error(`$ref 目标不存在: ${ref}`);
    node = node[key];
  }
  return node;
}

function assertSchemaObject(schema, at) {
  if (!isPlainObject(schema)) throw new Error(`${at}: schema 必须是对象`);
  for (const key of Object.keys(schema)) {
    if (ANNOTATION_KEYWORDS.has(key)) continue;
    if (!SUPPORTED_KEYWORDS.includes(key)) throw new Error(`${at}: 未支持的 schema 关键字 ${key}`);
  }
}

function deepEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * 按 schema 验证 instance。成功返回 true；失败抛出 Error。
 * @param {*} instance
 * @param {object} schema
 * @param {{root?: object}} options
 */
export function validateSchema(instance, schema, options = {}) {
  const root = options.root || schema;
  const instanceRoot = options.instanceRoot || instance;
  const errors = [];

  function walk(value, sch, path, depth) {
    if (depth > 64) throw new Error(`${path}: schema 嵌套过深`);
    if (sch.$ref !== undefined) {
      assertSchemaObject(sch, path);
      walk(value, resolveRef(sch.$ref, root), path, depth + 1);
      return;
    }
    assertSchemaObject(sch, path);
    if (sch.definitions !== undefined && !isPlainObject(sch.definitions)) throw new Error(`${path}: definitions 必须为对象`);
    if (sch['x-semantic'] !== undefined) {
      if (typeof sch['x-semantic'] !== 'string') throw new Error(`${path}: x-semantic 必须为版本字符串`);
      if (!SEMANTIC_VERSIONS.includes(sch['x-semantic'])) throw new Error(`${path}: 未登记的语义版本 ${sch['x-semantic']}`);
      const semantic = getSemanticValidator(sch['x-semantic']);
      for (const message of semantic(value, { root: instanceRoot, path })) errors.push(`${path}: ${message}`);
    }

    if (sch.type !== undefined) {
      const types = Array.isArray(sch.type) ? sch.type : [sch.type];
      if (!types.every(t => VALID_TYPES.has(t))) throw new Error(`${path}: 非法 type 定义`);
      if (!types.some(t => matchesType(value, t))) {
        errors.push(`${path}: 期望 type=${types.join('|')}，实际 ${typeOf(value)}`);
        return;
      }
      if (typeOf(value) === 'number' && !Number.isFinite(value)) errors.push(`${path}: 数值必须有限`);
    }

    if (sch.const !== undefined && !deepEqual(value, sch.const)) errors.push(`${path}: 不等于 const`);
    if (sch.enum !== undefined) {
      if (!Array.isArray(sch.enum)) throw new Error(`${path}: enum 必须为数组`);
      if (!sch.enum.some(v => deepEqual(v, value))) errors.push(`${path}: 不在 enum 内`);
    }

    if (typeof value === 'number' && Number.isFinite(value)) {
      if (sch.minimum !== undefined && value < sch.minimum) errors.push(`${path}: 小于 minimum`);
      if (sch.exclusiveMinimum !== undefined && value <= sch.exclusiveMinimum) errors.push(`${path}: 不满足 exclusiveMinimum`);
      if (sch.maximum !== undefined && value > sch.maximum) errors.push(`${path}: 大于 maximum`);
      if (sch.exclusiveMaximum !== undefined && value >= sch.exclusiveMaximum) errors.push(`${path}: 不满足 exclusiveMaximum`);
    }
    if (typeof value === 'string') {
      if (sch.minLength !== undefined && value.length < sch.minLength) errors.push(`${path}: 长度小于 minLength`);
    }

    if (Array.isArray(value)) {
      if (sch.minItems !== undefined && value.length < sch.minItems) errors.push(`${path}: 少于 minItems`);
      if (sch.maxItems !== undefined && value.length > sch.maxItems) errors.push(`${path}: 多于 maxItems`);
      if (sch.uniqueItems === true) {
        const seen = new Set(value.map(v => JSON.stringify(v)));
        if (seen.size !== value.length) errors.push(`${path}: 存在重复项`);
      }
      if (sch.uniqueItemProperties !== undefined) {
        const props = sch.uniqueItemProperties;
        if (!Array.isArray(props) || props.length === 0 || !props.every(k => typeof k === 'string')) {
          throw new Error(`${path}: uniqueItemProperties 必须为非空字符串数组`);
        }
        const seen = new Set();
        value.forEach((item, i) => {
          if (!isPlainObject(item)) {
            errors.push(`${path}[${i}]: uniqueItemProperties 要求对象元素`);
            return;
          }
          const key = JSON.stringify(props.map(k => item[k]));
          if (seen.has(key)) errors.push(`${path}[${i}]: uniqueItemProperties 重复 ${key}`);
          seen.add(key);
        });
      }
      if (sch.items !== undefined) value.forEach((item, i) => walk(item, sch.items, `${path}[${i}]`, depth + 1));
    }

    if (isPlainObject(value)) {
      if (sch.required !== undefined) {
        if (!Array.isArray(sch.required)) throw new Error(`${path}: required 必须为数组`);
        for (const key of sch.required) if (!(key in value)) errors.push(`${path}: 缺少必需字段 ${key}`);
      }
      if (sch.properties !== undefined) {
        if (!isPlainObject(sch.properties)) throw new Error(`${path}: properties 必须为对象`);
        for (const [key, sub] of Object.entries(sch.properties)) {
          if (key in value) walk(value[key], sub, `${path}.${key}`, depth + 1);
        }
      }
      if (sch.additionalProperties === false && sch.properties !== undefined) {
        const allowed = new Set(Object.keys(sch.properties));
        for (const key of Object.keys(value)) if (!allowed.has(key)) errors.push(`${path}: 不允许的额外字段 ${key}`);
      }
    }
  }

  walk(instance, schema, '$', 0);
  if (errors.length) throw new Error(`JSON Schema 验证失败: ${errors.join('; ')}`);
  return true;
}

export default { VALIDATOR_VERSION, SUPPORTED_KEYWORDS, validateSchema };
