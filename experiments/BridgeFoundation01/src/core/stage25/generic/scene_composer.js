/* Stage 25 通用模块 GEN-CMP-01：场景组合系统（跨城市 / 建筑 / 自然环境 / 综合场景复用）。
 * 将多个独立模块（通用模块或领域专用模块）按唯一 ID 命名空间组合为同一世界坐标场景；
 * 组合时检查构件 ID 冲突、关系引用完整性与模块贡献统计，不修改任何模块内部几何。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;

  function createComposer(spec) {
    return {
      schema: 'generic-scene-composer-v1',
      scene_id: spec.scene_id,
      name: spec.name || spec.scene_id,
      meta: spec.meta || {},
      components: [],
      relations: [],
      openings: [],
      zones: [],
      assemblies: [],
      modules: []
    };
  }

  /* builder(tempOut) 负责向 tempOut 写入 components/relations/zones/assemblies。 */
  function composeModule(composer, entry) {
    if (!entry || !entry.module_id) throw new Error('composeModule 需要 module_id');
    const temp = {
      sceneId: composer.scene_id,
      meta: Object.assign({}, composer.meta),
      components: [], relations: [], openings: [], zones: [], assemblies: []
    };
    entry.builder(temp);
    const existing = new Set(composer.components.map(c => c.id));
    for (const c of temp.components) {
      if (existing.has(c.id)) throw new Error('场景组合 ID 冲突: ' + c.id);
      existing.add(c.id);
    }
    const offset = composer.components.length;
    composer.components.push(...temp.components);
    for (const r of temp.relations) {
      r.id = `REL-${String(composer.relations.length + 1).padStart(4, '0')}`;
      composer.relations.push(r);
    }
    for (const z of temp.zones) composer.zones.push(z);
    for (const a of temp.assemblies) composer.assemblies.push(a);
    const rec = { module_id: entry.module_id, domain: entry.domain || 'generic', prefix: entry.prefix || null, components: temp.components.length, relations: temp.relations.length, start_index: offset };
    composer.modules.push(rec);
    return rec;
  }

  function finalizeComposer(composer) {
    const errors = [];
    const ids = new Set();
    for (const c of composer.components) {
      if (ids.has(c.id)) errors.push('duplicate_component_id:' + c.id);
      ids.add(c.id);
    }
    for (const r of composer.relations) {
      if (!ids.has(r.from)) errors.push('relation_from_missing:' + r.id);
      if (!ids.has(r.to)) errors.push('relation_to_missing:' + r.id);
      if (r.from === r.to) errors.push('relation_self:' + r.id);
    }
    return {
      ok: errors.length === 0, errors,
      summary: { scene_id: composer.scene_id, modules: composer.modules.length, components: composer.components.length, relations: composer.relations.length, generic_modules: composer.modules.filter(m => m.domain === 'generic').length, bridge_modules: composer.modules.filter(m => m.domain === 'bridge_specific').length, module_index: composer.modules.slice() }
    };
  }

  const api = { createComposer, composeModule, finalizeComposer };
  if (global.BRIDGEPARAMS25) global.BRIDGEPARAMS25.generic = Object.assign(global.BRIDGEPARAMS25.generic || {}, { scene_composer: api });
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);