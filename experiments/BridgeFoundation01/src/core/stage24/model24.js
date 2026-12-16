/* Stage 24 模型注册与统一场景构建（BRDG-05~08）。
 * 五个场景：CS（双塔扇形斜拉桥）、CSH（竖琴形对比）、SB（双塔三跨悬索桥）、SUB（梁桥下部结构/支座/基础装配）、LIB（构件库目录）。
 * 与 Stage 23 保持同一数据层约定：mm、右手系 +Z 向上、deck_level_mm=0、tolerance=0.5 mm、FNV-1a hash。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  if (isNode && !global.BRIDGEPARAMS24) require('../../../config/stage24_params.js');
  const B24 = (global.BRIDGEPARAMS24 = global.BRIDGEPARAMS24 || {});
  const U = isNode ? require('../../../../ArchitectureFoundation01/src/core/units.js') : global.ARCHKB.units;
  const Lib = isNode ? require('./component_library.js') : B24.library;
  let builders;
  if (isNode) {
    builders = {
      cable_stayed: require('./cable_stayed.js'),
      suspension: require('./suspension.js'),
      substructure: require('./substructure.js'),
      component_library: require('./library_scene.js')
    };
  } else {
    builders = B24.builders || {};
  }

  const SCENE_IDS = ['CS', 'CSH', 'SB', 'SUB', 'LIB'];
  const SCENE_NAMES = {
    CS: '双塔扇形斜拉桥（BRDG-05）', CSH: '双塔竖琴形斜拉桥对比（BRDG-05）',
    SB: '双塔三跨悬索桥（BRDG-06）', SUB: '梁桥下部结构、支座与基础装配（BRDG-07）',
    LIB: '桥梁构件库目录（BRDG-08）'
  };
  const FAMILY_BUILDER = { cable_stayed: 'cable_stayed', suspension: 'suspension', substructure_assembly: 'substructure', component_library: 'component_library' };

  function resolveMerged(sceneId, opts) {
    opts = opts || {};
    const def = B24.scenes[sceneId];
    if (!def) throw new Error('未知 Stage 24 场景: ' + sceneId);
    const variant = opts.variant || 'standard';
    if (!B24.variants[variant]) throw new Error('未知 variant: ' + variant);
    const vdef = B24.variants[variant];
    const variantParams = Object.assign({}, vdef); delete variantParams.label;
    const overrides = opts.overrides || {};
    if (typeof overrides !== 'object' || Array.isArray(overrides)) throw new Error('overrides 必须为对象');
    for (const k of ['__proto__', 'constructor', 'prototype']) if (Object.prototype.hasOwnProperty.call(overrides, k)) throw new Error('非法 overrides 键: ' + k);
    const merged = Object.assign({}, B24.common, variantParams, def, overrides, { variant, variant_label: vdef.label || variant });
    return { def, variant, vdef, merged };
  }

  function validateParams(sceneId, opts) {
    opts = opts || {};
    let resolved;
    try { resolved = resolveMerged(sceneId, opts); } catch (e) { return { ok: false, errors: [e.message] }; }
    const bkey = FAMILY_BUILDER[resolved.def.family];
    const builder = builders[bkey];
    if (!builder) return { ok: false, errors: ['缺少构建器: ' + bkey] };
    return builder.validate(resolved.merged);
  }

  function makeMeta(sceneId, def, variant, vdef) {
    return {
      schema: B24.meta.schema, schema_version: B24.meta.schema_version, stage: 24,
      course: def.course, sceneId, short_id: def.short_name, scene_name: def.name,
      bridge_type: def.family, structural_system: def.structural_system, subtype: def.subtype,
      variant, variant_label: vdef.label || variant,
      status: B24.meta.status,
      units: B24.meta.units, scene_units: B24.meta.scene_units,
      coordinate_system: B24.meta.coordinate_system, longitudinal_axis: 'X', transverse_axis: 'Y', vertical_axis: 'Z',
      deck_level_mm: 0, tolerance_mm: B24.meta.tolerance_mm,
      grading_ceiling: B24.meta.grading_ceiling, truthfulness_level: B24.meta.truthfulness_level,
      teaching_assumption: true, engineering_boundary: B24.meta.engineering_boundary,
      stage23_reuse: [
        'experiments/ArchitectureFoundation01/src/core/units.js',
        'experiments/BridgeFoundation01/src/core/classifier.js',
        'experiments/BridgeFoundation01/CONVENTIONS.md'
      ],
      source_note: '参数均为教学假设，未引用规范条文或工程设计值；来源见 config/stage24_params.js sources。'
    };
  }

  function build(sceneId, opts) {
    const resolved = resolveMerged(sceneId, opts);
    const { def, variant, vdef, merged } = resolved;
    const bkey = FAMILY_BUILDER[def.family];
    const builder = builders[bkey];
    if (!builder) throw new Error('缺少 Stage 24 构建器: ' + bkey);
    const v = builder.validate(merged);
    if (!v.ok) throw new Error(`Stage 24 场景 ${sceneId} 参数无效: ${v.errors.join('; ')}`);
    const out = {
      sceneId, variant,
      meta: makeMeta(sceneId, def, variant, vdef),
      params: merged,
      layout: {
        coordinate_system: 'right-handed-z-up', units: 'mm', scene_units: 'm',
        longitudinal_axis: 'X', transverse_axis: 'Y', vertical_axis: 'Z', deck_level_mm: 0
      },
      components: [], relations: [], openings: [], zones: [], assemblies: []
    };
    builder.build(out, merged);
    /* 模型装配后基本完整性（重复 ID 属编程错误，直接抛错） */
    const seen = new Set();
    for (const c of out.components) {
      if (seen.has(c.id)) throw new Error(`重复构件 ID: ${c.id}`);
      seen.add(c.id);
    }
    /* 确定性排序保持构造顺序（已经是确定性的），生成哈希 */
    const payload = {
      schema: out.meta.schema, sceneId: out.sceneId, variant: out.variant,
      meta: out.meta, params: out.params, layout: out.layout,
      components: out.components, relations: out.relations, openings: out.openings, zones: out.zones, assemblies: out.assemblies
    };
    out.hash = U.hashOf(payload);
    out.hash_full = U.hashOf(Object.assign({ hash_schema: 'bridge-stage24-full-v1' }, payload));
    return out;
  }

  function cloneModel(m) {
    return JSON.parse(JSON.stringify(m));
  }

  function getComponent(model, id) { return model.components.find(c => c.id === id) || null; }

  function relationsFor(model, id, type) {
    return model.relations.filter(r => (r.from === id || r.to === id) && (!type || r.type === type));
  }

  function query(model, filter) {
    filter = filter || {};
    let res = model.components.slice();
    if (filter.id) res = res.filter(c => c.id === filter.id);
    if (filter.type) { const arr = [].concat(filter.type); res = res.filter(c => arr.includes(c.type)); }
    if (filter.types) { const arr = [].concat(filter.types); res = res.filter(c => arr.includes(c.type)); }
    if (filter.classification) { const arr = [].concat(filter.classification); res = res.filter(c => arr.includes(c.attrs && c.attrs.type_classification)); }
    if (filter.group) { const arr = [].concat(filter.group); res = res.filter(c => arr.includes(c.group)); }
    if (filter.subgroup) { const arr = [].concat(filter.subgroup); res = res.filter(c => arr.includes(c.subgroup)); }
    if (filter.layer) { const arr = [].concat(filter.layer); res = res.filter(c => arr.includes(c.layer)); }
    if (filter.zone) { const arr = [].concat(filter.zone); res = res.filter(c => arr.includes(c.zone)); }
    if (filter.category) res = res.filter(c => c.category === filter.category);
    if (filter.cable_id) res = res.filter(c => c.attrs && c.attrs.cable_id === filter.cable_id);
    if (filter.tower_id) res = res.filter(c => c.attrs && (c.attrs.tower_id === filter.tower_id || c.id === filter.tower_id));
    if (filter.connected_to) {
      const ids = new Set(model.relations.filter(r => r.from === filter.connected_to || r.to === filter.connected_to).map(r => r.from === filter.connected_to ? r.to : r.from));
      res = res.filter(c => ids.has(c.id));
    }
    if (filter.has_relation_type) {
      const ids = new Set();
      for (const r of model.relations) if (r.type === filter.has_relation_type) { ids.add(r.from); ids.add(r.to); }
      res = res.filter(c => ids.has(c.id));
    }
    if (filter.relation_type && filter.connected_to) {
      const ids = new Set(model.relations.filter(r => r.type === filter.relation_type && (r.from === filter.connected_to || r.to === filter.connected_to)).map(r => r.from === filter.connected_to ? r.to : r.from));
      res = res.filter(c => ids.has(c.id));
    }
    return res;
  }

  function hierarchy(model) {
    const zone = model.zones[0] || {};
    const order = zone.decomposition_order || [];
    const byLayer = {}, byGroup = {}, byClassification = {};
    for (const c of model.components) {
      byLayer[c.layer] = (byLayer[c.layer] || 0) + 1;
      byGroup[c.group] = (byGroup[c.group] || 0) + 1;
      const cls = c.attrs.type_classification; byClassification[cls] = (byClassification[cls] || 0) + 1;
    }
    const orderedLayers = order.filter(l => byLayer[l]).concat(Object.keys(byLayer).filter(l => !order.includes(l)).sort());
    return { layers: orderedLayers, byLayer, byGroup, byClassification, explode_vectors_mm: zone.explode_vectors_mm || Lib.LAYER_EXPLODE };
  }

  function applyVisibility(model, visibility) {
    visibility = visibility || {};
    const m = cloneModel(model);
    const layerVis = visibility.layers || {};
    const groupVis = visibility.groups || {};
    const hiddenIds = new Set(visibility.hiddenIds || []);
    const visibleIds = visibility.visibleIds ? new Set(visibility.visibleIds) : null;
    for (const c of m.components) {
      let vis = true;
      if (Object.prototype.hasOwnProperty.call(layerVis, c.layer)) vis = vis && !!layerVis[c.layer];
      if (Object.prototype.hasOwnProperty.call(groupVis, c.group)) vis = vis && !!groupVis[c.group];
      if (hiddenIds.has(c.id)) vis = false;
      if (visibleIds && visibleIds.has(c.id)) vis = true;
      c.display = Object.assign({}, c.display, { visible: vis });
    }
    return m;
  }

  function shiftComponent(c, offset) {
    const nc = JSON.parse(JSON.stringify(c));
    nc.bbox.min = Lib.vecAdd(nc.bbox.min, offset);
    nc.bbox.max = Lib.vecAdd(nc.bbox.max, offset);
    nc.center = Lib.vecAdd(nc.center, offset);
    if (nc.z_range) nc.z_range = [nc.bbox.min[2], nc.bbox.max[2]];
    if (nc.connection_points) for (const k of ['start', 'end', 'center']) if (nc.connection_points[k]) nc.connection_points[k] = Lib.vecAdd(nc.connection_points[k], offset);
    if (nc.endpoints) { nc.endpoints.start = Lib.vecAdd(nc.endpoints.start, offset); nc.endpoints.end = Lib.vecAdd(nc.endpoints.end, offset); }
    if (nc.attrs && nc.attrs.anchor_point_mm) nc.attrs.anchor_point_mm = Lib.vecAdd(nc.attrs.anchor_point_mm, offset);
    if (nc.attrs && nc.attrs.saddle_point_mm) nc.attrs.saddle_point_mm = Lib.vecAdd(nc.attrs.saddle_point_mm, offset);
    return nc;
  }

  function applyExplode(model, factor) {
    const f = Number(factor);
    if (!Number.isFinite(f)) throw new Error('explode factor 必须为有限数值');
    const m = cloneModel(model);
    m.components = model.components.map(c => {
      const off = (c.attrs && Array.isArray(c.attrs.decompose_offset_mm)) ? c.attrs.decompose_offset_mm : (Lib.LAYER_EXPLODE[c.layer] || [0, 0, 0]);
      if (!f || (off[0] === 0 && off[1] === 0 && off[2] === 0)) return JSON.parse(JSON.stringify(c));
      return shiftComponent(c, Lib.vecScale(off, f));
    });
    return m;
  }

  function layersWithVectors(model) {
    const h = hierarchy(model);
    return h.layers.map(layer => ({ layer, count: h.byLayer[layer], explode_offset_mm: (h.explode_vectors_mm[layer] || [0, 0, 0]).slice() }));
  }

  function summary(model) {
    return {
      sceneId: model.sceneId, variant: model.variant, course: model.meta.course, hash: model.hash, hash_full: model.hash_full,
      components: model.components.length, relations: model.relations.length, assemblies: (model.assemblies || []).length,
      zones: model.zones.length, layers: hierarchy(model).layers, truthfulness_level: model.meta.truthfulness_level
    };
  }

  const api = {
    SCENE_IDS, SCENE_NAMES, build, validateParams, getComponent, relationsFor, query, hierarchy,
    applyVisibility, applyExplode, explodedModel: applyExplode, shiftComponent, layersWithVectors, summary, cloneModel
  };
  if (global.BRIDGEPARAMS24) global.BRIDGEPARAMS24.model = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);