/* ArchitectureFoundation03 / ARCH-11 建筑材料参数库 + 构件类型映射.
 *
 * 关键区分（本模块的教学主线）：
 *   1. 物理材料类别（category）≠ 视觉表现参数（roughness/metalness/opacity/transmission）。
 *   2. 构件几何 ≠ 材质表现：几何只描述尺寸与位置，材质是另一条数据，两者用 type → material 绑定。
 *   3. 材质不能只靠颜色区分：玻璃与抛光石材可以同色，但 opacity / transmission / roughness 组合不同。
 *   4. 一个构件可以有"基层 + 保温 + 防水 + 饰面"多层，层序与厚度必须显式记录。
 *
 * 本阶段**不做**真实材料本构、强度、热工、声学仿真——这里所有参数都只是渲染与教学参数，
 * 不得表述为材料性能验证（见 GAP-120）。
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});

  /* 视觉参数合法区间（M2 逐项校验，不允许出现非法值） */
  const LIMITS = {
    roughness: [0, 1],
    metalness: [0, 1],
    opacity: [0, 1],
    transmission: [0, 1],
    normal_scale: [0, 4],
    ior: [1, 2.5]
  };

  /* 材质库：id → { category, name, color, roughness, metalness, opacity, transmission, normal_scale, ior, note } */
  const MATERIALS = {
    concrete: { category: 'concrete', name: '清水混凝土（教学色）', color: '#b9b7b2', roughness: 0.92, metalness: 0.0, opacity: 1, transmission: 0, normal_scale: 0.6, ior: 1.5 },
    concrete_lean: { category: 'concrete', name: '细石混凝土垫层', color: '#a9a7a2', roughness: 0.99, metalness: 0.0, opacity: 1, transmission: 0, normal_scale: 0.8, ior: 1.5 },
    cement_mortar: { category: 'concrete', name: '水泥砂浆找平', color: '#b3b1ab', roughness: 0.76, metalness: 0.0, opacity: 1, transmission: 0, normal_scale: 0.7, ior: 1.5 },
    brick_masonry: { category: 'masonry', name: '烧结砖砌体', color: '#a4715b', roughness: 0.96, metalness: 0.0, opacity: 1, transmission: 0, normal_scale: 1.2, ior: 1.5 },
    steel: { category: 'metal', name: '结构钢（防锈漆）', color: '#8b939b', roughness: 0.42, metalness: 1.0, opacity: 1, transmission: 0, normal_scale: 0.3, ior: 2.1 },
    aluminum: { category: 'metal', name: '阳极氧化铝型材', color: '#b6bcc2', roughness: 0.35, metalness: 1.0, opacity: 1, transmission: 0, normal_scale: 0.2, ior: 1.9 },
    glass_clear: { category: 'glass', name: '中空透明玻璃', color: '#cfe6f2', roughness: 0.05, metalness: 0.0, opacity: 0.18, transmission: 0.82, normal_scale: 0.05, ior: 1.52 },
    glass_frosted: { category: 'glass', name: '磨砂玻璃', color: '#dbe7ec', roughness: 0.55, metalness: 0.0, opacity: 0.62, transmission: 0.35, normal_scale: 0.4, ior: 1.52 },
    wood_oak: { category: 'wood', name: '橡木饰面', color: '#b5814e', roughness: 0.64, metalness: 0.0, opacity: 1, transmission: 0, normal_scale: 0.9, ior: 1.5 },
    paint_latex: { category: 'coating', name: '外墙乳胶漆', color: '#e8e6e1', roughness: 0.60, metalness: 0.0, opacity: 1, transmission: 0, normal_scale: 0.3, ior: 1.5 },
    stone_granite: { category: 'stone', name: '磨光花岗岩', color: '#6f6a66', roughness: 0.22, metalness: 0.0, opacity: 1, transmission: 0, normal_scale: 0.25, ior: 1.55 },
    tile_ceramic: { category: 'stone', name: '地砖（釉面）', color: '#d8d4cc', roughness: 0.38, metalness: 0.0, opacity: 1, transmission: 0, normal_scale: 0.35, ior: 1.55 },
    gypsum_board: { category: 'board', name: '纸面石膏板', color: '#f2f0ec', roughness: 0.88, metalness: 0.0, opacity: 1, transmission: 0, normal_scale: 0.2, ior: 1.5 },
    mineral_wool: { category: 'insulation', name: '岩棉保温/吸声层', color: '#d9c47a', roughness: 1.0, metalness: 0.0, opacity: 1, transmission: 0, normal_scale: 1.4, ior: 1.4 },
    waterproof: { category: 'membrane', name: '防水卷材', color: '#3b4a55', roughness: 0.7, metalness: 0.0, opacity: 1, transmission: 0, normal_scale: 0.5, ior: 1.5 }
  };

  /* 构件类型 → 材质 id。**按类型绑定，不按实例 id**——这是 M5"改几何不破坏绑定"的前提。 */
  const TYPE_MAP = {
    /* Stage 17 基底（结构主体） */
    foundation: 'concrete', column: 'concrete', beam_x: 'concrete', beam_y: 'concrete',
    beam_secondary: 'concrete', slab: 'concrete', core_floor: 'concrete',
    wall_envelope: 'brick_masonry', wall_partition: 'gypsum_board', wall_shear: 'concrete',
    wall_core: 'concrete', stair_landing: 'concrete', stair_step: 'concrete', stair_riser: 'concrete',
    stair_stringer: 'concrete', stair_stringer_splice: 'steel',
    lift_shaft_wall: 'concrete', lift_door: 'steel', lift_car: 'steel',
    /* ARCH-10 门窗与幕墙 */
    facade_wall: 'brick_masonry', opening: 'paint_latex',
    door_frame: 'aluminum', door_leaf: 'wood_oak', door_hardware: 'steel', door_threshold: 'stone_granite',
    window_frame: 'aluminum', window_mullion: 'aluminum', window_sash: 'aluminum',
    window_glass: 'glass_clear', window_sill: 'stone_granite',
    curtain_mullion: 'aluminum', curtain_transom: 'aluminum', curtain_panel: 'glass_clear',
    curtain_bracket: 'steel', curtain_sleeve: 'steel',
    /* ARCH-12 室内 */
    interior_partition: 'gypsum_board', interior_ceiling: 'gypsum_board',
    interior_floor_layer: 'tile_ceramic', interior_door_frame: 'wood_oak',
    furniture: 'wood_oak',
    /* ARCH-11 材料样板 */
    assembly_layer: 'concrete'
  };

  const api = {
    LIMITS,
    MATERIALS,
    TYPE_MAP,
    ids: () => Object.keys(MATERIALS),
    get(id) { return MATERIALS[id] || null; },
    materialFor(componentType) { return TYPE_MAP[componentType] || null; },
    /* 参数是否全部落在合法区间（M2 用） */
    paramErrors(id) {
      const m = MATERIALS[id];
      if (!m) return [`材质 ${id} 不存在`];
      const errs = [];
      for (const k of Object.keys(LIMITS)) {
        if (!(k in m)) { errs.push(`${id}.${k} 缺失`); continue; }
        const [lo, hi] = LIMITS[k];
        const v = m[k];
        if (typeof v !== 'number' || !Number.isFinite(v)) errs.push(`${id}.${k} 非数值`);
        else if (v < lo || v > hi) errs.push(`${id}.${k}=${v} 超出 [${lo},${hi}]`);
      }
      return errs;
    },
    /* 视觉通道签名：用于"不能只靠颜色区分"的判定（M7） */
    channelSignature(id) {
      const m = MATERIALS[id];
      if (!m) return null;
      const q = v => Math.round(v * 100) / 100;
      return [q(m.roughness), q(m.metalness), q(m.opacity), q(m.transmission)].join('|');
    },
    isTransparent(id) {
      const m = MATERIALS[id];
      return !!m && (m.opacity < 1 || m.transmission > 0);
    },
    categoryOf(id) { const m = MATERIALS[id]; return m ? m.category : null; }
  };

  ARCHKB.materials03 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);