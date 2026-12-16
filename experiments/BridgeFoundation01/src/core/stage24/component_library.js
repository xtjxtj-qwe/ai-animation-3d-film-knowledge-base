/* BRIDGE-FOUNDATION-01 / Stage 24 统一桥梁构件库（BRDG-05~08 共用）。
 * 复用 ArchitectureFoundation01/units.js（mm/m、TOL_MM、FNV-1a 哈希）与 Stage 23 classifier 的四分法 group 约定。
 * 统一构件接口：id / type / 分类 / group / subgroup / layer / 几何 / bbox / 连接端点 / 材质显示 / 分组可见性 / 拆解偏移。
 * 所有尺寸为教学假设；不进行任何结构受力或规范验算。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  if (isNode && !global.BRIDGEPARAMS24) require('../../../config/stage24_params.js');
  const B24 = (global.BRIDGEPARAMS24 = global.BRIDGEPARAMS24 || {});
  const U = isNode ? require('../../../../ArchitectureFoundation01/src/core/units.js') : global.ARCHKB.units;
  let Stage23Classifier = null;
  try { Stage23Classifier = isNode ? require('../classifier.js') : (global.BRIDGEPARAMS && global.BRIDGEPARAMS.classifier); } catch (e) { Stage23Classifier = null; }
  const TOL = U.TOL_MM;

  const ID_RE = /^[A-Z0-9]+(?:-[A-Z0-9]+)+$/;
  const GROUPS = ['superstructure', 'substructure', 'bearing', 'accessory'];
  const LAYERS = ['tower', 'cable', 'anchor', 'deck', 'substructure', 'bearing', 'foundation', 'accessory', 'catalog'];
  const TYPE_CLASSES = ['beam', 'tower', 'cable', 'anchor', 'substructure', 'bearing', 'accessory'];

  const TYPE_DEFS = {
    /* 梁类（BRDG-08） */
    simply_supported_girder: { classification: 'beam', group: 'superstructure', subgroup: 'beam', layer: 'deck', material: 'structural_steel_teaching', color: '#d18a2e', description: '简支主梁：两端支承、单跨受弯概念构件' },
    continuous_girder: { classification: 'beam', group: 'superstructure', subgroup: 'beam', layer: 'deck', material: 'structural_steel_teaching', color: '#c77d22', description: '连续主梁：跨越多支承、连续通过支点的梁' },
    box_girder_section: { classification: 'beam', group: 'superstructure', subgroup: 'beam', layer: 'deck', material: 'structural_steel_teaching', color: '#2f6ea8', description: '箱梁截面：顶/底/腹板组成的闭口箱形截面示意' },
    t_girder_section: { classification: 'beam', group: 'superstructure', subgroup: 'beam', layer: 'deck', material: 'reinforced_concrete_teaching', color: '#d18a2e', description: 'T梁截面：翼缘 + 腹板组成的 T 形截面' },
    cross_beam: { classification: 'beam', group: 'superstructure', subgroup: 'cross_beam', layer: 'deck', material: 'structural_steel_teaching', color: '#7f9bb5', description: '横梁：横向联系主梁/索塔的梁构件' },
    diaphragm: { classification: 'beam', group: 'superstructure', subgroup: 'cross_beam', layer: 'deck', material: 'structural_steel_teaching', color: '#6f90aa', description: '横隔板：梁体内部/端部横向加劲板' },
    stiffening_girder: { classification: 'beam', group: 'superstructure', subgroup: 'stiffening_girder', layer: 'deck', material: 'structural_steel_teaching', color: '#b8c7d6', description: '加劲梁：悬索桥承受桥面荷载并与吊索连接的纵向梁' },
    deck_slab: { classification: 'beam', group: 'superstructure', subgroup: 'deck_slab', layer: 'deck', material: 'reinforced_concrete_teaching', color: '#a9b8c6', description: '桥面板：直接承受桥面铺装与交通荷载的板构件（教学块体）' },
    /* 索塔类（BRDG-08，装配型构件类型） */
    h_tower: { classification: 'tower', group: 'superstructure', subgroup: 'tower', layer: 'tower', material: 'reinforced_concrete_teaching', color: '#7d8a99', assembly: 'tower', description: 'H形索塔：双竖塔柱 + 上下横梁' },
    a_tower: { classification: 'tower', group: 'superstructure', subgroup: 'tower', layer: 'tower', material: 'reinforced_concrete_teaching', color: '#7d8a99', assembly: 'tower', description: 'A形索塔：双斜塔柱向上收拢 + 顶部横梁' },
    portal_tower: { classification: 'tower', group: 'superstructure', subgroup: 'tower', layer: 'tower', material: 'reinforced_concrete_teaching', color: '#7d8a99', assembly: 'tower', description: '门形索塔：双竖塔柱 + 仅顶部横梁' },
    tower_column_beam_combo: { classification: 'tower', group: 'superstructure', subgroup: 'tower', layer: 'tower', material: 'reinforced_concrete_teaching', color: '#66798d', assembly: 'tower', description: '塔柱与横梁组合：单塔柱 + 上下横梁' },
    tower_column: { classification: 'tower', group: 'superstructure', subgroup: 'tower', layer: 'tower', material: 'reinforced_concrete_teaching', color: '#7d8a99', description: '索塔塔柱（竖直或倾斜）' },
    tower_cross_beam: { classification: 'tower', group: 'superstructure', subgroup: 'tower', layer: 'tower', material: 'reinforced_concrete_teaching', color: '#9fb6ca', description: '索塔横梁' },
    cable_saddle: { classification: 'tower', group: 'superstructure', subgroup: 'tower', layer: 'tower', material: 'structural_steel_teaching', color: '#e0503c', description: '塔顶鞍座：主缆转向/支承的教学外形' },
    /* 拉索类（BRDG-08） */
    stay_cable: { classification: 'cable', group: 'superstructure', subgroup: 'stay_cable', layer: 'cable', material: 'bridge_cable_teaching', color: '#e3ac4a', description: '斜拉索：塔上锚点至梁上锚固点的受拉索' },
    main_cable_segment: { classification: 'cable', group: 'superstructure', subgroup: 'main_cable', layer: 'cable', material: 'bridge_cable_teaching', color: '#d99a45', description: '悬索桥主缆分段（连续曲线离散段）' },
    hanger: { classification: 'cable', group: 'superstructure', subgroup: 'hanger', layer: 'cable', material: 'bridge_cable_teaching', color: '#cfd9e2', description: '吊索：主缆至加劲梁的竖向连接索' },
    cable_anchor: { classification: 'anchor', group: 'superstructure', subgroup: 'anchor', layer: 'anchor', material: 'structural_steel_teaching', color: '#e0503c', description: '拉索锚固端/锚固块' },
    cable_clamp: { classification: 'anchor', group: 'superstructure', subgroup: 'clamp', layer: 'anchor', material: 'structural_steel_teaching', color: '#bf7b32', description: '索夹/连接件基础视觉表达' },
    anchorage: { classification: 'anchor', group: 'substructure', subgroup: 'anchorage', layer: 'foundation', material: 'reinforced_concrete_teaching', color: '#566674', description: '悬索桥锚碇（主缆锚固块体）' },
    /* 下部结构/支座/基础补充（BRDG-07） */
    pier_column: { classification: 'substructure', group: 'substructure', subgroup: 'pier', layer: 'substructure', material: 'reinforced_concrete_teaching', color: '#66798d', description: '桥墩墩身/柱式墩' },
    pier_cap: { classification: 'substructure', group: 'substructure', subgroup: 'pier', layer: 'substructure', material: 'reinforced_concrete_teaching', color: '#7f93a8', description: '桥墩盖梁/台帽' },
    abutment: { classification: 'substructure', group: 'substructure', subgroup: 'abutment', layer: 'substructure', material: 'reinforced_concrete_teaching', color: '#7d8a99', description: '桥台台身' },
    wing_wall: { classification: 'substructure', group: 'substructure', subgroup: 'abutment', layer: 'substructure', material: 'reinforced_concrete_teaching', color: '#8fa0b0', description: '桥台翼墙' },
    backwall: { classification: 'substructure', group: 'substructure', subgroup: 'abutment', layer: 'substructure', material: 'reinforced_concrete_teaching', color: '#909fae', description: '桥台背墙' },
    pile_cap: { classification: 'substructure', group: 'substructure', subgroup: 'foundation', layer: 'foundation', material: 'reinforced_concrete_teaching', color: '#566674', description: '承台' },
    pile: { classification: 'substructure', group: 'substructure', subgroup: 'foundation', layer: 'foundation', material: 'reinforced_concrete_teaching', color: '#3f4e5c', description: '桩基（群桩单桩）' },
    spread_footing: { classification: 'substructure', group: 'substructure', subgroup: 'foundation', layer: 'foundation', material: 'reinforced_concrete_teaching', color: '#4b5966', description: '扩大基础' },
    bearing_elastomeric: { classification: 'bearing', group: 'bearing', subgroup: 'bearing', layer: 'bearing', material: 'bearing_elastomer_or_steel_teaching', color: '#e0503c', description: '板式橡胶支座教学外形' },
    bearing_pot: { classification: 'bearing', group: 'bearing', subgroup: 'bearing', layer: 'bearing', material: 'bearing_elastomer_or_steel_teaching', color: '#c43b2b', description: '盆式支座教学外形' },
    bearing_spherical: { classification: 'bearing', group: 'bearing', subgroup: 'bearing', layer: 'bearing', material: 'bearing_elastomer_or_steel_teaching', color: '#a93226', description: '球型支座教学外形' },
    approach_road: { classification: 'accessory', group: 'accessory', subgroup: 'approach', layer: 'accessory', material: 'road_pavement_teaching', color: '#5f7385', description: '桥头引道/路基衔接占位' },
    barrier: { classification: 'accessory', group: 'accessory', subgroup: 'surface', layer: 'accessory', material: 'road_pavement_teaching', color: '#c9b18c', description: '护栏（非结构）' },
    sidewalk: { classification: 'accessory', group: 'accessory', subgroup: 'surface', layer: 'accessory', material: 'road_pavement_teaching', color: '#a6b4bf', description: '人行道（非结构）' },
    lane: { classification: 'accessory', group: 'accessory', subgroup: 'surface', layer: 'accessory', material: 'road_pavement_teaching', color: '#4c6378', description: '桥面车道铺装（非结构）' },
    median: { classification: 'accessory', group: 'accessory', subgroup: 'surface', layer: 'accessory', material: 'road_pavement_teaching', color: '#88a06b', description: '中央分隔带（非结构）' },
    ground_stratum: { classification: 'accessory', group: 'accessory', subgroup: 'ground', layer: 'accessory', material: 'soil_teaching_placeholder', color: '#3a4a58', description: '地层/地面占位（非结构、非地质模型）' },
    soil_layer: { classification: 'accessory', group: 'accessory', subgroup: 'ground', layer: 'accessory', material: 'soil_teaching_placeholder', color: '#3a4a58', description: '地层占位（非结构）' },
    riverbed_terrain: { classification: 'accessory', group: 'accessory', subgroup: 'ground', layer: 'accessory', material: 'soil_teaching_placeholder', color: '#3a4a58', description: '河床占位（非结构）' }
  };

  /* 与 Stage 23 构件类型兼容的四分法 group。 */
  const STAGE23_TYPES = ['deck_slab','girder_web','girder_flange','box_top','box_bottom','box_web','diaphragm_stage23','hollow_slab','wet_joint','arch_rib_segment','spandrel_fill','spandrel_column','spandrel_arch_segment','transverse_brace','bearing','foundation','wet_joint_s23'];

  function classifyComponent(type) {
    if (TYPE_DEFS[type]) return TYPE_DEFS[type].group;
    if (Stage23Classifier && typeof Stage23Classifier.classifyComponent === 'function') {
      const g = Stage23Classifier.classifyComponent(type);
      if (g !== 'unknown') return g;
    }
    if (type === 'diaphragm' || type === 'deck_slab' || type === 'wet_joint' || type === 'hollow_slab' || type === 'arch_rib_segment') return 'superstructure';
    if (type === 'bearing') return 'bearing';
    if (type === 'abutment' || type === 'pier' || type === 'pier_cap' || type === 'foundation') return 'substructure';
    if (type === 'barrier' || type === 'sidewalk' || type === 'median' || type === 'lane' || type === 'approach_road' || type === 'riverbed_terrain') return 'accessory';
    return 'unknown';
  }

  function typeClass(type) {
    if (TYPE_DEFS[type]) return TYPE_DEFS[type].classification;
    const g = classifyComponent(type);
    if (g === 'bearing') return 'bearing';
    if (g === 'accessory') return 'accessory';
    if (g === 'substructure') return 'substructure';
    if (g === 'superstructure') return /cable|stay|hanger|saddle|anchor|clamp/.test(type) ? 'cable' : 'beam';
    return 'unknown';
  }
  function subgroupFor(type) { return (TYPE_DEFS[type] && TYPE_DEFS[type].subgroup) || type; }
  function layerFor(type) { return (TYPE_DEFS[type] && TYPE_DEFS[type].layer) || 'catalog'; }
  function materialFor(type) { return (TYPE_DEFS[type] && TYPE_DEFS[type].material) || 'teaching_material'; }
  function colorFor(type) { return (TYPE_DEFS[type] && TYPE_DEFS[type].color) || '#9aa7b4'; }
  function isKnownType(type) { return !!TYPE_DEFS[type] || classifyComponent(type) !== 'unknown'; }
  function isAssemblyType(type) { return !!(TYPE_DEFS[type] && TYPE_DEFS[type].assembly); }

  const LAYER_EXPLODE = {
    tower: [0, 0, 2200], cable: [0, 0, 7000], anchor: [0, 0, 1400], deck: [0, 0, 4800],
    bearing: [0, 0, -350], substructure: [0, 0, -3200], foundation: [0, 0, -6800], accessory: [0, 0, -1800], catalog: [0, 0, 0]
  };

  function sortedVec(v) { return v.slice(); }
  function vecSub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function vecAdd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function vecScale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { return Math.hypot(a[0], a[1], a[2]); }
  function normalize(a) { const n = norm(a); if (!(n > 1e-12)) throw new Error('零长度方向向量'); return [a[0] / n, a[1] / n, a[2] / n]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  function nextRelationId(out) { return `REL-${String((out.relations || []).length + 1).padStart(3, '0')}`; }
  function addRelation(out, type, from, to, contact, note) {
    const allowed = ['support', 'connect', 'opening_in', 'attach'];
    const contacts = ['fixed', 'surface', 'bearing', 'seat', 'joint', 'anchor', 'saddle', 'clamp', 'hanger', 'approach_interface', 'stratum_interface', 'tower_beam', 'tower_foundation', 'deck_anchor', 'tower_anchor'];
    if (!allowed.includes(type)) throw new Error('未知关系类型: ' + type);
    if (!contacts.includes(contact)) throw new Error('未知接触类型: ' + contact);
    if (from === to) throw new Error('关系不能自引用: ' + from);
    const rel = { id: nextRelationId(out), type, from, to, contact, tolerance_mm: TOL, note: note || '' };
    out.relations.push(rel);
    return rel;
  }

  function normalizeConnectionPoints(points, bbox, geometryKind, endpoints) {
    if (geometryKind === 'oriented_segment' && endpoints) {
      return { start: endpoints.start.slice(), end: endpoints.end.slice(), center: [(endpoints.start[0] + endpoints.end[0]) / 2, (endpoints.start[1] + endpoints.end[1]) / 2, (endpoints.start[2] + endpoints.end[2]) / 2] };
    }
    const cx = (bbox.min[0] + bbox.max[0]) / 2, cy = (bbox.min[1] + bbox.max[1]) / 2, cz = (bbox.min[2] + bbox.max[2]) / 2;
    const base = { start: [bbox.min[0], cy, cz], end: [bbox.max[0], cy, cz], center: [cx, cy, cz] };
    return Object.assign(base, points || {});
  }

  function makeDisplay(spec, type, category) {
    const d = Object.assign({
      color: colorFor(type), opacity: category === 'non_structural' ? 0.5 : 0.94,
      wireframe: false, visible: true, render_order: 0
    }, spec.display || {});
    if (typeof d.visible !== 'boolean') throw new Error('display.visible 必须为布尔值: ' + spec.id);
    return d;
  }

  function baseAttrs(type, category, spec) {
    const cls = typeClass(type);
    const sg = spec.subgroup || subgroupFor(type);
    const layer = spec.layer || layerFor(type);
    if (!LAYERS.includes(layer)) throw new Error('未知 layer: ' + layer);
    return Object.assign({
      teaching_assumption: true,
      structural: category === 'structural',
      type_classification: cls,
      library_ref: type,
      material: spec.material || materialFor(type),
      decompose_offset_mm: (LAYER_EXPLODE[layer] || [0, 0, 0]).slice(),
      note: ''
    }, spec.attrs || {}, {
      type_classification: cls,
      library_ref: type,
      material: spec.attrs && spec.attrs.material ? spec.attrs.material : (spec.material || materialFor(type))
    });
  }

  function box(out, spec) {
    if (!spec || !spec.id) throw new Error('box 缺少 id');
    if (!ID_RE.test(spec.id)) throw new Error('构件 ID 不符合大写连字符命名: ' + spec.id);
    let min, max;
    if (spec.min_mm && spec.max_mm) { min = spec.min_mm.map(Number); max = spec.max_mm.map(Number); }
    else if (spec.center_mm && spec.size_mm) {
      const c = spec.center_mm.map(Number), s = spec.size_mm.map(Number);
      min = [c[0] - s[0] / 2, c[1] - s[1] / 2, c[2] - s[2] / 2];
      max = [c[0] + s[0] / 2, c[1] + s[1] / 2, c[2] + s[2] / 2];
    } else throw new Error('box 需要 min_mm/max_mm 或 center_mm/size_mm: ' + spec.id);
    if (min.length !== 3 || max.length !== 3) throw new Error('box 坐标维度错误: ' + spec.id);
    const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    if (size.some(v => !(v > 0) || !Number.isFinite(v) || v > 500000)) throw new Error('invalid box ' + spec.id + ' ' + size.join(','));
    if (min.some((v, i) => !Number.isFinite(v) || !Number.isFinite(max[i]) || !(v < max[i]))) throw new Error('invalid box coordinates ' + spec.id);
    const type = spec.type;
    if (!isKnownType(type)) throw new Error('未知构件类型: ' + type);
    const category = spec.category || 'structural';
    if (!['structural', 'non_structural'].includes(category)) throw new Error('非法 category: ' + category);
    const group = spec.group || classifyComponent(type);
    if (!GROUPS.includes(group)) throw new Error('未知 group: ' + group);
    const center = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    const layer = spec.layer || layerFor(type);
    const bbox = { min: min.slice(), max: max.slice() };
    const c = {
      id: spec.id, type, category, group, subgroup: spec.subgroup || subgroupFor(type), layer,
      system: out.meta.bridge_type, zone: spec.zone || out.sceneId,
      geometry_kind: 'box', bbox, size, center, z_range: [min[2], max[2]], rotation_rad: [0, 0, 0],
      connection_points: normalizeConnectionPoints(spec.connection_points, bbox, 'box', null),
      attrs: baseAttrs(type, category, spec),
      display: makeDisplay(spec, type, category)
    };
    if (!spec.connection_points) {
      c.connection_points.start = [center[0], center[1], center[2]];
      c.connection_points.end = [center[0], center[1], center[2]];
    }
    out.components.push(c);
    return c;
  }

  function segmentCorners(center, size, basis) {
    const u = basis.u, v = basis.v, w = basis.w;
    const corners = [];
    for (const su of [-1, 1]) for (const sv of [-1, 1]) for (const sw of [-1, 1]) {
      corners.push([
        center[0] + u[0] * su * size[0] / 2 + v[0] * sv * size[1] / 2 + w[0] * sw * size[2] / 2,
        center[1] + u[1] * su * size[0] / 2 + v[1] * sv * size[1] / 2 + w[1] * sw * size[2] / 2,
        center[2] + u[2] * su * size[0] / 2 + v[2] * sv * size[1] / 2 + w[2] * sw * size[2] / 2
      ]);
    }
    return corners;
  }

  function segment(out, spec) {
    if (!spec || !spec.id) throw new Error('segment 缺少 id');
    if (!ID_RE.test(spec.id)) throw new Error('构件 ID 不符合大写连字符命名: ' + spec.id);
    const start = (spec.start_mm || spec.start).map(Number);
    const end = (spec.end_mm || spec.end).map(Number);
    if (start.length !== 3 || end.length !== 3) throw new Error('segment endpoints 维度错误: ' + spec.id);
    if (start.some(v => !Number.isFinite(v)) || end.some(v => !Number.isFinite(v))) throw new Error('segment endpoints 非有限数值: ' + spec.id);
    const delta = vecSub(end, start);
    const L = norm(delta);
    if (!(L > 1e-6)) throw new Error('segment 零长度: ' + spec.id);
    const width = Number(spec.width_mm), depth = Number(spec.depth_mm);
    if (!(width > 0) || !(depth > 0) || !Number.isFinite(width) || !Number.isFinite(depth)) throw new Error('invalid segment cross section ' + spec.id);
    const u = normalize(delta);
    let v;
    if (Math.abs(u[2]) < 0.999) v = normalize(cross([0, 0, 1], u));
    else v = [0, 1, 0];
    const w = normalize(cross(u, v));
    const basis = { u: u.map(x => U.round(x, 9)), v: v.map(x => U.round(x, 9)), w: w.map(x => U.round(x, 9)) };
    const center = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2, (start[2] + end[2]) / 2];
    const size = [L, width, depth];
    const corners = segmentCorners(center, size, basis);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const p of corners) for (let i = 0; i < 3; i++) { if (p[i] < min[i]) min[i] = p[i]; if (p[i] > max[i]) max[i] = p[i]; }
    const type = spec.type;
    if (!isKnownType(type)) throw new Error('未知构件类型: ' + type);
    const category = spec.category || 'structural';
    if (!['structural', 'non_structural'].includes(category)) throw new Error('非法 category: ' + category);
    const group = spec.group || classifyComponent(type);
    if (!GROUPS.includes(group)) throw new Error('未知 group: ' + group);
    const bbox = { min: min.map(v => U.round(v, 6)), max: max.map(v => U.round(v, 6)) };
    const layer = spec.layer || layerFor(type);
    const ry = Math.abs(u[1]) < 1e-9 ? -Math.atan2(u[2], u[0]) : 0;
    const attrs = baseAttrs(type, category, spec);
    Object.assign(attrs, {
      length_mm: U.round(L, 6), width_mm: width, depth_mm: depth,
      direction_unit: basis.u.slice(), obb_basis: { u: basis.u.slice(), v: basis.v.slice(), w: basis.w.slice() }
    });
    const c = {
      id: spec.id, type, category, group, subgroup: spec.subgroup || subgroupFor(type), layer,
      system: out.meta.bridge_type, zone: spec.zone || out.sceneId,
      geometry_kind: 'oriented_segment', bbox, size: size.map(v => U.round(v, 6)), center: center.map(v => U.round(v, 6)),
      z_range: [bbox.min[2], bbox.max[2]], rotation_rad: [0, U.round(ry, 9), 0],
      endpoints: { start: start.slice(), end: end.slice() },
      direction_unit: basis.u.slice(), obb_basis: { u: basis.u.slice(), v: basis.v.slice(), w: basis.w.slice() },
      connection_points: normalizeConnectionPoints(spec.connection_points, bbox, 'oriented_segment', { start, end }),
      attrs,
      display: makeDisplay(spec, type, category)
    };
    out.components.push(c);
    return c;
  }

  /* 逻辑装配（索塔形制）——部件仍是独立语义构件，不以一个无语义盒子代替。 */
  function buildTowerAssembly(out, spec) {
    const shape = spec.tower_shape || 'h';
    if (!['h', 'a', 'portal', 'column_beam'].includes(shape)) throw new Error('未知索塔形制: ' + shape);
    const id = spec.id;
    if (!ID_RE.test(id)) throw new Error('索塔 ID 不合法: ' + id);
    const x = spec.center_x_mm, zBase = spec.base_z_mm, zTop = spec.top_z_mm;
    const baseHalf = Number(spec.base_half_width_mm), topHalf = spec.top_half_width_mm != null ? Number(spec.top_half_width_mm) : baseHalf;
    const legX = Number(spec.leg_size_x_mm), legY = Number(spec.leg_size_y_mm);
    const beamThickX = Number(spec.cross_beam_thickness_x_mm || 850);
    const beamDepthZ = Number(spec.cross_beam_depth_z_mm || 900);
    const topOffset = Number(spec.top_offset_mm != null ? spec.top_offset_mm : 400);
    const midOffset = Number(spec.mid_offset_mm != null ? spec.mid_offset_mm : 4200);
    const zone = spec.zone || out.sceneId, system = out.meta.bridge_type;
    if (!(zTop > zBase) || !(baseHalf > 0) || !(legX > 0) || !(legY > 0)) throw new Error('索塔装配参数无效: ' + id);
    const parts = [], columns = [], beams = [];
    const baseZ = zBase, topZ = zTop;
    if (shape === 'a') {
      if (!(topHalf > 0) || !(topHalf < baseHalf)) throw new Error('A形索塔 top_half_width 必须小于 base_half_width 且为正');
      for (const s of [-1, 1]) {
        const cid = `${id}-LEG-${s < 0 ? 'L' : 'R'}`;
        const c = segment(out, {
          id: cid, type: 'tower_column', zone, system,
          start_mm: [x, s * baseHalf, baseZ], end_mm: [x, s * topHalf, topZ],
          width_mm: legX, depth_mm: legY,
          attrs: { tower_id: id, tower_shape: 'a', leg_side: s < 0 ? 'L' : 'R', inclined_leg: true, base_half_width_mm: baseHalf, top_half_width_mm: topHalf }
        });
        columns.push(c.id); parts.push(c.id);
      }
      const b = box(out, {
        id: `${id}-BEAM-TOP`, type: 'tower_cross_beam', zone, system, category: 'structural',
        min_mm: [x - beamThickX / 2, -(topHalf + legY / 2), zTop - beamDepthZ],
        max_mm: [x + beamThickX / 2, (topHalf + legY / 2), zTop],
        attrs: { tower_id: id, tower_shape: 'a', beam_role: 'top', connects: columns.slice() }
      });
      beams.push(b.id); parts.push(b.id);
      for (const cid of columns) addRelation(out, 'connect', b.id, cid, 'fixed', 'A形索塔顶部横梁连接塔柱');
    } else if (shape === 'column_beam') {
      const cid = `${id}-COLUMN-CENTER`;
      const c = box(out, {
        id: cid, type: 'tower_column', zone, system,
        min_mm: [x - legX / 2, -legY / 2, zBase], max_mm: [x + legX / 2, legY / 2, zTop],
        attrs: { tower_id: id, tower_shape: 'column_beam', leg_side: 'C', column_layout: 'single_center' }
      });
      columns.push(c.id); parts.push(c.id);
      for (const [suffix, off] of [['TOP', topOffset], ['MID', midOffset]]) {
        const bzTop = zTop - off, bzBot = bzTop - beamDepthZ;
        if (!(bzBot > zBase)) continue;
        const b = box(out, {
          id: `${id}-BEAM-${suffix}`, type: 'tower_cross_beam', zone, system, category: 'structural',
          min_mm: [x - beamThickX / 2, -(baseHalf + legY / 2), bzBot],
          max_mm: [x + beamThickX / 2, (baseHalf + legY / 2), bzTop],
          attrs: { tower_id: id, tower_shape: 'column_beam', beam_role: suffix === 'TOP' ? 'top' : 'mid', connects: [c.id] }
        });
        beams.push(b.id); parts.push(b.id);
        addRelation(out, 'connect', b.id, c.id, 'tower_beam', '塔柱与横梁组合连接');
      }
    } else {
      for (const s of [-1, 1]) {
        const cid = `${id}-LEG-${s < 0 ? 'L' : 'R'}`;
        const c = box(out, {
          id: cid, type: 'tower_column', zone, system,
          min_mm: [x - legX / 2, s * baseHalf - legY / 2, zBase], max_mm: [x + legX / 2, s * baseHalf + legY / 2, zTop],
          attrs: { tower_id: id, tower_shape: shape, leg_side: s < 0 ? 'L' : 'R', base_half_width_mm: baseHalf }
        });
        columns.push(c.id); parts.push(c.id);
      }
      const beamSpecs = shape === 'portal' ? [['TOP', topOffset]] : [['TOP', topOffset], ['MID', midOffset]];
      for (const [suffix, off] of beamSpecs) {
        const bzTop = zTop - off, bzBot = bzTop - beamDepthZ;
        if (!(bzBot > zBase)) continue;
        const b = box(out, {
          id: `${id}-BEAM-${suffix}`, type: 'tower_cross_beam', zone, system, category: 'structural',
          min_mm: [x - beamThickX / 2, -(baseHalf + legY / 2), bzBot],
          max_mm: [x + beamThickX / 2, (baseHalf + legY / 2), bzTop],
          attrs: { tower_id: id, tower_shape: shape, beam_role: suffix === 'TOP' ? 'top' : 'mid', connects: columns.slice() }
        });
        beams.push(b.id); parts.push(b.id);
        for (const cid of columns) addRelation(out, 'connect', b.id, cid, 'fixed', `${shape === 'portal' ? '门形索塔顶梁' : '索塔横梁'}连接塔柱`);
      }
    }
    const yShift = Number(spec.center_y_mm || 0);
    const assembly = {
      id, kind: 'tower_assembly', tower_shape: shape, parts, columns, beams,
      axis_x_mm: x, center_y_mm: yShift, base_z_mm: baseZ, top_z_mm: topZ,
      base_half_width_mm: baseHalf, top_half_width_mm: topHalf,
      bottom_bearing_y_mm: (shape === 'a' ? [-baseHalf, baseHalf] : [-baseHalf, baseHalf]).map(y => y + yShift),
      top_bearing_y_mm: (shape === 'a' ? [-topHalf, topHalf] : [-baseHalf, baseHalf]).map(y => y + yShift),
      note: '逻辑装配记录：部件构件仍为独立可查询/可隐藏/可验证的语义构件'
    };
    if (yShift !== 0) {
      const partSet = new Set(parts);
      for (const c of out.components) {
        if (!partSet.has(c.id)) continue;
        c.bbox.min[1] += yShift; c.bbox.max[1] += yShift; c.center[1] += yShift;
        if (c.connection_points) {
          for (const k of ['start', 'end', 'center']) if (c.connection_points[k]) c.connection_points[k][1] += yShift;
        }
        if (c.endpoints) { c.endpoints.start[1] += yShift; c.endpoints.end[1] += yShift; }
      }
    }
    if (!out.assemblies) out.assemblies = [];
    out.assemblies.push(assembly);
    return { parts, columns, beams, assembly };
  }

  function getCorners(c) {
    if (c.geometry_kind === 'box') {
      const b = c.bbox, out = [];
      for (const x of [b.min[0], b.max[0]]) for (const y of [b.min[1], b.max[1]]) for (const z of [b.min[2], b.max[2]]) out.push([x, y, z]);
      return out;
    }
    if (c.geometry_kind === 'oriented_segment') {
      const basis = c.obb_basis || deriveBasisFromEndpoints(c.endpoints.start, c.endpoints.end);
      return segmentCorners(c.center, c.size, basis);
    }
    return [];
  }
  function deriveBasisFromEndpoints(start, end) {
    const u = normalize(vecSub(end, start));
    let v = Math.abs(u[2]) < 0.999 ? normalize(cross([0, 0, 1], u)) : [0, 1, 0];
    const w = normalize(cross(u, v));
    return { u, v, w };
  }

  function computeBboxFromCorners(corners) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const p of corners) for (let i = 0; i < 3; i++) { if (p[i] < min[i]) min[i] = p[i]; if (p[i] > max[i]) max[i] = p[i]; }
    return { min, max };
  }

  function validateComponent(c) {
    const errors = [];
    if (!c || typeof c !== 'object') return { ok: false, errors: ['not_object'] };
    if (!ID_RE.test(c.id || '')) errors.push('id_format');
    if (!isKnownType(c.type)) errors.push('unknown_type');
    const expGroup = classifyComponent(c.type);
    if (!GROUPS.includes(c.group) || c.group !== expGroup) errors.push('group_mismatch');
    if (!TYPE_CLASSES.includes(c.attrs && c.attrs.type_classification)) errors.push('classification');
    if (!['structural', 'non_structural'].includes(c.category)) errors.push('category');
    if ((c.category === 'structural') !== (c.attrs && c.attrs.structural === true)) errors.push('structural_flag');
    if (!c.attrs || c.attrs.teaching_assumption !== true) errors.push('teaching_assumption');
    if (c.attrs && c.attrs.library_ref !== c.type) errors.push('library_ref');
    if (!LAYERS.includes(c.layer)) errors.push('layer');
    if (!['box', 'oriented_segment'].includes(c.geometry_kind)) errors.push('geometry_kind');
    if (!c.bbox || !c.bbox.min || !c.bbox.max) errors.push('bbox_missing');
    else {
      if (c.bbox.min.some((v, i) => !Number.isFinite(v) || !Number.isFinite(c.bbox.max[i]) || !(v < c.bbox.max[i]))) errors.push('bbox_invalid');
      if (!c.size || c.size.some(s => !(s > 0) || !Number.isFinite(s) || s > 500000)) errors.push('size_invalid');
      if (!c.center || c.center.some(v => !Number.isFinite(v))) errors.push('center_invalid');
      const cs = getCorners(c);
      if (!cs.length) errors.push('corners_missing');
      else {
        const bb = computeBboxFromCorners(cs);
        for (let i = 0; i < 3; i++) {
          if (Math.abs(bb.min[i] - c.bbox.min[i]) > 1.0 || Math.abs(bb.max[i] - c.bbox.max[i]) > 1.0) { errors.push('bbox_corner_mismatch'); break; }
        }
        if (c.geometry_kind === 'box') {
          const expected = [c.bbox.max[0] - c.bbox.min[0], c.bbox.max[1] - c.bbox.min[1], c.bbox.max[2] - c.bbox.min[2]];
          if (c.size.some((v, i) => Math.abs(v - expected[i]) > TOL)) errors.push('box_size_bbox_mismatch');
        }
      }
    }
    if (!Array.isArray(c.rotation_rad) || c.rotation_rad.length !== 3 || !c.rotation_rad.every(Number.isFinite)) errors.push('rotation_invalid');
    if (c.geometry_kind === 'oriented_segment') {
      if (!c.endpoints || !Array.isArray(c.endpoints.start) || !Array.isArray(c.endpoints.end)) errors.push('endpoints_missing');
      else {
        const L = norm(vecSub(c.endpoints.end, c.endpoints.start));
        if (!(L > 1e-6)) errors.push('endpoints_zero_length');
        if (Math.abs(L - c.size[0]) > 1.0) errors.push('segment_length_mismatch');
        if (!c.obb_basis || !c.obb_basis.u || !c.obb_basis.v || !c.obb_basis.w) errors.push('basis_missing');
        else {
          const { u, v, w } = c.obb_basis;
          if (Math.abs(norm(u) - 1) > 1e-6 || Math.abs(norm(v) - 1) > 1e-6 || Math.abs(norm(w) - 1) > 1e-6) errors.push('basis_nonunit');
          if (Math.abs(dot(u, v)) > 1e-5 || Math.abs(dot(u, w)) > 1e-5 || Math.abs(dot(v, w)) > 1e-5) errors.push('basis_not_orthogonal');
          const dir = normalize(vecSub(c.endpoints.end, c.endpoints.start));
          if (dot(u, dir) < 0.999999) errors.push('basis_direction_mismatch');
        }
      }
    }
    if (!c.connection_points) errors.push('connection_points_missing');
    else {
      for (const k of ['start', 'end', 'center']) {
        const p = c.connection_points[k];
        if (!Array.isArray(p) || p.length !== 3 || p.some(v => !Number.isFinite(v))) errors.push('connection_point_' + k);
      }
      if (c.connection_points.start && c.bbox && c.bbox.min) {
        const inside = p => p[0] >= c.bbox.min[0] - 1 && p[0] <= c.bbox.max[0] + 1 && p[1] >= c.bbox.min[1] - 1 && p[1] <= c.bbox.max[1] + 1 && p[2] >= c.bbox.min[2] - 1 && p[2] <= c.bbox.max[2] + 1;
        if (!inside(c.connection_points.start) || !inside(c.connection_points.end)) errors.push('connection_point_outside_bbox');
      }
    }
    if (!c.display || typeof c.display.color !== 'string' || typeof c.display.visible !== 'boolean' || !(c.display.opacity > 0) || c.display.opacity > 1) errors.push('display_invalid');
    return { ok: errors.length === 0, errors };
  }

  function componentHash(c) { return U.hashOf(c); }

  const CATALOG = {};
  for (const [t, d] of Object.entries(TYPE_DEFS)) CATALOG[t] = Object.assign({ type: t }, d);

  const api = {
    ID_RE, GROUPS, LAYERS, TYPE_CLASSES, TYPE_DEFS, CATALOG, LAYER_EXPLODE,
    classifyComponent, typeClass, subgroupFor, layerFor, materialFor, colorFor, isKnownType, isAssemblyType,
    addRelation, box, segment, buildTowerAssembly, getCorners, segmentCorners, computeBboxFromCorners, validateComponent,
    componentHash, deriveBasisFromEndpoints, vecSub, vecAdd, vecScale, cross, norm, normalize, dot
  };
  if (global.BRIDGEPARAMS24) global.BRIDGEPARAMS24.library = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);