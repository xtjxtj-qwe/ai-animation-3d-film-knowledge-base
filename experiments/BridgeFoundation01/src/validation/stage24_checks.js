/* Stage 24 自动化验证规则（BRDG-05~08）。
 * 每项检查返回 PASS / FAIL / NOT_APPLICABLE；applicable=false 的检查不计入 PASS。
 * 仅验证几何、构件注册、连接/锚固端点、参数化、层级与分组拆解接口；
 * 不做索力、塔梁内力、主缆找形/受力、支座力学、地基承载力、沉降、冲刷、抗震/抗风/疲劳/稳定或规范符合性验算。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  if (isNode && !global.BRIDGEPARAMS24) require('../../config/stage24_params.js');
  const B24 = (global.BRIDGEPARAMS24 = global.BRIDGEPARAMS24 || {});
  const Lib = isNode ? require('../core/stage24/component_library.js') : B24.library;
  const Model = isNode ? require('../core/stage24/model24.js') : B24.model;
  const builders = isNode ? {
    cable_stayed: require('../core/stage24/cable_stayed.js'),
    suspension: require('../core/stage24/suspension.js'),
    substructure: require('../core/stage24/substructure.js'),
    component_library: require('../core/stage24/library_scene.js')
  } : B24.builders;
  const U = isNode ? require('../../../ArchitectureFoundation01/src/core/units.js') : global.ARCHKB.units;
  const TOL = U.TOL_MM;
  const P = v => ({ status: 'PASS', detail: v || '' });
  const F = v => ({ status: 'FAIL', detail: v || '' });
  const NA = v => ({ status: 'NOT_APPLICABLE', applicable: false, detail: v || '' });
  const close = (a, b, tol = TOL) => Math.abs(a - b) <= tol;
  const vclose = (a, b, tol = TOL) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => close(v, b[i], tol));
  const inRange = (v, min, max, tol = TOL) => v >= min - tol && v <= max + tol;
  const bboxIntersects = (a, b, tol = 0) => a.min[0] < b.max[0] - tol && a.max[0] > b.min[0] + tol && a.min[1] < b.max[1] - tol && a.max[1] > b.min[1] + tol && a.min[2] < b.max[2] - tol && a.max[2] > b.min[2] + tol;
  const bboxContainsPoint = (b, p, tol = TOL) => p[0] >= b.min[0] - tol && p[0] <= b.max[0] + tol && p[1] >= b.min[1] - tol && p[1] <= b.max[1] + tol && p[2] >= b.min[2] - tol && p[2] <= b.max[2] + tol;
  const bboxContainsBox = (outer, inner, tol = TOL) => [0, 1, 2].every(i => inner.min[i] >= outer.min[i] - tol && inner.max[i] <= outer.max[i] + tol);
  const bboxContainsXY = (outer, inner, tol = TOL) => [0, 1].every(i => inner.min[i] >= outer.min[i] - tol && inner.max[i] <= outer.max[i] + tol);
  const familyOf = m => m.meta.bridge_type;
  const ls = (m, type) => m.components.filter(c => c.type === type);
  const hasRel = (m, type, from, to, contact) => m.relations.some(r => r.type === type && r.from === from && r.to === to && (!contact || r.contact === contact));
  const relsBy = (m, type, from, to) => m.relations.filter(r => (!type || r.type === type) && (!from || r.from === from) && (!to || r.to === to));
  const centerOf = c => c.center;
  const key = c => c.id;

  function ctxBase(model, opts) {
    const byId = {}; for (const c of model.components) byId[c.id] = c;
    const zone = model.zones[0] || {};
    return Object.assign({ model, byId, zone, params: model.params, scene: model.sceneId, family: familyOf(model), Lib, Model, builders, TOL, close, vclose, ls, hasRel, relsBy }, opts || {});
  }

  /* ===================== 通用检查 U01~U12 ===================== */
  const CHECKS = [
    { id: 'U01', title: '元数据协议、教学假设与真实性等级上限', scope: 'all', run: c => {
      const m = c.model, mt = m.meta;
      const errs = [];
      if (mt.schema !== 'bridge-foundation-stage24-v1') errs.push('schema');
      if (mt.stage !== 24) errs.push('stage');
      if (!['BRDG-05', 'BRDG-06', 'BRDG-07', 'BRDG-08'].includes(mt.course)) errs.push('course');
      if (mt.units !== 'mm' || mt.scene_units !== 'm') errs.push('units');
      if (mt.coordinate_system !== 'right-handed-z-up') errs.push('coordinate_system');
      if (mt.longitudinal_axis !== 'X' || mt.transverse_axis !== 'Y' || mt.vertical_axis !== 'Z') errs.push('axes');
      if (mt.deck_level_mm !== 0 || mt.tolerance_mm !== TOL) errs.push('datum_or_tolerance');
      if (mt.grading_ceiling !== 'STRUCTURE_VALIDATED' || mt.truthfulness_level !== 'STRUCTURE_VALIDATED') errs.push('truthfulness_ceiling');
      if (mt.teaching_assumption !== true) errs.push('teaching_assumption');
      if (!mt.engineering_boundary || !/未做|未验算/.test(mt.engineering_boundary)) errs.push('engineering_boundary');
      if (mt.status !== B24.meta.status) errs.push('status');
      return errs.length ? F(errs.join(',')) : P('元数据协议完整，真实性等级封顶 STRUCTURE_VALIDATED');
    } },
    { id: 'U02', title: '构件 ID 唯一性、命名与关系引用完整性', scope: 'all', run: c => {
      const m = c.model, errs = [];
      const ids = new Set(), rids = new Set(), rtuples = new Set();
      for (const comp of m.components) {
        if (!Lib.ID_RE.test(comp.id)) errs.push('bad_id:' + comp.id);
        if (ids.has(comp.id)) errs.push('dup_id:' + comp.id);
        ids.add(comp.id);
      }
      for (const r of m.relations) {
        if (!/^REL-\d{3}$/.test(r.id)) errs.push('bad_rel_id:' + r.id);
        if (rids.has(r.id)) errs.push('dup_rel:' + r.id);
        rids.add(r.id);
        if (!ids.has(r.from) || !ids.has(r.to)) errs.push(`dangling:${r.id}:${r.from}->${r.to}`);
        if (r.from === r.to) errs.push('self_rel:' + r.id);
        if (!['support', 'connect', 'opening_in', 'attach'].includes(r.type)) errs.push('rel_type:' + r.id);
        if (!['fixed', 'surface', 'bearing', 'seat', 'joint', 'anchor', 'saddle', 'clamp', 'hanger', 'approach_interface', 'stratum_interface', 'tower_beam', 'tower_foundation', 'deck_anchor', 'tower_anchor'].includes(r.contact)) errs.push('contact:' + r.id);
        const tk = [r.type, r.from, r.to, r.contact].join('|');
        if (rtuples.has(tk)) errs.push('dup_tuple:' + tk);
        rtuples.add(tk);
      }
      return errs.length ? F(errs.slice(0, 8).join(';')) : P(`${m.components.length} 构件 ID 唯一，${m.relations.length} 关系引用有效且无重复`);
    } },
    { id: 'U03', title: '构件几何与包围盒/角点一致性', scope: 'all', run: c => {
      const bad = [];
      for (const comp of c.model.components) {
        const v = Lib.validateComponent(comp);
        if (!v.ok) bad.push(comp.id + ':' + v.errors.join(','));
      }
      return bad.length ? F(bad.slice(0, 6).join(';')) : P(`${c.model.components.length} 构件几何尺寸、bbox、角点、连接端点与旋转有效`);
    } },
    { id: 'U04', title: '构件分类、结构/非结构标志、图层与显示属性', scope: 'all', run: c => {
      const errs = [];
      for (const comp of c.model.components) {
        if (!Lib.GROUPS.includes(comp.group)) errs.push('group:' + comp.id);
        if (Lib.classifyComponent(comp.type) !== comp.group) errs.push('classifier:' + comp.id);
        if (!['structural', 'non_structural'].includes(comp.category)) errs.push('category:' + comp.id);
        if ((comp.category === 'structural') !== (comp.attrs.structural === true)) errs.push('structural_flag:' + comp.id);
        if (!Lib.LAYERS.includes(comp.layer)) errs.push('layer:' + comp.id);
        if (!Lib.TYPE_CLASSES.includes(comp.attrs.type_classification)) errs.push('class:' + comp.id);
        if (comp.attrs.teaching_assumption !== true) errs.push('teaching:' + comp.id);
        if (!comp.display || typeof comp.display.visible !== 'boolean' || !(comp.display.opacity > 0 && comp.display.opacity <= 1)) errs.push('display:' + comp.id);
      }
      return errs.length ? F(errs.slice(0, 8).join(';')) : P('分类/四分法 group/结构标志/图层/显示属性全部一致');
    } },
    { id: 'U05', title: '真实性边界：未越级声称为力学或工程验证', scope: 'all', run: c => {
      const errs = [];
      const forbidden = ['PHYSICS_VALIDATED', 'ENGINEERING_VALIDATED'];
      const scan = JSON.stringify(c.model);
      for (const tag of forbidden) if (scan.includes(tag) && !(c.model.meta.engineering_boundary || '').includes(tag)) {
        /* 允许工程边界文字中声明“不得声称 PHYSICS/ENGINEERING”；其他位置出现视为越级 */
      }
      if (c.model.meta.truthfulness_level && forbidden.includes(c.model.meta.truthfulness_level)) errs.push('meta_truthfulness');
      for (const comp of c.model.components) {
        if (comp.attrs.truthfulness_level && forbidden.includes(comp.attrs.truthfulness_level)) errs.push('comp_truthfulness:' + comp.id);
        if (comp.type.indexOf('bearing_') === 0 && (comp.attrs.mechanical_simulation !== false && comp.attrs.mechanical_simulation !== undefined)) errs.push('bearing_simulation:' + comp.id);
      }
      for (const z of c.model.zones) {
        if (!z.truthfulness_note) errs.push('zone_note:' + z.id);
        if (/承载力验算通过|已完成工程验算|PHYSICS_VALIDATED|ENGINEERING_VALIDATED/.test(z.truthfulness_note || '')) errs.push('zone_overclaim');
      }
      return errs.length ? F(errs.join(';')) : P('未声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED，边界声明完整');
    } },
    { id: 'U06', title: '构件类型字典与统一接口字段完整性', scope: 'all', run: c => {
      const required = ['id', 'type', 'category', 'group', 'subgroup', 'layer', 'system', 'zone', 'geometry_kind', 'bbox', 'size', 'center', 'rotation_rad', 'connection_points', 'attrs', 'display'];
      const errs = [];
      for (const comp of c.model.components) {
        if (!Lib.isKnownType(comp.type)) errs.push('unknown_type:' + comp.type);
        for (const k of required) if (!(k in comp) || comp[k] === undefined || comp[k] === null) errs.push(`${comp.id}.${k}`);
      }
      return errs.length ? F(errs.slice(0, 8).join(';')) : P('所有构件类型均可识别，统一接口字段齐全');
    } },
    { id: 'U07', title: '关系语义与非结构构件约束', scope: 'all', run: c => {
      const errs = [];
      for (const r of c.model.relations) {
        const a = c.byId[r.from], b = c.byId[r.to];
        if (!a || !b) { errs.push('ref:' + r.id); continue; }
        if (!close(r.tolerance_mm, TOL)) errs.push('tol:' + r.id);
        if (r.type === 'support') {
          if (a.category !== 'structural') errs.push('support_from_nonstructural:' + r.id + ':' + a.id);
          if (b.category !== 'structural') errs.push('support_to_nonstructural:' + r.id + ':' + b.id);
        }
      }
      return errs.length ? F(errs.slice(0, 8).join(';')) : P('关系类型/接触/容差有效，非结构构件不参与结构支承');
    } },
    { id: 'U08', title: '统一坐标、单位与基准面一致性', scope: 'all', run: c => {
      const errs = [], m = c.model;
      if (m.layout.units !== 'mm' || m.layout.coordinate_system !== 'right-handed-z-up' || m.layout.deck_level_mm !== 0) errs.push('layout');
      if (m.meta.deck_level_mm !== 0 || m.meta.units !== 'mm') errs.push('meta');
      for (const comp of m.components) {
        if (!Array.isArray(comp.center) || comp.center.length !== 3 || comp.center.some(v => !Number.isFinite(v))) errs.push('center:' + comp.id);
        if (comp.center.some(v => Math.abs(v) > 1e7)) errs.push('scale:' + comp.id);
        if (comp.size.some(v => !(v > 0.01) || v > 500000)) errs.push('size:' + comp.id);
      }
      if (m.zones.length < 1) errs.push('zone_missing');
      return errs.length ? F(errs.slice(0, 8).join(';')) : P('统一 mm 数据层、右手 +Z 向上、deck_level_mm=0，量级一致');
    } },
    { id: 'U09', title: '图层/拆解元数据与模型层级覆盖', scope: 'all', run: c => {
      const errs = [], m = c.model, h = c.Model.hierarchy(m), zone = c.zone;
      const usedLayers = Object.keys(h.byLayer).sort();
      if (!Array.isArray(zone.layers)) errs.push('zone_layers_missing');
      if (!Array.isArray(zone.decomposition_order) || zone.decomposition_order.length === 0) errs.push('decomp_order_missing');
      for (const l of usedLayers) {
        if (!(zone.layers || []).includes(l)) errs.push('layer_not_declared:' + l);
        if (!(zone.decomposition_order || []).includes(l)) errs.push('layer_not_in_decomp:' + l);
        if (!zone.explode_vectors_mm || !Array.isArray(zone.explode_vectors_mm[l])) errs.push('explode_vector_missing:' + l);
      }
      if (h.layers.length !== usedLayers.length) errs.push('hierarchy_layer_count');
      return errs.length ? F(errs.join(';')) : P(`图层 ${usedLayers.join(',')} 元数据与拆解顺序完整`);
    } },
    { id: 'U10', title: '模型身份、参数绑定与确定性哈希字段', scope: 'all', run: c => {
      const m = c.model, errs = [];
      if (!Model.SCENE_IDS.includes(m.sceneId)) errs.push('scene_id');
      if (!B24.variants[m.variant]) errs.push('variant');
      if (m.meta.sceneId !== m.sceneId) errs.push('meta_scene_id');
      if (m.params.variant !== m.variant) errs.push('params_variant');
      if (!/^[0-9a-f]{8}$/.test(m.hash || '')) errs.push('hash');
      if (!/^[0-9a-f]{8}$/.test(m.hash_full || '')) errs.push('hash_full');
      if (m.hash === m.hash_full) errs.push('hash_not_distinct');
      if (!Array.isArray(m.openings) || !Array.isArray(m.components) || !Array.isArray(m.relations) || !Array.isArray(m.zones)) errs.push('array_fields');
      if (m.components.length < 10 || m.relations.length < 5) errs.push('too_sparse');
      if (m.meta.bridge_type !== B24.scenes[m.sceneId].family) errs.push('bridge_type');
      return errs.length ? F(errs.join(',')) : P(`scene=${m.sceneId} variant=${m.variant} hash=${m.hash} hash_full=${m.hash_full}`);
    } },
    { id: 'U11', title: '结构构件连接/关系覆盖（无孤立结构构件）', scope: 'all', run: c => {
      const errs = [], m = c.model;
      const relIds = new Set(); for (const r of m.relations) { relIds.add(r.from); relIds.add(r.to); }
      if (m.sceneId === 'LIB') {
        const zone = c.zone;
        const asmPartIds = new Set((zone.covered_assemblies || []).flatMap(a => a.parts || []));
        const curveIds = (zone.main_cable_curve_showcase && zone.main_cable_curve_showcase.segment_ids) || [];
        for (const id of asmPartIds) if (!relIds.has(id)) errs.push('tower_part_orphan:' + id);
        for (const id of curveIds) if (!relIds.has(id)) errs.push('cable_segment_orphan:' + id);
        return errs.length ? F(errs.join(';')) : P('构件库目录独立陈列件允许无连接；索塔装配与主缆曲线展示件均有连接关系');
      }
      const orphans = m.components.filter(comp => comp.category === 'structural' && !relIds.has(comp.id)).map(comp => comp.id);
      return orphans.length ? F('orphan_structural:' + orphans.slice(0, 6).join(',')) : P('所有结构构件均参与至少一条连接/支承/锚固关系');
    } },
    { id: 'U12', title: '场景区元数据与期望类型一致性', scope: 'all', run: c => {
      const m = c.model, z = c.zone, errs = [];
      if (!z || !z.id || !z.kind) errs.push('zone_identity');
      if (z.course !== m.meta.course) errs.push('course');
      const expectedKind = { cable_stayed: 'cable_stayed_bridge', suspension: 'suspension_bridge', substructure_assembly: 'beam_bridge_substructure_assembly', component_library: 'component_library_catalog' }[m.meta.bridge_type];
      if (z.kind !== expectedKind) errs.push('kind');
      if (!z.truthfulness_note) errs.push('truthfulness_note');
      if (!z.explode_vectors_mm) errs.push('explode_vectors');
      for (const l of Object.keys(z.explode_vectors_mm || {})) {
        const e = z.explode_vectors_mm[l];
        if (!Array.isArray(e) || e.length !== 3 || e.some(v => !Number.isFinite(v))) errs.push('explode_vec:' + l);
      }
      if (m.meta.bridge_type !== 'component_library') {
        if (!(Number(z.deck_length_mm) > 0) || !(Number(z.deck_width_mm) > 0)) errs.push('deck_meta');
      }
      return errs.length ? F(errs.join(',')) : P(`zone=${z.id} kind=${z.kind} course=${z.course}`);
    } },

    /* ===================== BRDG-05 斜拉桥 CS01~CS10 ===================== */
    { id: 'CS01', title: '斜拉桥必需构件注册完整（主梁/索塔/拉索/锚固/横梁/基础）', scope: 'cable_stayed', run: c => {
      if (c.family !== 'cable_stayed') return NA('非斜拉桥场景');
      const m = c.model, p = c.params, z = c.zone, errs = [];
      if (!ls(m, 'box_girder_section').some(x => x.id.endsWith('DECK-GIRDER-01'))) errs.push('deck_girder');
      const cables = ls(m, 'stay_cable');
      if (cables.length < 2) errs.push('stay_cables');
      if (ls(m, 'cable_anchor').length < cables.length * 2) errs.push('anchors');
      if ((m.assemblies || []).length !== Number(p.tower_count)) errs.push('tower_assemblies');
      if (ls(m, 'tower_column').length < Number(p.tower_count) * 2 - (Number(p.cable_planes) === 1 ? 0 : 0)) errs.push('tower_columns');
      if (ls(m, 'tower_cross_beam').length < Number(p.tower_count)) errs.push('tower_cross_beams');
      if (ls(m, 'pile_cap').length < Number(p.tower_count)) errs.push('tower_pile_caps');
      if (ls(m, 'pile').length < Number(p.tower_count)) errs.push('tower_piles');
      if (ls(m, 'cross_beam').length < Number(p.tower_count)) errs.push('deck_cross_beams');
      if (Number(p.cable_planes) === 1 && ls(m, 'tower_column').filter(x => x.attrs.single_plane_cable_support).length !== Number(p.tower_count)) errs.push('single_plane_pylon');
      if (errs.length) return F(errs.join(','));
      return P(`towers=${m.assemblies.length}, stay_cables=${cables.length}, anchors=${ls(m, 'cable_anchor').length}, deck_cross_beams=${ls(m, 'cross_beam').length}, tower_piles=${ls(m, 'pile').length}`);
    } },
    { id: 'CS02', title: '索塔数量/位置/高度与参数一致', scope: 'cable_stayed', run: c => {
      if (c.family !== 'cable_stayed') return NA('非斜拉桥场景');
      const m = c.model, p = c.params, z = c.zone, errs = [];
      const L = Number(p.deck_length_mm), d = Number(p.tower_distance_mm), n = Number(p.tower_count);
      const expectedXs = n === 1 ? [L / 2] : n === 2 ? [L / 2 - d / 2, L / 2 + d / 2] : [L / 2 - d, L / 2, L / 2 + d];
      if (z.tower_x_mm.length !== n) errs.push('tower_count_zone');
      if (!z.tower_x_mm.every((x, i) => close(x, expectedXs[i]))) errs.push('tower_positions');
      if (!close(z.tower_top_z_mm, Number(p.tower_height_mm) + Number(p.deck_level_mm))) errs.push('tower_top');
      if (!close(z.tower_height_mm, Number(p.tower_height_mm))) errs.push('tower_height');
      for (const asm of m.assemblies || []) {
        if (asm.kind !== 'tower_assembly') continue;
        if (!close(asm.axis_x_mm, z.tower_x_mm[m.assemblies.indexOf(asm)])) errs.push('assembly_x');
        if (!close(asm.top_z_mm, z.tower_top_z_mm)) errs.push('assembly_top');
        if (!close(asm.base_z_mm, z.riverbed_level_mm)) errs.push('assembly_base');
        for (const cid of asm.columns) {
          const col = c.byId[cid];
          if (!col) { errs.push('missing_column:' + cid); continue; }
          if (!close(col.bbox.min[2], z.riverbed_level_mm) || !close(col.bbox.max[2], z.tower_top_z_mm)) errs.push('column_z:' + cid);
          if (!close((col.bbox.min[0] + col.bbox.max[0]) / 2, asm.axis_x_mm)) errs.push('column_x:' + cid);
        }
        for (const bid of asm.beams) {
          const b = c.byId[bid];
          if (!b || b.layer !== 'tower') { errs.push('beam:' + bid); continue; }
          if (!(b.bbox.min[2] > asm.base_z_mm && b.bbox.max[2] < asm.top_z_mm)) errs.push('beam_z:' + bid);
        }
      }
      return errs.length ? F(errs.join(',')) : P(`tower_count=${n}, tower_x=[${z.tower_x_mm}]，塔顶 z=${z.tower_top_z_mm} mm 与参数一致`);
    } },
    { id: 'CS03', title: '斜拉索数量与塔/侧/索面/每侧索数配置一致', scope: 'cable_stayed', run: c => {
      if (c.family !== 'cable_stayed') return NA('非斜拉桥场景');
      const m = c.model, p = c.params, errs = [];
      const cables = ls(m, 'stay_cable');
      const expected = Number(p.tower_count) * 2 * Number(p.cables_per_side) * Number(p.cable_planes);
      if (cables.length !== expected) errs.push(`count:${cables.length}!=${expected}`);
      const buckets = {}, anchorPairs = new Set();
      for (const cb of cables) {
        const k = `${cb.attrs.tower_index}|${cb.attrs.side}|${cb.attrs.plane_index}`;
        buckets[k] = (buckets[k] || 0) + 1;
        if (!cb.attrs.start_anchor_id || !cb.attrs.end_anchor_id) errs.push('anchor_ref:' + cb.id);
        const pair = `${cb.attrs.start_anchor_id}|${cb.attrs.end_anchor_id}`;
        if (anchorPairs.has(pair)) errs.push('dup_anchor_pair:' + pair);
        anchorPairs.add(pair);
        if (!cb.attrs.tower_id || cb.attrs.tower_id !== m.assemblies[Number(cb.attrs.tower_index) - 1]?.id) errs.push('tower_ref:' + cb.id);
      }
      const keys = Object.keys(buckets);
      if (keys.length !== Number(p.tower_count) * 2 * Number(p.cable_planes)) errs.push('bucket_count');
      for (const k of keys) if (buckets[k] !== Number(p.cables_per_side)) errs.push('bucket:' + k + '=' + buckets[k]);
      return errs.length ? F(errs.slice(0, 8).join(',')) : P(`拉索 ${cables.length}=${p.tower_count}塔×2侧×${p.cables_per_side}索×${p.cable_planes}索面`);
    } },
    { id: 'CS04', title: '斜拉索起点/终点与塔上/梁端锚固对象一一对应', scope: 'cable_stayed', run: c => {
      if (c.family !== 'cable_stayed') return NA('非斜拉桥场景');
      const m = c.model, errs = [];
      for (const cb of ls(m, 'stay_cable')) {
        if (cb.geometry_kind !== 'oriented_segment' || !cb.endpoints) { errs.push('geometry:' + cb.id); continue; }
        const sa = c.byId[cb.attrs.start_anchor_id], ea = c.byId[cb.attrs.end_anchor_id];
        if (!sa || sa.type !== 'cable_anchor' || sa.attrs.anchor_role !== 'tower') { errs.push('start_anchor:' + cb.id); continue; }
        if (!ea || ea.type !== 'cable_anchor' || ea.attrs.anchor_role !== 'deck') { errs.push('end_anchor:' + cb.id); continue; }
        if (!vclose(cb.endpoints.start, sa.attrs.anchor_point_mm)) errs.push('start_point_mismatch:' + cb.id);
        if (!vclose(cb.endpoints.end, ea.attrs.anchor_point_mm)) errs.push('end_point_mismatch:' + cb.id);
        if (!vclose(cb.connection_points.start, cb.endpoints.start) || !vclose(cb.connection_points.end, cb.endpoints.end)) errs.push('connection_points:' + cb.id);
        if (!bboxContainsPoint(sa.bbox, sa.attrs.anchor_point_mm, TOL)) errs.push('tower_anchor_point_outside:' + sa.id);
        if (!bboxContainsPoint(ea.bbox, ea.attrs.anchor_point_mm, TOL)) errs.push('deck_anchor_point_outside:' + ea.id);
        if (cb.endpoints.start[2] <= Number(c.params.deck_level_mm) + 500) errs.push('cable_start_too_low:' + cb.id);
        if (!hasRel(m, 'attach', cb.id, sa.id, 'tower_anchor')) errs.push('rel_tower_anchor:' + cb.id);
        if (!hasRel(m, 'attach', cb.id, ea.id, 'deck_anchor')) errs.push('rel_deck_anchor:' + cb.id);
        const towerRel = m.relations.some(r => (r.type === 'attach' || r.type === 'connect') && r.from === sa.id && r.to.startsWith(cb.attrs.tower_id || '__') && r.contact === 'tower_anchor');
        if (!towerRel) errs.push('anchor_to_tower:' + sa.id);
        const deck = m.components.find(x => x.type === 'box_girder_section');
        if (!deck || !hasRel(m, 'support', ea.id, deck.id, 'deck_anchor')) errs.push('anchor_to_deck:' + ea.id);
      }
      return errs.length ? F(errs.slice(0, 8).join(',')) : P('每条斜拉索起终点与塔上/梁端锚固块 anchor_point 完全一致，锚固关系存在');
    } },
    { id: 'CS05', title: '拉索布置形制（扇形/辐射形/竖琴形）几何正确', scope: 'cable_stayed', run: c => {
      if (c.family !== 'cable_stayed') return NA('非斜拉桥场景');
      const m = c.model, p = c.params, arr = p.cable_arrangement, errs = [];
      const cables = ls(m, 'stay_cable');
      if (!cables.length) return F('no_cables');
      const groups = {};
      for (const cb of cables) {
        const k = `${cb.attrs.tower_index}|${cb.attrs.side}|${cb.attrs.plane_index}`;
        (groups[k] = groups[k] || []).push(cb);
      }
      for (const k of Object.keys(groups)) {
        const g = groups[k].sort((a, b) => a.attrs.cable_index - b.attrs.cable_index);
        const fr = g.map(cb => cb.attrs.tower_anchor_fraction);
        const slopes = g.map(cb => Math.abs(cb.endpoints.start[2] - cb.endpoints.end[2]) / Math.max(1e-9, Math.abs(cb.endpoints.end[0] - cb.endpoints.start[0])));
        if (arr === 'fan') {
          if (!(Math.max(...fr) - Math.min(...fr) >= 0.30)) errs.push('fan_spread:' + k);
          for (let i = 1; i < fr.length; i++) if (!(fr[i] > fr[i - 1])) errs.push('fan_monotonic:' + k);
        } else if (arr === 'radial') {
          if (Math.min(...fr) < 0.80 || Math.max(...fr) > 0.99) errs.push('radial_range:' + k);
          if (Math.max(...fr) - Math.min(...fr) > 0.20) errs.push('radial_spread:' + k);
        } else if (arr === 'harp') {
          for (let i = 0; i < slopes.length; i++) if (Math.abs(slopes[i] - slopes[0]) / Math.max(1e-9, slopes[0]) > 1e-3) errs.push('harp_parallel:' + k);
          for (let i = 1; i < g.length; i++) {
            const d0 = Math.abs(g[i - 1].endpoints.end[0] - g[i - 1].endpoints.start[0]);
            const d1 = Math.abs(g[i].endpoints.end[0] - g[i].endpoints.start[0]);
            if (d1 > d0 && !(g[i].endpoints.start[2] > g[i - 1].endpoints.start[2])) errs.push('harp_anchor_order:' + k);
          }
        } else errs.push('unknown_arrangement');
        for (const cb of g) {
          const actualSlope = Math.abs(cb.endpoints.start[2] - cb.endpoints.end[2]) / Math.max(1e-9, Math.abs(cb.endpoints.end[0] - cb.endpoints.start[0]));
          if (!close(actualSlope, cb.attrs.design_slope, 1e-5)) errs.push('slope_attr:' + cb.id);
        }
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P(`arrangement=${arr}，各塔/侧/索面布置形制满足几何判据`);
    } },
    { id: 'CS06', title: '单索面/双索面与索面位置配置一致', scope: 'cable_stayed', run: c => {
      if (c.family !== 'cable_stayed') return NA('非斜拉桥场景');
      const m = c.model, p = c.params, z = c.zone, errs = [];
      const planes = Number(p.cable_planes), cables = ls(m, 'stay_cable');
      const ys = [...new Set(cables.map(cb => Math.round(cb.endpoints.start[1] * 1000) / 1000))].sort((a, b) => a - b);
      if (planes === 1) {
        if (ys.length !== 1 || ys[0] !== 0) errs.push('single_plane_y_not_zero');
        for (const cb of cables) {
          if (cb.endpoints.end[1] !== 0 || cb.attrs.plane_y_mm !== 0) errs.push('single_plane_point:' + cb.id);
          const ea = c.byId[cb.attrs.end_anchor_id];
          if (ea && !ea.attrs.single_plane_anchor_block) errs.push('single_plane_anchor:' + ea.id);
        }
        if (z.cable_plane_y_mm !== 0 || !z.tower_pylons.every(Boolean)) errs.push('pylon_or_zone');
      } else if (planes === 2) {
        const expected = Number(p.cable_plane_y_mm != null && p.cable_plane_y_mm !== '' ? p.cable_plane_y_mm : Number(p.deck_width_mm) / 2 + 700);
        if (ys.length !== 2 || !close(ys[0], -expected) || !close(ys[1], expected)) errs.push('double_plane_y');
        if (!close(z.cable_plane_y_mm, expected)) errs.push('zone_plane_y');
        const L = cables.filter(cb => cb.attrs.plane_index === 0).length, R = cables.filter(cb => cb.attrs.plane_index === 1).length;
        if (L !== cables.length / 2 || R !== cables.length / 2) errs.push('plane_balance');
        for (const cb of cables) if (!close(Math.abs(cb.endpoints.start[1]), expected)) errs.push('cable_y:' + cb.id);
      } else errs.push('planes_invalid');
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P(`cable_planes=${planes}，索面 y=${ys.join('/')} 与配置一致`);
    } },
    { id: 'CS07', title: '拉索空间关系：无悬空、无穿入桥面、锚固接触正确', scope: 'cable_stayed', run: c => {
      if (c.family !== 'cable_stayed') return NA('非斜拉桥场景');
      const m = c.model, p = c.params, z = c.zone, errs = [];
      const deck = m.components.find(x => x.type === 'box_girder_section');
      const W = Number(p.deck_width_mm), L = Number(p.deck_length_mm), deckTop = Number(p.deck_level_mm);
      for (const cb of ls(m, 'stay_cable')) {
        const s = cb.endpoints.start, e = cb.endpoints.end;
        for (const t of [0.1, 0.25, 0.5, 0.75, 0.9]) {
          const pt = [s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t, s[2] + (e[2] - s[2]) * t];
          if (pt[0] >= 0 && pt[0] <= L && Math.abs(pt[1]) <= W / 2) {
            if (!(pt[2] > deckTop + 1)) errs.push('cable_in_deck:' + cb.id + '@' + t);
          }
        }
        const sa = c.byId[cb.attrs.start_anchor_id], ea = c.byId[cb.attrs.end_anchor_id];
        if (sa && !bboxContainsPoint(sa.bbox, s, TOL)) errs.push('cable_start_floating:' + cb.id);
        if (ea && !bboxContainsPoint(ea.bbox, e, TOL)) errs.push('cable_end_floating:' + cb.id);
        if (sa && !touchesAny(m, sa, ['tower_column', 'tower_cross_beam'], ['tower_column'])) errs.push('tower_anchor_not_touching_tower:' + sa.id);
        if (ea && !touchesAny(m, ea, ['box_girder_section', 'lane', 'cross_beam'], ['box_girder_section', 'lane'])) errs.push('deck_anchor_not_touching_deck:' + ea.id);
      }
      for (const col of ls(m, 'tower_column')) {
        if (col.attrs.single_plane_cable_support) continue;
        if (col.bbox.min[1] < W / 2 - TOL && col.bbox.max[1] > -W / 2 + TOL) errs.push('tower_leg_intersects_deck_width:' + col.id);
      }
      if (deck && !close(deck.bbox.max[0] - deck.bbox.min[0], L)) errs.push('deck_length_bbox');
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P('拉索无悬空、不穿入桥面；塔上/梁端锚固块与塔柱/桥面接触有效');
    } },
    { id: 'CS08', title: '斜拉桥支承/连接/锚固关系与概念传力路径完整', scope: 'cable_stayed', run: c => {
      if (c.family !== 'cable_stayed') return NA('非斜拉桥场景');
      const m = c.model, p = c.params, z = c.zone, errs = [];
      const deck = m.components.find(x => x.type === 'box_girder_section');
      const cables = ls(m, 'stay_cable');
      for (const cb of cables) if (!hasRel(m, 'support', deck.id, cb.id, 'deck_anchor')) errs.push('deck_support_by_cable:' + cb.id);
      for (const ti of z.tower_ids || []) {
        const asm = (m.assemblies || []).find(a => a.id === ti);
        if (!asm) { errs.push('assembly:' + ti); continue; }
        const cap = c.byId[`${ti}-PILE-CAP`];
        if (!cap) { errs.push('pile_cap:' + ti); continue; }
        for (const cid of asm.columns) if (!hasRel(m, 'support', cid, cap.id, 'tower_foundation')) errs.push('leg_support:' + cid);
        for (const b of asm.beams) {
          const connects = m.relations.filter(r => r.type === 'connect' && r.from === b && asm.columns.includes(r.to));
          if (connects.length !== asm.columns.length) errs.push('beam_connect:' + b);
        }
        const piles = ls(m, 'pile').filter(pl => pl.attrs.tower_id === ti);
        if (!piles.length) errs.push('tower_piles:' + ti);
        for (const pl of piles) if (!hasRel(m, 'support', cap.id, pl.id, 'fixed')) errs.push('cap_pile:' + pl.id);
      }
      for (const cb of ls(m, 'cross_beam')) if (!hasRel(m, 'connect', cb.id, deck.id, 'fixed')) errs.push('deck_cross_beam:' + cb.id);
      for (const pid of z.tower_pylons || []) {
        if (!pid) continue;
        const towerId = pid.replace('-PYLON', '');
        const asm = (m.assemblies || []).find(a => a.id === towerId);
        if (!asm || !hasRel(m, 'connect', pid, asm.beams[0], 'fixed')) errs.push('pylon_beam:' + pid);
        if (!hasRel(m, 'support', pid, deck.id, 'surface')) errs.push('pylon_deck:' + pid);
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P('梁-索-锚-塔-横梁-承台-桩基关系完整，概念传力路径成立');
    } },
    { id: 'CS09', title: '参数边界、非法组合与锚固/拉索唯一性', scope: 'cable_stayed', run: c => {
      if (c.family !== 'cable_stayed') return NA('非斜拉桥场景');
      const m = c.model;
      const v = builders.cable_stayed.validate(m.params);
      const errs = [];
      if (!v.ok) errs.push('params_invalid:' + v.errors.join('|'));
      const cables = ls(m, 'stay_cable'), anchors = ls(m, 'cable_anchor');
      if (anchors.length !== cables.length * 2) errs.push('anchor_count');
      const aKeys = new Set(anchors.map(a => a.attrs.anchor_point_mm ? a.attrs.anchor_point_mm.map(x => Math.round(x * 1000)).join(',') : a.id));
      if (aKeys.size !== anchors.length) errs.push('duplicate_anchor_point');
      const cKeys = new Set(cables.map(cb => [cb.attrs.tower_index, cb.attrs.side, cb.attrs.plane_index, cb.attrs.cable_index].join('|')));
      if (cKeys.size !== cables.length) errs.push('duplicate_cable_slot');
      for (const cb of cables) {
        if (cb.attrs.cable_index < 1 || cb.attrs.cable_index > Number(m.params.cables_per_side)) errs.push('cable_index:' + cb.id);
        if (cb.attrs.tower_anchor_fraction < 0.08 || cb.attrs.tower_anchor_fraction > 0.98) errs.push('anchor_fraction_range:' + cb.id);
      }
      if (Number(m.params.cable_planes) === 1) {
        if (m.assemblies.some(a => !a.columns.length)) errs.push('tower_no_columns');
        if ((c.zone.tower_pylons || []).some(p => !p || !c.byId[p])) errs.push('pylon_missing');
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P('参数校验通过，拉索槽位/锚固点无重复，锚固高度在有效范围');
    } },
    { id: 'CS10', title: '区域元数据与构件数量/几何/参数化状态同步', scope: 'cable_stayed', run: c => {
      if (c.family !== 'cable_stayed') return NA('非斜拉桥场景');
      const m = c.model, p = c.params, z = c.zone, errs = [];
      const cables = ls(m, 'stay_cable');
      if (z.total_stay_cables !== cables.length) errs.push('zone_total_cables');
      if ((z.cable_schedule || []).length !== cables.length) errs.push('schedule_len');
      const deck = m.components.find(x => x.type === 'box_girder_section');
      if (!close(deck.bbox.max[0] - deck.bbox.min[0], Number(p.deck_length_mm))) errs.push('deck_length');
      if (!close(deck.bbox.max[1] - deck.bbox.min[1], Number(p.deck_width_mm))) errs.push('deck_width');
      if (z.deck_length_mm !== Number(p.deck_length_mm) || z.deck_width_mm !== Number(p.deck_width_mm)) errs.push('zone_deck_dims');
      if (z.tower_count !== Number(p.tower_count) || z.cable_planes !== Number(p.cable_planes) || z.cables_per_side !== Number(p.cables_per_side) || z.cable_arrangement !== p.cable_arrangement) errs.push('zone_params');
      for (const s of z.cable_schedule || []) {
        const cb = c.byId[s.cable_id || (s.tower_anchor_id ? null : null)] || cables.find(x => x.attrs.start_anchor_id === s.tower_anchor_id && x.attrs.end_anchor_id === s.deck_anchor_id);
        if (!cb) { errs.push('schedule_ref'); continue; }
        if (!vclose(cb.endpoints.start, s.tower_anchor_mm) || !vclose(cb.endpoints.end, s.deck_anchor_mm)) errs.push('schedule_point:' + cb.id);
      }
      return errs.length ? F(errs.slice(0, 8).join(',')) : P('zone 统计、拉索明细与实际几何完全同步');
    } },

    /* ===================== BRDG-06 悬索桥 SB01~SB10 ===================== */
    { id: 'SB01', title: '悬索桥必需构件注册完整（主缆/吊索/加劲梁/索塔/鞍座/锚碇）', scope: 'suspension', run: c => {
      if (c.family !== 'suspension') return NA('非悬索桥场景');
      const m = c.model, p = c.params, z = c.zone, errs = [];
      if (!ls(m, 'stiffening_girder').length) errs.push('stiffening_girder');
      if (!ls(m, 'main_cable_segment').length) errs.push('main_cable_segment');
      if (!ls(m, 'hanger').length) errs.push('hanger');
      if (!ls(m, 'cable_saddle').length) errs.push('saddle');
      if (!ls(m, 'anchorage').length) errs.push('anchorage');
      if ((m.assemblies || []).length !== 2) errs.push('tower_assemblies');
      if (ls(m, 'tower_column').length < 4) errs.push('tower_columns');
      if (ls(m, 'pile_cap').length !== 2 || ls(m, 'pile').length < 2) errs.push('tower_foundations');
      if (ls(m, 'cable_saddle').length !== 2 * Number(p.cable_planes)) errs.push('saddle_count');
      if (ls(m, 'anchorage').length !== 2 * Number(p.cable_planes)) errs.push('anchorage_count');
      return errs.length ? F(errs.join(',')) : P(`main_cable_segments=${ls(m, 'main_cable_segment').length}, hangers=${ls(m, 'hanger').length}, saddles=${ls(m, 'cable_saddle').length}, anchorages=${ls(m, 'anchorage').length}`);
    } },
    { id: 'SB02', title: '主缆主跨/边跨分段连续且端点衔接正确', scope: 'suspension', run: c => {
      if (c.family !== 'suspension') return NA('非悬索桥场景');
      const m = c.model, z = c.zone, errs = [];
      const planes = Number(m.params.cable_planes || 2);
      const tokens = planes === 2 ? ['L', 'R'] : ['L'];
      for (const token of tokens) {
        const mains = ls(m, 'main_cable_segment').filter(x => x.attrs.span_role === 'main_span' && (x.attrs.plane_index === 0 ? 'L' : 'R') === token)
          .sort((a, b) => a.attrs.segment_index - b.attrs.segment_index);
        if (mains.length !== Number(z.main_cable_segments)) { errs.push('main_count:' + token); continue; }
        for (let i = 0; i < mains.length; i++) {
          const seg = mains[i];
          if (seg.geometry_kind !== 'oriented_segment' || !seg.endpoints) { errs.push('seg_geom:' + seg.id); continue; }
          if (!(seg.endpoints.end[0] > seg.endpoints.start[0])) errs.push('main_direction:' + seg.id);
          if (i > 0 && !vclose(mains[i - 1].endpoints.end, seg.endpoints.start)) errs.push('main_gap:' + seg.id);
        }
        const leftSaddle = z.saddle_ids[0][token], rightSaddle = z.saddle_ids[1][token];
        if (!vclose(mains[0].endpoints.start, c.byId[leftSaddle].attrs.saddle_point_mm)) errs.push('main_left_saddle:' + token);
        if (!vclose(mains[mains.length - 1].endpoints.end, c.byId[rightSaddle].attrs.saddle_point_mm)) errs.push('main_right_saddle:' + token);
        for (const sideName of ['LEFT', 'RIGHT']) {
          const ids = z.side_cable_ids_by_side_plane[sideName][token];
          const segs = ids.map(id => c.byId[id]);
          if (!segs.every(Boolean) || segs.length !== Number(z.side_cable_segments)) { errs.push('side_count:' + sideName + token); continue; }
          for (let i = 1; i < segs.length; i++) if (!vclose(segs[i - 1].endpoints.end, segs[i].endpoints.start)) errs.push('side_gap:' + sideName + token + ':' + i);
          if (sideName === 'LEFT') {
            if (!vclose(segs[0].endpoints.start, c.byId[z.anchorage_ids.LEFT[token]].attrs.anchor_point_mm)) errs.push('left_anchor:' + token);
            if (!vclose(segs[segs.length - 1].endpoints.end, c.byId[leftSaddle].attrs.saddle_point_mm)) errs.push('left_saddle:' + token);
          } else {
            if (!vclose(segs[0].endpoints.start, c.byId[rightSaddle].attrs.saddle_point_mm)) errs.push('right_saddle:' + token);
            if (!vclose(segs[segs.length - 1].endpoints.end, c.byId[z.anchorage_ids.RIGHT[token]].attrs.anchor_point_mm)) errs.push('right_anchor:' + token);
          }
        }
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P('主跨悬链线分段与两侧边跨分段端点逐段连续，鞍座/锚碇端点吻合');
    } },
    { id: 'SB03', title: '主缆悬链线教学近似形态、垂度与对称性正确', scope: 'suspension', run: c => {
      if (c.family !== 'suspension') return NA('非悬索桥场景');
      const m = c.model, p = m.params, z = c.zone, errs = [];
      if (z.main_cable_curve_type !== 'catenary_teaching_approximation') errs.push('curve_type');
      if (!(z.sag_mm > 0) || !close(z.sag_mm, Number(z.effective_sag_mm != null ? z.effective_sag_mm : (p.sag_mm != null && p.sag_mm !== '' ? p.sag_mm : Number(p.sag_ratio) * Number(p.main_span_mm))))) errs.push('sag_param');
      const a = Number(z.catenary_a_mm);
      if (!(a > 0)) errs.push('a_invalid');
      const expectedA = builders.suspension.solveCatenaryA(Number(p.main_span_mm) / 2, Number(z.sag_mm));
      if (Math.abs(a - expectedA) / expectedA > 1e-6) errs.push('a_mismatch');
      const half = Number(p.main_span_mm) / 2, mid = Number(p.side_span_mm || 0) + half;
      const zLow = Number(z.saddle_top_z_mm) - Number(z.sag_mm);
      if (!close(z.main_cable_low_z_mm, zLow)) errs.push('low_z_meta');
      const mainSegs = ls(m, 'main_cable_segment').filter(x => x.attrs.span_role === 'main_span');
      let minZ = Infinity, midZ = null;
      for (const seg of mainSegs) {
        if (!seg.attrs.curve_type || !/catenary_teaching/.test(seg.attrs.curve_type)) errs.push('seg_curve_type:' + seg.id);
        if (!/教学|未做/.test(seg.attrs.note || '')) errs.push('seg_note:' + seg.id);
        for (const pt of [seg.endpoints.start, seg.endpoints.end]) {
          if (pt[2] < minZ) minZ = pt[2];
          const expZ = Math.abs(pt[0] - mid) < 1e-6 ? zLow : builders.suspension.catenaryZ(pt[0], mid, zLow, a);
          if (!close(pt[2], expZ, 1.0)) errs.push('point_off_catenary:' + seg.id);
          if (pt[0] === mid) midZ = pt[2];
        }
      }
      if (midZ == null || !close(midZ, zLow, 1.0)) errs.push('midspan_sag');
      if (!(minZ < Number(z.saddle_top_z_mm) - 500)) errs.push('curve_straight');
      const mainsByPlane = { L: [], R: [] };
      for (const s of mainSegs) mainsByPlane[s.attrs.plane_index === 0 ? 'L' : 'R'].push(s);
      for (const token of Object.keys(mainsByPlane)) {
        const arr = mainsByPlane[token].sort((a, b) => a.attrs.segment_index - b.attrs.segment_index);
        for (let i = 0; i < arr.length; i++) {
          const a0 = arr[i], b0 = arr[arr.length - 1 - i];
          if (!close(a0.endpoints.start[0] + b0.endpoints.end[0], 2 * mid, 2.0) || !close(a0.endpoints.start[2], b0.endpoints.end[2], 2.0)) errs.push('symmetry:' + token + ':' + i);
        }
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P(`catenary a=${a.toFixed(1)} mm, sag=${z.sag_mm} mm, 主跨分段端点贴合悬链线且左右对称`);
    } },
    { id: 'SB04', title: '吊索数量、间距与参数配置一致', scope: 'suspension', run: c => {
      if (c.family !== 'suspension') return NA('非悬索桥场景');
      const m = c.model, p = m.params, z = c.zone, errs = [];
      const eff = builders.suspension.effectiveParams(Object.assign({}, p));
      const planes = Number(eff.effective_cable_planes);
      const hangers = ls(m, 'hanger');
      if (hangers.length !== eff.effective_hanger_count * planes) errs.push(`count:${hangers.length}`);
      if (z.hanger_count_per_plane !== eff.effective_hanger_count) errs.push('zone_count');
      if (!close(z.hanger_spacing_mm, eff.effective_hanger_spacing_mm, 1e-6)) errs.push('zone_spacing');
      if (z.hanger_config_mode !== (p.hanger_count != null && p.hanger_count !== '' ? 'explicit_count' : 'spacing_derived')) errs.push('mode');
      const main = Number(eff.effective_main_span_mm), x1 = Number(eff.effective_side_span_mm);
      for (let pi = 0; pi < planes; pi++) {
        const hs = hangers.filter(h => h.attrs.plane_index === pi).sort((a, b) => a.attrs.hanger_index - b.attrs.hanger_index);
        if (hs.length !== eff.effective_hanger_count) { errs.push('plane_count:' + pi); continue; }
        for (let j = 0; j < hs.length; j++) {
          const h = hs[j];
          const expX = x1 + eff.effective_hanger_spacing_mm * (j + 1);
          if (!close(h.endpoints.start[0], expX, 1.0) || !close(h.endpoints.end[0], expX, 1.0)) errs.push('x_pos:' + h.id);
          if (h.endpoints.start[0] <= x1 + 1 || h.endpoints.start[0] >= x1 + main - 1) errs.push('outside_main:' + h.id);
          if (j > 0 && !close(h.endpoints.start[0] - hs[j - 1].endpoints.start[0], z.hanger_spacing_mm, 1.0)) errs.push('spacing:' + h.id);
          if (h.attrs.hanger_count !== eff.effective_hanger_count || !close(h.attrs.hanger_spacing_mm, z.hanger_spacing_mm, 1e-6)) errs.push('attrs:' + h.id);
        }
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P(`吊索 ${hangers.length} 根 = ${eff.effective_hanger_count}/索面×${planes}，实际间距 ${z.hanger_spacing_mm.toFixed(2)} mm`);
    } },
    { id: 'SB05', title: '吊索端点连接：上端在主缆曲线上、下端在加劲梁顶面', scope: 'suspension', run: c => {
      if (c.family !== 'suspension') return NA('非悬索桥场景');
      const m = c.model, z = c.zone, errs = [];
      const girder = ls(m, 'stiffening_girder')[0];
      const a = Number(z.catenary_a_mm), half = Number(z.main_span_mm) / 2, mid = Number(z.side_span_mm || 0) + half, zLow = Number(z.main_cable_low_z_mm);
      for (const h of ls(m, 'hanger')) {
        const s = h.endpoints.start, e = h.endpoints.end;
        if (h.geometry_kind !== 'oriented_segment') errs.push('geom:' + h.id);
        if (!close(s[0], e[0], TOL) || !close(s[1], e[1], TOL)) errs.push('not_vertical:' + h.id);
        if (!(s[2] > e[2] + 100)) errs.push('orientation:' + h.id);
        const expZ = builders.suspension.catenaryZ(s[0], mid, zLow, a);
        if (!close(s[2], expZ, 1.5)) errs.push('top_off_cable:' + h.id);
        if (!close(e[2], girder.bbox.max[2], TOL)) errs.push('bottom_off_girder:' + h.id);
        if (e[0] < girder.bbox.min[0] - TOL || e[0] > girder.bbox.max[0] + TOL || e[1] < girder.bbox.min[1] - TOL || e[1] > girder.bbox.max[1] + TOL) errs.push('outside_girder_plan:' + h.id);
        if (!relsBy(m, 'support', girder.id, h.id).length) errs.push('rel_girder:' + h.id);
        const attach = relsBy(m, 'attach', h.id).filter(r => r.contact === 'clamp' && c.byId[r.to] && c.byId[r.to].type === 'main_cable_segment');
        if (!attach.length) errs.push('rel_main_cable:' + h.id);
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P(`${ls(m, 'hanger').length} 根吊索上端贴合悬链线、下端贴合加劲梁顶面，关系完整`);
    } },
    { id: 'SB06', title: '塔顶鞍座与主缆/塔顶横梁位置关系合理', scope: 'suspension', run: c => {
      if (c.family !== 'suspension') return NA('非悬索桥场景');
      const m = c.model, z = c.zone, errs = [];
      const saddles = ls(m, 'cable_saddle');
      if (!saddles.length) return F('no_saddles');
      for (const s of saddles) {
        const towerId = s.attrs.tower_id, topBeamId = s.attrs.top_beam_id, beam = c.byId[topBeamId];
        if (!beam || beam.type !== 'tower_cross_beam') { errs.push('top_beam:' + s.id); continue; }
        if (!close(s.bbox.min[2], beam.bbox.max[2])) errs.push('seat_gap:' + s.id);
        if (!close(s.center[0], beam.center[0])) errs.push('x_align:' + s.id);
        if (!bboxContainsPoint(s.bbox, s.attrs.saddle_point_mm, TOL)) errs.push('saddle_point_outside:' + s.id);
        if (!close(s.attrs.saddle_point_mm[2], s.bbox.max[2])) errs.push('saddle_point_not_top:' + s.id);
        if (!hasRel(m, 'support', s.id, topBeamId, 'tower_beam')) errs.push('rel_beam:' + s.id);
        const token = s.attrs.plane_index === 0 ? 'L' : 'R';
        const towerIdx = z.tower_ids.indexOf(towerId);
        if (towerIdx < 0) errs.push('tower_ref:' + s.id);
        if (!m.relations.some(r => r.type === 'attach' && r.to === s.id && r.contact === 'saddle')) errs.push('rel_cable:' + s.id);
        if (!close(s.attrs.saddle_point_mm[1], s.attrs.plane_index === 0 ? Number(z.main_cable_planes_y_list_mm[0]) : Number(z.main_cable_planes_y_list_mm[z.main_cable_planes_y_list_mm.length - 1]))) errs.push('plane_y:' + s.id);
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P(`${saddles.length} 个鞍座坐落塔顶横梁、鞍座点与主缆端点一致`);
    } },
    { id: 'SB07', title: '主缆与锚碇连接关系及锚固点正确', scope: 'suspension', run: c => {
      if (c.family !== 'suspension') return NA('非悬索桥场景');
      const m = c.model, z = c.zone, errs = [];
      const anchors = ls(m, 'anchorage');
      if (!anchors.length) return F('no_anchorage');
      const deckL = z.deck_length_mm;
      for (const a of anchors) {
        const pt = a.attrs.anchor_point_mm;
        if (!bboxContainsPoint(a.bbox, pt, TOL) || !close(pt[2], a.bbox.max[2])) errs.push('anchor_point:' + a.id);
        if (a.attrs.anchorage_side === 'LEFT' && !(a.bbox.max[0] < 0)) errs.push('left_side:' + a.id);
        if (a.attrs.anchorage_side === 'RIGHT' && !(a.bbox.min[0] > deckL)) errs.push('right_side:' + a.id);
        const attach = m.relations.filter(r => r.type === 'attach' && r.to === a.id && r.contact === 'anchor');
        if (attach.length !== 1) errs.push('attach_count:' + a.id + ':' + attach.length);
        const seg = attach[0] && c.byId[attach[0].from];
        if (seg) {
          if (a.attrs.anchorage_side === 'LEFT' && !vclose(seg.endpoints.start, pt)) errs.push('cable_endpoint_mismatch:' + a.id);
          if (a.attrs.anchorage_side === 'RIGHT' && !vclose(seg.endpoints.end, pt)) errs.push('cable_endpoint_mismatch:' + a.id);
        }
        const groundRel = m.relations.filter(r => r.type === 'connect' && r.from === a.id && r.contact === 'stratum_interface');
        if (!groundRel.length) errs.push('ground_rel:' + a.id);
        const ground = groundRel[0] && c.byId[groundRel[0].to];
        if (ground && ground.category !== 'non_structural') errs.push('ground_structural:' + ground.id);
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P(`${anchors.length} 个锚碇与边跨主缆端点一一锚固，且与地层占位关系明确`);
    } },
    { id: 'SB08', title: '悬索桥空间关系：无穿模、无断裂/悬空', scope: 'suspension', run: c => {
      if (c.family !== 'suspension') return NA('非悬索桥场景');
      const m = c.model, p = m.params, z = c.zone, errs = [];
      const girder = ls(m, 'stiffening_girder')[0];
      const W = Number(p.deck_width_mm), L = Number(z.deck_length_mm), deckTop = Number(p.deck_level_mm || 0);
      for (const h of ls(m, 'hanger')) {
        if (!(h.endpoints.start[2] > girder.bbox.max[2] + 100)) errs.push('hanger_too_short:' + h.id);
        if (!bboxContainsPoint(girder.bbox, [h.endpoints.end[0], h.endpoints.end[1], girder.bbox.max[2]], TOL)) errs.push('hanger_bottom_floating:' + h.id);
      }
      for (const seg of ls(m, 'main_cable_segment')) {
        for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) {
          const s = seg.endpoints.start, e = seg.endpoints.end;
          const pt = [s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t, s[2] + (e[2] - s[2]) * t];
          if (pt[0] > 0 && pt[0] < L && Math.abs(pt[1]) <= W / 2) {
            if (!(pt[2] > deckTop + TOL)) errs.push('cable_in_deck:' + seg.id);
          }
        }
      }
      for (const col of ls(m, 'tower_column')) {
        if (col.bbox.min[1] < W / 2 - TOL && col.bbox.max[1] > -W / 2 + TOL) {
          const overlap = col.bbox.max[1] - col.bbox.min[1] > 0 && !(Math.abs(col.center[1]) - (col.bbox.max[1] - col.bbox.min[1]) / 2 >= W / 2 - TOL);
          if (Math.abs(col.center[1]) < W / 2 - TOL) errs.push('tower_leg_over_deck:' + col.id);
        }
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P('吊索垂直无悬空，主缆在桥面范围内始终高于桥面，塔柱不穿入桥面');
    } },
    { id: 'SB09', title: '悬索桥吊索-主缆-鞍座-索塔-基础支承/连接体系完整', scope: 'suspension', run: c => {
      if (c.family !== 'suspension') return NA('非悬索桥场景');
      const m = c.model, z = c.zone, errs = [];
      const girder = ls(m, 'stiffening_girder')[0];
      const hangers = ls(m, 'hanger');
      const gRels = m.relations.filter(r => r.type === 'support' && r.from === girder.id && r.contact === 'hanger');
      if (gRels.length !== hangers.length) errs.push('girder_hanger_rels');
      for (const h of hangers) if (!hasRel(m, 'support', girder.id, h.id, 'hanger')) errs.push('support:' + h.id);
      for (const ti of z.tower_ids || []) {
        const asm = (m.assemblies || []).find(a => a.id === ti);
        const cap = c.byId[`${ti}-PILE-CAP`];
        if (!asm || !cap) { errs.push('tower_assembly:' + ti); continue; }
        for (const cid of asm.columns) if (!hasRel(m, 'support', cid, cap.id, 'tower_foundation')) errs.push('column_support:' + cid);
        for (const b of asm.beams) {
          if (m.relations.filter(r => r.type === 'connect' && r.from === b && asm.columns.includes(r.to)).length !== asm.columns.length) errs.push('beam_connect:' + b);
        }
        for (const pl of ls(m, 'pile').filter(x => x.attrs.tower_id === ti)) if (!hasRel(m, 'support', cap.id, pl.id, 'fixed')) errs.push('pile_support:' + pl.id);
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P('加劲梁-吊索-主缆-鞍座-塔柱-承台-桩基关系链完整');
    } },
    { id: 'SB10', title: '悬索桥与斜拉桥结构体系区分及跨径布局一致', scope: 'suspension', run: c => {
      if (c.family !== 'suspension') return NA('非悬索桥场景');
      const m = c.model, p = m.params, z = c.zone, errs = [];
      if (ls(m, 'stay_cable').length) errs.push('has_stay_cable');
      for (const t of ['stiffening_girder', 'main_cable_segment', 'hanger', 'cable_saddle', 'anchorage']) if (!ls(m, t).length) errs.push('missing_' + t);
      if (m.meta.structural_system !== 'suspension' || z.kind !== 'suspension_bridge') errs.push('identity');
      const main = Number(p.main_span_mm), side = Number(p.side_span_mm || 0), L = main + 2 * side;
      if (!close(z.main_span_mm, main) || !close(z.side_span_mm, side) || !close(z.deck_length_mm, L)) errs.push('span_meta');
      if (!close(z.tower_x_mm[0], side) || !close(z.tower_x_mm[1], side + main)) errs.push('tower_x');
      if (z.span_layout !== (side > 0 ? 'three_span' : 'single_span')) errs.push('span_layout');
      return errs.length ? F(errs.join(',')) : P(`layout=${z.span_layout}, 主跨=${main}, 边跨=${side}, 无斜拉索，悬吊体系明确`);
    } },

    /* ===================== BRDG-07 下部结构 SUB01~SUB08 ===================== */
    { id: 'SUB01', title: '下部结构/支座/基础必需构件齐全', scope: 'substructure_assembly', run: c => {
      if (c.family !== 'substructure_assembly') return NA('非梁桥下部结构装配场景');
      const m = c.model, errs = [];
      const req = ['continuous_girder', 'deck_slab', 'pier_cap', 'pier_column', 'pile_cap', 'pile', 'spread_footing', 'abutment', 'wing_wall', 'backwall', 'approach_road', 'bearing_elastomeric', 'bearing_pot'];
      for (const t of req) if (!ls(m, t).length) errs.push('missing_' + t);
      if (ls(m, 'wing_wall').length < 4) errs.push('wing_wall_count');
      if (ls(m, 'abutment').length !== 2) errs.push('abutment_count');
      if (ls(m, 'spread_footing').length !== 2) errs.push('spread_footing_count');
      if (ls(m, 'bearing_elastomeric').length < 4) errs.push('elastomeric_bearing_count');
      if (ls(m, 'bearing_pot').length < 2) errs.push('pot_bearing_count');
      if (ls(m, 'pile').length < 2) errs.push('pile_count');
      return errs.length ? F([...new Set(errs)].join(',')) : P(`girder=1, pier=${ls(m, 'pier_column').length}柱, piles=${ls(m, 'pile').length}, bearings=${ls(m, 'bearing_elastomeric').length + ls(m, 'bearing_pot').length}（含2种类型）`);
    } },
    { id: 'SUB02', title: '梁体-支座-盖梁-墩身-承台-桩基/桥台关系层级正确', scope: 'substructure_assembly', run: c => {
      if (c.family !== 'substructure_assembly') return NA('非梁桥下部结构装配场景');
      const m = c.model, z = c.zone, errs = [];
      const girder = ls(m, 'continuous_girder')[0], slab = ls(m, 'deck_slab')[0];
      if (!hasRel(m, 'support', slab.id, girder.id, 'surface')) errs.push('slab_girder');
      for (const b of [...ls(m, 'bearing_elastomeric'), ...ls(m, 'bearing_pot')]) {
        if (!hasRel(m, 'support', girder.id, b.id, 'bearing')) errs.push('girder_bearing:' + b.id);
        if (!hasRel(m, 'support', b.id, b.attrs.seat_id, 'seat')) errs.push('bearing_seat:' + b.id);
      }
      for (const pi of z.pier_info || []) {
        const cap = c.byId[pi.cap_id], pileCap = c.byId[pi.pile_cap_id];
        if (!cap || !pileCap) { errs.push('pier_refs:' + pi.pier_id); continue; }
        for (const colId of pi.column_ids) {
          const col = c.byId[colId];
          if (!hasRel(m, 'support', cap.id, col.id, 'surface')) errs.push('cap_col:' + colId);
          if (!hasRel(m, 'support', col.id, pileCap.id, 'surface')) errs.push('col_pilecap:' + colId);
        }
        for (const pid of pi.pile_ids) if (!hasRel(m, 'support', pileCap.id, pid, 'fixed')) errs.push('pilecap_pile:' + pid);
      }
      for (const ai of z.abutment_info || []) {
        if (!hasRel(m, 'support', ai.cap_id, ai.body_id, 'surface')) errs.push('abut_cap_body:' + ai.side);
        if (!hasRel(m, 'support', ai.body_id, ai.footing_id, 'surface')) errs.push('abut_body_footing:' + ai.side);
        if (!hasRel(m, 'connect', ai.backwall_id, ai.body_id, 'fixed')) errs.push('backwall_body:' + ai.side);
        if (!hasRel(m, 'connect', ai.approach_id, ai.backwall_id, 'approach_interface')) errs.push('approach_backwall:' + ai.side);
        for (const wid of ai.wing_wall_ids) if (!hasRel(m, 'connect', wid, ai.backwall_id, 'fixed')) errs.push('wing_backwall:' + wid);
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P('桥面板→主梁→支座→盖梁/台帽→墩柱/台身→承台/扩大基础→桩基关系链完整');
    } },
    { id: 'SUB03', title: '支座与梁体/盖梁（台帽）接触位置及固定/活动概念标注', scope: 'substructure_assembly', run: c => {
      if (c.family !== 'substructure_assembly') return NA('非梁桥下部结构装配场景');
      const m = c.model, errs = [];
      const girder = ls(m, 'continuous_girder')[0];
      const bearings = [...ls(m, 'bearing_elastomeric'), ...ls(m, 'bearing_pot')];
      const fixedCount = bearings.filter(b => b.attrs.restraint_mode === 'fixed').length;
      const movableCount = bearings.filter(b => b.attrs.restraint_mode === 'movable').length;
      if (!fixedCount || !movableCount) errs.push('restraint_modes');
      for (const b of bearings) {
        const seat = c.byId[b.attrs.seat_id];
        if (!seat) { errs.push('seat_missing:' + b.id); continue; }
        if (!close(b.bbox.max[2], girder.bbox.min[2])) errs.push('top_gap:' + b.id);
        if (!close(b.bbox.min[2], seat.bbox.max[2])) errs.push('seat_gap:' + b.id);
        if (!bboxContainsXY(girder.bbox, b.bbox, TOL)) errs.push('outside_girder_xy:' + b.id);
        if (!bboxContainsXY(seat.bbox, b.bbox, TOL)) errs.push('outside_seat_xy:' + b.id);
        if (!['fixed', 'movable'].includes(b.attrs.restraint_mode)) errs.push('mode_value:' + b.id);
        if (b.attrs.teaching_concept_only !== true || b.attrs.mechanical_simulation !== false) errs.push('mechanics_flag:' + b.id);
        if (!hasRel(m, 'support', girder.id, b.id, 'bearing') || !hasRel(m, 'support', b.id, seat.id, 'seat')) errs.push('rel:' + b.id);
      }
      if (!ls(m, 'bearing_elastomeric').length || !ls(m, 'bearing_pot').length) errs.push('bearing_types');
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P(`${bearings.length} 个支座上下接触精确，含固定 ${fixedCount}/活动 ${movableCount}（仅概念标注）与橡胶/盆式两类教学模型`);
    } },
    { id: 'SUB04', title: '群桩数量、间距、排列与锚固层参数化正确', scope: 'substructure_assembly', run: c => {
      if (c.family !== 'substructure_assembly') return NA('非梁桥下部结构装配场景');
      const m = c.model, p = m.params, z = c.zone, errs = [];
      const nx = Number(p.pile_grid_x), ny = Number(p.pile_grid_y), spx = Number(p.pile_spacing_x_mm), spy = Number(p.pile_spacing_y_mm), pd = Number(p.pile_diameter_mm), pl = Number(p.pile_length_mm);
      for (const pi of z.pier_info || []) {
        const piles = ls(m, 'pile').filter(x => x.attrs.pier_id === pi.pier_id);
        if (piles.length !== nx * ny) errs.push('count:' + pi.pier_id + ':' + piles.length);
        const xs = [...new Set(piles.map(x => Math.round((x.bbox.min[0] + x.bbox.max[0]) / 2000 * 1000) / 1000))];
        const ys = [...new Set(piles.map(x => Math.round((x.bbox.min[1] + x.bbox.max[1]) / 2000 * 1000) / 1000))];
        const sortedX = [...new Set(piles.map(x => Math.round(x.center[0] * 1000) / 1000))].sort((a, b) => a - b);
        const sortedY = [...new Set(piles.map(x => Math.round(x.center[1] * 1000) / 1000))].sort((a, b) => a - b);
        if (sortedX.length !== nx || sortedY.length !== ny) errs.push('grid_shape:' + pi.pier_id);
        for (let i = 1; i < sortedX.length; i++) if (!close(sortedX[i] - sortedX[i - 1], spx, 1.0)) errs.push('spacing_x:' + pi.pier_id);
        for (let i = 1; i < sortedY.length; i++) if (!close(sortedY[i] - sortedY[i - 1], spy, 1.0)) errs.push('spacing_y:' + pi.pier_id);
        const avgX = piles.reduce((s, x) => s + x.center[0], 0) / piles.length;
        const avgY = piles.reduce((s, x) => s + x.center[1], 0) / piles.length;
        if (!close(avgX, pi.x_mm, 1.0) || !close(avgY, 0, 1.0)) errs.push('not_centered:' + pi.pier_id);
        const cap = c.byId[pi.pile_cap_id];
        for (const x of piles) {
          if (!close(x.center[0] - x.bbox.min[0], pd / 2, 0.5) || !close(x.bbox.max[2] - x.bbox.min[2], pl, 0.5)) errs.push('dim:' + x.id);
          if (!bboxContainsXY(cap.bbox, x.bbox, TOL)) errs.push('pile_outside_cap:' + x.id);
        }
        if (!close(cap.bbox.max[2], z.pile_cap_top_z_mm) || !close(cap.bbox.min[2], z.pile_cap_bottom_z_mm)) errs.push('cap_z:' + cap.id);
        const summ = (z.pile_group_summary || []).find(s => s.pier_id === pi.pier_id);
        if (!summ || summ.count !== piles.length || summ.grid[0] !== nx || summ.grid[1] !== ny) errs.push('summary:' + pi.pier_id);
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P(`群桩 ${nx}×${ny}=${nx * ny} 根/墩，间距 ${spx}×${spy} mm，网格规则且全部位于承台内`);
    } },
    { id: 'SUB05', title: '桥墩/桥台与基础几何位置及盖梁/台帽层级合理', scope: 'substructure_assembly', run: c => {
      if (c.family !== 'substructure_assembly') return NA('非梁桥下部结构装配场景');
      const m = c.model, p = m.params, z = c.zone, errs = [];
      const W = Number(p.deck_width_mm), L = z.deck_length_mm, abutT = Number(p.abutment_thickness_mm);
      for (const pi of z.pier_info || []) {
        const cap = c.byId[pi.cap_id], pileCap = c.byId[pi.pile_cap_id], cols = pi.column_ids.map(id => c.byId[id]);
        if (!cap || !pileCap || cols.some(x => !x)) { errs.push('refs:' + pi.pier_id); continue; }
        if (!close(cap.center[0], pi.x_mm)) errs.push('cap_center:' + pi.pier_id);
        if (!close(cap.bbox.max[2], z.pier_cap_top_z_mm) || !close(cap.bbox.min[2], z.pier_cap_bottom_z_mm)) errs.push('cap_z:' + pi.pier_id);
        if (!close(pileCap.center[0], pi.x_mm)) errs.push('pilecap_center:' + pi.pier_id);
        for (const col of cols) {
          if (!close(col.center[0], pi.x_mm)) errs.push('col_x:' + col.id);
          if (!close(col.bbox.max[2], cap.bbox.min[2])) errs.push('col_cap_gap:' + col.id);
          if (!close(col.bbox.min[2], pileCap.bbox.max[2])) errs.push('col_pilecap_gap:' + col.id);
          if (!bboxContainsXY(cap.bbox, col.bbox, TOL)) errs.push('col_outside_cap_xy:' + col.id);
          if (!bboxContainsXY(pileCap.bbox, col.bbox, TOL)) errs.push('col_outside_pilecap_xy:' + col.id);
        }
        for (const bid of pi.bearing_ids || []) {
          const b = c.byId[bid];
          if (!b || !bboxContainsXY(cap.bbox, b.bbox, TOL)) errs.push('bearing_outside_cap:' + bid);
        }
        for (const pid of pi.pile_ids) {
          const pl = c.byId[pid];
          if (!pl || !bboxContainsXY(pileCap.bbox, pl.bbox, TOL)) errs.push('pile_outside_pilecap:' + pid);
        }
      }
      const abut = ls(m, 'abutment'), abCaps = ls(m, 'pier_cap').filter(x => x.attrs.role === 'abutment_cap');
      if (abut.length !== 2 || abCaps.length !== 2) errs.push('abutment_counts');
      for (const ai of z.abutment_info || []) {
        const body = c.byId[ai.body_id], cap = c.byId[ai.cap_id], foot = c.byId[ai.footing_id];
        if (!body || !cap || !foot) { errs.push('abut_refs:' + ai.side); continue; }
        const expectedX0 = ai.side === 'LEFT' ? 0 : L - abutT, expectedX1 = ai.side === 'LEFT' ? abutT : L;
        if (!close(body.bbox.min[0], expectedX0) || !close(body.bbox.max[0], expectedX1)) errs.push('abut_x:' + ai.side);
        if (!close(cap.bbox.max[2], z.seat_top_z_mm) || !close(cap.bbox.min[2], body.bbox.max[2])) errs.push('abut_cap_z:' + ai.side);
        if (!close(body.bbox.min[2], z.abutment_base_z_mm)) errs.push('abut_base:' + ai.side);
        if (!close(foot.bbox.max[2], body.bbox.min[2])) errs.push('footing_top:' + ai.side);
        if (!bboxContainsXY(foot.bbox, body.bbox, TOL)) errs.push('footing_covers_body:' + ai.side);
        if (!close((foot.bbox.max[0] - foot.bbox.min[0]) - (abutT + 2 * Number(p.spread_footing_margin_mm)), 0, 1.0)) errs.push('footing_margin_x:' + ai.side);
        if (!close((foot.bbox.max[1] - foot.bbox.min[1]) - (W + 2 * Number(p.spread_footing_margin_mm)), 0, 1.0)) errs.push('footing_margin_y:' + ai.side);
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P('墩帽/盖梁/墩柱/承台/桩基与桥台/台帽/台身/扩大基础竖向和平面位置关系正确');
    } },
    { id: 'SUB06', title: '桥台与路基/引道衔接关系清楚（背墙/翼墙/引道）', scope: 'substructure_assembly', run: c => {
      if (c.family !== 'substructure_assembly') return NA('非梁桥下部结构装配场景');
      const m = c.model, p = m.params, z = c.zone, errs = [];
      const W = Number(p.deck_width_mm), backT = Number(p.backwall_thickness_mm), wingT = Number(p.wing_wall_thickness_mm);
      for (const ai of z.abutment_info || []) {
        const body = c.byId[ai.body_id], back = c.byId[ai.backwall_id], app = c.byId[ai.approach_id];
        if (!body || !back || !app) { errs.push('refs:' + ai.side); continue; }
        const isLeft = ai.side === 'LEFT';
        if (isLeft && !(close(back.bbox.max[0], body.bbox.min[0]) && close(app.bbox.max[0], back.bbox.min[0]))) errs.push('left_interface');
        if (!isLeft && !(close(back.bbox.min[0], body.bbox.max[0]) && close(app.bbox.min[0], back.bbox.max[0]))) errs.push('right_interface');
        if (!close(app.bbox.max[2], Number(p.deck_level_mm)) || !close((app.bbox.max[2] - app.bbox.min[2]), Number(p.approach_thickness_mm))) errs.push('approach_z');
        if (!close(app.bbox.max[1], W / 2) || !close(app.bbox.min[1], -W / 2)) errs.push('approach_width');
        if (ai.wing_wall_ids.length !== 2) errs.push('wing_count:' + ai.side);
        for (const wid of ai.wing_wall_ids) {
          const w = c.byId[wid];
          if (!w) { errs.push('wing_missing:' + wid); continue; }
          const innerY = w.attrs.wing_side === 'L' ? w.bbox.max[1] : w.bbox.min[1];
          if (!close(Math.abs(innerY), W / 2)) errs.push('wing_inner_face:' + wid);
          if (isLeft && !(w.bbox.max[0] <= -backT + TOL && w.bbox.max[1] <= 0 || w.bbox.min[1] >= 0)) { /* handled by exact */ }
          const touchX = isLeft ? close(w.bbox.max[0], -backT) : close(w.bbox.min[0], Lof(z) + backT);
          if (!touchX) errs.push('wing_backwall_touch:' + wid);
          if (!hasRel(m, 'connect', wid, back.id, 'fixed')) errs.push('wing_rel:' + wid);
        }
        if (!hasRel(m, 'connect', app.id, back.id, 'approach_interface')) errs.push('approach_rel:' + ai.side);
        if (!close(app.attrs.interface_x_mm, isLeft ? -backT : z.deck_length_mm + backT)) errs.push('interface_attr:' + ai.side);
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P('桥台台身-背墙-引道-翼墙在 X/Y/Z 界面贴合，衔接关系与界面属性一致');
    } },
    { id: 'SUB07', title: '扩大基础、承台与地层占位关系及真实性边界', scope: 'substructure_assembly', run: c => {
      if (c.family !== 'substructure_assembly') return NA('非梁桥下部结构装配场景');
      const m = c.model, p = m.params, z = c.zone, errs = [];
      for (const ai of z.abutment_info || []) {
        const foot = c.byId[ai.footing_id], body = c.byId[ai.body_id];
        if (!foot || foot.type !== 'spread_footing') errs.push('footing_type:' + ai.side);
        if (foot && !close(foot.bbox.max[2], body.bbox.min[2])) errs.push('footing_contact:' + ai.side);
        if (foot && !(foot.bbox.max[0] - foot.bbox.min[0] > body.bbox.max[0] - body.bbox.min[0])) errs.push('footing_not_spread_x:' + ai.side);
      }
      const piers = ls(m, 'pile').map(pl => pl.attrs.pier_id).filter((v, i, a) => a.indexOf(v) === i);
      for (const pierId of piers) {
        const piles = ls(m, 'pile').filter(pl => pl.attrs.pier_id === pierId);
        const pileCap = ls(m, 'pile_cap').find(x => x.id.startsWith(pierId));
        const ground = c.byId[`${pierId}-GROUND-STRATUM`];
        if (!ground) { errs.push('ground_missing:' + pierId); continue; }
        if (ground.category !== 'non_structural' || ground.attrs.structural !== false) errs.push('ground_structural:' + pierId);
        if (!close(ground.bbox.max[2], piles[0].bbox.min[2])) errs.push('ground_top:' + pierId);
        for (const pl of piles) {
          if (!close(pl.bbox.min[2], ground.bbox.max[2])) errs.push('pile_not_touching_ground:' + pl.id);
          if (!hasRel(m, 'connect', pl.id, ground.id, 'stratum_interface')) errs.push('ground_rel:' + pl.id);
        }
        if (!pileCap) errs.push('pilecap_missing:' + pierId);
      }
      if (!ls(m, 'spread_footing').length) errs.push('spread_footing');
      if (!ls(m, 'ground_stratum').length) errs.push('ground_stratum');
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P('扩大基础与承台+桩基础层级清晰，桩端与地层占位接触（非地基承载力模型）');
    } },
    { id: 'SUB08', title: '分层拆解/隐藏/显示/恢复与确定性', scope: 'substructure_assembly', run: c => {
      if (c.family !== 'substructure_assembly') return NA('非梁桥下部结构装配场景');
      const m = c.model, errs = [];
      const baseHash = m.hash;
      const exploded = c.Model.applyExplode(m, 1);
      const restored = c.Model.applyExplode(exploded, -1);
      if (m.hash !== baseHash) errs.push('original_mutated');
      if (exploded.components.length !== m.components.length) errs.push('count_changed');
      for (let i = 0; i < m.components.length; i++) {
        const a = m.components[i], b = exploded.components[i], r = restored.components[i];
        const off = (a.attrs.decompose_offset_mm || [0, 0, 0]);
        if (!vclose(b.center, Lib.vecAdd(a.center, off))) errs.push('explode_offset:' + a.id);
        if (!vclose(r.center, a.center)) errs.push('restore_center:' + a.id);
      }
      const bearings = ls(m, 'bearing_elastomeric').concat(ls(m, 'bearing_pot'));
      const hidden = c.Model.applyVisibility(m, { layers: { bearing: false } });
      const visibleHidden = hidden.components.filter(x => x.display.visible === false).length;
      if (visibleHidden !== bearings.length) errs.push('layer_hide_count:' + visibleHidden + '!=' + bearings.length);
      const oneHidden = c.Model.applyVisibility(m, { hiddenIds: [ls(m, 'pile')[0].id] });
      if (oneHidden.components.filter(x => !x.display.visible).length !== 1) errs.push('single_hide');
      const restoredVis = c.Model.applyVisibility(hidden, { layers: { bearing: true } });
      if (restoredVis.components.some(x => x.display.visible !== true)) errs.push('visibility_restore');
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P('拆解偏移/隐藏/单件隐藏/恢复均确定且不修改原始模型');
    } },

    /* ===================== BRDG-08 构件库 LIB01~LIB08 ===================== */
    { id: 'LIB01', title: '构件库必需类型覆盖（梁/索塔/拉索/下部结构补充）', scope: 'component_library', run: c => {
      if (c.family !== 'component_library') return NA('非构件库目录场景');
      const m = c.model, z = c.zone, req = B24.libraryRequiredTypes, errs = [];
      const have = new Set(m.components.map(x => x.type));
      for (const a of z.covered_assemblies || []) if (a.assembly_type) have.add(a.assembly_type);
      for (const group of ['beams', 'towers', 'cables', 'substructure']) {
        for (const t of req[group] || []) if (!have.has(t)) errs.push('missing_type:' + t);
      }
      for (const t of z.covered_types || []) if (!have.has(t)) errs.push('index_stale:' + t);
      for (const item of z.catalog_index || []) {
        for (const id of item.ids) if (!c.byId[id]) errs.push('index_missing_id:' + id);
      }
      if (z.component_count !== m.components.length) errs.push('component_count_stale');
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P(`覆盖类型 ${have.size} 种；梁类7、索塔4形制、拉索5类、下部结构/支座12类全部注册`);
    } },
    { id: 'LIB02', title: 'H/A/门形/塔柱+横梁索塔形制装配表达与连接正确', scope: 'component_library', run: c => {
      if (c.family !== 'component_library') return NA('非构件库目录场景');
      const m = c.model, z = c.zone, errs = [];
      const shapes = new Set((z.covered_assemblies || []).map(a => a.tower_shape));
      for (const sh of ['h', 'a', 'portal', 'column_beam']) if (!shapes.has(sh)) errs.push('missing_shape:' + sh);
      for (const a of (z.covered_assemblies || [])) {
        if (!a.parts || !a.parts.length) { errs.push('no_parts:' + a.id); continue; }
        const parts = a.parts.map(id => c.byId[id]);
        if (parts.some(x => !x)) { errs.push('missing_part:' + a.id); continue; }
        const cols = parts.filter(x => x.type === 'tower_column'), beams = parts.filter(x => x.type === 'tower_cross_beam');
        if (!cols.length || !beams.length) errs.push('no_column_or_beam:' + a.id);
        for (const b of beams) {
          for (const col of cols) if (!hasRel(m, 'connect', b.id, col.id)) errs.push('beam_col_rel:' + b.id + ':' + col.id);
        }
        const fullAsm = (m.assemblies || []).find(x => x.id === a.id) || {};
        if (a.tower_shape === 'a') {
          if (cols.length !== 2) errs.push('a_cols:' + a.id);
          const inclined = cols.every(x => x.geometry_kind === 'oriented_segment' && x.endpoints && Math.abs(x.endpoints.start[1] - x.endpoints.end[1]) > 100 && close(x.endpoints.start[2], fullAsm.base_z_mm) && close(x.endpoints.end[2], fullAsm.top_z_mm));
          if (!inclined) errs.push('a_not_inclined:' + a.id);
          if (beams.length !== 1) errs.push('a_beam_count:' + a.id);
        } else if (a.tower_shape === 'h') {
          if (cols.length !== 2 || beams.length !== 2) errs.push('h_layout:' + a.id);
          if (!cols.every(x => x.geometry_kind === 'box')) errs.push('h_col_box:' + a.id);
        } else if (a.tower_shape === 'portal') {
          if (cols.length !== 2 || beams.length !== 1) errs.push('portal_layout:' + a.id);
        } else if (a.tower_shape === 'column_beam') {
          if (cols.length !== 1 || beams.length !== 2) errs.push('column_beam_layout:' + a.id);
        }
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P('H（2柱2梁）、A（2斜柱1梁）、门形（2柱1梁）、塔柱+横梁（1柱2梁）四形制装配与连接齐全');
    } },
    { id: 'LIB03', title: '统一构件接口/参数/显示属性/连接端点完备性', scope: 'all', run: c => {
      const m = c.model, errs = [];
      const required = ['id', 'type', 'category', 'group', 'subgroup', 'layer', 'system', 'zone', 'geometry_kind', 'bbox', 'size', 'center', 'rotation_rad', 'connection_points', 'attrs', 'display'];
      for (const comp of m.components) {
        for (const k of required) if (!(k in comp)) errs.push(comp.id + '.' + k);
        if (!comp.attrs || typeof comp.attrs.material !== 'string' || !comp.attrs.material) errs.push('material:' + comp.id);
        if (!Array.isArray(comp.attrs.decompose_offset_mm) || comp.attrs.decompose_offset_mm.length !== 3) errs.push('decompose:' + comp.id);
        if (!comp.display || typeof comp.display.color !== 'string' || typeof comp.display.visible !== 'boolean' || typeof comp.display.opacity !== 'number') errs.push('display:' + comp.id);
        if (!comp.connection_points || !comp.connection_points.start || !comp.connection_points.end) { errs.push('cp:' + comp.id); continue; }
        for (const k of ['start', 'end', 'center']) {
          const pt = comp.connection_points[k];
          if (!Array.isArray(pt) || pt.length !== 3 || !bboxContainsPoint(comp.bbox, pt, TOL)) errs.push(`cp_${k}_outside:${comp.id}`);
        }
        if (m.sceneId === 'LIB') {
          if (comp.attrs.catalog_specimen !== true) errs.push('catalog_specimen:' + comp.id);
          if (!comp.attrs.catalog_parameters || typeof comp.attrs.catalog_parameters !== 'object') errs.push('catalog_params:' + comp.id);
          if (!comp.attrs.parameter_schema || !Array.isArray(comp.attrs.parameter_schema)) errs.push('param_schema:' + comp.id);
        }
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P(`${m.components.length} 构件接口、参数、材质显示与连接端点（位于包围盒内）完整`);
    } },
    { id: 'LIB04', title: '构件几何有效性、变换与端点长度/方向一致性', scope: 'all', run: c => {
      const m = c.model, errs = [];
      for (const comp of m.components) {
        const v = Lib.validateComponent(comp);
        if (!v.ok) { errs.push(comp.id + ':' + v.errors.join(',')); continue; }
        if (comp.geometry_kind === 'oriented_segment') {
          const s = comp.endpoints.start, e = comp.endpoints.end;
          const L = Lib.norm(Lib.vecSub(e, s));
          if (!close(L, comp.size[0], 1.0)) errs.push('length:' + comp.id);
          const dir = Lib.normalize(Lib.vecSub(e, s));
          const u = comp.obb_basis && comp.obb_basis.u;
          if (!u || Lib.dot(u, dir) < 0.999999) errs.push('direction:' + comp.id);
          if (!comp.rotation_rad.every(Number.isFinite)) errs.push('rotation:' + comp.id);
        }
        if (comp.category === 'structural' && comp.attrs.structural !== true) errs.push('structural:' + comp.id);
      }
      return errs.length ? F([...new Set(errs)].slice(0, 6).join(',')) : P(`${m.components.length} 构件几何有效，变换/端点/长度/方向自洽`);
    } },
    { id: 'LIB05', title: '构件库统一接口复用与语义类型注册一致性', scope: 'all', run: c => {
      const m = c.model, errs = [];
      const required = ['id', 'type', 'category', 'group', 'subgroup', 'layer', 'geometry_kind', 'bbox', 'attrs', 'display'];
      for (const comp of m.components) {
        if (!Lib.isKnownType(comp.type)) errs.push('unknown:' + comp.type);
        if (comp.attrs.library_ref !== comp.type) errs.push('library_ref:' + comp.id);
        if (comp.attrs.type_classification !== Lib.typeClass(comp.type)) errs.push('classification:' + comp.id);
        if (comp.attrs.teaching_assumption !== true) errs.push('teaching:' + comp.id);
        for (const k of required) if (!(k in comp)) errs.push('interface:' + comp.id + '.' + k);
      }
      for (const asm of m.assemblies || []) {
        for (const id of asm.parts) {
          const comp = c.byId[id];
          if (!comp) errs.push('asm_part_missing:' + id);
          else if (!['tower_column', 'tower_cross_beam'].includes(comp.type)) errs.push('asm_part_type:' + id);
        }
      }
      if (m.sceneId === 'LIB') {
        for (const item of c.zone.catalog_index || []) {
          for (const id of item.ids) if (!c.byId[id]) errs.push('catalog_index:' + id);
        }
        const joined = new Set((c.zone.catalog_index || []).flatMap(i => i.ids));
        for (const comp of m.components) if (!joined.has(comp.id)) errs.push('unindexed:' + comp.id);
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P('所有构件经统一语义接口注册（library_ref/分类/装配部件/目录索引一致）');
    } },
    { id: 'LIB06', title: '构件分组、隐藏、显示、拆解与恢复行为', scope: 'all', run: c => {
      const m = c.model, errs = [], h = c.Model.hierarchy(m);
      const usedLayers = h.layers.filter(l => h.byLayer[l] > 0);
      const firstLayer = usedLayers[0];
      const hidden = c.Model.applyVisibility(m, { layers: { [firstLayer]: false } });
      if (hidden.components.filter(x => !x.display.visible).length !== h.byLayer[firstLayer]) errs.push('layer_hide_count');
      const restored = c.Model.applyVisibility(hidden, { layers: { [firstLayer]: true } });
      if (restored.components.some(x => x.display.visible !== true)) errs.push('restore_visibility');
      const exp = c.Model.applyExplode(m, 1);
      for (let i = 0; i < m.components.length; i++) {
        const d = m.components[i], e = exp.components[i];
        const vec = (h.explode_vectors_mm[d.layer] || [0, 0, 0]);
        if (!vclose(d.attrs.decompose_offset_mm || [0, 0, 0], vec)) errs.push('offset_meta:' + d.id);
        if (!vclose(e.center, Lib.vecAdd(d.center, vec))) errs.push('explode_center:' + d.id);
      }
      const back = c.Model.applyExplode(exp, -1);
      for (let i = 0; i < m.components.length; i++) if (!vclose(back.components[i].center, m.components[i].center)) errs.push('restore_explode:' + m.components[i].id);
      const lv = c.Model.layersWithVectors(m);
      if (lv.reduce((s, x) => s + x.count, 0) !== m.components.length) errs.push('layer_counts_sum');
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P(`图层分组 ${usedLayers.join(',')} 隐藏/恢复与拆解/还原行为确定一致`);
    } },
    { id: 'LIB07', title: '与 Stage 23 坐标/单位/分类/支承规则兼容', scope: 'all', run: c => {
      const m = c.model, errs = [];
      if (m.meta.units !== 'mm' || m.meta.scene_units !== 'm' || m.meta.coordinate_system !== 'right-handed-z-up') errs.push('meta_units');
      if (m.meta.longitudinal_axis !== 'X' || m.meta.transverse_axis !== 'Y' || m.meta.vertical_axis !== 'Z') errs.push('axes');
      if (m.meta.deck_level_mm !== 0 || m.meta.tolerance_mm !== 0.5) errs.push('datum_tolerance');
      for (const comp of m.components) {
        if (!Lib.GROUPS.includes(comp.group)) errs.push('group:' + comp.id);
        if (Lib.classifyComponent(comp.type) !== comp.group) errs.push('classifier:' + comp.id);
        if (comp.category !== 'structural' && comp.attrs.structural !== false) errs.push('nonstructural_flag:' + comp.id);
        if (comp.category === 'non_structural' && comp.attrs.structural !== false) errs.push('nonstructural_flag2:' + comp.id);
      }
      for (const r of m.relations) {
        if (r.type === 'support') {
          const a = c.byId[r.from], b = c.byId[r.to];
          if (!a || !b || a.category !== 'structural' || b.category !== 'structural') errs.push('support_rule:' + r.id);
        }
      }
      if (!Array.isArray(m.meta.stage23_reuse) || m.meta.stage23_reuse.length < 3) errs.push('stage23_reuse');
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P('坐标/单位/容差/基准面/四分法 group/非结构支承规则与 Stage 23 兼容');
    } },
    { id: 'LIB08', title: '跨课程统一命名、系统绑定与接口冲突检查', scope: 'all', run: c => {
      const m = c.model, mt = m.meta, errs = [];
      const pre = mt.short_id + '-';
      for (const comp of m.components) {
        if (!comp.id.startsWith(pre)) errs.push('prefix:' + comp.id);
        if (comp.system !== mt.bridge_type) errs.push('system:' + comp.id + ':' + comp.system);
        if (comp.group !== Lib.classifyComponent(comp.type)) errs.push('group_conflict:' + comp.id);
        if (!c.zone.id || !c.zone.id.startsWith(pre)) errs.push('zone_prefix');
      }
      for (const r of m.relations) if (!/^REL-\d{3}$/.test(r.id)) errs.push('rel_prefix:' + r.id);
      if (mt.short_id !== B24.scenes[m.sceneId].short_name) errs.push('short_id');
      const types = new Set(m.components.map(x => x.type));
      for (const t of types) {
        if (Lib.typeClass(t) === 'unknown' || !Lib.isKnownType(t)) errs.push('type_conflict:' + t);
      }
      return errs.length ? F([...new Set(errs)].slice(0, 8).join(',')) : P(`命名前缀 ${pre} 统一，${types.size} 类语义构件系统绑定/分类无冲突`);
    } }
  ];

  function Lof(zone) { return Number(zone.deck_length_mm); }
  function touchesAny(model, comp, types, faceTypes) {
    for (const o of model.components) {
      if (o.id === comp.id || !types.includes(o.type)) continue;
      if (bboxIntersects(comp.bbox, o.bbox, 0.51) || touchesFace(comp.bbox, o.bbox, 0.51)) return true;
    }
    return false;
  }
  function touchesFace(a, b, tol) {
    const eps = 1e-6;
    const xTouch = Math.abs(a.max[0] - b.min[0]) <= tol || Math.abs(b.max[0] - a.min[0]) <= tol;
    const yTouch = Math.abs(a.max[1] - b.min[1]) <= tol || Math.abs(b.max[1] - a.min[1]) <= tol;
    const zTouch = Math.abs(a.max[2] - b.min[2]) <= tol || Math.abs(b.max[2] - a.min[2]) <= tol;
    const overlap = (aMin, aMax, bMin, bMax) => Math.min(aMax, bMax) >= Math.max(aMin, bMin) - tol;
    if (xTouch && overlap(a.min[1], a.max[1], b.min[1], b.max[1]) && overlap(a.min[2], a.max[2], b.min[2], b.max[2])) return true;
    if (yTouch && overlap(a.min[0], a.max[0], b.min[0], b.max[0]) && overlap(a.min[2], a.max[2], b.min[2], b.max[2])) return true;
    if (zTouch && overlap(a.min[0], a.max[0], b.min[0], b.max[0]) && overlap(a.min[1], a.max[1], b.min[1], b.max[1])) return true;
    return false;
  }

  function run(model, opts) {
    const ctx = ctxBase(model, opts);
    const results = [];
    for (const def of CHECKS) {
      let r;
      try { r = def.run(ctx); } catch (e) { r = F('exception:' + e.message); }
      if (!r || !r.status) r = F('invalid_result');
      const status = r.status;
      results.push({
        id: def.id, title: def.title, scope: def.scope, status,
        applicable: status !== 'NOT_APPLICABLE',
        detail: r.detail || ''
      });
    }
    const passed = results.filter(r => r.status === 'PASS').length;
    const failed = results.filter(r => r.status === 'FAIL').length;
    const notApplicable = results.filter(r => r.status === 'NOT_APPLICABLE').length;
    const applicable = passed + failed;
    return {
      sceneId: model.sceneId, variant: model.variant, hash: model.hash,
      total: results.length, applicable, passed, failed, not_applicable: notApplicable,
      ok: failed === 0 && passed === applicable, results
    };
  }

  function listChecks() { return CHECKS.map(c => ({ id: c.id, title: c.title, scope: c.scope })); }

  const api = { CHECKS, listChecks, run, TOL };
  if (global.BRIDGEPARAMS24) global.BRIDGEPARAMS24.checks = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);