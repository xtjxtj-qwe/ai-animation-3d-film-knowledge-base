/* ARCH-18 programmatic basement / waterproof / backfill model.
 * Deterministic: no Date, no random. mm, +Z up. Data layer only.
 * Output shape matches ARCH-17 model05 so scene/test harnesses can reuse patterns.
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const U = (typeof module !== 'undefined' && module.exports)
    ? require('../../../ArchitectureFoundation01/src/core/units.js')
    : ARCHKB.units;
  const P = (typeof module !== 'undefined' && module.exports)
    ? require('../../config/basement.js')
    : ARCHKB.basementParams;

  const B = P.basement, WP = P.waterproof, ND = P.nodes, PT = P.pit, BF = P.backfill;
  const T = U.TOL_MM;
  const sysId = sys => (sys === 'WP_A' ? 'wp_A' : 'wp_B');

  function box(id, type, role, group, system, min, max, attrs) {
    const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    return {
      id, type, role, group, system,
      bbox: { min: min.slice(), max: max.slice() },
      size, center: [ (min[0]+max[0])/2, (min[1]+max[1])/2, (min[2]+max[2])/2 ],
      z_range: [min[2], max[2]], volume_mm3: size[0]*size[1]*size[2],
      attrs: Object.assign({ teaching_assumption: true }, attrs || {})
    };
  }
  function rel(id, kind, from, to, note) {
    return { id, kind, from, to, tolerance_mm: T, note: note || '' };
  }

  /* ---------- 分层构造片段 ---------- */
  function soilParts(out) {
    // 土层被拆成“坑外保留体 + 坑内可开挖体”。坑内体在 S00 内按进度真实退场，
    // 坑外体始终保留，因此开挖后能看到基坑空间，而不是只把整层土淡出。
    for (const L of P.soil.layers) {
      const z0 = L.bottom, z1 = L.top;
      const outside = [
        ['W', [P.site.x0, P.site.y0, z0], [PT.x0, P.site.y1, z1]],
        ['E', [PT.x1, P.site.y0, z0], [P.site.x1, P.site.y1, z1]],
        ['S', [PT.x0, P.site.y0, z0], [PT.x1, PT.y0, z1]],
        ['N', [PT.x0, PT.y1, z0], [PT.x1, P.site.y1, z1]]
      ];
      for (const [part, mn, mx] of outside) {
        out.components.push(box(`SOIL_${L.key}_OUT_${part}`, 'soil_layer', 'soil stratum outside pit', 'soil', 'site',
          mn, mx, { visual_only: true, assumed: true, soil_key: L.key, region: 'outside_pit', color: L.color,
            note: '坑外保留土体' }));
      }
      out.components.push(box(`SOIL_${L.key}_PIT`, 'soil_layer', 'soil stratum removable in pit', 'soil', 'excavation',
        [PT.x0, PT.y0, z0], [PT.x1, PT.y1, z1],
        { visual_only: true, assumed: true, soil_key: L.key, region: 'pit_removable', color: L.color,
          removed_after_stage: 'S00', note: '坑内可开挖土体，S00 期间自上而下退场' }));
    }
    out.components.push(box('SOIL_EXCAVATION', 'soil_excavation', 'excavation void', 'soil', 'excavation',
      [PT.x0, PT.y0, PT.bottom], [PT.x1, PT.y1, 0],
      { visual_only: true, teaching_only: true, void: true, region: 'excavation_void',
        note: '基坑开挖范围为教学设定，非支护设计；进度状态表达坑内土体退场后形成的空间' }));
    out.components.push(box('GW_PLANE', 'groundwater', 'groundwater level', 'water', 'site',
      [PT.x0, PT.y0, P.soil.groundwater_z - 20], [PT.x1, PT.y1, P.soil.groundwater_z + 20],
      { visual_only: true, assumed: true, level_mm: P.soil.groundwater_z, note: '教学水位，无渗流/压力/抗浮计算' }));
    out.relations.push(rel('R_SOIL_GW', 'excavates', 'GW_PLANE', 'SOIL_EXCAVATION', '水位在坑内表达'));
  }

  function structureParts(out) {
    const c = out.components, r = out.relations;
    c.push(box('CUSHION_BASE', 'cushion', 'base cushion', 'structure', 'basement',
      [B.x0-100, B.y0-100, B.cushion.bottom], [B.x1+100, B.y1+100, B.cushion.bottom+B.cushion.t],
      { layer_index: 1, note: '垫层底 -6200、顶 -6100，教学假设' }));
    c.push(box('SLAB_BASE', 'basement_slab', 'basement floor slab', 'structure', 'basement',
      [B.x0, B.y0, B.slab_bottom], [B.x1, B.y1, B.slab_top],
      { layer_index: 4, self_waterproof: true, note: '结构自防水仅为概念标记，不增加工程等级' }));

    const wt = B.wall_t, z0 = B.slab_top, z1 = B.roof_bottom;
    const walls = [
      ['WALL_EXT_1', [B.x0, B.y0, z0], [B.x1, B.y0+wt, z1]],
      ['WALL_EXT_2', [B.x0, B.y1-wt, z0], [B.x1, B.y1, z1]],
      ['WALL_EXT_3', [B.x0, B.y0+wt, z0], [B.x0+wt, B.y1-wt, z1]],
      ['WALL_EXT_4', [B.x1-wt, B.y0+wt, z0], [B.x1, B.y1-wt, z1]]
    ];
    for (const [id, mn, mx] of walls) c.push(box(id, 'wall_exterior', 'basement exterior wall', 'structure', 'basement', mn, mx, { layer_index: 4, self_waterproof: true }));
    const iwt = B.interior_wall_t;
    c.push(box('WALL_INT_1', 'wall_interior', 'basement interior wall', 'structure', 'basement',
      [B.x0+wt, B.col_grid_y[1]-iwt/2, z0], [B.x1-wt, B.col_grid_y[1]+iwt/2, z1], { layer_index: 4 }));
    c.push(box('WALL_INT_2', 'wall_interior', 'basement interior wall', 'structure', 'basement',
      [B.col_grid_x[1]-iwt/2, B.y0+wt, z0], [B.col_grid_x[1]+iwt/2, B.y1-wt, z1], { layer_index: 4 }));

    let n = 0;
    for (const x of B.col_grid_x) for (const y of B.col_grid_y) {
      c.push(box(`COL_BASE_${++n}`, 'basement_column', 'basement column', 'structure', 'basement',
        [x-B.col.w/2, y-B.col.d/2, z0], [x+B.col.w/2, y+B.col.d/2, z1], { layer_index: 4 }));
    }
    n = 0;
    for (const y of B.col_grid_y) c.push(box(`BEAM_BASE_X${++n}`, 'basement_beam', 'basement beam', 'structure', 'basement',
      [B.x0+wt, y-B.beam.w/2, z1-B.beam.h], [B.x1-wt, y+B.beam.w/2, z1], { layer_index: 4 }));
    n = 0;
    for (const x of B.col_grid_x) c.push(box(`BEAM_BASE_Y${++n}`, 'basement_beam', 'basement beam', 'structure', 'basement',
      [x-B.beam.w/2, B.y0+wt, z1-B.beam.h], [x+B.beam.w/2, B.y1-wt, z1], { layer_index: 4 }));

    c.push(box('SLAB_ROOF', 'roof_slab', 'basement roof slab', 'structure', 'basement',
      [B.x0, B.y0, B.roof_bottom], [B.x1, B.y1, B.roof_top], { layer_index: 4, self_waterproof: true }));

    n = 0;
    for (const x of [B.col_grid_x[0], B.col_grid_x[2]]) for (const y of [B.col_grid_y[0], B.col_grid_y[2]]) {
      c.push(box(`COL_SUP_${++n}`, 'superstructure_column', 'superstructure column', 'superstructure', 'site',
        [x-B.superstructure.col.w/2, y-B.superstructure.col.d/2, B.superstructure.z0],
        [x+B.superstructure.col.w/2, y+B.superstructure.col.d/2, B.superstructure.level_h], { layer_index: 5 }));
    }
    c.push(box('SLAB_SUP', 'superstructure_slab', 'superstructure floor', 'superstructure', 'site',
      [B.x0, B.y0, B.superstructure.level_h], [B.x1, B.y1, B.superstructure.level_h+B.superstructure.slab_t], { layer_index: 5 }));

    r.push(rel('R_WALL_SLAB_1', 'support', 'WALL_EXT_1', 'SLAB_BASE', '外墙落于底板'));
    r.push(rel('R_WALL_SLAB_2', 'support', 'WALL_EXT_2', 'SLAB_BASE', '外墙落于底板'));
    r.push(rel('R_WALL_SLAB_3', 'support', 'WALL_EXT_3', 'SLAB_BASE', '外墙落于底板'));
    r.push(rel('R_WALL_SLAB_4', 'support', 'WALL_EXT_4', 'SLAB_BASE', '外墙落于底板'));
    r.push(rel('R_WALL_ROOF', 'support', 'SLAB_ROOF', 'WALL_EXT_1', '顶板由外墙与柱支承'));
    r.push(rel('R_COL_SLAB', 'support', 'COL_BASE_1', 'SLAB_BASE', '柱落于底板'));
    r.push(rel('R_SUP_ROOF', 'story_link', 'COL_SUP_1', 'SLAB_ROOF', '地上主体与地下室传力（概念）'));
    r.push(rel('R_CUSHION_SLAB', 'support', 'SLAB_BASE', 'CUSHION_BASE', '底板坐于垫层及防水保护层之上'));
  }

  function offsetBox(axis, side, surface, d1, d2, spanA, z0, z1) {
    const a = surface + side * d1, b = surface + side * d2;
    const lo = Math.min(a, b), hi = Math.max(a, b);
    if (axis === 0) return [[lo, spanA[0], z0], [hi, spanA[1], z1]];
    return [[spanA[0], lo, z0], [spanA[1], hi, z1]];
  }

  function wallWaterproof(out, sys, layerId, protId, levelId) {
    const cfg = WP[sys], c = out.components, r = out.relations;
    const t = sys === 'WP_A' ? cfg.membrane_t : cfg.coating_t;
    const pt = cfg.protection_t, et = cfg.extra_t || 0;
    const z0 = WP.wall_bottom, z1 = WP.wall_top;
    const faces = [
      [1, 0, -1, B.x0, [B.y0, B.y1]],
      [2, 0,  1, B.x1, [B.y0, B.y1]],
      [3, 1, -1, B.y0, [B.x0, B.x1]],
      [4, 1,  1, B.y1, [B.x0, B.x1]]
    ];
    const mainType = sys === 'WP_A' ? 'wp_membrane' : 'wp_coating';
    faces.forEach(([i, axis, side, surface, span]) => {
      const mn0 = [0, 0, 0], mx0 = [0, 0, 0];
      // 找平/基面层紧贴结构面，防水层居中，保护层位于最外侧。
      const stack = [];
      if (levelId && et > 0) stack.push({ id: `${levelId}_${i}`, type: 'wp_extra', role: 'wall leveling layer', layer: 2, d1: 0, d2: et, note: '墙面找平/基面层紧贴结构面，不是墙角局部附加块' });
      stack.push({ id: `${layerId}_${i}`, type: mainType,
        role: sys === 'WP_A' ? 'external membrane waterproof' : 'external coating waterproof',
        layer: levelId ? 3 : 2, d1: levelId ? et : 0, d2: (levelId ? et : 0) + t,
        note: '附加防水层，厚度教学假设' });
      stack.push({ id: `${protId}_${i}`, type: 'wp_protection', role: 'waterproof protection layer',
        layer: levelId ? 4 : 3, d1: (levelId ? et : 0) + t, d2: (levelId ? et : 0) + t + pt,
        note: '保护层位于防水层外侧' });
      for (const s of stack) {
        const [mn, mx] = offsetBox(axis, side, surface, s.d1, s.d2, span, z0, z1);
        c.push(box(s.id, s.type, s.role, 'waterproof', sysId(sys), mn, mx,
          { layer_index: s.layer, system_side: sys, method: cfg.method, note: s.note }));
      }
      r.push(rel(`R_${sys}_COVER_W${i}`, 'wp_covers', `${layerId}_${i}`, `WALL_EXT_${i}`, '防水层覆盖外墙外表面'));
      r.push(rel(`R_${sys}_PROT_W${i}`, 'wp_protected_by', `${layerId}_${i}`, `${protId}_${i}`, '保护层位于防水层外侧'));
      if (levelId && et > 0) r.push(rel(`R_${sys}_LEVEL_W${i}`, 'adjacent', `${levelId}_${i}`, `WALL_EXT_${i}`, '找平层紧贴结构墙面'));
    });
  }

  function waterproofParts(out, sys) {
    const cfg = WP[sys], c = out.components, r = out.relations;
    const type = sys === 'WP_A' ? 'wp_membrane' : 'wp_coating';
    const t = sys === 'WP_A' ? cfg.membrane_t : cfg.coating_t;
    const pt = cfg.protection_t, et = cfg.extra_t || 0;
    const slabBottom = B.cushion.bottom + B.cushion.t; // -6100
    const roofTop = B.roof_top;                        // -600
    const leveling = et > 0;
    const memId = `${sys}_MEM_SLAB`, protId = `${sys}_PROT_SLAB`, levelId = `${sys}_LEVEL_SLAB`;
    const roofMemId = `${sys}_MEM_ROOF`, roofProtId = `${sys}_PROT_ROOF`, roofLevelId = `${sys}_LEVEL_ROOF`;

    function stack(ids, z0, note) {
      let cursor = z0;
      if (leveling) {
        c.push(box(ids.level, 'wp_extra', `${note} leveling layer`, 'waterproof', sysId(sys),
          [B.x0, B.y0, cursor], [B.x1, B.y1, cursor + et],
          { layer_index: 2, system_side: sys, teaching_only: true, note: '找平层紧贴结构基层' }));
        cursor += et;
      }
      c.push(box(ids.mem, type, `${note} waterproof layer`, 'waterproof', sysId(sys),
        [B.x0, B.y0, cursor], [B.x1, B.y1, cursor + t],
        { layer_index: leveling ? 3 : 2, system_side: sys, method: cfg.method, note: '附加防水层' }));
      cursor += t;
      c.push(box(ids.prot, 'wp_protection', `${note} waterproof protection`, 'waterproof', sysId(sys),
        [B.x0, B.y0, cursor], [B.x1, B.y1, cursor + pt],
        { layer_index: leveling ? 4 : 3, system_side: sys, note: '保护层位于防水层之上、结构层之下' }));
    }
    // 底板防水叠层：WP_A 为膜+保护层；WP_B 为找平层+涂层+保护层。
    stack({ level: levelId, mem: memId, prot: protId }, slabBottom, 'base slab');
    // 顶板防水叠层位于结构顶板之上、覆土之下。
    stack({ level: roofLevelId, mem: roofMemId, prot: roofProtId }, roofTop, 'roof slab');

    wallWaterproof(out, sys, `${sys}_MEM_WALL`, `${sys}_PROT_WALL`, leveling ? `${sys}_LEVEL_WALL` : null);

    r.push(rel(`R_${sys}_COVER_SLAB`, 'wp_covers', memId, 'CUSHION_BASE', '防水层覆盖垫层顶面'));
    r.push(rel(`R_${sys}_PROT_SLAB`, 'wp_protected_by', memId, protId, '保护层位于防水层之上'));
    r.push(rel(`R_${sys}_COVER_ROOF`, 'wp_covers', roofMemId, 'SLAB_ROOF', '顶板防水层覆盖顶板结构面'));
    r.push(rel(`R_${sys}_PROT_ROOF`, 'wp_protected_by', roofMemId, roofProtId, '顶板保护层位于防水层之上'));
    r.push(rel(`R_${sys}_CONTINUE`, 'wp_continuous', memId, `${sys}_MEM_WALL_1`, '底板与侧墙防水层在阴角处连续（概念）'));
    r.push(rel(`R_${sys}_CONTINUE2`, 'wp_continuous', `${sys}_MEM_WALL_1`, `${sys}_MEM_WALL_2`, '侧墙四周防水层连续（概念）'));
    r.push(rel(`R_${sys}_CONTINUE_ROOF`, 'wp_continuous', `${sys}_MEM_WALL_2`, roofMemId, '侧墙防水上翻至顶板并形成封闭壳体（概念）'));
  }

  function nodeParts(out, which) {
    const c = out.components, r = out.relations;
    const z0 = B.slab_bottom, z1 = B.slab_top;
    if (which === 'NODE_WALL_SLAB') {
      const x = B.x0, y = B.y0;
      c.push(box('SLAB_BASE', 'basement_slab', 'node reference slab', 'structure', 'basement',
        [x, y, z0], [x+6000, y+6000, z1], { layer_index: 4, node_ref: true }));
      c.push(box('WALL_EXT_1', 'wall_exterior', 'node reference wall', 'structure', 'basement',
        [x, y, z1], [x+B.wall_t, y+6000, B.roof_bottom], { layer_index: 4, node_ref: true }));
      c.push(box('WP_A_MEM_SLAB', 'wp_membrane', 'base waterproof at corner', 'waterproof', 'wp_A',
        [x, y, -6100], [x+6000, y+6000, -6092], { layer_index: 2 }));
      c.push(box('WP_A_MEM_WALL_1', 'wp_membrane', 'wall waterproof at corner', 'waterproof', 'wp_A',
        [x-WP.WP_A.membrane_t, y, z1], [x, y+6000, WP.wall_top], { layer_index: 2 }));
      c.push(box('NODE_WS_EXTRA', 'wp_extra', 'corner additional layer', 'waterproof', 'wp_A',
        [x-WP.corner_extra_w, y-WP.corner_extra_w, -6100-WP.corner_extra_t],
        [x+WP.corner_extra_w, y+WP.corner_extra_w, -6100],
        { layer_index: 2, teaching_only: true, note: '阴阳角附加层示意，非施工图' }));
      c.push(box('NODE_WS_PLATE', 'waterstop_plate', 'waterstop steel plate', 'node', 'joint',
        [x+B.wall_t/2-ND.wall_slab.plate_t/2, y, -5400],
        [x+B.wall_t/2+ND.wall_slab.plate_t/2, y+3000, -5400+ND.wall_slab.plate_w],
        { layer_index: 4, teaching_only: true }));
      r.push(rel('R_NODE_CONT', 'wp_continuous', 'WP_A_MEM_SLAB', 'WP_A_MEM_WALL_1', '阴阳角附加层保证连续性'));
      r.push(rel('R_NODE_COVER', 'wp_covers', 'WP_A_MEM_WALL_1', 'WALL_EXT_1', '节点防水层覆盖外墙'));
      r.push(rel('R_NODE_PROT', 'wp_protected_by', 'WP_A_MEM_WALL_1', 'NODE_WS_EXTRA', '附加层保护阴角防水层'));
      r.push(rel('R_NODE_PLATE', 'joint_at', 'NODE_WS_PLATE', 'WALL_EXT_1', '止水钢板位于施工缝'));
    } else if (which === 'NODE_JOINT') {
      const L = ND.joint.wall_len, sw = ND.joint.strip_w;
      c.push(box('WALL_EXT_1', 'wall_exterior', 'wall left of joint', 'structure', 'basement',
        [B.x0, B.y0, z1], [B.x0+ (L-sw)/2, B.y0+B.wall_t, B.roof_bottom], { layer_index: 4, node_ref: true }));
      c.push(box('WALL_EXT_2', 'wall_exterior', 'wall right of joint', 'structure', 'basement',
        [B.x0+(L+sw)/2, B.y0, z1], [B.x0+L, B.y0+B.wall_t, B.roof_bottom], { layer_index: 4, node_ref: true }));
      c.push(box('NODE_JOINT_STRIP', 'joint_post_pour', 'post-pour strip', 'node', 'joint',
        [B.x0+(L-sw)/2, B.y0, z1], [B.x0+(L+sw)/2, B.y0+B.wall_t, B.roof_bottom],
        { layer_index: 4, teaching_only: true, note: '后浇带宽度教学假设' }));
      c.push(box('NODE_JOINT_BAND', 'waterstop_band', 'waterstop band', 'node', 'joint',
        [B.x0+(L-sw)/2-ND.joint.band_w/2, B.y0-20, -4000],
        [B.x0+(L+sw)/2+ND.joint.band_w/2, B.y0+B.wall_t+20, -4000+ND.joint.band_t],
        { layer_index: 4, teaching_only: true }));
      r.push(rel('R_JOINT_AT', 'joint_at', 'NODE_JOINT_STRIP', 'WALL_EXT_1', '后浇带位于外墙施工缝处'));
    } else if (which === 'NODE_PIPE') {
      // 管道轴线沿 Y 穿过墙厚；这是穿墙节点的真实方向，不再用竖向管线冒充。
      const L = ND.pipe.wall_len, pen = ND.pipe.pen_len, embed = ND.pipe.embed_len;
      const cx = B.x0+L/2, cy = B.y0+B.wall_t/2, cz = -3000;
      const sd = ND.pipe.sleeve_d, st = ND.pipe.sleeve_t, pd = ND.pipe.pipe_d;
      const rw = ND.pipe.ring_w, rt = ND.pipe.ring_t, root = ND.pipe.root_w;
      c.push(box('WALL_EXT_1', 'wall_exterior', 'wall with penetration', 'structure', 'basement',
        [B.x0, B.y0, z1], [B.x0+L, B.y0+B.wall_t, B.roof_bottom], { layer_index: 4, node_ref: true }));
      c.push(box('NODE_PIPE_SLEEVE', 'sleeve', 'waterproof sleeve', 'node', 'joint',
        [cx-sd/2-st, cy-pen/2, cz-sd/2-st], [cx+sd/2+st, cy+pen/2, cz+sd/2+st],
        { layer_index: 4, teaching_only: true }));
      c.push(box('NODE_PIPE_BODY', 'pipe', 'penetrating pipe', 'node', 'joint',
        [cx-pd/2, cy-pen/2-embed, cz-pd/2], [cx+pd/2, cy+pen/2+embed, cz+pd/2],
        { layer_index: 4, teaching_only: true }));
      c.push(box('NODE_PIPE_RING', 'wp_extra', 'waterstop wing ring', 'node', 'joint',
        [cx-sd/2-rw, cy-rt/2, cz-sd/2-rw], [cx+sd/2+rw, cy+rt/2, cz+sd/2+rw],
        { layer_index: 4, teaching_only: true, note: '翼环是钢止水构造，不等同于防水层连续' }));

      const wpT = WP.WP_A.membrane_t;
      const patch = ND.pipe.wp_patch;
      c.push(box('NODE_PIPE_WP_WALL', 'wp_membrane', 'large-area waterproof at pipe wall face', 'waterproof', 'wp_A',
        [cx-patch/2, B.y0-wpT, cz-patch/2], [cx+patch/2, B.y0, cz+patch/2],
        { layer_index: 2, system_side: 'WP_A', method: WP.WP_A.method,
          note: '穿墙处大面防水层，与外墙防水层连续' }));
      const inner = sd/2+st, outer = inner+root;
      const rootY0 = B.y0-wpT-root, rootY1 = B.y0-wpT;
      const strips = [
        ['W', [cx-outer, cz-outer], [cx-inner, cz+outer]],
        ['E', [cx+inner, cz-outer], [cx+outer, cz+outer]],
        ['S', [cx-inner, cz-outer], [cx+inner, cz-inner]],
        ['N', [cx-inner, cz+inner], [cx+inner, cz+outer]]
      ];
      for (const [side, mn2, mx2] of strips) {
        c.push(box(`NODE_PIPE_WP_ROOT_${side}`, 'wp_extra', 'pipe root additional waterproof / termination',
          'waterproof', 'wp_A', [mn2[0], rootY0, mn2[1]], [mx2[0], rootY1, mx2[1]],
          { layer_index: 4, system_side: 'WP_A', teaching_only: true,
            note: '管根附加防水与收头（矩形分层示意，非密封材料验算）' }));
        r.push(rel(`R_PIPE_WP_ROOT_${side}`, 'wp_continuous', 'NODE_PIPE_WP_WALL',
          `NODE_PIPE_WP_ROOT_${side}`, '管根附加层与大面防水层连续'));
      }
      r.push(rel('R_PIPE_PIERCE', 'pierces', 'NODE_PIPE_BODY', 'WALL_EXT_1', '管道穿墙'));
      r.push(rel('R_PIPE_SLEEVE', 'sleeved_by', 'NODE_PIPE_BODY', 'NODE_PIPE_SLEEVE', '管道由套管包裹'));
      r.push(rel('R_PIPE_RING', 'waterstops', 'NODE_PIPE_RING', 'NODE_PIPE_SLEEVE', '翼环与套管形成钢止水节点，不替代防水连续关系'));
      r.push(rel('R_PIPE_WP_COVER', 'wp_covers', 'NODE_PIPE_WP_WALL', 'WALL_EXT_1', '大面防水覆盖穿墙外墙'));
    }
  }

  function backfillParts(out, count) {
    if (!count) return;
    const c = out.components, r = out.relations;
    const gap = B.wall_t + WP.stack_total_mm + PT.fat_slot;
    const zones = [
      ['W', [B.x0-gap, B.y0-gap], [B.x0, B.y1+gap]],
      ['E', [B.x1, B.y0-gap], [B.x1+gap, B.y1+gap]],
      ['S', [B.x0, B.y0-gap], [B.x1, B.y0]],
      ['N', [B.x0, B.y1], [B.x1, B.y1+gap]]
    ];
    for (let i = 1; i <= count; i++) {
      const z0 = PT.bottom + (i-1)*BF.layer_h, z1 = Math.min(0, z0+BF.layer_h);
      for (const [side, mn2, mx2] of zones) {
        c.push(box(`BACKFILL_${i}_${side}`, 'backfill', `backfill layer ${i} ${side}`, 'backfill', 'backfill',
          [mn2[0], mn2[1], z0], [mx2[0], mx2[1], z1],
          { layer_index: i, teaching_assumption: true, note: '分层回填教学表达，未建模压实与材料' }));
      }
      r.push(rel(`R_BF_${i}`, 'backfills', `BACKFILL_${i}_W`, 'WALL_EXT_3', '回填与肥槽对应关系'));
    }
    if (count >= BF.layers) {
      // 顶板防水/保护层占 stack_total_mm，覆土必须压在其上而非直接压结构顶板。
      const coverZ0 = B.roof_top + WP.stack_total_mm;
      c.push(box('TOP_SOIL', 'top_soil', 'roof slab cover soil', 'backfill', 'backfill',
        [B.x0, B.y0, coverZ0], [B.x1, B.y1, coverZ0+BF.top_soil_t],
        { layer_index: BF.layers+1, teaching_assumption: true }));
      c.push(box('GROUND_RESTORE', 'restored_ground', 'restored ground surface', 'backfill', 'backfill',
        [PT.x0, PT.y0, -20], [PT.x1, PT.y1, 0],
        { layer_index: BF.layers+2, teaching_assumption: true }));
      r.push(rel('R_TOP_SOIL', 'support', 'TOP_SOIL', 'SLAB_ROOF', '顶板覆土位于顶板防水保护层之上'));
    }
  }

  const SCENARIOS = ['FULL','SECTION','WP_A','WP_B','NODE_WALL_SLAB','NODE_JOINT','NODE_PIPE','BACKFILL_BEFORE','BACKFILL_DURING','BACKFILL_AFTER'];

  function build(opts) {
    const o = opts || {}, scenario = o.scenario || 'FULL';
    if (!SCENARIOS.includes(scenario)) throw new Error('unknown scenario: ' + scenario);
    const out = { components: [], relations: [], spaces: [] };

    if (scenario.startsWith('NODE_')) {
      nodeParts(out, scenario);
    } else {
      soilParts(out);
      structureParts(out);
      if (scenario === 'FULL' || scenario === 'SECTION' || scenario === 'WP_A' || scenario === 'BACKFILL_BEFORE' || scenario === 'BACKFILL_DURING' || scenario === 'BACKFILL_AFTER') waterproofParts(out, 'WP_A');
      if (scenario === 'WP_B') waterproofParts(out, 'WP_B');
      nodeParts(out, 'NODE_WALL_SLAB');
      nodeParts(out, 'NODE_JOINT');
      nodeParts(out, 'NODE_PIPE');
      if (scenario === 'BACKFILL_AFTER' || scenario === 'FULL' || scenario === 'SECTION' || scenario === 'WP_A' || scenario === 'WP_B') backfillParts(out, BF.layers);
      else if (scenario === 'BACKFILL_DURING') backfillParts(out, 3);
      else backfillParts(out, 0);
    }

    // 去重（节点被多处加入时保持唯一 ID）
    const seen = new Set(); out.components = out.components.filter(c => { if (seen.has(c.id)) return false; seen.add(c.id); return true; });
    const rseen = new Set(); out.relations = out.relations.filter(r => { if (rseen.has(r.id)) return false; rseen.add(r.id); return true; });

    const model = {
      meta: Object.assign({}, P.meta, { scenario, scenarioLabel: scenarioLabel(scenario) }),
      scenario, scenarioLabel: scenarioLabel(scenario), params: P,
      components: out.components, relations: out.relations, spaces: out.spaces,
      byId: new Map(out.components.map(c => [c.id, c])),
      relationsOf: kind => out.relations.filter(r => r.kind === kind),
      soil: {
        layers: P.soil.layers.map(L => ({ key: L.key, label: L.label, top: L.top, bottom: L.bottom, thickness_mm: L.top-L.bottom, color: L.color, visual_only: true, assumed: true })),
        groundwater_z: P.soil.groundwater_z, pit: PT
      },
      groundwater: { level_mm: P.soil.groundwater_z, assumed: true, visual_only: true },
      timeline: P.timeline, summary: {}
    };
    model.hashPayload = fullHashPayload(model);
    model.hash = hashGeometryOf(model);
    model.hashFull = U.hashOf(model.hashPayload);
    const countBy = key => out.components.reduce((a,c)=>{const v=typeof key==='function'?key(c):c[key]; a[v]=(a[v]||0)+1; return a;},{});
    model.summary = {
      scenario, label: model.scenarioLabel,
      components: out.components.length, relations: out.relations.length,
      byType: countBy('type'), byGroup: countBy('group'),
      hash: model.hash, hashFull: model.hashFull,
      z_min: Math.min(...out.components.map(c=>c.bbox.min[2])), z_max: Math.max(...out.components.map(c=>c.bbox.max[2]))
    };
    return model;
  }

  function scenarioLabel(k) {
    const m = {
      FULL: '地下建筑综合场景（含防水与回填）', SECTION: '剖切展示',
      WP_A: '外贴卷材防水体系', WP_B: '涂料+结构自防水体系',
      NODE_WALL_SLAB: '外墙—底板交接节点', NODE_JOINT: '施工缝/后浇带节点',
      NODE_PIPE: '穿墙管道套管节点', BACKFILL_BEFORE: '回填前',
      BACKFILL_DURING: '回填中', BACKFILL_AFTER: '回填后'
    };
    return m[k] || k;
  }

  function fullHashPayload(m) {
    return {
      schema: P.meta.schema, scenario: m.scenario,
      geometry: m.components.map(c => ({ id: c.id, type: c.type, bbox: c.bbox, attrs: c.attrs })),
      relations: m.relations.map(r => ({ id: r.id, kind: r.kind, from: r.from, to: r.to })),
      soil: m.soil, groundwater: m.groundwater, spaces: m.spaces,
      timeline: m.timeline, summary: { components: m.components.length, relations: m.relations.length }
    };
  }
  function hashGeometryOf(m) {
    return U.hashOf({ schema: P.meta.schema, scenario: m.scenario,
      geometry: m.components.map(c => ({ id: c.id, type: c.type, bbox: c.bbox })) });
  }
  function hashFullOf(m) { return U.hashOf(fullHashPayload(m)); }
  function layerKeyAt(z) {
    const L = P.soil.layers.find(l => z <= l.top && z >= l.bottom);
    return L ? L.key : null;
  }

  const api = { build, validateParams: P.validateParams, fullHashPayload, hashGeometryOf, hashFullOf, layerKeyAt, scenarioLabel, SCENARIOS };
  ARCHKB.model18 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
