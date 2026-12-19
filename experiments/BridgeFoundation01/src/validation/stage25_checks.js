/* Stage 25 自动化验证规则（BRDG-09~14）。
 * 每项检查返回 PASS / FAIL / NOT_APPLICABLE（不适用于该场景的检查记为 NOT_APPLICABLE，不计入 PASS）。
 * 仅验证几何、构件注册/ID、参数化边界、装配关系/约束/顺序、施工阶段数据结构与程序化运动学位姿/时间顺序/轨迹、
 * 环境空间关系（地形/河流/道路/衔接）、动画时间轴（镜头/物体分离、协同、约束跟随、事件）与综合场景可重建性；
 * 不做承载力、地基、支座力学、索力、施工安全、交通组织或规范符合性验算，不得据此声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  if (isNode && !global.BRIDGEPARAMS25) require('../../config/stage25_params.js');
  const B25 = (global.BRIDGEPARAMS25 = global.BRIDGEPARAMS25 || {});
  const Lib = isNode ? require('../core/stage25/component_library25.js') : B25.library;
  const Model = isNode ? require('../core/stage25/model25.js') : B25.model;
  const Asm = isNode ? require('../core/stage25/generic/assembly_system.js') : B25.generic.assembly_system;
  const Seq = isNode ? require('../core/stage25/generic/construction_sequence.js') : B25.generic.construction_sequence;
  const Kin = isNode ? require('../core/stage25/generic/kinematics.js') : B25.generic.kinematics;
  const Road = isNode ? require('../core/stage25/generic/road_generator.js') : B25.generic.road_generator;
  const Terrain = isNode ? require('../core/stage25/generic/terrain.js') : B25.generic.terrain;
  const U = isNode ? require('../../../ArchitectureFoundation01/src/core/units.js') : global.ARCHKB.units;
  const TOL = U.TOL_MM;
  const P = v => ({ status: 'PASS', detail: v || '' });
  const F = v => ({ status: 'FAIL', detail: v || '' });
  const NA = v => ({ status: 'NOT_APPLICABLE', detail: v || '' });
  const close = (a, b, tol = TOL) => Math.abs(a - b) <= tol;
  const vlen = a => Math.hypot(a[0], a[1], a[2]);
  const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const vclose = (a, b, tol = TOL) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => close(v, b[i], tol));
  const byType = (m, type) => m.components.filter(c => c.type === type);

  function ctxBase(model, opts) {
    const byId = {}; for (const c of model.components) byId[c.id] = c;
    const flags = {
      deck: !!model.deck_system, assembly: !!model.assembly_system, construction: !!model.construction,
      animation: !!model.animation, env: !!model.environment, comprehensive: !!model.comprehensive
    };
    return Object.assign({ model, byId, params: model.params, scene: model.sceneId, course: model.meta.course, flags, Lib, Model, Asm, Seq, Kin, Road, Terrain, B25, TOL, close, vclose, vlen, vsub, byType }, opts || {});
  }

  /* ===================== 通用检查 U01~U12（all） ===================== */
  const UNIVERSAL = [
    { id: 'U01', title: '元数据协议、教学假设与真实性等级上限', scope: 'all', run: c => {
      const m = c.model, mt = m.meta, errs = [];
      if (mt.schema !== 'bridge-foundation-stage25-v1') errs.push('schema');
      if (mt.stage !== 25) errs.push('stage');
      if (!['BRDG-09', 'BRDG-10', 'BRDG-11', 'BRDG-12', 'BRDG-13', 'BRDG-14'].includes(mt.course)) errs.push('course');
      if (mt.units !== 'mm' || mt.scene_units !== 'm') errs.push('units');
      if (mt.coordinate_system !== 'right-handed-z-up') errs.push('coordinate_system');
      if (mt.longitudinal_axis !== 'X' || mt.transverse_axis !== 'Y' || mt.vertical_axis !== 'Z') errs.push('axes');
      if (mt.deck_level_mm !== 0 || mt.tolerance_mm !== TOL) errs.push('datum_or_tolerance');
      if (mt.grading_ceiling !== 'KINEMATICS_VALIDATED') errs.push('grading_ceiling');
      if (mt.truthfulness_level !== 'STRUCTURE_VALIDATED') errs.push('truthfulness_level');
      if (mt.teaching_assumption !== true) errs.push('teaching_assumption');
      if (!mt.engineering_boundary || !/未做|未验算/.test(mt.engineering_boundary)) errs.push('engineering_boundary');
      if (!mt.kinematics_scope || !/时间顺序|轨迹/.test(mt.kinematics_scope)) errs.push('kinematics_scope');
      if (mt.status !== B25.meta.status) errs.push('status');
      return errs.length ? F(errs.join(',')) : P('元数据协议完整；真实性等级 STRUCTURE_VALIDATED，等级上限 KINEMATICS_VALIDATED');
    } },
    { id: 'U02', title: '构件 ID 唯一性、命名与关系引用完整性', scope: 'all', run: c => {
      const m = c.model, errs = [], ids = new Set(), rids = new Set(), rtuples = new Set();
      for (const comp of m.components) {
        if (!Lib.ID_RE.test(comp.id)) errs.push('bad_id:' + comp.id);
        if (ids.has(comp.id)) errs.push('dup_id:' + comp.id);
        ids.add(comp.id);
        if (comp.zone !== m.sceneId) errs.push('zone:' + comp.id);
      }
      for (const r of m.relations) {
        if (!/^REL-\d{3,4}$/.test(r.id)) errs.push('bad_rel_id:' + r.id);
        if (rids.has(r.id)) errs.push('dup_rel:' + r.id);
        rids.add(r.id);
        if (!ids.has(r.from) || !ids.has(r.to)) errs.push(`dangling:${r.id}`);
        if (r.from === r.to) errs.push('self_rel:' + r.id);
        if (!Lib.REL_TYPES.includes(r.type)) errs.push('rel_type:' + r.id);
        if (!Lib.CONTACTS.includes(r.contact)) errs.push('contact:' + r.id);
        const tk = [r.type, r.from, r.to, r.contact].join('|');
        if (rtuples.has(tk)) errs.push('dup_tuple:' + tk);
        rtuples.add(tk);
      }
      return errs.length ? F(errs.slice(0, 8).join(';')) : P(`${m.components.length} 构件 ID 唯一且 zone 一致；${m.relations.length} 条关系引用有效、类型/接触合法、无重复元组`);
    } },
    { id: 'U03', title: '构件几何、包围盒与角点一致性', scope: 'all', run: c => {
      const bad = [];
      for (const comp of c.model.components) {
        const v = Lib.validateComponent(comp);
        if (!v.ok) bad.push(comp.id + ':' + v.errors.join(','));
      }
      return bad.length ? F(bad.slice(0, 6).join(';')) : P(`${c.model.components.length} 构件 geometry_kind/尺寸/bbox/center/z_range/角点/旋转有效（误差 ≤ ${TOL} mm）`);
    } },
    { id: 'U04', title: '构件分类、结构/非结构标志、图层与显示属性', scope: 'all', run: c => {
      const errs = [];
      for (const comp of c.model.components) {
        if (!Lib.GROUPS.includes(comp.group)) errs.push('group:' + comp.id);
        if (comp.category !== Lib.categoryFor(comp.type)) errs.push('category:' + comp.id);
        if ((comp.category === 'structural') !== (comp.attrs.structural === true)) errs.push('structural_flag:' + comp.id);
        if (!Lib.LAYERS.includes(comp.layer)) errs.push('layer:' + comp.id);
        if (comp.layer !== Lib.layerFor(comp.type)) errs.push('layer_map:' + comp.id);
        if (!Lib.TYPE_CLASSES.includes(comp.attrs.type_classification)) errs.push('class:' + comp.id);
        if (comp.attrs.teaching_assumption !== true) errs.push('teaching:' + comp.id);
        if (!comp.display || typeof comp.display.visible !== 'boolean' || !(comp.display.opacity > 0 && comp.display.opacity <= 1)) errs.push('display:' + comp.id);
        if (comp.display.color !== Lib.colorFor(comp.type)) errs.push('color:' + comp.id);
      }
      return errs.length ? F(errs.slice(0, 8).join(';')) : P('group/category/结构标志/图层/分类/显示属性/颜色全部与统一构件库一致');
    } },
    { id: 'U05', title: '真实性边界：未越级声称为 PHYSICS/ENGINEERING 验证', scope: 'all', run: c => {
      const m = c.model, errs = [];
      const forbidden = ['PHYSICS_VALIDATED', 'ENGINEERING_VALIDATED'];
      if (forbidden.includes(m.meta.truthfulness_level) || forbidden.includes(m.meta.grading_ceiling)) errs.push('meta_level');
      for (const comp of m.components) {
        if (comp.attrs && forbidden.includes(comp.attrs.truthfulness_level)) errs.push('comp:' + comp.id);
      }
      const payload = JSON.stringify({ construction: m.construction || null, animation: m.animation || null, environment: m.environment || null, comprehensive: m.comprehensive || null });
      for (const tag of forbidden) if (payload.includes(tag)) errs.push('payload_tag:' + tag);
      if (/已完成工程验算|承载力验算通过|真实施工仿真通过|is_real_simulation":true/.test(payload)) errs.push('overclaim_phrase');
      if (m.construction) {
        if (m.construction.demonstration_kind !== 'procedural_construction_demonstration' || m.construction.not_real_simulation !== true) errs.push('construction_kind_flag');
      }
      return errs.length ? F(errs.join(',')) : P('未出现 PHYSICS_VALIDATED/ENGINEERING_VALIDATED 标签；施工序列显式标注为程序化演示而非真实仿真');
    } },
    { id: 'U06', title: '构件统一接口字段完整性与几何端点一致性', scope: 'all', run: c => {
      const errs = [];
      for (const comp of c.model.components) {
        for (const f of ['id', 'type', 'category', 'group', 'subgroup', 'layer', 'system', 'zone', 'geometry_kind', 'bbox', 'size', 'center', 'z_range', 'connection_points', 'attrs', 'display']) if (comp[f] === undefined) errs.push(`field:${comp.id}:${f}`);
        if (!Lib.isKnownType(comp.type)) errs.push('unknown_type:' + comp.id);
        if (comp.attrs.library_ref !== comp.type) errs.push('library_ref:' + comp.id);
        if (comp.geometry_kind === 'oriented_segment') {
          if (!comp.endpoints || !comp.direction_unit) errs.push('seg_fields:' + comp.id);
          else {
            const len = vlen(vsub(comp.endpoints.end, comp.endpoints.start));
            if (!(len > 1)) errs.push('seg_len:' + comp.id);
            const mid = [(comp.endpoints.start[0] + comp.endpoints.end[0]) / 2, (comp.endpoints.start[1] + comp.endpoints.end[1]) / 2, (comp.endpoints.start[2] + comp.endpoints.end[2]) / 2];
            if (!vclose(mid, comp.center, 1)) errs.push('seg_center:' + comp.id);
          }
        } else if (comp.geometry_kind === 'box') {
          const ctr = [(comp.bbox.min[0] + comp.bbox.max[0]) / 2, (comp.bbox.min[1] + comp.bbox.max[1]) / 2, (comp.bbox.min[2] + comp.bbox.max[2]) / 2];
          if (!vclose(ctr, comp.center, TOL)) errs.push('box_center:' + comp.id);
        } else errs.push('geometry_kind:' + comp.id);
        const ev = comp.attrs && comp.attrs.decompose_offset_mm;
        if (!Array.isArray(ev) || ev.length !== 3 || ev.some(v => !Number.isFinite(v))) errs.push('decompose_offset:' + comp.id);
      }
      return errs.length ? F(errs.slice(0, 8).join(';')) : P('id/type/group/layer/几何/bbox/center/端点/attrs/display 字段完备；box 中心与 bbox 一致、oriented_segment 端点与中心一致');
    } },
    { id: 'U07', title: '构件类型字典覆盖与结构/非结构关系语义', scope: 'all', run: c => {
      const errs = [];
      for (const comp of c.model.components) {
        if (!Lib.TYPE_DEFS[comp.type]) errs.push('type:' + comp.type);
        if (comp.subgroup !== Lib.subgroupFor(comp.type)) errs.push('subgroup:' + comp.id);
      }
      const structCount = c.model.components.filter(x => x.category === 'structural').length;
      if (c.model.meta.course === 'BRDG-09' || c.model.sceneId === 'DECK') {
        if (structCount < 4) errs.push('deck_structural_too_few');
      }
      return errs.length ? F(errs.join(',')) : P(`全部构件类型在统一字典中注册（${Object.keys(Lib.TYPE_DEFS).length} 类），subgroup 一致`);
    } },
    { id: 'U08', title: '统一坐标、单位（mm）与桥面基准面一致性', scope: 'all', run: c => {
      const m = c.model, errs = [];
      if (m.layout.units !== 'mm' || m.layout.coordinate_system !== 'right-handed-z-up' || m.layout.deck_level_mm !== 0) errs.push('layout');
      const pave = c.byType(m, 'pavement_layer');
      if (pave.length) {
        for (const p of pave) if (Math.abs(p.bbox.max[2] - 0) > TOL) errs.push('pavement_top_not_deck_level:' + p.id);
      }
      const slabs = c.byType(m, 'deck_slab_panel');
      if (slabs.length) for (const s of slabs) if (!(s.bbox.max[2] < 0.5)) errs.push('slab_above_deck_level:' + s.id);
      if (m.deck_system && Math.abs(m.deck_system.deck_width_mm - m.params.deck_width_mm) > TOL) errs.push('deck_width_mismatch');
      return errs.length ? F(errs.slice(0, 6).join(';')) : P('单位 mm / 右手系 +Z 向上 / 桥面顶面基准 0；桥面板顶面 ≤ 0；桥面宽度与参数一致');
    } },
    { id: 'U09', title: '图层/拆解偏移元数据与显隐接口', scope: 'all', run: c => {
      const m = c.model, errs = [];
      for (const comp of m.components) {
        if (!(comp.layer in Lib.LAYER_EXPLODE)) errs.push('no_layer_vector:' + comp.layer);
        if (comp.attrs.decompose_offset_mm.every(v => v === 0) && comp.group !== 'environment' && comp.layer !== 'surrounding') errs.push('zero_decompose:' + comp.id);
      }
      const hidden = Model.applyVisibility(m, { layers: { pavement: false } });
      const pv = hidden.components.filter(x => x.layer === 'pavement'), other = hidden.components.filter(x => x.layer !== 'pavement');
      if (pv.some(x => x.display.visible !== false) || other.some(x => x.display.visible !== true)) errs.push('visibility');
      const ex = Model.applyExplode(m, 1);
      const moved = ex.components.filter((x, i) => vlen(vsub(x.center, m.components[i].center)) > 1).length;
      if (moved === 0) errs.push('explode_no_motion');
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`图层显隐可切换；拆解偏移接口使 ${moved} 个构件产生非零位移；explode(0) 保持原位`);
    } },
    { id: 'U10', title: '模型身份、参数绑定与确定性哈希字段', scope: 'all', run: c => {
      const m = c.model, errs = [];
      if (!/^[0-9a-f]{8}$/.test(m.hash) || !/^[0-9a-f]{8}$/.test(m.hash_full)) errs.push('hash_format');
      if (m.meta.sceneId !== m.sceneKey) errs.push('scene_binding');
      if (m.params.variant !== m.variant) errs.push('variant_binding');
      if (m.meta.variant !== m.variant) errs.push('meta_variant');
      if (m.meta.course !== B25.scenes[m.sceneKey].course) errs.push('course_binding');
      return errs.length ? F(errs.join(',')) : P(`hash=${m.hash} / hash_full=${m.hash_full}；场景/变体/课程绑定一致`);
    } },
    { id: 'U11', title: '结构构件关系覆盖（无孤立结构构件）', scope: 'all', run: c => {
      const ids = new Set(); for (const r of c.model.relations) { ids.add(r.from); ids.add(r.to); }
      const iso = c.model.components.filter(x => x.category === 'structural' && !ids.has(x.id));
      return iso.length ? F(iso.length + ' 个结构构件无任何关系: ' + iso.slice(0, 5).map(x => x.id).join(',')) : P(`全部 ${c.model.components.filter(x => x.category === 'structural').length} 个结构构件至少参与 1 条支承/连接/锚固/接口关系`);
    } },
    { id: 'U12', title: '构件参数边界（统一 bounds 与教学参数合法性）', scope: 'all', run: c => {
      const p = c.params, b = B25.bounds, errs = [];
      const chk = (k, v) => { if (Array.isArray(b[k]) && !(v >= b[k][0] && v <= b[k][1])) errs.push(`${k}:${v}`); };
      chk('deck_width_mm', p.deck_width_mm); chk('lane_count', p.lane_count); chk('pavement_thickness_mm', p.pavement_thickness_mm);
      chk('waterproof_thickness_mm', p.waterproof_thickness_mm); chk('slab_thickness_mm', p.slab_thickness_mm); chk('barrier_height_mm', p.barrier_height_mm);
      chk('girder_count', p.girder_count); if (p.road_grade != null) chk('road_grade', p.road_grade);
      if (!b.barrier_forms.includes(p.barrier_form)) errs.push('barrier_form:' + p.barrier_form);
      if (Array.isArray(p.spans_mm)) for (const s of p.spans_mm) chk('spans_mm', s);
      if (p.env_type) {
        const lo = b.river_water_level_range_mm;
        if (p.water_level_mm != null && (p.water_level_mm < lo[0] || p.water_level_mm > lo[1])) errs.push('water_level_mm:' + p.water_level_mm);
      }
      if (p.duration_s != null) chk('duration_s', p.duration_s);
      return errs.length ? F(errs.join(';')) : P('桥面宽度/车道数/铺装与防水层厚/桥面板厚/护栏高/纵梁数/跨径/纵坡/水位/时长均在 bounds 内');
    } }
  ];

  /* ===================== BRDG-09 桥面系检查 D01~D08（scope deck） ===================== */
  const DECK = [
    { id: 'D01', title: '桥面横断面宽度分解（车道+路肩+路缘石+人行道+护栏=总宽）', scope: 'deck', run: c => {
      const p = c.params, ds = c.model.deck_system, wd = ds.width_decomposition, errs = [];
      const calc = p.lane_count * p.lane_width_mm + p.median_width_mm + 2 * p.shoulder_width_mm + 2 * p.curb_width_mm + 2 * p.sidewalk_width_mm + 2 * p.barrier_width_mm;
      if (Math.abs(calc - p.deck_width_mm) > TOL) errs.push(`formula:${calc}!=${p.deck_width_mm}`);
      if (Math.abs(wd.total_mm - p.deck_width_mm) > TOL) errs.push('width_decomposition_total');
      if (wd.lane_span_mm !== p.lane_count * p.lane_width_mm) errs.push('lane_span');
      const expected = p.variant === 'wide' ? 23000 : 16000;
      if (p.deck_width_mm !== expected) errs.push('variant_width');
      const slabsW = c.byType(c.model, 'deck_slab_panel').every(s => Math.abs((s.bbox.max[1] - s.bbox.min[1]) - p.deck_width_mm) <= TOL);
      if (!slabsW) errs.push('slab_not_full_width');
      return errs.length ? F(errs.join(';')) : P(`${p.deck_width_mm} mm = ${p.lane_count}×${p.lane_width_mm} + 中央分隔带 ${p.median_width_mm} + 2×路肩 ${p.shoulder_width_mm} + 2×路缘石 ${p.curb_width_mm} + 2×人行道 ${p.sidewalk_width_mm} + 2×护栏 ${p.barrier_width_mm}`);
    } },
    { id: 'D02', title: '结构分层：铺装层 / 防水层 / 桥面板 / 纵梁 的竖向叠合与层厚', scope: 'deck', run: c => {
      const p = c.params, errs = [];
      const pv = c.byType(c.model, 'pavement_layer')[0], wp = c.byType(c.model, 'waterproof_layer')[0], sl = c.byType(c.model, 'deck_slab_panel')[0], gi = c.byType(c.model, 'deck_girder')[0];
      if (!pv || !wp || !sl || !gi) return F('缺少结构层构件');
      const seq = [pv, wp, sl, gi];
      for (let i = 0; i < seq.length - 1; i++) if (!close(seq[i].bbox.min[2], seq[i + 1].bbox.max[2])) errs.push(`gap:${seq[i].type}->${seq[i + 1].type}`);
      if (!close(pv.bbox.max[2], 0)) errs.push('pavement_top');
      if (!close(pv.bbox.max[2] - pv.bbox.min[2], p.pavement_thickness_mm)) errs.push('pavement_thickness');
      if (!close(wp.bbox.max[2] - wp.bbox.min[2], p.waterproof_thickness_mm)) errs.push('waterproof_thickness');
      if (!close(sl.bbox.max[2] - sl.bbox.min[2], p.slab_thickness_mm)) errs.push('slab_thickness');
      if (!close(gi.bbox.max[2] - gi.bbox.min[2], p.girder_depth_mm)) errs.push('girder_depth');
      return errs.length ? F(errs.join(';')) : P(`竖向叠合：铺装层 [${pv.bbox.min[2]},${pv.bbox.max[2]}] → 防水层 [${wp.bbox.min[2]},${wp.bbox.max[2]}] → 桥面板 [${sl.bbox.min[2]},${sl.bbox.max[2]}] → 纵梁 [${gi.bbox.min[2]},${gi.bbox.max[2]}]（层间贴合误差 ≤ ${TOL} mm）`);
    } },
    { id: 'D03', title: '横断面分带：护栏 / 人行道 / 路缘石 / 行车道 y 向排列无重叠', scope: 'deck', run: c => {
      const p = c.params, half = p.deck_width_mm / 2, errs = [];
      const bar = c.byType(c.model, 'barrier'), sw = c.byType(c.model, 'sidewalk'), curb = c.byType(c.model, 'curb');
      const yRange = (arr, ymin, ymax) => arr.every(x => x.bbox.min[1] >= ymin - TOL && x.bbox.max[1] <= ymax + TOL);
      const left = arr => arr.filter(x => x.center[1] < 0), right = arr => arr.filter(x => x.center[1] > 0);
      const bw = p.barrier_width_mm, swW = p.sidewalk_width_mm, cw = p.curb_width_mm;
      if (!yRange(left(bar), -half, -half + bw) || !yRange(right(bar), half - bw, half)) errs.push('barrier_zone');
      if (!yRange(left(sw), -half + bw, -half + bw + swW) || !yRange(right(sw), half - bw - swW, half - bw)) errs.push('sidewalk_zone');
      if (!yRange(left(curb), -half + bw + swW, -half + bw + swW + cw) || !yRange(right(curb), half - bw - swW - cw, half - bw - swW)) errs.push('curb_zone');
      const lamp = c.byType(c.model, 'light_pole');
      if (!lamp.length) errs.push('no_light_pole');
      return errs.length ? F(errs.join(';')) : P(`±${half} mm 半宽内：护栏 350 → 人行道 900 → 路缘石 250 → 行车道/路肩对称排布，区域互不重叠`);
    } },
    { id: 'D04', title: '桥面标线：车道分界线 / 中心线 / 边缘线 数量与位置', scope: 'deck', run: c => {
      const p = c.params, mk = c.byType(c.model, 'lane_marking'), errs = [];
      const perSpan = mk.length / 2;
      const n = p.lane_count, med = p.median_width_mm || 0;
      let expectPerSpan = 2 * Math.max(0, n / 2 - 1) + (med === 0 ? 1 : 0) + 2;
      if (perSpan !== expectPerSpan) errs.push(`count:${perSpan}!=${expectPerSpan}`);
      const laneEdge = n * p.lane_width_mm / 2 + med / 2;
      for (const x of mk) {
        if (x.attrs.marking_kind === 'edge_line' && !close(Math.abs(x.attrs.y_mm), laneEdge - 250)) errs.push('edge_line_pos');
        if (x.attrs.marking_kind === 'center_line' && med !== 0) errs.push('center_line_in_median');
        if (Math.abs(x.bbox.max[2] - p.marking_thickness_mm) > TOL) errs.push('marking_z');
      }
      return errs.length ? F(errs.slice(0, 5).join(';')) : P(`每跨 ${perSpan} 条标线（车道分界 ${2 * Math.max(0, n / 2 - 1)}、中心线 ${med === 0 ? 1 : 0}、边缘线 2），y 位置与边缘线距行车道边 250 mm 一致`);
    } },
    { id: 'D05', title: '伸缩缝数量/位置与不同桥型桥面系比较', scope: 'deck', run: c => {
      const ds = c.model.deck_system, joints = c.byType(c.model, 'expansion_joint'), errs = [];
      const supports = [0]; let acc = 0; for (const s of c.params.spans_mm) { acc += s; supports.push(acc); }
      const xs = joints.map(j => (j.bbox.min[0] + j.bbox.max[0]) / 2).sort((a, b) => a - b);
      // 梁桥：两端 + 内支点；其他桥型：仅两端（若模型存在附属则检查数量 <= 3）
      if (ds.superstructure_family === 'beam') {
        if (joints.length !== c.params.spans_mm.length + 1) errs.push('beam_joint_count:' + joints.length);
        const jw = c.params.expansion_joint_width_mm;
        const exp = [jw / 2].concat(supports.slice(1, -1), [supports[supports.length - 1] - jw / 2]);
        if (xs.length !== exp.length) errs.push(`joint_count:${xs.length}!=${exp.length}`);
        for (let i = 0; i < Math.min(xs.length, exp.length); i++) if (Math.abs(xs[i] - exp[i]) > TOL) errs.push(`joint_x:${i}:${xs[i]}!=${exp[i]}`);
      }
      const fc = ds.family_comparison;
      if (!Array.isArray(fc) || fc.length < 5) errs.push('family_comparison_few');
      const map = {}; for (const r of fc) map[r.family] = r;
      if (!map.beam || map.beam.expansion_joint_count !== 3) errs.push('beam_cmp');
      for (const f of ['cable_stayed', 'suspension', 'arch', 'rigid_frame']) if (!map[f] || map[f].expansion_joint_count !== 2) errs.push('cmp:' + f);
      return errs.length ? F(errs.join(';')) : P(`梁桥 ${joints.length} 道伸缩缝位于 x=${xs.map(Math.round).join(',')}；桥型比较覆盖 ${fc.map(r => r.family).join('/')}（梁桥 3 道，其余 2 道，教学对比）`);
    } },
    { id: 'D06', title: '桥面附属设施完整性及与主体结构的空间位置关系', scope: 'deck', run: c => {
      const p = c.params, errs = [], L = p.spans_mm.reduce((a, b) => a + b, 0), half = p.deck_width_mm / 2;
      const cnt = t => c.byType(c.model, t).length;
      const req = { pavement_layer: 8, waterproof_layer: 8, deck_slab_panel: 8, deck_girder: 8, expansion_joint: 3, barrier: 4, sidewalk: 4, curb: 4, lane_marking: 10, light_pole: 8, light_fixture: 4, traffic_sign_post: 2, traffic_sign_plate: 2, inspection_walkway: 4, cable_conduit: 4, conduit_junction: 2, approach_slab: 2 };
      for (const [t, n] of Object.entries(req)) if (cnt(t) < n) errs.push(`count:${t}:${cnt(t)}<${n}`);
      if (cnt('drainage_inlet') < 4 || cnt('drainage_pipe') < 6) errs.push('drain_few');
      const z = c.model.deck_system.z_layout_mm;
      for (const d of c.byType(c.model, 'drainage_inlet')) if (Math.abs(d.bbox.max[2]) > TOL) errs.push('inlet_top:' + d.id);
      for (const w of c.byType(c.model, 'inspection_walkway')) if (!(w.bbox.max[2] <= z.slab_bottom + TOL)) errs.push('walkway_below_slab:' + w.id);
      for (const cd of c.byType(c.model, 'cable_conduit')) if (!(cd.bbox.max[2] <= z.slab_bottom + TOL)) errs.push('conduit_below_slab:' + cd.id);
      for (const lp of c.byType(c.model, 'light_pole')) if (lp.attrs.part !== 'arm' && !(lp.bbox.max[2] >= p.light_height_mm - TOL)) errs.push('pole_height:' + lp.id);
      for (const sp of c.byType(c.model, 'traffic_sign_post')) if (Math.abs(Math.abs(sp.bbox.min[1]) - half) > p.sidewalk_width_mm) errs.push('sign_pos:' + sp.id);
      const ap = c.byType(c.model, 'approach_slab');
      if (ap.length === 2) { const xs = ap.map(a => a.center[0]).sort((a, b) => a - b); if (!(xs[0] < 0 && xs[1] > L)) errs.push('approach_ends'); }
      return errs.length ? F(errs.slice(0, 8).join(';')) : P(`铺装/防水/桥面板/纵梁/伸缩缝/护栏/人行道/路缘石/排水(${cnt('drainage_inlet')}口+${cnt('drainage_pipe')}管)/照明/标线/标志/检修通道/电缆管线/引道搭板齐备，并满足空间位置关系（排水口顶=桥面、检修通道与管线低于桥面板底、灯杆高 ${p.light_height_mm} mm、标志位于人行道、引道板位于两端）`);
    } },
    { id: 'D07', title: '桥面结构层可分层显隐、拆解和组合（铺装→防水→板→梁）', scope: 'deck', run: c => {
      const m = c.model, errs = [];
      const offs = { pavement: 3200, waterproof: 2500, deck_slab: 1700, girder: 700 };
      const ex = Model.applyExplode(m, 1);
      for (const layer of Object.keys(offs)) {
        const src = m.components.filter(x => x.layer === layer), dst = ex.components.filter(x => x.layer === layer);
        if (!src.length) { errs.push('no_layer:' + layer); continue; }
        const dz = dst[0].center[2] - src[0].center[2];
        if (Math.abs(dz - offs[layer]) > TOL) errs.push(`${layer}:dz=${dz}`);
      }
      const re = Model.applyExplode(m, 0);
      if (re.components.some((x, i) => vlen(vsub(x.center, m.components[i].center)) > 1e-9)) errs.push('explode0_not_restored');
      const vis = Model.applyVisibility(m, { layers: { waterproof: false } });
      if (vis.components.filter(x => x.layer === 'waterproof').some(x => x.display.visible) || vis.components.filter(x => x.layer === 'pavement').some(x => !x.display.visible)) errs.push('visibility_layer');
      return errs.length ? F(errs.join(';')) : P('拆解 factor=1 时铺装层抬升 3200 / 防水层 2500 / 桥面板 1700 / 纵梁 700 mm；factor=0 完全复位；可按图层单独显隐');
    } },
    { id: 'D08', title: '桥面系与下部结构（支座/墩台）空间位置关系', scope: 'deck', run: c => {
      const p = c.params, errs = [];
      const g = c.byType(c.model, 'deck_girder')[0], half = p.deck_width_mm / 2;
      for (const gi of c.byType(c.model, 'deck_girder')) {
        if (gi.bbox.min[1] < -half - TOL || gi.bbox.max[1] > half + TOL) errs.push('girder_outside_deck:' + gi.id);
        if (Math.abs(gi.bbox.max[2] - (g.bbox.max[2])) > TOL) errs.push('girder_level');
      }
      const dx = c.byType(c.model, 'deck_diaphragm');
      for (const d of dx) { if (!(d.bbox.max[2] <= g.bbox.max[2] + TOL)) errs.push('diaphragm_above_girder:' + d.id); }
      return errs.length ? F(errs.slice(0, 5).join(';')) : P(`4 片纵梁位于桥面宽度范围内并与桥面板底面贴合（纵梁顶 ${g.bbox.max[2]} mm）；横隔板位于纵梁之间且顶面不高于纵梁顶`);
    } }
  ];

  /* ===================== BRDG-10 装配检查 A01~A09（scope assembly） ===================== */
  const ASSEMBLY = [
    { id: 'A01', title: '统一装配关系体系字段完备（节点/父层级/坐标/端点/类型/约束/顺序/状态）', scope: 'assembly', run: c => {
      const asm = c.model.assembly_system, m = c.model, errs = [];
      if (asm.nodes.length !== m.components.length) errs.push(`nodes:${asm.nodes.length}!=components:${m.components.length}`);
      const ids = new Set(m.components.map(x => x.id));
      for (const n of asm.nodes) {
        if (!ids.has(n.node_id)) errs.push('node_missing_comp:' + n.node_id);
        for (const f of ['parent_id', 'world_position_mm', 'local_position_mm', 'local_frame', 'world_frame', 'explode_vector_mm', 'layer', 'type', 'order_rank']) if (n[f] === undefined) errs.push(`node_field:${n.node_id}:${f}`);
        if (!vclose(n.world_position_mm, c.byId[n.node_id].center)) errs.push('world_pos:' + n.node_id);
      }
      if (!asm.connections.length) errs.push('connections_empty');
      const types = new Set(asm.connections.map(x => x.connection_type));
      for (const t of ['bearing_seat', 'parent_child', 'surface_contact']) if (!types.has(t)) errs.push('missing_conn_type:' + t);
      const kinds = new Set(asm.connections.map(x => x.constraint.kind));
      for (const k of ['coincident', 'parent_child']) if (!kinds.has(k)) errs.push('missing_constraint:' + k);
      const v = Asm.validateAssembly(asm, m.components);
      if (!v.ok) errs.push(...v.errors.slice(0, 4));
      return errs.length ? F(errs.slice(0, 8).join(';')) : P(`${asm.nodes.length} 节点 / ${asm.connections.length} 连接；含 bearing_seat/parent_child/surface_contact 与 coincident/parent_child 约束；validateAssembly 通过（根 ${v.stats.roots} 个，最大深度 ${v.stats.max_depth}）`);
    } },
    { id: 'A02', title: '父子层级：有根树、无环、关键支承链贯通（基础→墩柱→盖梁→支座→纵梁→桥面板→附属）', scope: 'assembly', run: c => {
      const asm = c.model.assembly_system, errs = [], byId = new Map(asm.nodes.map(n => [n.node_id, n]));
      const depth = (n) => { let d = 0, cur = n; while (cur.parent_id) { cur = byId.get(cur.parent_id); if (!cur || ++d > asm.nodes.length) return -1; d++; } return d; };
      let maxD = 0; for (const n of asm.nodes) { const d = depth(n); if (d < 0) errs.push('cycle:' + n.node_id); if (d > maxD) maxD = d; }
      if (maxD < 4) errs.push('depth_too_small:' + maxD);
      const chainOf = (id) => { const names = []; let cur = byId.get(id); while (cur) { names.push(cur.type); cur = cur.parent_id ? byId.get(cur.parent_id) : null; } return names; };
      const slab = asm.nodes.find(n => n.type === 'deck_slab_panel');
      const ch = slab ? chainOf(slab.node_id) : [];
      if (!(ch.includes('deck_girder') && ch.includes('bearing_elastomeric'))) errs.push('slab_chain:' + ch.join('>'));
      const pier = asm.nodes.find(n => n.type === 'pier_cap');
      const pch = pier ? chainOf(pier.node_id) : [];
      if (!(pch.includes('pier_column') && pch.includes('pile_cap'))) errs.push('pier_chain:' + pch.join('>'));
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`父子层级无环，最大深度 ${maxD}；桥面板链 ${ch.slice(0, 4).join(' ← ')}；盖梁链 ${pch.slice(0, 4).join(' ← ')}`);
    } },
    { id: 'A03', title: '局部坐标/世界坐标一致性（派生字段自洽：world = parent.world + local；非独立几何验证）', scope: 'assembly', run: c => {
      const asm = c.model.assembly_system, byId = new Map(asm.nodes.map(n => [n.node_id, n])), errs = [];
      for (const n of asm.nodes) {
        const exp = n.parent_id ? [byId.get(n.parent_id).world_position_mm[0] + n.local_position_mm[0], byId.get(n.parent_id).world_position_mm[1] + n.local_position_mm[1], byId.get(n.parent_id).world_position_mm[2] + n.local_position_mm[2]] : n.local_position_mm;
        if (!vclose(exp, n.world_position_mm)) errs.push('local_world:' + n.node_id);
        if (!n.local_frame || !Array.isArray(n.local_frame.axes.x) || !n.world_frame || !Array.isArray(n.world_frame.axes.z)) errs.push('frame:' + n.node_id);
      }
      return errs.length ? F(errs.slice(0, 6).join(';')) : P('全部节点派生字段 world = parent.world + local（±0.5 mm），local_frame / world_frame 轴系字段完备；本项为派生字段一致性检查，不构成独立几何测量（连接端点/关键节点几何对位见 A04/A06）');
    } },
    { id: 'A04', title: '连接端点与约束满足（装配态 coincident / parent_child 偏差 ≤ TOL）', scope: 'assembly', run: c => {
      const asm = c.model.assembly_system, res = Asm.checkConstraints(asm, {});
      if (!res.ok) return F(res.violations.slice(0, 6).map(v => `${v.connection_id}:${v.distance_mm}`).join(';'));
      const badPts = asm.connections.filter(x => !Array.isArray(x.from_point_mm) || x.from_point_mm.length !== 3 || !Array.isArray(x.to_point_mm) || x.to_point_mm.length !== 3);
      return badPts.length ? F('bad_points:' + badPts.length) : P(`${res.checked} 条连接在装配状态全部满足约束（coincident/contact 端点偏差 ≤ 0.5 mm）`);
    } },
    { id: 'A05', title: '装配顺序覆盖全部节点且父先子后；拆解顺序为其严格逆序', scope: 'assembly', run: c => {
      const asm = c.model.assembly_system, errs = [], ord = asm.assembly_order, byId = new Map(asm.nodes.map(n => [n.node_id, n]));
      if (ord.length !== asm.nodes.length || new Set(ord).size !== asm.nodes.length) errs.push('order_coverage');
      const pos = new Map(ord.map((id, i) => [id, i]));
      for (const n of asm.nodes) if (n.parent_id && pos.get(n.parent_id) > pos.get(n.node_id)) errs.push('parent_after_child:' + n.node_id);
      const dis = asm.disassembly_order;
      if (dis.length !== ord.length || dis.some((id, i) => id !== ord[ord.length - 1 - i])) errs.push('disassembly_not_reverse');
      if (!asm.directions.includes('assemble') || !asm.directions.includes('disassemble')) errs.push('directions');
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`${ord.length} 个节点装配顺序父先子后（首个 ${ord[0]}，末个 ${ord[ord.length - 1]}）；拆解顺序为严格逆序；支持双向`);
    } },
    { id: 'A06', title: '关键连接节点对位：梁体-支座、支座-盖梁/台帽、桥面板-纵梁', scope: 'assembly', run: c => {
      const asm = c.model.assembly_system, byId = c.byId, errs = [];
      const seats = asm.connections.filter(x => x.connection_type === 'bearing_seat');
      if (seats.length < 8) errs.push('bearing_seat_few:' + seats.length);
      for (const s of seats) {
        const g = byId[s.from_node], b = byId[s.to_node];
        if (!g || !b) { errs.push('seat_missing'); continue; }
        if (!close(g.bbox.min[2], b.bbox.max[2])) errs.push('girder_bearing_gap:' + s.connection_id);
        if (!vclose(s.from_point_mm, s.to_point_mm)) errs.push('seat_point:' + s.connection_id);
        if (!(g.bbox.min[0] - TOL <= b.center[0] && b.center[0] <= g.bbox.max[0] + TOL)) errs.push('seat_x:' + s.connection_id);
      }
      const surf = asm.connections.filter(x => x.connection_type === 'surface_contact' && byId[x.from_node].type === 'deck_slab_panel');
      if (surf.length < 8) errs.push('slab_girder_few');
      for (const s of surf) { const g = byId[s.to_node]; if (!close(byId[s.from_node].bbox.min[2], g.bbox.max[2])) errs.push('slab_girder_gap:' + s.connection_id); }
      const caps = asm.connections.filter(x => x.connection_type === 'surface_contact' && byId[x.from_node].type === 'bearing_elastomeric');
      if (caps.length < 8) errs.push('bearing_cap_few');
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`梁体-支座 ${seats.length} 处（梁底=支座顶，偏差 ≤ 0.5 mm）；桥面板-纵梁 ${surf.length} 处；支座-盖梁/台帽 ${caps.length} 处对位满足`);
    } },
    { id: 'A07', title: '装配/拆解状态可复现（assembled / exploded / sequence / disassemble）', scope: 'assembly', run: c => {
      const asm = c.model.assembly_system, errs = [], n = asm.nodes.length;
      const a1 = Asm.setAssemblyState(asm, { mode: 'assembled' });
      if (Object.values(a1.offsets).some(o => o.some(v => v !== 0)) || a1.state_label !== 'assembled') errs.push('assembled');
      const ex = Asm.setAssemblyState(asm, { mode: 'exploded' });
      const nz = Object.values(ex.offsets).filter(o => vlen(o) > 1e-6).length;
      const expectedMovers = asm.nodes.filter(n => vlen(n.explode_vector_mm) > 1e-6).length;
      if (ex.state_label !== 'separated' || nz !== expectedMovers) errs.push(`exploded:${nz}/${expectedMovers}`);
      const s0 = Asm.setAssemblyState(asm, { mode: 'sequence', direction: 'assemble', progress: 0 });
      const s5 = Asm.setAssemblyState(asm, { mode: 'sequence', direction: 'assemble', progress: 0.5 });
      const s1 = Asm.setAssemblyState(asm, { mode: 'sequence', direction: 'assemble', progress: 1 });
      if (!(s0.assembled_count < s5.assembled_count && s5.assembled_count < s1.assembled_count)) errs.push(`assemble_progress:${s0.assembled_count}/${s5.assembled_count}/${s1.assembled_count}`);
      if (s1.assembled_count !== n || s1.state_label !== 'assembled') errs.push('assemble_end');
      const d5 = Asm.setAssemblyState(asm, { mode: 'sequence', direction: 'disassemble', progress: 0.25 });
      const a75 = Asm.setAssemblyState(asm, { mode: 'sequence', direction: 'assemble', progress: 0.75 });
      const diffNodes = Object.keys(s5.offsets).filter(id => vlen(vsub(s5.offsets[id], d5.offsets[id])) > TOL).length;
      const invErr = Object.keys(a75.offsets).filter(id => vlen(vsub(a75.offsets[id], d5.offsets[id])) > TOL).length;
      if (d5.state_label !== 'disassembling' || diffNodes < 1 || invErr > 0) errs.push(`disassemble:${d5.state_label}:diff=${diffNodes}:inverse_err=${invErr}`);
      const rex = Asm.setAssemblyState(asm, { mode: 'exploded' });
      if (JSON.stringify(rex.offsets) !== JSON.stringify(ex.offsets)) errs.push('replay_not_deterministic');
      return errs.length ? F(errs.join(';')) : P(`assembled→${n} 零偏移；exploded→${nz}/${expectedMovers} 个具有非零拆解向量的节点偏移（surrounding 层保持 0）；assemble 0/0.5/1 完成数 ${s0.assembled_count}/${s5.assembled_count}/${s1.assembled_count}；disassemble(0.25) 与 assemble(0.5) 有 ${diffNodes} 个节点偏移不同、与 assemble(0.75) 偏移差异节点数 ${invErr}（严格互逆）；重复求值完全一致`);
    } },
    { id: 'A08', title: '装配演示步骤、双向演示与关键节点放大定义', scope: 'assembly', run: c => {
      const demo = c.model.assembly_demo, errs = [];
      if (!demo) return F('缺少 assembly_demo');
      if (!demo.supported_directions.includes('assemble') || !demo.supported_directions.includes('disassemble')) errs.push('directions');
      if (demo.sequence_steps.length < 6) errs.push('steps:' + demo.sequence_steps.length);
      const modes = new Set(demo.sequence_steps.map(s => s.mode));
      for (const md of ['exploded', 'sequence', 'assembled']) if (!modes.has(md)) errs.push('mode:' + md);
      if (demo.critical_joints.length < 3) errs.push('joints');
      for (const j of demo.critical_joints) {
        if (!(j.radius_mm > 0) || !Array.isArray(j.focus_center_mm)) errs.push('joint_def:' + j.joint_id);
        for (const cid of j.components) if (!c.byId[cid]) errs.push('joint_comp:' + cid);
      }
      return errs.length ? F(errs.join(';')) : P(`${demo.sequence_steps.length} 步演示（分离→0.25→0.5→0.75→装配→拆解方向）；关键节点 ${demo.critical_joints.map(j => j.joint_id + ':' + j.name).join(' / ')}`);
    } },
    { id: 'A09', title: '装配-拆解与拆解方向互逆（按构件位姿复现拆解后再装配）', scope: 'assembly', run: c => {
      const asm = c.model.assembly_system, errs = [];
      const a = Asm.setAssemblyState(asm, { mode: 'sequence', direction: 'assemble', progress: 0.35 });
      const d = Asm.setAssemblyState(asm, { mode: 'sequence', direction: 'disassemble', progress: 0.65 });
      let same = 0;
      for (const id of Object.keys(a.offsets)) {
        if (vlen(vsub(a.offsets[id], d.offsets[id])) <= TOL) same++;
      }
      if (same < asm.nodes.length) errs.push(`inverse_mismatch:${same}/${asm.nodes.length}`);
      return errs.length ? F(errs.join(';')) : P(`disassemble(1-p) 与 assemble(p) 的节点偏移全部一致（${same}/${asm.nodes.length}），即拆解方向为装配过程的严格逆过程（x=0.35 vs 0.65 验证）`);
    } }
  ];

  /* ===================== BRDG-11 施工阶段检查 C01~C08（scope construction） ===================== */
  const CONSTRUCTION = [
    { id: 'C01', title: '施工序列数据结构完备且显式标注程序化演示（非真实仿真）', scope: 'construction', run: c => {
      const seq = c.model.construction, errs = [];
      if (!seq || !seq.sequence_id) return F('missing sequence');
      if (seq.demonstration_kind !== 'procedural_construction_demonstration') errs.push('demo_kind');
      if (seq.not_real_simulation !== true) errs.push('not_real_simulation');
      if (!(seq.duration_s > 0)) errs.push('duration');
      const req = ['stage_id', 'stage_no', 'name', 'components', 'initial_positions_mm', 'target_positions_mm', 'start_s', 'end_s', 'preconditions', 'status_initial', 'trajectory', 'transition'];
      for (const s of seq.stages) {
        for (const f of req) if (s[f] === undefined) errs.push(`field:${s.stage_id || '?'}:${f}`);
        if (s.status_initial !== 'pending') errs.push('status_initial:' + s.stage_id);
        if (!s.transition || !s.transition.type) errs.push('transition:' + s.stage_id);
      }
      if (!seq.stages.length) errs.push('stages_empty');
      const v = Seq.validateSequence(seq, c.model);
      if (!v.ok) errs.push(...v.errors.slice(0, 4));
      return errs.length ? F(errs.slice(0, 8).join(';')) : P(`${seq.stages.length} 阶段 / ${seq.duration_s} s；字段完备（阶段编号/名称/构件清单/初始与目标位置/起止时间/前置条件/初始状态/轨迹/切换逻辑）；validateSequence 通过`);
    } },
    { id: 'C02', title: '阶段顺序、时间单调不重叠、前置条件只引用更早阶段', scope: 'construction', run: c => {
      const seq = c.model.construction, errs = [];
      for (let i = 0; i < seq.stages.length; i++) {
        const s = seq.stages[i];
        if (s.stage_no !== i + 1) errs.push('stage_no:' + s.stage_id);
        if (!(s.end_s > s.start_s)) errs.push('time:' + s.stage_id);
        if (i > 0 && s.start_s < seq.stages[i - 1].end_s - 1e-9) errs.push('overlap:' + s.stage_id);
        for (const p of s.preconditions) {
          const ps = seq.stages.find(x => x.stage_id === p);
          if (!ps || ps.stage_no >= s.stage_no) errs.push(`precond:${s.stage_id}->${p}`);
          else if (ps.end_s > s.start_s + 1e-9) errs.push(`precond_unfinished:${s.stage_id}->${p}`);
        }
      }
      if (seq.stages[seq.stages.length - 1].end_s > seq.duration_s + 1e-9) errs.push('beyond_duration');
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`阶段时间轴 ${seq.stages.map(s => `${s.stage_no}:${s.start_s}-${s.end_s}s`).join(' → ')}；无重叠、前置阶段在开工前完成`);
    } },
    { id: 'C03', title: '构件唯一归属阶段；目标位置=模型静止位；非空阶段含真实位移', scope: 'construction', run: c => {
      const seq = c.model.construction, owner = new Map(), errs = [];
      for (const s of seq.stages) {
        let moving = 0;
        for (const cid of s.components) {
          if (owner.has(cid)) errs.push('multi_stage:' + cid);
          owner.set(cid, s.stage_id);
          const comp = c.byId[cid];
          if (!comp) { errs.push('missing:' + cid); continue; }
          const ini = s.initial_positions_mm[cid], tgt = s.target_positions_mm[cid];
          if (!vclose(tgt, comp.center)) errs.push('target_not_rest:' + cid);
          if (vlen(vsub(tgt, ini)) > 1) moving++;
        }
        if (s.components.length && moving === 0) errs.push('stage_no_motion:' + s.stage_id);
      }
      if (owner.size < 4) errs.push('too_few_staged_components');
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`${owner.size} 个构件分布在 ${seq.stages.length} 个阶段，每个构件仅属 1 个阶段；全部 target 与模型静止位一致（±0.5 mm）；有构件阶段均含初始≠目标位移`);
    } },
    { id: 'C04', title: '构件运动轨迹类型合法，吊装轨迹具备起升/平移/下落分段参数', scope: 'construction', run: c => {
      const seq = c.model.construction, errs = [], kinds = new Set();
      for (const s of seq.stages) {
        const k = s.trajectory && s.trajectory.kind;
        if (!Seq.TRAJECTORY_KINDS.includes(k)) errs.push('kind:' + s.stage_id);
        kinds.add(k);
        if (k === 'lift_travel_lower' && !(s.trajectory.lift_height_mm > 0)) errs.push('lift:' + s.stage_id);
        if (k === 'waypoints') errs.push('waypoints_not_expected');
      }
      if (!kinds.has('lift_travel_lower')) errs.push('no_lift_trajectory');
      return errs.length ? F(errs.join(';')) : P(`轨迹类型：${[...kinds].join('/')}；lift_travel_lower 阶段均定义 lift_height_mm > 0（0–0.25 起升 / 0.25–0.65 平移 / 0.65–0.8 悬停 / 0.8–1 下落）`);
    } },
    { id: 'C05', title: '阶段切换逻辑：t=0 首阶段激活，末时刻全部完成，状态随 t 单调', scope: 'construction', run: c => {
      const seq = c.model.construction, errs = [];
      const at = (t) => Seq.evaluateSequence(seq, t);
      const r0 = at(0);
      if (r0.active_stage !== seq.stages[0].stage_id && r0.stages[seq.stages[0].stage_id].status !== 'complete') errs.push('t0_active:' + r0.active_stage);
      let prevCompleted = 0;
      for (let i = 0; i <= 20; i++) {
        const t = seq.duration_s * i / 20;
        const r = at(t);
        const done = r.completed_stage_ids.length;
        if (done < prevCompleted) errs.push('non_monotonic_completed:' + t);
        prevCompleted = done;
      }
      const rEnd = at(seq.duration_s);
      if (rEnd.completed_stage_ids.length !== seq.stages.length) errs.push('end_not_all_complete:' + rEnd.completed_stage_ids.length);
      for (const s of seq.stages) {
        const mid = (s.start_s + s.end_s) / 2;
        const rs = at(mid).stages[s.stage_id];
        if (rs.status !== 'active') errs.push(`mid_not_active:${s.stage_id}:${mid}`);
        if (!(rs.progress > 0 && rs.progress < 1)) errs.push(`mid_progress:${s.stage_id}:${rs.progress}`);
      }
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`t=0 首阶段 ${seq.stages[0].stage_id} 激活；各阶段中点状态 active 且 0<progress<1；t=${seq.duration_s}s 全部 ${seq.stages.length} 阶段 complete；完成数单调不减`);
    } },
    { id: 'C06', title: '构件运动起终点正确（初始位=阶段初始位置，终点=静止位）且轨迹连续无跳变', scope: 'construction', run: c => {
      const seq = c.model.construction, errs = [];
      for (const s of seq.stages) {
        for (const cid of s.components) {
          const comp = c.byId[cid];
          if (!comp) { errs.push('missing_comp:' + s.stage_id + ':' + cid); continue; }
          const pEnd = Seq.trajectoryPosition(s, cid, 1), pStart = Seq.trajectoryPosition(s, cid, 0);
          if (!vclose(pStart, s.initial_positions_mm[cid], 1)) errs.push('traj_start:' + s.stage_id + ':' + cid);
          if (!vclose(pEnd, s.target_positions_mm[cid], 1)) errs.push('traj_end:' + s.stage_id + ':' + cid);
          if (!vclose(pEnd, comp.center, 1)) errs.push('traj_rest:' + s.stage_id + ':' + cid);
        }
      }
      const dt = 0.05; let maxStep = 0, maxId = '', prev = null;
      const over = [];
      const ownerStage = new Map();
      for (const s of seq.stages) for (const cid of s.components) ownerStage.set(cid, s);
      for (let t = 0; t <= seq.duration_s + 1e-9; t += dt) {
        const r = Seq.evaluateSequence(seq, Math.min(t, seq.duration_s));
        if (prev) {
          for (const [cid, st] of Object.entries(r.component_states)) {
            const ps = prev.component_states[cid];
            if (!ps) continue;
            const d = vlen(vsub(st.position_mm, ps.position_mm));
            if (d > maxStep) { maxStep = d; maxId = cid; }
            const s = ownerStage.get(cid);
            if (!s || d < 1e-9) continue;
            const win = (s.component_windows || {})[cid] || [0, 1];
            const winLen = Math.max(1e-6, (s.end_s - s.start_s) * (win[1] - win[0]));
            const ini = s.initial_positions_mm[cid], tgt = s.target_positions_mm[cid];
            let peakPerCp;
            if (s.trajectory.kind === 'lift_travel_lower') {
              const lift = Number(s.trajectory.lift_height_mm || 0);
              const zMax = Math.max(ini[2], tgt[2]) + lift;
              const v1 = (zMax - ini[2]) / 0.25; /* 起升段 0–0.25 */
              const v2 = Math.hypot(tgt[0] - ini[0], tgt[1] - ini[1]) / 0.40; /* 平移段 0.25–0.65 */
              const v3 = (zMax - tgt[2]) / 0.20; /* 下落段 0.80–1.00 */
              peakPerCp = Math.max(v1, v2, v3) * 1.5; /* smoothstep 最大导数 1.5 */
            } else peakPerCp = vlen(vsub(tgt, ini)) * 1.5;
            const limit = peakPerCp * dt / winLen + 5;
            if (d > limit) over.push(`${cid}:${d.toFixed(0)}>${limit.toFixed(0)}`);
          }
        }
        prev = r;
      }
      if (over.length) errs.push('jump:' + over.slice(0, 3).join(','));
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`各阶段全部参与构件轨迹 p=0 等于初始位置、p=1 等于目标位置=构件静止位；Δt=0.05 s 采样最大单步位移 ${maxStep.toFixed(1)} mm（${maxId}），每构件单步位移不超过按其轨迹总行程/窗口时长推导的解析上限（×1.7 平滑系数 + 5 mm）`);
    } },
    { id: 'C07', title: '施工阶段运动为真实构件位移（非镜头/非静态）：逐阶段采样验证位移发生', scope: 'construction', run: c => {
      const seq = c.model.construction, errs = [], movedStages = [];
      for (const s of seq.stages) {
        if (!s.components.length) continue;
        let moved = 0;
        const span = s.end_s - s.start_s;
        for (const cid of s.components) {
          const ini = s.initial_positions_mm[cid], tgt = s.target_positions_mm[cid];
          if (vlen(vsub(tgt, ini)) <= 1) continue;
          let maxD = 0, hitMid = false;
          for (let i = 0; i <= 100; i++) {
            const t = s.start_s + span * i / 100;
            const st = Seq.evaluateSequence(seq, t).component_states[cid];
            const d0 = vlen(vsub(st.position_mm, ini)), d1 = vlen(vsub(st.position_mm, tgt));
            if (d0 > maxD) maxD = d0;
            if (d0 > 1 && d1 > 1) hitMid = true;
          }
          /* 窗口内既出现中间位（初始≠当前≠目标）又存在位移，计为一个真实运动构件 */
          if (hitMid && maxD > 1) moved++;
        }
        if (moved > 0) movedStages.push(`${s.stage_no}:${moved}`);
        if (s.components.length && moved === 0) errs.push('no_motion:' + s.stage_id);
      }
      if (movedStages.length < 2) errs.push('too_few_moving_stages');
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`各阶段 101 点时间采样中存在中间位（初始≠当前≠目标）且有位移的构件数：${movedStages.join(' / ')}；位移直接作用于构件 position_mm（与镜头无关）`);
    } },
    { id: 'C08', title: '施工阶段覆盖代表性桥型（梁桥 / 斜拉桥 / 综合片段）且阶段名称与内容对应', scope: 'construction', run: c => {
      const seq = c.model.construction, errs = [];
      const kind = seq.kind;
      const names = seq.stages.map(s => s.name).join('|');
      if (seq.sequence_id.startsWith('CONB-')) {
        if (!/基础/.test(names) || !/桥墩/.test(names) || !/支座/.test(names) || !/梁体/.test(names) || !/横向连接/.test(names) || !/桥面系/.test(names)) errs.push('beam_stage_names');
        if (seq.stages.length !== 6) errs.push('beam_stage_count');
      } else if (seq.sequence_id.startsWith('CONC-')) {
        if (!/基础/.test(names) || !/索塔/.test(names) || !/主梁节段/.test(names) || !/斜拉索/.test(names) || !/索力调整/.test(names) || !/合龙/.test(names)) errs.push('cs_stage_names');
        if (seq.stages.length !== 6) errs.push('cs_stage_count');
        const segStage = seq.stages.find(s => /主梁节段/.test(s.name));
        if (segStage) {
          const order = segStage.components.map(id => Number(id.match(/SEG-(\d+)/)[1]));
          if (!order.includes(1) || order.some((v, i) => i > 0 && v === order[i - 1])) errs.push('segment_order');
        }
      } else if (seq.sequence_id.startsWith('CMP-')) {
        if (seq.stages.length !== 2) errs.push('cmp_stage_count');
      } else errs.push('unknown_kind');
      return errs.length ? F(errs.join(';')) : P(`sequence kind=${kind}；阶段：${seq.stages.map(s => s.name.slice(0, 18)).join(' → ')}`);
    } }
  ];

  /* ===================== BRDG-13 动画时间轴检查 T01~T09（scope animation） ===================== */
  const ANIMATION = [
    { id: 'T01', title: '动画时间轴元数据、关键帧合法性与验证结果', scope: 'animation', run: c => {
      const tl = c.model.animation, errs = [];
      if (!tl || tl.schema !== 'generic-kinematics-timeline-v1') errs.push('schema');
      if (!(tl.duration_s > 0) || !(tl.fps >= 24)) errs.push('duration_or_fps');
      if (!Array.isArray(tl.tracks) || tl.tracks.length < 2) errs.push('tracks_few');
      const v = Kin.validateTimeline(tl, c.model);
      if (!v.ok) errs.push(...v.errors.slice(0, 6));
      for (const tr of tl.tracks) {
        if (!Kin.INTERPOLATIONS.includes(tr.interpolation)) errs.push('interp:' + tr.track_id);
        const kf = tr.keyframes;
        if (kf.length < 2) errs.push('kf_few:' + tr.track_id);
        if (kf[0].t_s !== 0 || Math.abs(kf[kf.length - 1].t_s - tl.duration_s) > 1e-6) errs.push('kf_range:' + tr.track_id);
        for (let i = 1; i < kf.length; i++) if (!(kf[i].t_s > kf[i - 1].t_s)) errs.push('kf_nonmono:' + tr.track_id);
      }
      return errs.length ? F(errs.slice(0, 8).join(';')) : P(`${tl.duration_s}s / ${tl.fps}fps；${tl.tracks.length} 轨道（${v.stats.object_tracks} 物体 + ${v.stats.camera_tracks} 镜头），${v.stats.moving_object_tracks} 条物体轨含位移；关键帧 t=0 起、t=duration 止且单调`);
    } },
    { id: 'T02', title: '镜头轨道与物体轨道分离（kind=camera vs kind=object）', scope: 'animation', run: c => {
      const tl = c.model.animation, errs = [];
      const cam = tl.tracks.filter(t => t.kind === 'camera'), obj = tl.tracks.filter(t => t.kind === 'object');
      if (!cam.length) errs.push('no_camera_track');
      if (obj.length < 2) errs.push('object_tracks_few');
      for (const t of cam) { if (t.target_id !== 'CAMERA-MAIN') errs.push('cam_target:' + t.track_id); for (const k of t.keyframes) if (!Array.isArray(k.position_mm) || !Array.isArray(k.target_mm)) errs.push('cam_kf:' + t.track_id); }
      for (const t of obj) {
        if (t.target_id === 'CAMERA-MAIN') errs.push('obj_is_camera:' + t.track_id);
        if (!c.byId[t.target_id]) errs.push('obj_target_missing:' + t.target_id);
        for (const k of t.keyframes) if (!Array.isArray(k.offset_mm) || k.offset_mm.length !== 3) errs.push('obj_kf:' + t.track_id);
      }
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`镜头轨 ${cam.length} 条（CAMERA-MAIN，position_mm/target_mm）；物体轨 ${obj.length} 条指向真实构件（offset_mm）；两类轨道结构完全分离`);
    } },
    { id: 'T03', title: '真实构件运动：单构件位移轨迹（起点/终点为静止位，中途发生位移）', scope: 'animation', run: c => {
      const tl = c.model.animation, errs = [], single = tl.tracks.filter(t => t.kind === 'object' && t.role === 'single_component_motion');
      if (!single.length) errs.push('no_single_track');
      const tr = single[0];
      if (!tr) return F('no single track');
      const id = tr.target_id, comp = c.byId[id];
      const r0 = Kin.evaluateTimeline(tl, 0), rEnd = Kin.evaluateTimeline(tl, tl.duration_s);
      if (!vclose(r0.object_offsets[id], [0, 0, 0], 1)) errs.push('t0_offset');
      if (!vclose(rEnd.object_offsets[id], [0, 0, 0], 1)) errs.push('tEnd_offset');
      let maxD = 0, tMax = 0;
      for (let i = 1; i < 60; i++) { const t = tl.duration_s * i / 60; const o = Kin.evaluateTimeline(tl, t).object_offsets[id]; const d = vlen(o); if (d > maxD) { maxD = d; tMax = t; } }
      if (maxD < 500) errs.push('max_displacement:' + maxD);
      if (!comp) errs.push('missing_comp');
      return errs.length ? F(errs.join(';')) : P(`单构件 ${id}：t=0 与 t=${tl.duration_s}s 偏移为 0；t≈${tMax.toFixed(1)}s 最大位移 ${maxD.toFixed(0)} mm（${comp.type}）`);
    } },
    { id: 'T04', title: '多构件协同运动（同组至少 2 个构件同步同位移向量）', scope: 'animation', run: c => {
      const tl = c.model.animation, errs = [], groups = {};
      for (const t of tl.tracks) if (t.kind === 'object' && t.coordinated_group) (groups[t.coordinated_group] = groups[t.coordinated_group] || []).push(t);
      const qualified = [];
      for (const [g, arr] of Object.entries(groups)) {
        if (arr.length < 2) continue;
        let maxDiff = 0, maxDisp = 0;
        for (let i = 1; i < 40; i++) {
          const t = tl.duration_s * i / 40;
          const r = Kin.evaluateTimeline(tl, t);
          const base = r.object_offsets[arr[0].target_id];
          maxDisp = Math.max(maxDisp, vlen(base));
          for (const tr of arr.slice(1)) maxDiff = Math.max(maxDiff, vlen(vsub(r.object_offsets[tr.target_id], base)));
        }
        if (maxDiff > TOL) errs.push(`group_desync:${g}:${maxDiff}`);
        if (maxDisp > 500) qualified.push(`${g}(${arr.length}件,Δ=${maxDisp.toFixed(0)}mm)`);
      }
      if (!qualified.length) errs.push('no_coordinated_group_with_motion');
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`协同组：${qualified.join(' / ')}；同组各时刻位移差 ≤ ${TOL} mm`);
    } },
    { id: 'T05', title: '结构拆解与组合：至少一组构件抬升→保持→回装归零', scope: 'animation', run: c => {
      const tl = c.model.animation, errs = [], found = [];
      for (const t of tl.tracks) {
        if (t.kind !== 'object') continue;
        if (t.role !== 'multi_component_coordinated' && t.role !== 'layer_reveal') continue;
        const zs = t.keyframes.map(k => k.offset_mm[2]);
        const peak = Math.max(...zs), last = zs[zs.length - 1], first = zs[0];
        if (peak > 500 && first === 0 && last === 0) found.push(t.target_id);
        else errs.push('no_cycle:' + t.track_id);
      }
      if (!found.length) errs.push('no_explode_reassemble');
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`拆解-回装循环的构件：${found.length} 个（如 ${found.slice(0, 3).join(', ')}）；关键帧 z 偏移 0 → 峰值 → 0`);
    } },
    { id: 'T06', title: '约束跟随（fixed_offset）：激活窗口内随动，窗口外按自身轨道，边界连续', scope: 'animation', run: c => {
      const tl = c.model.animation, errs = [];
      if (!tl.constraints || !tl.constraints.length) return F('no_constraints');
      const con = tl.constraints[0], win = con.active_window_s;
      for (const t of [win[0] + (win[1] - win[0]) * 0.25, win[0] + (win[1] - win[0]) * 0.5, win[0] + (win[1] - win[0]) * 0.75]) {
        const r = Kin.evaluateTimeline(tl, t);
        if (!r.active_constraints.includes(con.constraint_id)) errs.push('not_active:' + t);
        const lead = r.object_offsets[con.leader_id], fol = r.object_offsets[con.follower_id];
        const diff = vlen(vsub(fol, [lead[0] + con.offset_mm[0], lead[1] + con.offset_mm[1], lead[2] + con.offset_mm[2]]));
        if (diff > TOL) errs.push(`follow_err:${t}:${diff.toFixed(2)}`);
      }
      const before = Kin.evaluateTimeline(tl, Math.max(0, win[0] - 0.05));
      if (before.active_constraints.includes(con.constraint_id)) errs.push('active_before_window');
      const beforeOff = before.object_offsets[con.follower_id];
      const edge = Kin.evaluateTimeline(tl, win[0]);
      const edgeDiff = vlen(vsub(edge.object_offsets[con.follower_id], beforeOff));
      if (edgeDiff > TOL) errs.push('discontinuity_at_window_start:' + edgeDiff.toFixed(1));
      const afterT = Math.min(tl.duration_s, win[1] + 0.05);
      const after = Kin.evaluateTimeline(tl, afterT);
      if (afterT > win[1] + 1e-9 && after.active_constraints.includes(con.constraint_id)) errs.push('active_after_window');
      const edgeEnd = Kin.evaluateTimeline(tl, win[1]);
      const edgeEndDiff = vlen(vsub(edgeEnd.object_offsets[con.follower_id], after.object_offsets[con.follower_id]));
      if (afterT > win[1] + 1e-9 && edgeEndDiff > TOL) errs.push('discontinuity_at_window_end:' + edgeEndDiff.toFixed(1));
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`约束 ${con.constraint_id}：leader=${con.leader_id} follower=${con.follower_id}，窗口 [${win[0]},${win[1]}] s 内偏移差 ≤ ${TOL} mm；窗口前后未激活；窗口起点边界位移跳变 ${edgeDiff.toFixed(3)} mm，窗口终点边界位移跳变 ${edgeEndDiff.toFixed(3)} mm`);
    } },
    { id: 'T07', title: '事件触发与阶段切换（phase / stage_switch / explode / camera_motion）', scope: 'animation', run: c => {
      const tl = c.model.animation, errs = [];
      if (!Array.isArray(tl.events) || tl.events.length < 3) return F('events_few');
      for (let i = 1; i < tl.events.length; i++) if (tl.events[i].t_s < tl.events[i - 1].t_s) errs.push('event_order');
      const types = new Set(tl.events.map(e => e.type));
      if (!types.has('phase')) errs.push('no_phase');
      const r0 = Kin.evaluateTimeline(tl, 0);
      if (!r0.current_phase) errs.push('no_phase_at_0');
      if (r0.fired_events.length < 1) errs.push('no_event_at_0');
      const rEnd = Kin.evaluateTimeline(tl, tl.duration_s);
      if (rEnd.fired_events.length !== tl.events.length) errs.push(`end_events:${rEnd.fired_events.length}/${tl.events.length}`);
      const mid = Kin.evaluateTimeline(tl, tl.duration_s * 0.5);
      if (!(mid.fired_events.length > r0.fired_events.length && mid.fired_events.length <= tl.events.length)) errs.push('mid_events');
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`${tl.events.length} 个事件（${[...types].join('/')}）按时间排序；t=0 触发 ${r0.fired_events.length} 个，t=mid ${mid.fired_events.length} 个，t=duration 全部触发；当前阶段可查询`);
    } },
    { id: 'T08', title: '镜头运动与物体运动可分别控制（cameraMotion 开关互不影响）', scope: 'animation', run: c => {
      const tl = c.model.animation, errs = [];
      const t1 = tl.duration_s * 0.35, t2 = tl.duration_s * 0.7;
      const a = Kin.evaluateTimeline(tl, t1), b = Kin.evaluateTimeline(tl, t2);
      if (!a.camera.defined || !b.camera.defined) errs.push('camera_not_defined');
      if (vlen(vsub(a.camera.position_mm, b.camera.position_mm)) < 1) errs.push('camera_static');
      const noCam = Kin.evaluateTimeline(tl, t1, { cameraMotion: false });
      if (!noCam.camera.disabled || noCam.camera.position_mm !== null) errs.push('camera_not_disabled');
      if (JSON.stringify(noCam.object_offsets) !== JSON.stringify(a.object_offsets)) errs.push('object_offsets_changed_by_camera_flag');
      const noObj = Kin.evaluateTimeline(tl, t1, { cameraMotion: true, objectMotion: false });
      if (!noObj.object_motion_disabled) errs.push('object_motion_flag_missing');
      if (Object.values(noObj.object_offsets).some(o => vlen(o) > 1e-9)) errs.push('object_offsets_not_rest_when_disabled');
      if (JSON.stringify(noObj.camera.position_mm) !== JSON.stringify(a.camera.position_mm)) errs.push('camera_changed_by_object_flag');
      return errs.length ? F(errs.join(';')) : P('cameraMotion=false 仅禁用镜头并保持物体偏移不变；objectMotion=false 仅将物体偏移置零并保持镜头位姿不变；镜头位姿随 t 变化');
    } },
    { id: 'T09', title: '动画边界与播放控制（t 越界钳制、确定性复现、事件不重复触发）', scope: 'animation', run: c => {
      const tl = c.model.animation, errs = [];
      const b4 = Kin.evaluateTimeline(tl, -5), aft = Kin.evaluateTimeline(tl, tl.duration_s + 10);
      if (b4.t !== 0) errs.push('clamp_before');
      if (Math.abs(aft.t - tl.duration_s) > 1e-6) errs.push('clamp_after');
      const x = Kin.evaluateTimeline(tl, 3.21), y = Kin.evaluateTimeline(tl, 3.21);
      if (JSON.stringify(x) !== JSON.stringify(y)) errs.push('not_deterministic');
      if (JSON.stringify(Kin.evaluateTimeline(tl, 0).object_offsets) !== JSON.stringify(b4.object_offsets)) errs.push('t0_rest');
      return errs.length ? F(errs.join(';')) : P('t<0 钳制为 0、t>duration 钳制为 duration；同一 t 重复求值结果逐字节一致；t=0 所有物体偏移为 0');
    } }
  ];

  /* ===================== BRDG-12 环境检查 E01~E08（scope env） ===================== */
  const ENVCHK = [
    { id: 'E01', title: '地形为三维实体分块（≥3 段、x 连续、存在起伏，非平面背景）', scope: 'env', run: c => {
      const env = c.model.environment, terr = env.terrain, errs = [];
      const v = Terrain.validateTerrain(terr);
      if (!v.ok) errs.push(...v.errors.slice(0, 5));
      const patches = c.byType(c.model, 'terrain_patch');
      if (patches.length !== terr.profile.length) errs.push('patch_count_mismatch');
      if (patches.length !== env.terrain_ids.length) errs.push('terrain_ids_mismatch');
      for (const p of patches) {
        const thk = p.bbox.max[2] - p.bbox.min[2];
        if (!(thk > 0)) errs.push('flat_patch:' + p.id);
        if (p.bbox.max[1] - p.bbox.min[1] !== terr.y_half_mm * 2) errs.push('y_half:' + p.id);
      }
      if (v.stats.max_top_z_mm - v.stats.min_top_z_mm <= 0) errs.push('no_relief');
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`地形 ${patches.length} 段实体（顶层 ${v.stats.min_top_z_mm}..${v.stats.max_top_z_mm} mm，厚度 ${terr.thickness_mm} mm，y 向 ±${terr.y_half_mm} mm），x 向连续无断缝，有真实起伏`);
    } },
    { id: 'E02', title: '河流水域：河床 / 河岸 / 水面体存在，水位介于河床与岸顶之间', scope: 'env', run: c => {
      const env = c.model.environment, r = env.river, errs = [];
      const bed = c.byType(c.model, 'riverbed'), banks = c.byType(c.model, 'river_bank'), water = c.byType(c.model, 'water_surface');
      if (bed.length !== 1) errs.push('bed:' + bed.length);
      if (banks.length !== 2) errs.push('banks:' + banks.length);
      if (water.length !== 1) errs.push('water:' + water.length);
      if (!(r.riverbed_level_mm < r.water_level_mm && r.water_level_mm < r.bank_top_level_mm)) errs.push('level_order');
      if (!(r.water_fill_ratio > 0 && r.water_fill_ratio < 1)) errs.push('fill_ratio');
      if (bed.length && !close(bed[0].bbox.max[2], r.riverbed_level_mm)) errs.push('bed_top');
      if (water.length && !close(water[0].bbox.max[2], r.water_level_mm)) errs.push('water_top');
      if (water.length && !(water[0].display.opacity < 1)) errs.push('water_opacity');
      if (env.river_ids.length !== 4) errs.push('river_ids:' + env.river_ids.length);
      return errs.length ? F(errs.join(';')) : P(`河床(顶 ${r.riverbed_level_mm}) < 水面(顶 ${r.water_level_mm}，宽 ${Math.round(r.water_width_mm)} mm，半透明) < 岸顶(${r.bank_top_level_mm})；河岸 2 段斜坡；center_x=${r.center_x_mm} mm`);
    } },
    { id: 'E03', title: '桥梁跨越河道：桥面/梁底高于水面（几何净空）且桥墩与水域空间关系正确', scope: 'env', run: c => {
      const env = c.model.environment, r = env.river, errs = [];
      const L = c.params.spans_mm.reduce((a, b) => a + b, 0);
      if (!(r.x_min_mm < L && r.x_max_mm > 0)) errs.push('river_outside_bridge');
      const girder = c.byType(c.model, 'deck_girder').slice().sort((a, b) => a.bbox.min[2] - b.bbox.min[2])[0];
      if (!girder) errs.push('no_girder');
      else if (!(girder.bbox.min[2] > r.water_level_mm)) errs.push(`clearance:${girder.bbox.min[2]}<=${r.water_level_mm}`);
      const piers = env.spatial.pier_in_water;
      if (env.env_type === 'plain_river' || env.env_type === 'urban') {
        if (!piers.some(p => p.in_water)) errs.push('no_pier_in_water');
      } else if (env.env_type === 'valley') {
        if (piers.some(p => p.in_water)) errs.push('valley_pier_in_water_unexpected');
        for (const p of piers) if (!(p.x_mm > 0 && p.x_mm < L)) errs.push('valley_pier_outside');
      }
      return errs.length ? F(errs.join(';')) : P(`河道 x∈[${Math.round(r.x_min_mm)},${Math.round(r.x_max_mm)}] 与桥梁 x∈[0,${L}] 相交；梁底 ${girder ? girder.bbox.min[2] : '?'} mm 高于水面 ${r.water_level_mm} mm（净空 ${girder ? (girder.bbox.min[2] - r.water_level_mm) : '?'} mm，仅几何示意）；桥墩入水判定：${piers.map(p => p.tag + '=' + p.in_water).join(', ')}`);
    } },
    { id: 'E04', title: '桥梁基础与地形融合：基础底嵌入地形、桥面板不穿地', scope: 'env', run: c => {
      const env = c.model.environment, terr = env.terrain, river = env.river, errs = [], structs = [];
      for (const id of env.structure_refs.foundations) {
        const comp = c.byId[id]; if (!comp) continue;
        const x = comp.center[0];
        const inRiver = x >= river.x_min_mm && x <= river.x_max_mm;
        if (inRiver && env.env_type !== 'valley') {
          /* 水中基础：与河床顶面（而非两岸阶地）比较，采用河流模块的河床标高 */
          if (!(comp.bbox.min[2] <= river.riverbed_level_mm + 0.5)) errs.push(`${id}:floating_above_riverbed:${comp.bbox.min[2]}>${river.riverbed_level_mm}`);
        } else {
          const ground = Terrain.terrainHeightAt(terr, x);
          const res = Terrain.fitStructuresToTerrain(terr, [{ id, kind: 'foundation', x_mm: x, z_bottom_mm: comp.bbox.min[2] }]);
          if (!res.ok) errs.push(...res.issues.slice(0, 3).map(i => `${i.id}:${i.issue}`));
        }
        structs.push({ id, kind: 'foundation', x_mm: x, z_bottom_mm: comp.bbox.min[2] });
      }
      for (const id of env.structure_refs.decks) {
        const comp = c.byId[id]; if (!comp) continue;
        structs.push({ id, kind: 'deck', x_mm: comp.center[0], z_bottom_mm: comp.bbox.min[2] });
        const res = Terrain.fitStructuresToTerrain(terr, [{ id, kind: 'deck', x_mm: comp.center[0], z_bottom_mm: comp.bbox.min[2] }]);
        if (!res.ok) errs.push(...res.issues.slice(0, 3).map(i => `${i.id}:${i.issue}`));
      }
      if (!env.structure_refs.foundations.length) errs.push('no_foundation_refs');
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`检查 ${structs.length} 个结构（${structs.filter(x => x.kind === 'foundation').length} 基础 + ${structs.filter(x => x.kind === 'deck').length} 桥面板）：陆上基础底 ≤ 地形顶面；水中基础（河槽范围内）底 ≤ 河床顶面（河流模块标高 ${river.riverbed_level_mm}）；桥面板底 > 地形顶面（不穿地）`);
    } },
    { id: 'E05', title: '桥头引道与桥面衔接：中心高程对齐、行车道宽度一致、纵坡/横坡在边界内', scope: 'env', run: c => {
      const env = c.model.environment, p = c.params, errs = [];
      const L = p.spans_mm.reduce((a, b) => a + b, 0);
      const left = env.roads.left, right = env.roads.right;
      if (Math.abs(Road.roadZAtX(left, 0)) > TOL) errs.push('left_bridge_end_z:' + Road.roadZAtX(left, 0));
      if (Math.abs(Road.roadZAtX(right, L)) > TOL) errs.push('right_bridge_end_z:' + Road.roadZAtX(right, L));
      const deckPaved = p.deck_width_mm - 2 * p.barrier_width_mm - 2 * p.sidewalk_width_mm;
      if (Math.abs(left.cross_section.total_width_mm - deckPaved) > TOL) errs.push(`width:${left.cross_section.total_width_mm}!=${deckPaved}`);
      const gb = B25.bounds.road_grade;
      for (const rd of [left, right]) {
        if (!(Math.abs(rd.grade) <= gb[1] + 1e-9)) errs.push('grade_bounds:' + rd.grade);
        if (!(rd.cross_slope > 0)) errs.push('cross_slope');
        for (const seg of rd.segments) if (seg.kind !== 'lane') continue;
      }
      if (env.roads.ids.left.length < 8 || env.roads.ids.right.length < 8) errs.push('road_ids_few');
      const rel = c.model.relations.filter(r => r.contact === 'approach_interface');
      if (rel.length < 2) errs.push('approach_rel_few:' + rel.length);
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`左引道 x∈[${left.x_from_mm},${left.x_to_mm}] 纵坡 ${(left.grade * 100).toFixed(2)}%，右引道 x∈[${right.x_from_mm},${right.x_to_mm}] 纵坡 ${(right.grade * 100).toFixed(2)}%；桥端中心高程=0（桥面基准，误差 ≤ 0.5 mm）；路幅 ${left.cross_section.total_width_mm} mm = 桥面行车道宽；横坡 left=${left.cross_slope} / right=${right.cross_slope}；引道-桥台接口关系 ${rel.length} 条`);
    } },
    { id: 'E06', title: '引道与地形关系：引道外端落在地形上、沿程不埋入地形', scope: 'env', run: c => {
      const env = c.model.environment, terr = env.terrain, errs = [];
      for (const [name, rd] of [['left', env.roads.left], ['right', env.roads.right]]) {
        const outerX = name === 'left' ? rd.x_from_mm : rd.x_to_mm;
        const g = Terrain.terrainHeightAt(terr, outerX);
        if (g == null) { errs.push('outer_outside_terrain:' + name); continue; }
        const rz = Road.roadZAtX(rd, outerX);
        if (rz < g - TOL) errs.push(`${name}_outer_below_terrain:${rz}<${g}`);
        if (Math.abs(rz - g) > 1) errs.push(`${name}_outer_not_on_terrain:${rz}!=${g}`);
        for (let i = 0; i <= 10; i++) {
          const x = rd.x_from_mm + (rd.x_to_mm - rd.x_from_mm) * i / 10;
          const tg = Terrain.terrainHeightAt(terr, x);
          if (tg == null) continue;
          if (Road.roadZAtX(rd, x) < tg - TOL - 300) errs.push(`${name}_buried_at_${Math.round(x)}`);
        }
      }
      return errs.length ? F(errs.slice(0, 6).join(';')) : P('左/右引道外端高程与所在位置地形顶面一致（±1 mm）；沿程采样 11 点路面中心不低于地形（扣除基层厚度容差 300 mm 后无埋入）');
    } },
    { id: 'E07', title: '周边环境配置（植被 / 边坡防护 / 建筑 / 路灯 / 交叉道路 / 隧道洞门）', scope: 'env', run: c => {
      const env = c.model.environment, p = c.params, errs = [], s = env.surrounding_ids;
      const treesN = 2 * Math.floor(Number(p.tree_count_per_side || 0));
      if (s.trees.length !== treesN) errs.push(`trees:${s.trees.length}!=${treesN}`);
      if (env.env_type === 'valley') {
        if (s.slope_protection.length < 4) errs.push('slope_protection:' + s.slope_protection.length);
        if (s.tunnel.length !== 3) errs.push('tunnel:' + s.tunnel.length);
        for (const id of s.trees) { const t = c.byId[id]; const g = Terrain.terrainHeightAt(env.terrain, t.center[0]); if (!close(t.bbox.min[2], g)) errs.push('tree_not_on_ground:' + id); }
        if (s.slope_protection.length) for (const id of s.slope_protection) { const t = c.byId[id]; const g = Terrain.terrainHeightAt(env.terrain, t.center[0]); if (!(t.bbox.min[2] <= g + 1 && t.bbox.max[2] > g)) errs.push('slope_prot_not_on_terrain:' + id); }
      } else {
        if (s.buildings.length !== Math.floor(Number(p.building_count || 0))) errs.push('buildings:' + s.buildings.length);
        for (const id of s.buildings) { const t = c.byId[id]; const g = Terrain.terrainHeightAt(env.terrain, t.center[0]); if (!close(t.bbox.min[2], g)) errs.push('building_not_on_ground:' + id); }
      }
      if (env.env_type === 'urban') {
        if ((s.cross_roads || []).length < 8) errs.push('cross_roads:' + (s.cross_roads || []).length);
        if (s.street_lights.length !== 2 * Math.floor(Number(p.street_light_count || 0))) errs.push('street_lights:' + s.street_lights.length);
        if (s.riverside_walkways.length !== 2) errs.push('riverside_walkways');
      }
      return errs.length ? F(errs.slice(0, 8).join(';')) : P(`env=${env.env_type}：植被 ${s.trees.length}；建筑 ${s.buildings.length}；边坡防护 ${s.slope_protection.length}；隧道洞门 ${s.tunnel.length}；路灯 ${s.street_lights.length}；交叉道路 ${(s.cross_roads || []).length}；滨河步道 ${s.riverside_walkways.length}（均落在地形顶面/指定位置）`);
    } },
    { id: 'E08', title: '环境构件分类正确且全部为三维实体（无图片/平面背景占位）', scope: 'env', run: c => {
      const errs = [], env = c.model.environment;
      const ids = new Set([...env.terrain_ids, ...env.river_ids, ...env.roads.ids.left, ...env.roads.ids.right]);
      for (const arr of Object.values(env.surrounding_ids)) if (Array.isArray(arr)) arr.forEach(id => ids.add(id));
      for (const id of ids) {
        const comp = c.byId[id];
        if (!comp) { errs.push('missing:' + id); continue; }
        if (comp.group !== 'environment' || comp.category !== 'non_structural') errs.push('classification:' + id);
        if (!comp.bbox || comp.bbox.min.some(v => !Number.isFinite(v)) || comp.bbox.max.some(v => !Number.isFinite(v))) errs.push('bbox:' + id);
        if (comp.size.some(v => !(v > 0))) errs.push('zero_size:' + id);
        if (comp.display && /\.(png|jpg|jpeg)$/i.test(String(comp.attrs.background_image || ''))) errs.push('image_bg:' + id);
      }
      const text = JSON.stringify(c.model.environment);
      if (/background_image|skybox_only|flat_backdrop/.test(text)) errs.push('backdrop_flag');
      if (ids.size < 30) errs.push('env_too_few');
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`${ids.size} 个环境构件全部为 environment 组非结构三维实体（box / oriented_segment），bounded 体积 > 0，无平面图片背景；道路/河流/地形/周边构件统计一致`);
    } }
  ];

  /* ===================== BRDG-14 综合场景检查 M01~M06（scope comprehensive） ===================== */
  const COMPREHENSIVE = [
    { id: 'M01', title: '模块化场景组合（composer）无 ID 冲突、关系引用完整、模块索引可用', scope: 'comprehensive', run: c => {
      const comp = c.model.comprehensive, errs = [];
      if (!comp || !comp.composer_summary) return F('missing composer summary');
      const s = comp.composer_summary;
      if (!s.ok && s.ok !== undefined) errs.push('composer_not_ok');
      if (s.errors && s.errors.length) errs.push('composer_errors:' + s.errors.length);
      if (s.modules < 2) errs.push('modules:' + s.modules);
      if (s.components !== c.model.components.length) errs.push(`summary_components:${s.components}!=${c.model.components.length}`);
      if (s.relations !== c.model.relations.length) errs.push(`summary_relations:${s.relations}!=${c.model.relations.length}`);
      for (const m of comp.modules) { if (!m.module_id || !m.domain) errs.push('module_rec'); }
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`composer：${s.modules} 个模块（${comp.modules.map(m => m.module_id + ':' + m.components + '件').join(' / ')}）；${s.components} 构件 / ${s.relations} 关系；无 ID 冲突、无悬空关系`);
    } },
    { id: 'M02', title: '综合场景构成覆盖（主体结构 / 桥面系 / 附属设施 / 基础 / 支座 / 节点 / 道路 / 河流 / 地形 / 周边）', scope: 'comprehensive', run: c => {
      const m = c.model, errs = [], need = { deck_slab_panel: 1, deck_girder: 1, deck_diaphragm: 1, pavement_layer: 1, waterproof_layer: 1, barrier: 1, sidewalk: 1, curb: 1, expansion_joint: 1, drainage_inlet: 1, light_pole: 1, lane_marking: 1, pier_column: 1, pier_cap: 1, pile_cap: 1, pile: 1, abutment: 1, bearing_elastomeric: 1, terrain_patch: 5, riverbed: 1, river_bank: 2, water_surface: 1, road_lane: 4, tree_placeholder: 2, building_block: 1 };
      for (const [t, n] of Object.entries(need)) if (c.byType(m, t).length < n) errs.push(`${t}:${c.byType(m, t).length}<${n}`);
      const asm = m.assembly_system;
      if (!asm || asm.nodes.length !== m.components.length) errs.push('assembly_nodes');
      if (!asm || asm.connections.length < 100) errs.push('connections_few');
      const demo = m.assembly_demo;
      if (!demo || demo.critical_joints.length < 3 || demo.sequence_steps.length < 6) errs.push('assembly_demo');
      const env = m.environment;
      if (!env || env.terrain_ids.length < 5 || env.river_ids.length < 4 || env.roads.ids.left.length < 8) errs.push('env_parts');
      if (Object.values(env.surrounding_ids).reduce((a, arr) => a + (Array.isArray(arr) ? arr.length : 0), 0) < 6) errs.push('surrounding_few');
      if (!m.construction || m.construction.stages.length !== 2) errs.push('construction_stages');
      if (!m.animation || m.animation.tracks.length < 3) errs.push('animation_tracks');
      return errs.length ? F(errs.slice(0, 8).join(';')) : P(`构件 ${m.components.length}（结构 ${c.model.components.filter(x => x.category === 'structural').length} + 非结构 ${c.model.components.filter(x => x.category !== 'structural').length}）；装配节点 ${asm.nodes.length} / 连接 ${asm.connections.length} / 关键节点 ${demo.critical_joints.length}；施工 2 阶段；动画 ${m.animation.tracks.length} 轨；覆盖 25 类关键构件`);
    } },
    { id: 'M03', title: '综合场景施工演示与动态展示共存且同一模型可分别求值', scope: 'comprehensive', run: c => {
      const m = c.model, errs = [];
      const tl = m.construction.duration_s, al = m.animation.duration_s;
      const rc = Model.evaluateAt(m, tl);
      if (rc.construction.completed_stage_ids.length !== m.construction.stages.length) errs.push('construction_not_complete');
      if (!rc.animation) errs.push('animation_missing_in_eval');
      const ra = Model.evaluateAt(m, al);
      if (ra.animation.fired_events.length !== m.animation.events.length) errs.push('animation_events');
      if (ra.construction.completed_stage_ids.length !== m.construction.stages.length) errs.push('construction_at_anim_end');
      let maxMove = 0;
      for (let i = 1; i <= 10; i++) {
        const r = Model.evaluateAt(m, tl * i / 10);
        for (const st of Object.values(r.construction.component_states)) if (st.visible) maxMove = Math.max(maxMove, 1);
      }
      if (!maxMove) errs.push('no_construction_motion');
      const comp = Model.evaluateAt(m, 2.0);
      if (!Object.values(comp.animation.object_offsets).some(o => vlen(o) > 100)) errs.push('animation_no_motion_at_2s');
      return errs.length ? F(errs.join(';')) : P(`同一模型 evaluateAt 同时返回施工状态（t=${tl}s 时 ${m.construction.stages.length} 阶段全部完成）与动画结果（t=${al}s 全部 ${m.animation.events.length} 事件触发）；t=2.0s 时动画存在非零构件偏移`);
    } },
    { id: 'M04', title: '从统一数据结构重新构建综合场景结果一致（确定性）', scope: 'comprehensive', run: c => {
      const a = c.model;
      const b = Model.build('CMP', { variant: a.variant });
      const errs = [];
      if (a.hash !== b.hash) errs.push('hash_mismatch');
      if (a.components.length !== b.components.length) errs.push('components');
      if (a.relations.length !== b.relations.length) errs.push('relations');
      if (JSON.stringify(a.comprehensive.composer_summary) !== JSON.stringify(b.comprehensive.composer_summary)) errs.push('composer_summary');
      if (JSON.stringify(a.assembly_system.assembly_order) !== JSON.stringify(b.assembly_system.assembly_order)) errs.push('assembly_order');
      const v2 = Model.validateParams('CMP', { variant: a.variant });
      if (!v2.ok) errs.push('validateParams');
      return errs.length ? F(errs.join(';')) : P(`两次独立构建 hash 均为 ${a.hash}（hash_full ${a.hash_full}），构件/关系/组合摘要/装配顺序完全一致；validateParams 通过`);
    } },
    { id: 'M05', title: '复用既有模块与资产（不重复造轮子）：CMP 复用 ASM 装配结构与 ENVP 环境 ID 体系', scope: 'comprehensive', run: c => {
      const cmp = c.model, errs = [];
      const cmpIds = new Set(cmp.components.map(x => x.id));
      const asm = Model.build('ASM');
      const asmMapped = asm.components.map(x => x.id.replace(/^ASM-/, 'CMP-'));
      const missingFromAsm = asmMapped.filter(id => !cmpIds.has(id));
      if (missingFromAsm.length) errs.push('asm_reuse:' + missingFromAsm.length + ':' + missingFromAsm[0]);
      const envp = Model.build('ENVP');
      const envMapped = envp.components.map(x => x.id.replace(/^ENVP-/, 'CMP-')).filter(id => /RIVER|TER-|RDL|RDR|TREE/.test(id));
      const missingEnv = envMapped.filter(id => !cmpIds.has(id));
      if (missingEnv.length) errs.push('envp_reuse:' + missingEnv.length + ':' + missingEnv[0]);
      if (cmp.meta.stage23_24_reuse.length < 3) errs.push('reuse_list');
      const usedTypes = new Set(cmp.components.map(x => x.type));
      const unknown = [...usedTypes].filter(t => !Lib.isKnownType(t));
      if (unknown.length) errs.push('unknown_types:' + unknown.join(','));
      return errs.length ? F(errs.slice(0, 6).join(';')) : P(`CMP 复用了 ASM 的全部 ${asmMapped.length} 个构件 ID 命名空间（前缀映射）与 ENVP 的 ${envMapped.length} 个环境构件；${usedTypes.size} 种构件类型均来自 Stage 25 统一构件库`);
    } },
    { id: 'M06', title: '综合场景无重复构件、无跨模块 ID 冲突，真实性等级声明一致', scope: 'comprehensive', run: c => {
      const m = c.model, comp = m.comprehensive, errs = [];
      const ids = new Set(); for (const x of m.components) { if (ids.has(x.id)) errs.push('dup:' + x.id); ids.add(x.id); }
      if (comp.component_groups.structure_and_deck <= 0 || comp.component_groups.accessories <= 0 || comp.component_groups.environment <= 0) errs.push('group_counts');
      if (m.meta.truthfulness_level !== 'STRUCTURE_VALIDATED' || m.meta.grading_ceiling !== 'KINEMATICS_VALIDATED') errs.push('level_meta');
      for (const [k, v] of Object.entries(comp.env_summary)) if (v <= 0 && k !== 'env_type') errs.push('env_summary:' + k);
      return errs.length ? F(errs.join(';')) : P(`综合场景 ${m.components.length} 构件无重复；分组计数 ${JSON.stringify(comp.component_groups)}；真实性等级 STRUCTURE_VALIDATED / 上限 KINEMATICS_VALIDATED 声明一致`);
    } }
  ];

  const CHECKS = [].concat(UNIVERSAL, DECK, ASSEMBLY, CONSTRUCTION, ANIMATION, ENVCHK, COMPREHENSIVE);

  function applies(scope, flags) {
    if (scope === 'all') return true;
    return !!flags[scope];
  }

  function run(model, opts) {
    const ctx = ctxBase(model, opts);
    const results = [];
    for (const def of CHECKS) {
      let r;
      if (!applies(def.scope, ctx.flags)) r = NA('该场景不含此能力域: ' + def.scope);
      else { try { r = def.run(ctx); } catch (e) { r = F('exception:' + e.message); } }
      if (!r || !r.status) r = F('invalid_result');
      results.push({ id: def.id, title: def.title, scope: def.scope, status: r.status, applicable: r.status !== 'NOT_APPLICABLE', detail: r.detail || '' });
    }
    const passed = results.filter(r => r.status === 'PASS').length;
    const failed = results.filter(r => r.status === 'FAIL').length;
    const notApplicable = results.filter(r => r.status === 'NOT_APPLICABLE').length;
    const applicable = passed + failed;
    return { sceneId: model.sceneId, variant: model.variant, hash: model.hash, total: results.length, applicable, passed, failed, not_applicable: notApplicable, ok: failed === 0 && passed === applicable, results };
  }

  function listChecks() { return CHECKS.map(c => ({ id: c.id, title: c.title, scope: c.scope })); }

  const api = { CHECKS, listChecks, run, TOL };
  if (global.BRIDGEPARAMS25) global.BRIDGEPARAMS25.checks = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);