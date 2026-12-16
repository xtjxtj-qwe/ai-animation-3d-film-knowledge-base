/* Stage 25 模型注册与统一场景构建（BRDG-09~14）。
 * 九个场景：DECK（桥面系）、ASM（空间装配）、CONB（梁桥施工）、CONC（斜拉桥施工）、
 *           ENVP / ENVV / ENVU（平原河流 / 山谷 / 城市环境）、ANIM（展示动画时间轴）、CMP（综合验证场景）。
 * 数据层约定与 Stage 23/24 一致：mm、右手系 +Z 向上、deck_level_mm=0、tolerance=0.5 mm、FNV-1a hash。
 * 默认构建器写出到统一 out（components/relations/openings/zones/assemblies），全部复用 Stage 25 通用/专用模块。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  if (isNode && !global.BRIDGEPARAMS25) require('../../../config/stage25_params.js');
  const B25 = (global.BRIDGEPARAMS25 = global.BRIDGEPARAMS25 || {});
  const U = isNode ? require('../../../../ArchitectureFoundation01/src/core/units.js') : global.ARCHKB.units;
  const Lib = isNode ? require('./component_library25.js') : B25.library;
  let mods;
  if (isNode) {
    mods = {
      deck: require('./bridge_deck.js'),
      assembly: require('./bridge_assembly.js'),
      construction: require('./bridge_construction.js'),
      environment: require('./bridge_environment.js'),
      showcase: require('./bridge_showcase.js'),
      comprehensive: require('./bridge_comprehensive.js'),
      seq: require('./generic/construction_sequence.js'),
      kin: require('./generic/kinematics.js'),
      asm: require('./generic/assembly_system.js')
    };
  } else {
    mods = {
      deck: B25.bridge.bridge_deck, assembly: B25.bridge.bridge_assembly, construction: B25.bridge.bridge_construction,
      environment: B25.bridge.bridge_environment, showcase: B25.bridge.bridge_showcase, comprehensive: B25.bridge.bridge_comprehensive,
      seq: B25.generic.construction_sequence, kin: B25.generic.kinematics, asm: B25.generic.assembly_system
    };
  }

  const SCENE_IDS = ['DECK', 'ASM', 'CONB', 'CONC', 'ENVP', 'ENVV', 'ENVU', 'ANIM', 'CMP'];

  const BUILDERS = {
    deck_system: {
      validate: (p) => mods.deck.validateDeck(p),
      build: (out, p) => { out.deck_system = mods.deck.buildDeckSystem(out, p, { prefix: out.sceneId }); }
    },
    assembly: {
      validate: (p) => mods.assembly.validate(p),
      build: (out, p) => mods.assembly.buildAssemblyModel(out, p)
    },
    construction_beam: {
      validate: (p) => mods.construction.validateBeam(p),
      build: (out, p) => mods.construction.buildBeamConstruction(out, p)
    },
    construction_cable_stayed: {
      validate: (p) => mods.construction.validateCableStayed(p),
      build: (out, p) => mods.construction.buildCableStayedConstruction(out, p)
    },
    environment_plain_river: { validate: (p) => mods.environment.validate(p), build: (out, p) => mods.environment.buildEnvironment(out, p) },
    environment_valley: { validate: (p) => mods.environment.validate(p), build: (out, p) => mods.environment.buildEnvironment(out, p) },
    environment_urban: { validate: (p) => mods.environment.validate(p), build: (out, p) => mods.environment.buildEnvironment(out, p) },
    showcase_animation: { validate: (p) => mods.showcase.validate(p), build: (out, p) => mods.showcase.buildShowcase(out, p) },
    comprehensive: { validate: (p) => mods.comprehensive.validate(p), build: (out, p) => mods.comprehensive.buildComprehensive(out, p) }
  };
  const ENV_PREFIX = { environment_plain_river: 'ENVP', environment_valley: 'ENVV', environment_urban: 'ENVU', showcase_animation: 'ANIM', comprehensive: 'CMP' };

  function resolveMerged(sceneId, opts) {
    opts = opts || {};
    const def = B25.scenes[sceneId];
    if (!def) throw new Error('未知 Stage 25 场景: ' + sceneId);
    const variant = opts.variant || 'standard';
    if (!B25.variants[variant]) throw new Error('未知 variant: ' + variant);
    const vdef = B25.variants[variant];
    const variantParams = Object.assign({}, vdef); delete variantParams.label;
    const overrides = opts.overrides || {};
    if (typeof overrides !== 'object' || Array.isArray(overrides)) throw new Error('overrides 必须为对象');
    for (const k of ['__proto__', 'constructor', 'prototype', '__prefix']) if (Object.prototype.hasOwnProperty.call(overrides, k)) throw new Error('非法 overrides 键: ' + k);
    const merged = Object.assign({}, B25.common, variantParams, def, overrides, { variant, variant_label: vdef.label || variant });
    return { def, variant, vdef, merged };
  }

  function getBuilder(sceneId, resolved) {
    const r = resolved || resolveMerged(sceneId);
    const fam = r.def.family;
    if (fam.startsWith('environment_') || fam === 'showcase_animation' || fam === 'comprehensive') {
      r.merged.env_type = fam === 'environment_valley' ? 'valley' : (fam === 'environment_urban' ? 'urban' : 'plain_river');
    }
    const prefix = r.def.short_name || ENV_PREFIX[fam] || sceneId;
    r.merged.__prefix = prefix;
    return { builder: BUILDERS[fam], prefix };
  }

  function validateParams(sceneId, opts) {
    opts = opts || {};
    let r;
    try { r = resolveMerged(sceneId, opts); } catch (e) { return { ok: false, errors: [e.message] }; }
    let b;
    try { b = getBuilder(sceneId, r); } catch (e) { return { ok: false, errors: [e.message] }; }
    if (!b.builder) return { ok: false, errors: ['缺少构建器: ' + r.def.family] };
    /* 统一参数边界（教学范围）与未知参数检查：任何场景的覆盖参数必须先满足 B25.bounds 与已知键集合 */
    const errs = [];
    const allowed = Object.assign({}, B25.common, r.vdef || {}, r.def || {});
    delete allowed.label;
    for (const k of Object.keys(opts.overrides || {})) if (!(k in allowed)) errs.push('unknown_param:' + k);
    const bounds = B25.bounds || {};
    const merged = r.merged;
    for (const [k, range] of Object.entries(bounds)) {
      if (!(k in merged) || !Array.isArray(range) || range.length !== 2) continue;
      const v = merged[k];
      if (typeof v === 'number') {
        if (!Number.isFinite(v)) errs.push('non_finite:' + k);
        else if (typeof range[0] === 'number' && (v < range[0] || v > range[1])) errs.push(`out_of_range:${k}=${v}[${range[0]},${range[1]}]`);
      } else if (Array.isArray(v) && typeof range[0] === 'number' && typeof range[1] === 'number') {
        for (const x of v) if (!(typeof x === 'number' && Number.isFinite(x) && x >= range[0] && x <= range[1])) { errs.push('out_of_range:' + k); break; }
      } else if (typeof range[0] === 'string' && typeof v === 'string' && !range.includes(v)) errs.push('not_in_enum:' + k);
    }
    for (const k of ['duration_s', 'fps', 'construction_duration_s', 'animation_duration_s']) {
      if (typeof merged[k] === 'number' && (!Number.isFinite(merged[k]) || merged[k] <= 0)) errs.push('non_positive:' + k);
    }
    if (errs.length) return { ok: false, errors: errs };
    return b.builder.validate(r.merged);
  }

  function makeMeta(sceneId, def, variant, vdef) {
    return {
      schema: B25.meta.schema, schema_version: B25.meta.schema_version || '1.0', stage: 25, course: def.course,
      sceneId, short_id: def.short_name, scene_name: def.name, bridge_type: def.family, structural_system: def.structural_system, subtype: def.subtype,
      variant, variant_label: vdef.label || variant, status: B25.meta.status,
      units: B25.meta.units, scene_units: B25.meta.scene_units, coordinate_system: B25.meta.coordinate_system,
      longitudinal_axis: 'X', transverse_axis: 'Y', vertical_axis: 'Z', deck_level_mm: 0, tolerance_mm: B25.meta.tolerance_mm,
      grading_ceiling: B25.meta.grading_ceiling, truthfulness_level: B25.meta.truthfulness_level,
      teaching_assumption: true, engineering_boundary: B25.meta.engineering_boundary, kinematics_scope: B25.meta.kinematics_scope,
      stage23_24_reuse: [
        'experiments/ArchitectureFoundation01/src/core/units.js',
        'experiments/BridgeFoundation01/src/core/classifier.js',
        'experiments/BridgeFoundation01/CONVENTIONS.md',
        'experiments/BridgeFoundation01/config/stage24_params.js (参数约定参考)'
      ],
      source_note: '参数均为教学假设，未引用规范条文或工程设计值；来源见 config/stage25_params.js sources。'
    };
  }

  function build(sceneId, opts) {
    const r = resolveMerged(sceneId, opts);
    const { def, variant, vdef, merged } = r;
    const b = getBuilder(sceneId, r);
    if (!b.builder) throw new Error('缺少 Stage 25 构建器: ' + def.family);
    const v = b.builder.validate(merged);
    if (!v.ok) throw new Error(`Stage 25 场景 ${sceneId} 参数无效: ${v.errors.join('; ')}`);
    const out = {
      sceneId: b.prefix, sceneKey: sceneId, variant,
      meta: makeMeta(sceneId, def, variant, vdef),
      params: merged,
      layout: { coordinate_system: 'right-handed-z-up', units: 'mm', scene_units: 'm', longitudinal_axis: 'X', transverse_axis: 'Y', vertical_axis: 'Z', deck_level_mm: 0 },
      components: [], relations: [], openings: [], zones: [], assemblies: []
    };
    b.builder.build(out, merged);
    /* 构件完整性：重复 ID / 非法 ID / 未知 type 属编程错误，直接抛错 */
    const seen = new Set();
    for (const c of out.components) {
      if (seen.has(c.id)) throw new Error(`重复构件 ID: ${c.id}`);
      if (!Lib.ID_RE.test(c.id)) throw new Error(`非法构件 ID: ${c.id}`);
      seen.add(c.id);
    }
    for (const rel of out.relations) {
      if (!seen.has(rel.from) || !seen.has(rel.to)) throw new Error(`关系引用不存在构件: ${rel.id} ${rel.from} -> ${rel.to}`);
    }
    const payload = {
      schema: out.meta.schema, sceneId: out.sceneId, variant: out.variant, meta: out.meta, params: out.params, layout: out.layout,
      components: out.components, relations: out.relations, openings: out.openings, zones: out.zones, assemblies: out.assemblies,
      deck_system: out.deck_system || null, assembly_system: out.assembly_system || null, assembly_demo: out.assembly_demo || null,
      construction: out.construction || null, construction_info: out.construction_info || null,
      animation: out.animation || null, animation_info: out.animation_info || null,
      environment: out.environment || null, comprehensive: out.comprehensive || null
    };
    out.hash = U.hashOf(payload);
    out.hash_full = U.hashOf(Object.assign({ hash_schema: 'bridge-stage25-full-v1' }, payload));
    return out;
  }

  function cloneModel(m) { return JSON.parse(JSON.stringify(m)); }
  function getComponent(model, id) { return model.components.find(c => c.id === id) || null; }
  function relationsFor(model, id, type) { return model.relations.filter(r => (r.from === id || r.to === id) && (!type || r.type === type)); }

  function query(model, filter) {
    filter = filter || {};
    let res = model.components.slice();
    const arr = (v) => [].concat(v);
    if (filter.id) res = res.filter(c => filter.id instanceof RegExp ? filter.id.test(c.id) : arr(filter.id).includes(c.id));
    if (filter.prefix) res = res.filter(c => c.id.startsWith(filter.prefix));
    if (filter.type) res = res.filter(c => arr(filter.type).includes(c.type));
    if (filter.group) res = res.filter(c => arr(filter.group).includes(c.group));
    if (filter.layer) res = res.filter(c => arr(filter.layer).includes(c.layer));
    if (filter.zone) res = res.filter(c => arr(filter.zone).includes(c.zone));
    if (filter.category) res = res.filter(c => c.category === filter.category);
    if (filter.has_relation_type) {
      const ids = new Set();
      for (const r of model.relations) if (r.type === filter.has_relation_type) { ids.add(r.from); ids.add(r.to); }
      res = res.filter(c => ids.has(c.id));
    }
    if (filter.connected_to) {
      const ids = new Set(model.relations.filter(r => r.from === filter.connected_to || r.to === filter.connected_to).map(r => r.from === filter.connected_to ? r.to : r.from));
      res = res.filter(c => ids.has(c.id));
    }
    return res;
  }

  function hierarchy(model) {
    const byLayer = {}, byGroup = {}, byType = {};
    for (const c of model.components) {
      byLayer[c.layer] = (byLayer[c.layer] || 0) + 1;
      byGroup[c.group] = (byGroup[c.group] || 0) + 1;
      byType[c.type] = (byType[c.type] || 0) + 1;
    }
    const layerOrder = Lib.LAYERS.filter(l => byLayer[l]).concat(Object.keys(byLayer).filter(l => !Lib.LAYERS.includes(l)).sort());
    return { layers: layerOrder, byLayer, byGroup, byType, explode_vectors_mm: Lib.LAYER_EXPLODE };
  }

  function applyVisibility(model, visibility) {
    visibility = visibility || {};
    const m = cloneModel(model);
    const layerVis = visibility.layers || {}, groupVis = visibility.groups || {};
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

  /* 装配/拆解状态：基于统一装配系统偏移量（BRDG-10） */
  function applyAssemblyState(model, state) {
    if (!model.assembly_system) throw new Error('该场景没有装配系统');
    const res = mods.asm.setAssemblyState(model.assembly_system, state || {});
    const m = cloneModel(model);
    m.components = model.components.map(c => {
      const off = res.offsets[c.id];
      if (!off || (!off[0] && !off[1] && !off[2])) return JSON.parse(JSON.stringify(c));
      return shiftComponent(c, off);
    });
    m.assembly_state = { state_label: res.state_label, assembled_count: res.assembled_count, total: res.total, offsets_applied: Object.values(res.offsets).filter(o => o[0] || o[1] || o[2]).length };
    return m;
  }

  /* 时间驱动评估：施工序列 + 动画时间轴（返回物体偏移与相机位姿，不改动模型本体） */
  function evaluateAt(model, t, opts) {
    opts = opts || {};
    const out = { t: Number(t) };
    const hasConstruction = !!model.construction, hasAnimation = !!model.animation;
    if (hasConstruction) out.construction = mods.seq.evaluateSequence(model.construction, t);
    if (hasAnimation) out.animation = mods.kin.evaluateTimeline(model.animation, t, { cameraMotion: opts.cameraMotion !== false });
    if (!hasConstruction && !hasAnimation) throw new Error('该场景不含施工序列或动画时间轴: ' + model.sceneId);
    return out;
  }

  function layersWithVectors(model) {
    const h = hierarchy(model);
    return h.layers.map(layer => ({ layer, count: h.byLayer[layer], explode_offset_mm: (h.explode_vectors_mm[layer] || [0, 0, 0]).slice() }));
  }

  function summary(model) {
    return {
      sceneId: model.sceneId, sceneKey: model.sceneKey || model.sceneId, variant: model.variant, course: model.meta.course, hash: model.hash, hash_full: model.hash_full,
      components: model.components.length, relations: model.relations.length, assemblies: (model.assemblies || []).length, zones: model.zones.length,
      layers: hierarchy(model).layers, has_assembly: !!model.assembly_system, has_construction: !!model.construction, has_animation: !!model.animation,
      has_environment: !!model.environment, truthfulness_level: model.meta.truthfulness_level, grading_ceiling: model.meta.grading_ceiling
    };
  }

  const api = {
    SCENE_IDS, BUILDERS, build, validateParams, resolveMerged, getComponent, relationsFor, query, hierarchy,
    applyVisibility, applyExplode, explodedModel: applyExplode, shiftComponent, applyAssemblyState, evaluateAt, layersWithVectors, summary, cloneModel
  };
  if (global.BRIDGEPARAMS25) global.BRIDGEPARAMS25.model = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);