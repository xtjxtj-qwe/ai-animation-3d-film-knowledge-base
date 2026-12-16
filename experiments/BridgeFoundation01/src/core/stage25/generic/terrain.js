/* Stage 25 通用模块 GEN-TER-01：地形生成与结构融合系统（跨山地 / 峡谷 / 城市 / 综合场景复用）。
 * 以 X 向分段剖面（每段矩形实体：x_min..x_max × ±y_half × [top_z - thickness, top_z]）表达起伏地形；
 * 不使用平面图片或背景板。提供地形高度查询、连续性检查与结构-地形空间融合检查。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;

  function createTerrain(spec) {
    const thickness = Number(spec.thickness_mm);
    const yHalf = Number(spec.y_half_mm);
    const profile = (spec.profile || []).map((p, i) => ({
      patch_index: i + 1,
      x_min_mm: Number(p.x_min_mm != null ? p.x_min_mm : p[0]),
      x_max_mm: Number(p.x_max_mm != null ? p.x_max_mm : p[1]),
      top_z_mm: Number(p.top_z_mm != null ? p.top_z_mm : p[2]),
      thickness_mm: Number(p.thickness_mm != null ? p.thickness_mm : thickness)
    }));
    return {
      schema: 'generic-terrain-v1',
      terrain_id: spec.terrain_id || 'TERRAIN-01',
      name: spec.name || spec.terrain_id || 'TERRAIN-01',
      profile_type: spec.profile_type || 'piecewise_rect_profile',
      y_half_mm: yHalf,
      thickness_mm: thickness,
      profile,
      teaching_assumption: true,
      note: spec.note || '分段剖面实体：非数字高程模型、非地质模型；未做边坡稳定或排水验算'
    };
  }

  function validateTerrain(terrain) {
    const errors = [];
    if (!terrain || terrain.schema !== 'generic-terrain-v1') errors.push('terrain_schema_invalid');
    if (!terrain || !Array.isArray(terrain.profile) || terrain.profile.length < 3) errors.push('terrain_patches_too_few');
    if (!errors.length) {
      if (!(terrain.y_half_mm > 0)) errors.push('y_half_invalid');
      for (let i = 0; i < terrain.profile.length; i++) {
        const p = terrain.profile[i];
        if (!(p.x_max_mm > p.x_min_mm)) errors.push('patch_x_invalid:' + p.patch_index);
        if (!(p.thickness_mm > 0)) errors.push('patch_thickness_invalid:' + p.patch_index);
        if (!Number.isFinite(p.top_z_mm)) errors.push('patch_z_invalid:' + p.patch_index);
        if (i > 0) {
          const prev = terrain.profile[i - 1];
          if (Math.abs(prev.x_max_mm - p.x_min_mm) > 1e-6) errors.push('profile_discontinuity:' + p.patch_index);
        }
      }
      const minTop = Math.min(...terrain.profile.map(p => p.top_z_mm));
      const maxTop = Math.max(...terrain.profile.map(p => p.top_z_mm));
      if (!(maxTop > minTop)) errors.push('terrain_flat_no_relief');
    }
    return { ok: errors.length === 0, errors, stats: { patches: terrain && terrain.profile ? terrain.profile.length : 0, min_top_z_mm: terrain && terrain.profile && terrain.profile.length ? Math.min(...terrain.profile.map(p => p.top_z_mm)) : null, max_top_z_mm: terrain && terrain.profile && terrain.profile.length ? Math.max(...terrain.profile.map(p => p.top_z_mm)) : null } };
  }

  function terrainHeightAt(terrain, x) {
    for (const p of terrain.profile) {
      if (x >= p.x_min_mm - 1e-6 && x <= p.x_max_mm + 1e-6) return p.top_z_mm;
    }
    return null;
  }

  function terrainZRange(terrain) {
    let mn = Infinity, mx = -Infinity;
    for (const p of terrain.profile) { mn = Math.min(mn, p.top_z_mm - p.thickness_mm); mx = Math.max(mx, p.top_z_mm); }
    return { min: mn, max: mx };
  }

  function buildTerrain(out, Lib, terrain, prefix) {
    const ids = [];
    terrain.profile.forEach((p, i) => {
      const id = `${prefix}-TER-${String(i + 1).padStart(2, '0')}`;
      Lib.box(out, {
        id, type: 'terrain_patch', zone: out.sceneId,
        min_mm: [p.x_min_mm, -terrain.y_half_mm, p.top_z_mm - p.thickness_mm],
        max_mm: [p.x_max_mm, terrain.y_half_mm, p.top_z_mm],
        attrs: { terrain_id: terrain.terrain_id, patch_index: p.patch_index, top_z_mm: p.top_z_mm, thickness_mm: p.thickness_mm }
      });
      ids.push(id);
    });
    return ids;
  }

  /* 结构-地形空间融合检查：
   * foundation: 底标高 ≤ 地形顶面（嵌入/不悬空）；deck: 底标高 > 地形顶面（不穿地）。 */
  function fitStructuresToTerrain(terrain, structures) {
    const issues = [], relations = [];
    for (const s of structures) {
      const ground = terrainHeightAt(terrain, s.x_mm);
      if (ground == null) { issues.push({ id: s.id, issue: 'outside_terrain', x_mm: s.x_mm }); continue; }
      if (s.kind === 'foundation') {
        if (!(s.z_bottom_mm <= ground + 0.5)) issues.push({ id: s.id, issue: 'floating_above_terrain', z_bottom_mm: s.z_bottom_mm, ground_mm: ground });
        relations.push({ id: s.id, kind: s.kind, ground_level_mm: ground, z_bottom_mm: s.z_bottom_mm, relation: s.z_bottom_mm <= ground + 0.5 ? 'embedded_or_bearing_on_ground' : 'floating' });
      } else if (s.kind === 'deck') {
        if (!(s.z_bottom_mm > ground + 0.5)) issues.push({ id: s.id, issue: 'deck_intersects_terrain', z_bottom_mm: s.z_bottom_mm, ground_mm: ground });
        relations.push({ id: s.id, kind: s.kind, ground_level_mm: ground, z_bottom_mm: s.z_bottom_mm, relation: s.z_bottom_mm > ground + 0.5 ? 'above_terrain' : 'intersects_terrain' });
      } else {
        issues.push({ id: s.id, issue: 'unknown_structure_kind' });
      }
    }
    return { ok: issues.length === 0, issues, relations };
  }

  const api = { createTerrain, validateTerrain, terrainHeightAt, terrainZRange, buildTerrain, fitStructuresToTerrain };
  if (global.BRIDGEPARAMS25) global.BRIDGEPARAMS25.generic = Object.assign(global.BRIDGEPARAMS25.generic || {}, { terrain: api });
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);