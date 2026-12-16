/* BRDG-01 桥梁类型与构件四分法判别器（教学辅助，不构成工程选型结论）。
 * 判别必须读取结构特征组合，不能仅凭外观名称；负向输入必须返回 invalid_* 或 ambiguous。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const BRIDGE = (global.BRIDGEPARAMS = global.BRIDGEPARAMS || {});
  const P = isNode ? require('../../config/bridge_params.js') : BRIDGE;

  const COMPONENT_PARTS = {
    deck_slab: 'superstructure', girder_web: 'superstructure', girder_flange: 'superstructure', box_top: 'superstructure',
    box_bottom: 'superstructure', box_web: 'superstructure', diaphragm: 'superstructure', hollow_slab: 'superstructure',
    wet_joint: 'superstructure', arch_rib_segment: 'superstructure', spandrel_fill: 'superstructure',
    spandrel_column: 'superstructure', spandrel_arch_segment: 'superstructure', transverse_brace: 'superstructure',
    bearing: 'bearing', abutment: 'substructure', pier: 'substructure', pier_cap: 'substructure',
    foundation: 'substructure', barrier: 'accessory', sidewalk: 'accessory', median: 'accessory', lane: 'accessory',
    approach_road: 'accessory', riverbed_terrain: 'accessory'
  };

  const KNOWN_COMPOSITE_SYSTEMS = ['arch', 'beam', 'rigid_frame', 'cable_stayed', 'suspension'];

  function classifyComponent(type) {
    return COMPONENT_PARTS[type] || 'unknown';
  }

  /* 组合体系声明中的每个主体系都必须具备对应的基本结构特征，不能用名称占位。 */
  function hasBasicSystemFeatures(system, bool, f) {
    const supports = v => Array.isArray(v) && v.length >= 2;
    switch (system) {
      case 'arch': return bool('has_arch_rib') && supports(f.springing_supports);
      case 'beam': return bool('has_girder') && supports(f.bearing_supports);
      case 'rigid_frame': return bool('has_girder') && bool('has_pier') && bool('has_rigid_pier_joint');
      case 'cable_stayed': return bool('has_tower') && bool('has_stay_cables') && bool('has_deck_anchor');
      case 'suspension': return bool('has_tower') && bool('has_main_cable') && bool('has_hangers') && bool('has_anchorage');
      default: return false;
    }
  }

  function classifyBridge(raw) {
    const f = raw || {};
    const bool = k => f[k] === true;
    const combined = Array.isArray(f.combined_systems) ? f.combined_systems.slice() : (bool('combined_systems') ? ['declared_combined'] : []);
    const base = { features: Object.assign({}, f), caveat: '教学判别：只依据构件/特征组合，不构成工程选型或规范审查结论' };
    if (!raw || typeof raw !== 'object') return Object.assign(base, { type: 'invalid_input', reason: '缺少桥梁特征对象' });
    if (combined.length) {
      if (combined.length < 2) return Object.assign(base, { type: 'invalid_composite_incomplete', reason: '组合体系必须至少声明两种共同工作的主体系' });
      const unknown = combined.filter(s => typeof s !== 'string' || !KNOWN_COMPOSITE_SYSTEMS.includes(s));
      if (unknown.length) return Object.assign(base, { type: 'invalid_composite_unknown_system', reason: '组合体系包含未知主体系: ' + unknown.join(', ') });
      if (new Set(combined).size !== combined.length) return Object.assign(base, { type: 'invalid_composite_duplicate_system', reason: '组合体系声明存在重复成员，不能冒充两种主体系: ' + combined.join(' + ') });
      const missing = combined.filter(s => !hasBasicSystemFeatures(s, bool, f));
      if (missing.length) return Object.assign(base, { type: 'invalid_composite_incomplete', reason: '组合体系声明的主体系缺少基本结构特征: ' + missing.join(', ') });
      return Object.assign(base, { type: 'composite', label: P.bridgeTypes.composite.label, reason: '检测到多种主体系组合: ' + combined.join(' + ') });
    }
    const systems = [];
    if (bool('has_arch_rib')) systems.push('arch');
    if (bool('has_tower') || bool('has_stay_cables') || bool('has_main_cable') || bool('has_hangers')) systems.push('cable_system');
    if (bool('has_rigid_pier_joint')) systems.push('rigid_frame');
    else if (bool('has_girder')) systems.push('beam');
    if (systems.length > 1) return Object.assign(base, { type: 'ambiguous_multiple_systems', reason: '检测到多个未声明为组合体系的主体系: ' + systems.join(', ') });

    if (bool('has_arch_rib')) {
      if (!Array.isArray(f.springing_supports) || f.springing_supports.length < 2) return Object.assign(base, { type: 'invalid_arch_incomplete', reason: '拱桥必须有两个拱脚支承（起拱点）' });
      return Object.assign(base, { type: 'arch', label: P.bridgeTypes.arch.label, reason: '主拱圈与两端拱脚支承共同构成拱体系' });
    }
    if (systems.includes('cable_system')) {
      if (bool('has_tower') && bool('has_main_cable') && bool('has_hangers') && bool('has_anchorage')) {
        if (bool('has_stay_cables')) return Object.assign(base, { type: 'ambiguous_multiple_systems', reason: '同时出现主缆/吊索与斜拉索特征，需明确体系' });
        return Object.assign(base, { type: 'suspension', label: P.bridgeTypes.suspension.label, reason: '塔—主缆—吊索—锚碇组合构成悬索体系' });
      }
      if (bool('has_tower') && bool('has_stay_cables') && bool('has_deck_anchor')) {
        if (bool('has_main_cable') || bool('has_hangers')) return Object.assign(base, { type: 'ambiguous_multiple_systems', reason: '斜拉体系与悬索主缆/吊索特征混合' });
        return Object.assign(base, { type: 'cable_stayed', label: P.bridgeTypes.cable_stayed.label, reason: '塔—斜拉索—主梁锚固组合构成斜拉体系' });
      }
      return Object.assign(base, { type: 'invalid_cable_system_incomplete', reason: '索体系特征不完整：需塔/索/锚固或主缆/吊索/锚碇成套出现' });
    }
    if (bool('has_rigid_pier_joint')) {
      if (!(bool('has_girder') && bool('has_pier') && bool('has_rigid_pier_joint'))) {
        return Object.assign(base, { type: 'invalid_rigid_frame_incomplete', reason: '刚构体系必须同时具备主梁、桥墩与刚性连接标志' });
      }
      return Object.assign(base, { type: 'rigid_frame', label: P.bridgeTypes.rigid_frame.label, reason: '主梁与桥墩刚性连接，未通过支座形成铰接支承' });
    }
    if (bool('has_pier') && !bool('has_girder')) {
      return Object.assign(base, { type: 'invalid_rigid_frame_incomplete', reason: '仅有桥墩而无主梁，不构成刚构体系' });
    }
    if (bool('has_girder')) {
      if (!Array.isArray(f.bearing_supports) || f.bearing_supports.length < 2) return Object.assign(base, { type: 'invalid_beam_incomplete', reason: '梁桥必须有至少两处支座支承' });
      return Object.assign(base, { type: 'beam', label: P.bridgeTypes.beam.label, reason: '主梁通过支座传至桥墩/桥台，构成梁体系' });
    }
    return Object.assign(base, { type: 'invalid_no_primary_system', reason: '未识别到梁、拱、刚构、索体系或组合体系特征' });
  }

  const api = { classifyBridge, classifyComponent, COMPONENT_PARTS, KNOWN_COMPOSITE_SYSTEMS };
  if (global.BRIDGEPARAMS) global.BRIDGEPARAMS.classifier = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
