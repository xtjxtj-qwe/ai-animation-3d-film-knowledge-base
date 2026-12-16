/* BRIDGE-FOUNDATION-01 / Stage 25 统一构件库（BRDG-09~14 共用）。
 * 复用 ArchitectureFoundation01/units.js（mm/m、TOL_MM、FNV-1a 哈希）与 Stage 24 同一构件接口约定：
 * id / type / 分类 / group / subgroup / layer / 几何 / bbox / 连接端点 / 材质显示 / 拆解偏移。
 * 所有尺寸为教学假设；不进行任何结构受力、施工安全或规范验算。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  if (isNode && !global.BRIDGEPARAMS25) require('../../../config/stage25_params.js');
  const B25 = (global.BRIDGEPARAMS25 = global.BRIDGEPARAMS25 || {});
  const U = isNode ? require('../../../../ArchitectureFoundation01/src/core/units.js') : global.ARCHKB.units;
  const TOL = U.TOL_MM;

  const ID_RE = /^[A-Z0-9]+(?:-[A-Z0-9]+)+$/;
  const GROUPS = ['superstructure', 'substructure', 'bearing', 'accessory', 'environment', 'construction_aux'];
  const STRUCTURAL_GROUPS = ['superstructure', 'substructure', 'bearing'];
  const LAYERS = [
    'pavement', 'waterproof', 'deck_slab', 'girder', 'diaphragm', 'joint', 'barrier', 'sidewalk', 'curb',
    'drain', 'lighting', 'marking', 'sign', 'walkway', 'conduit', 'approach',
    'substructure', 'bearing', 'foundation',
    'road', 'river', 'terrain', 'surrounding', 'construction_aux'
  ];
  const TYPE_CLASSES = ['deck_surface', 'beam', 'accessory', 'substructure', 'bearing', 'foundation', 'environment', 'auxiliary', 'cable'];

  function def(cls, group, subgroup, layer, color, material, description) {
    return { classification: cls, group, subgroup, layer, color, material, description };
  }

  const TYPE_DEFS = {
    /* ---- 桥面系结构层（BRDG-09） ---- */
    pavement_layer: def('deck_surface', 'superstructure', 'pavement', 'pavement', '#3d4650', 'asphalt_pavement_teaching', '桥面铺装层（沥青混凝土面层教学块体）'),
    waterproof_layer: def('deck_surface', 'superstructure', 'waterproof', 'waterproof', '#2c6e8f', 'waterproof_membrane_teaching', '防水层（教学薄层块体）'),
    deck_slab_panel: def('beam', 'superstructure', 'deck_slab', 'deck_slab', '#a9b8c6', 'reinforced_concrete_teaching', '桥面板（预制/现浇板教学块体）'),
    deck_girder: def('beam', 'superstructure', 'girder', 'girder', '#c77d22', 'structural_steel_teaching', '纵梁/主梁（桥面系承重梁教学块体）'),
    deck_diaphragm: def('beam', 'superstructure', 'diaphragm', 'diaphragm', '#6f90aa', 'structural_steel_teaching', '横隔板（纵梁间横向连接板）'),
    /* ---- 桥面附属设施（BRDG-09，非结构） ---- */
    expansion_joint: def('accessory', 'accessory', 'joint', 'joint', '#9aa7b4', 'steel_accessory_teaching', '桥面伸缩缝（教学外形）'),
    barrier: def('accessory', 'accessory', 'barrier', 'barrier', '#c9b18c', 'concrete_barrier_teaching', '混凝土防撞护栏（非结构）'),
    barrier_post: def('accessory', 'accessory', 'barrier', 'barrier', '#8d9cab', 'steel_accessory_teaching', '金属护栏立柱（非结构）'),
    barrier_rail: def('accessory', 'accessory', 'barrier', 'barrier', '#c0ccd8', 'steel_accessory_teaching', '金属护栏横梁（非结构）'),
    sidewalk: def('accessory', 'accessory', 'sidewalk', 'sidewalk', '#a6b4bf', 'concrete_sidewalk_teaching', '人行道板（非结构）'),
    curb: def('accessory', 'accessory', 'curb', 'curb', '#b9c4ce', 'concrete_curb_teaching', '路缘石（非结构）'),
    drainage_inlet: def('accessory', 'accessory', 'drain', 'drain', '#4b5b6b', 'drainage_teaching', '桥面排水口/雨水篦（非结构）'),
    drainage_pipe: def('accessory', 'accessory', 'drain', 'drain', '#3d6b86', 'drainage_teaching', '排水管（非结构）'),
    light_pole: def('accessory', 'accessory', 'lighting', 'lighting', '#8f9daa', 'steel_accessory_teaching', '桥梁照明灯杆（非结构）'),
    light_fixture: def('accessory', 'accessory', 'lighting', 'lighting', '#ffd27a', 'lamp_teaching', '灯具（非结构）'),
    lane_marking: def('accessory', 'accessory', 'marking', 'marking', '#f2f2f2', 'paint_teaching', '桥面标线（非结构）'),
    traffic_sign_post: def('accessory', 'accessory', 'sign', 'sign', '#8f9daa', 'steel_accessory_teaching', '交通标志立柱（非结构）'),
    traffic_sign_plate: def('accessory', 'accessory', 'sign', 'sign', '#2f6ea8', 'sign_plate_teaching', '交通标志板（非结构）'),
    inspection_walkway: def('accessory', 'accessory', 'walkway', 'walkway', '#7f8d99', 'steel_accessory_teaching', '桥下检修通道（非结构）'),
    cable_conduit: def('accessory', 'accessory', 'conduit', 'conduit', '#d08a2e', 'conduit_teaching', '电缆保护管（非结构）'),
    conduit_junction: def('accessory', 'accessory', 'conduit', 'conduit', '#e0a040', 'conduit_teaching', '电缆接线井/箱（非结构）'),
    approach_slab: def('accessory', 'accessory', 'approach', 'approach', '#5f7385', 'road_pavement_teaching', '桥头搭板/引道衔接（非结构）'),
    /* ---- 下部结构/支座（BRDG-10 复用） ---- */
    abutment: def('substructure', 'substructure', 'abutment', 'substructure', '#7d8a99', 'reinforced_concrete_teaching', '桥台台身'),
    abutment_cap: def('substructure', 'substructure', 'abutment', 'substructure', '#8a97a5', 'reinforced_concrete_teaching', '桥台台帽/盖梁'),
    wing_wall: def('substructure', 'substructure', 'abutment', 'substructure', '#8fa0b0', 'reinforced_concrete_teaching', '桥台翼墙'),
    pier_column: def('substructure', 'substructure', 'pier', 'substructure', '#66798d', 'reinforced_concrete_teaching', '桥墩墩柱'),
    pier_cap: def('substructure', 'substructure', 'pier', 'substructure', '#7f93a8', 'reinforced_concrete_teaching', '桥墩盖梁'),
    bearing_elastomeric: def('bearing', 'bearing', 'bearing', 'bearing', '#e0503c', 'bearing_elastomer_teaching', '板式橡胶支座教学外形（非力学模型）'),
    pile_cap: def('foundation', 'substructure', 'foundation', 'foundation', '#566674', 'reinforced_concrete_teaching', '承台'),
    pile: def('foundation', 'substructure', 'foundation', 'foundation', '#3f4e5c', 'reinforced_concrete_teaching', '桩基（教学圆柱近似为方盒）'),
    /* ---- 环境系统（BRDG-12，非结构） ---- */
    terrain_patch: def('environment', 'environment', 'terrain', 'terrain', '#5b6f5a', 'terrain_teaching', '地形分块实体（非结构、非地质模型）'),
    riverbed: def('environment', 'environment', 'river', 'river', '#4a5a66', 'riverbed_teaching', '河床实体（非结构）'),
    river_bank: def('environment', 'environment', 'river', 'river', '#7a7055', 'riverbank_teaching', '河岸/护坡（非结构）'),
    water_surface: def('environment', 'environment', 'river', 'river', '#2f86b8', 'water_teaching', '水面体（非结构、非流体模型）'),
    road_lane: def('environment', 'environment', 'road', 'road', '#4c6378', 'road_pavement_teaching', '道路车道（非结构）'),
    road_shoulder: def('environment', 'environment', 'road', 'road', '#6b7f91', 'road_pavement_teaching', '道路路肩（非结构）'),
    road_median: def('environment', 'environment', 'road', 'road', '#88a06b', 'road_pavement_teaching', '中央分隔带（非结构）'),
    road_marking: def('environment', 'environment', 'road', 'road', '#f2f2f2', 'paint_teaching', '道路标线（非结构）'),
    road_base: def('environment', 'environment', 'road', 'road', '#55606b', 'road_base_teaching', '道路基层/路基（非结构）'),
    embankment_slope: def('environment', 'environment', 'terrain', 'terrain', '#6b7f5c', 'slope_teaching', '路堤边坡（非结构）'),
    slope_protection: def('environment', 'environment', 'terrain', 'terrain', '#7c8b6a', 'slope_teaching', '边坡防护（非结构）'),
    tree_placeholder: def('environment', 'environment', 'surrounding', 'surrounding', '#3f7a4c', 'vegetation_teaching', '植被占位（非结构）'),
    building_block: def('environment', 'environment', 'surrounding', 'surrounding', '#8b93a0', 'building_teaching', '建筑体块占位（非结构）'),
    tunnel_portal_wall: def('environment', 'environment', 'surrounding', 'surrounding', '#79848f', 'reinforced_concrete_teaching', '隧道洞门侧墙（非结构）'),
    tunnel_portal_roof: def('environment', 'environment', 'surrounding', 'surrounding', '#8b96a2', 'reinforced_concrete_teaching', '隧道洞门顶板（非结构）'),
    street_light_pole: def('environment', 'environment', 'surrounding', 'surrounding', '#8f9daa', 'steel_accessory_teaching', '城市道路路灯杆（环境，非结构）'),
    street_light_fixture: def('environment', 'environment', 'surrounding', 'surrounding', '#ffd27a', 'lamp_teaching', '城市道路路灯灯具（环境，非结构）'),
    riverside_walkway: def('environment', 'environment', 'surrounding', 'surrounding', '#a6b4bf', 'concrete_sidewalk_teaching', '滨河步道（环境，非结构）'),
    /* ---- 动画/施工辅助（BRDG-13 / BRDG-11 斜拉桥施工） ---- */
    stay_cable: def('cable', 'superstructure', 'cable', 'construction_aux', '#e0503c', 'steel_cable_teaching', '斜拉索教学外形（施工演示用；非受力模型）'),
    hoist_block: def('auxiliary', 'construction_aux', 'hoist', 'construction_aux', '#e0a040', 'equipment_teaching', '吊装/约束跟随示意块体（非真实设备模型）')
  };

  const LAYER_EXPLODE = {
    pavement: [0, 0, 3200], waterproof: [0, 0, 2500], deck_slab: [0, 0, 1700], girder: [0, 0, 700], diaphragm: [0, 0, 350],
    joint: [0, 0, 3700], barrier: [0, 0, 4500], sidewalk: [0, 0, 4100], curb: [0, 0, 3700],
    drain: [0, 2200, 1400], lighting: [0, 0, 6000], marking: [0, 0, 4900], sign: [0, 2600, 5500],
    walkway: [0, 0, -1500], conduit: [0, 0, -900], approach: [0, 0, 5200],
    substructure: [0, 0, -2600], bearing: [0, 0, -300], foundation: [0, 0, -5200],
    road: [0, 0, -400], river: [0, 0, -1200], terrain: [0, 0, -2400], surrounding: [0, 0, 0], construction_aux: [0, 0, 1200]
  };

  function vecSub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function vecAdd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function vecScale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { return Math.hypot(a[0], a[1], a[2]); }
  function normalize(a) { const n = norm(a); if (!(n > 1e-12)) throw new Error('零长度方向向量'); return [a[0] / n, a[1] / n, a[2] / n]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  function groupFor(type) { return TYPE_DEFS[type].group; }
  function categoryFor(type) { return STRUCTURAL_GROUPS.includes(TYPE_DEFS[type].group) ? 'structural' : 'non_structural'; }
  function typeClass(type) { return TYPE_DEFS[type].classification; }
  function layerFor(type) { return TYPE_DEFS[type].layer; }
  function colorFor(type) { return TYPE_DEFS[type].color; }
  function materialFor(type) { return TYPE_DEFS[type].material; }
  function subgroupFor(type) { return TYPE_DEFS[type].subgroup; }
  function isKnownType(type) { return !!TYPE_DEFS[type]; }

  function nextRelationId(out) { return `REL-${String((out.relations || []).length + 1).padStart(3, '0')}`; }
  const REL_TYPES = ['support', 'connect', 'opening_in', 'attach', 'contains', 'interface'];
  const CONTACTS = ['fixed', 'surface', 'bearing', 'seat', 'joint', 'anchor', 'approach_interface', 'terrain_interface', 'water_interface', 'road_interface', 'assembly_parent', 'fasten'];

  function addRelation(out, type, from, to, contact, note, extra) {
    if (!REL_TYPES.includes(type)) throw new Error('未知关系类型: ' + type);
    if (!CONTACTS.includes(contact)) throw new Error('未知接触类型: ' + contact);
    if (from === to) throw new Error('关系不能自引用: ' + from);
    const rel = Object.assign({ id: nextRelationId(out), type, from, to, contact, tolerance_mm: TOL, note: note || '' }, extra || {});
    out.relations.push(rel);
    return rel;
  }

  function normalizeConnectionPoints(points, bbox, geometryKind, endpoints) {
    if (geometryKind === 'oriented_segment' && endpoints) {
      return { start: endpoints.start.slice(), end: endpoints.end.slice(), center: [(endpoints.start[0] + endpoints.end[0]) / 2, (endpoints.start[1] + endpoints.end[1]) / 2, (endpoints.start[2] + endpoints.end[2]) / 2] };
    }
    const cx = (bbox.min[0] + bbox.max[0]) / 2, cy = (bbox.min[1] + bbox.max[1]) / 2, cz = (bbox.min[2] + bbox.max[2]) / 2;
    return Object.assign({ start: [bbox.min[0], cy, cz], end: [bbox.max[0], cy, cz], center: [cx, cy, cz] }, points || {});
  }

  function makeDisplay(spec, type, category) {
    const d = Object.assign({
      color: colorFor(type), opacity: category === 'non_structural' ? 0.72 : 0.94,
      wireframe: false, visible: true, render_order: 0
    }, spec.display || {});
    if (typeof d.visible !== 'boolean') throw new Error('display.visible 必须为布尔值: ' + spec.id);
    return d;
  }

  function baseAttrs(type, category, spec) {
    const cls = typeClass(type);
    const layer = spec.layer || layerFor(type);
    if (!LAYERS.includes(layer)) throw new Error('未知 layer: ' + layer);
    return Object.assign({
      teaching_assumption: true,
      structural: category === 'structural',
      type_classification: cls,
      library_ref: type,
      material: spec.material || materialFor(type),
      decompose_offset_mm: (spec.attrs && spec.attrs.decompose_offset_mm) || (LAYER_EXPLODE[layer] || [0, 0, 0]).slice(),
      note: ''
    }, spec.attrs || {}, {
      type_classification: cls,
      library_ref: type,
      material: (spec.attrs && spec.attrs.material) ? spec.attrs.material : (spec.material || materialFor(type))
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
    if (size.some(v => !(v > 0) || !Number.isFinite(v) || v > 600000)) throw new Error('invalid box ' + spec.id + ' ' + size.join(','));
    if (min.some((v, i) => !Number.isFinite(v) || !Number.isFinite(max[i]) || !(v < max[i]))) throw new Error('invalid box coordinates ' + spec.id);
    const type = spec.type;
    if (!isKnownType(type)) throw new Error('未知构件类型: ' + type);
    const category = spec.category || categoryFor(type);
    if (!['structural', 'non_structural'].includes(category)) throw new Error('非法 category: ' + category);
    const group = spec.group || groupFor(type);
    if (!GROUPS.includes(group)) throw new Error('未知 group: ' + group);
    const center = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    const layer = spec.layer || layerFor(type);
    if (!LAYERS.includes(layer)) throw new Error('未知 layer: ' + layer);
    const bbox = { min: min.slice(), max: max.slice() };
    const c = {
      id: spec.id, type, category, group, subgroup: spec.subgroup || subgroupFor(type), layer,
      system: out.meta.bridge_type || out.meta.structural_system, zone: spec.zone || out.sceneId,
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
    const category = spec.category || categoryFor(type);
    if (!['structural', 'non_structural'].includes(category)) throw new Error('非法 category: ' + category);
    const group = spec.group || groupFor(type);
    if (!GROUPS.includes(group)) throw new Error('未知 group: ' + group);
    const bbox = { min: min.map(v => U.round(v, 6)), max: max.map(v => U.round(v, 6)) };
    const layer = spec.layer || layerFor(type);
    if (!LAYERS.includes(layer)) throw new Error('未知 layer: ' + layer);
    const ry = Math.abs(u[1]) < 1e-9 ? -Math.atan2(u[2], u[0]) : 0;
    const attrs = baseAttrs(type, category, spec);
    Object.assign(attrs, {
      length_mm: U.round(L, 6), width_mm: width, depth_mm: depth,
      direction_unit: basis.u.slice(), obb_basis: { u: basis.u.slice(), v: basis.v.slice(), w: basis.w.slice() }
    });
    const c = {
      id: spec.id, type, category, group, subgroup: spec.subgroup || subgroupFor(type), layer,
      system: out.meta.bridge_type || out.meta.structural_system, zone: spec.zone || out.sceneId,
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

  function getCorners(c) {
    if (c.geometry_kind === 'oriented_segment' && c.obb_basis) return segmentCorners(c.center, c.size, c.obb_basis);
    const mn = c.bbox.min, mx = c.bbox.max; const out = [];
    for (const bx of [0, 1]) for (const by of [0, 1]) for (const bz of [0, 1]) out.push([bx ? mx[0] : mn[0], by ? mx[1] : mn[1], bz ? mx[2] : mn[2]]);
    return out;
  }

  function computeBboxFromCorners(cs) {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const p of cs) for (let i = 0; i < 3; i++) { if (p[i] < mn[i]) mn[i] = p[i]; if (p[i] > mx[i]) mx[i] = p[i]; }
    return { min: mn, max: mx };
  }

  function validateComponent(c) {
    const errors = [];
    if (!c || typeof c !== 'object') return { ok: false, errors: ['not_object'] };
    if (!ID_RE.test(c.id || '')) errors.push('id_format');
    if (!isKnownType(c.type)) errors.push('unknown_type');
    if (!GROUPS.includes(c.group) || c.group !== groupFor(c.type)) errors.push('group_mismatch');
    if (!TYPE_CLASSES.includes(c.attrs && c.attrs.type_classification)) errors.push('classification');
    if (!['structural', 'non_structural'].includes(c.category)) errors.push('category');
    if ((c.category === 'structural') !== (c.attrs && c.attrs.structural === true)) errors.push('structural_flag');
    if (categoryFor(c.type) !== c.category) errors.push('category_type_mismatch');
    if (!c.attrs || c.attrs.teaching_assumption !== true) errors.push('teaching_assumption');
    if (c.attrs && c.attrs.library_ref !== c.type) errors.push('library_ref');
    if (!LAYERS.includes(c.layer)) errors.push('layer');
    if (!['box', 'oriented_segment'].includes(c.geometry_kind)) errors.push('geometry_kind');
    if (!c.bbox || !c.bbox.min || !c.bbox.max) errors.push('bbox_missing');
    else {
      if (c.bbox.min.length !== 3 || c.bbox.max.length !== 3) errors.push('bbox_dim');
      else {
        if (c.bbox.min.some((v, i) => !Number.isFinite(v) || !Number.isFinite(c.bbox.max[i]) || !(v < c.bbox.max[i]))) errors.push('bbox_invalid');
        if (!c.size || c.size.some(s => !(s > 0) || !Number.isFinite(s) || s > 600000)) errors.push('size_invalid');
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

  const CATALOG = {};
  for (const [t, d] of Object.entries(TYPE_DEFS)) CATALOG[t] = Object.assign({ type: t }, d);

  const api = {
    ID_RE, GROUPS, STRUCTURAL_GROUPS, LAYERS, TYPE_CLASSES, TYPE_DEFS, CATALOG, LAYER_EXPLODE, REL_TYPES, CONTACTS,
    groupFor, categoryFor, typeClass, layerFor, colorFor, materialFor, subgroupFor, isKnownType,
    addRelation, box, segment, getCorners, segmentCorners, computeBboxFromCorners, validateComponent,
    vecSub, vecAdd, vecScale, cross, norm, normalize, dot
  };
  if (global.BRIDGEPARAMS25) global.BRIDGEPARAMS25.library = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);