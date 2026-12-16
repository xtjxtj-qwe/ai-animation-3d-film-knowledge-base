/* BRDG-05 斜拉桥参数化模型（Stage 24）。
 * 支持单/双塔/多塔（1~3）、单/双索面、扇形/竖琴形/辐射形拉索布置；每个拉索有明确起终点、锚固块与锚固关系。
 * 纯函数、确定性；单位 mm；仅几何/连接关系验证，不做索力、塔梁内力、抗风/疲劳/稳定验算。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const B24 = (global.BRIDGEPARAMS24 = global.BRIDGEPARAMS24 || {});
  const Lib = isNode ? require('./component_library.js') : B24.library;
  const TOL = 0.5;
  const close = (a, b, tol = TOL) => Math.abs(a - b) <= tol;

  function effectiveParams(p) {
    const W = Number(p.deck_width_mm), L = Number(p.deck_length_mm);
    const cablePlanes = Number(p.cable_planes);
    const legY = cablePlanes === 2
      ? (p.cable_plane_y_mm != null && p.cable_plane_y_mm !== '' ? Number(p.cable_plane_y_mm) : W / 2 + 700)
      : W / 2 + 700;
    return Object.assign({}, p, { effective_leg_y_mm: legY, effective_deck_length_mm: L, effective_deck_width_mm: W });
  }

  function validate(p) {
    const errors = [];
    const num = (v, name, min, max) => { const n = Number(v); if (!Number.isFinite(n) || n < min || n > max) errors.push(`${name} 超出教学范围 [${min}, ${max}]: ${v}`); return n; };
    const W = num(p.deck_width_mm, 'deck_width_mm', 8000, 24000);
    const L = num(p.deck_length_mm, 'deck_length_mm', 12000, 160000);
    const H = num(p.tower_height_mm, 'tower_height_mm', 4000, 60000);
    const tc = Number(p.tower_count);
    if (!Number.isInteger(tc) || tc < 1 || tc > 3) errors.push('tower_count 必须为 1~3 的整数');
    if (!['fan', 'radial', 'harp'].includes(p.cable_arrangement)) errors.push('cable_arrangement 必须为 fan/radial/harp');
    if (!['h', 'portal'].includes(p.tower_shape)) errors.push('cable_stayed tower_shape 必须为 h/portal（A形索塔与塔柱+横梁组合在 BRDG-08 构件库目录中建模）');
    const planes = Number(p.cable_planes);
    if (![1, 2].includes(planes)) errors.push('cable_planes 必须为 1 或 2');
    const cps = Number(p.cables_per_side);
    if (!Number.isInteger(cps) || cps < 2 || cps > 10) errors.push('cables_per_side 必须为 2~10 的整数');
    const d = num(p.tower_distance_mm, 'tower_distance_mm', 4000, 80000);
    const legY = planes === 2 ? (p.cable_plane_y_mm != null && p.cable_plane_y_mm !== '' ? Number(p.cable_plane_y_mm) : W / 2 + 700) : W / 2 + 700;
    if (planes === 2) {
      if (!Number.isFinite(legY) || legY < W / 2 + 300 || legY > W / 2 + 2500) errors.push('double cable_plane_y_mm 必须在桥宽半宽 +300 ~ +2500 范围内（避免塔柱穿入桥面）');
    } else if (p.cable_plane_y_mm != null && Number(p.cable_plane_y_mm) !== 0) {
      errors.push('单索面时 cable_plane_y_mm 必须为 0 或不设置');
    }
    if (L > 0) {
      let xs;
      if (tc === 1) xs = [L / 2];
      else if (tc === 2) xs = [L / 2 - d / 2, L / 2 + d / 2];
      else xs = [L / 2 - d, L / 2, L / 2 + d];
      if (xs.some(x => x < 2500 || x > L - 2500)) errors.push('索塔位置距梁端不足 2500 mm 或塔距与梁长不匹配');
      if (tc === 2 && !(d >= 4000 && d < L - 5000)) errors.push('tower_distance_mm 与 deck_length_mm 不匹配');
      if (tc === 3 && !(d >= 4000 && L / 2 + d <= L - 2500)) errors.push('三塔布置要求塔距为相邻塔间距且 deck_length_mm/2 + tower_distance_mm 不超过梁端保护范围');
      const anchorOffset = Number(p.tower_leg_size_x_mm) / 2 + Number(p.anchor_block_size_mm[0]) / 2;
      for (const tx of xs) {
        for (const dir of [-1, 1]) {
          const ext = cableSideExtent(tx, dir, xs, L);
          const spanAvail = ext * 0.90 - (anchorOffset + 1200);
          if (!(spanAvail >= 600 * (Number(p.cables_per_side) - 1) + 100)) errors.push(`塔 x=${tx} ${dir < 0 ? '左' : '右'}侧梁端锚固空间不足（索数/塔距/梁长组合过密）`);
        }
      }
    }
    if (!(Number(p.tower_leg_size_x_mm) > 0) || !(Number(p.tower_leg_size_y_mm) > 0)) errors.push('塔柱截面尺寸必须为正');
    if (!(Number(p.cable_diameter_mm) > 0)) errors.push('拉索直径必须为正');
    if (!Array.isArray(p.anchor_block_size_mm) || p.anchor_block_size_mm.length !== 3 || p.anchor_block_size_mm.some(v => !(Number(v) > 0))) errors.push('anchor_block_size_mm 必须为 3 个正数');
    if (!(Number(p.tower_foundation_depth_mm) > 0) || !(Number(p.tower_foundation_size_x_mm) > 0) || !(Number(p.tower_foundation_size_y_mm) > 0)) errors.push('塔基础尺寸必须为正');
    if (!Array.isArray(p.tower_pile_grid) || p.tower_pile_grid.length !== 2 || p.tower_pile_grid.some(v => !Number.isInteger(v) || v < 1 || v > 5)) errors.push('tower_pile_grid 必须为 1~5 的整数二元组');
    if (!(Number(p.tower_pile_spacing_mm) >= Number(p.tower_pile_diameter_mm) + 300)) errors.push('塔基桩间距必须大于桩径 + 300 mm');
    if (Number(p.tower_anchor_max_ratio) > 0.98 || Number(p.tower_anchor_min_ratio) < 0.1 || Number(p.tower_anchor_min_ratio) >= Number(p.tower_anchor_max_ratio)) errors.push('塔上锚固高度比例范围无效');
    return { ok: errors.length === 0, errors };
  }

  function towerPositions(p) {
    const L = Number(p.deck_length_mm), d = Number(p.tower_distance_mm), n = Number(p.tower_count);
    if (n === 1) return [L / 2];
    if (n === 2) return [L / 2 - d / 2, L / 2 + d / 2];
    return [L / 2 - d, L / 2, L / 2 + d];
  }

  function cableSideExtent(tx, dir, towerXs, L) {
    if (dir < 0) {
      const prev = towerXs.filter(x => x < tx - 1e-6).sort((a, b) => b - a)[0];
      return prev != null ? (tx - prev) / 2 : tx;
    }
    const next = towerXs.filter(x => x > tx + 1e-6).sort((a, b) => a - b)[0];
    return next != null ? (next - tx) / 2 : (L - tx);
  }

  function arrangementAnchors(p, tx, dir, extent, legY) {
    const n = Number(p.cables_per_side), H = Number(p.tower_height_mm), arrangement = p.cable_arrangement;
    const deckTop = 0;
    const planes = Number(p.cable_planes);
    const deckAnchorZ = planes === 1 ? 180 : 0;
    const anchorOffsetX = Number(p.tower_leg_size_x_mm) / 2 + Number(p.anchor_block_size_mm[0]) / 2;
    const dStart = anchorOffsetX + 1200;
    const dEnd = extent * 0.90;
    if (!(dEnd > dStart)) throw new Error('拉索梁端锚固布置空间不足：extent 过小');
    const spacing = n > 1 ? (dEnd - dStart) / (n - 1) : 0;
    const out = [];
    const maxHorizontal = dEnd - anchorOffsetX;
    const harpSlope = arrangement === 'harp' ? (0.92 * H) / maxHorizontal : null;
    for (let j = 1; j <= n; j++) {
      const d = n > 1 ? dStart + spacing * (j - 1) : (dStart + dEnd) / 2;
      const deckX = tx + dir * d;
      const towerXOffset = dir * anchorOffsetX;
      const anchorX = tx + towerXOffset;
      let z;
      let towerFraction;
      if (arrangement === 'fan') {
        towerFraction = Number(p.tower_anchor_min_ratio) + (Number(p.tower_anchor_max_ratio) - Number(p.tower_anchor_min_ratio)) * ((j - 1) / Math.max(1, n - 1));
        z = deckTop + towerFraction * H;
      } else if (arrangement === 'radial') {
        towerFraction = 0.84 + 0.14 * ((j - 1) / Math.max(1, n - 1));
        z = deckTop + towerFraction * H;
      } else {
        const horizontal = Math.abs(deckX - anchorX);
        z = deckAnchorZ + harpSlope * horizontal;
        towerFraction = (z - deckTop) / H;
      }
      out.push({
        index: j, deckX, deckAnchorZ, towerAnchorX: anchorX, towerAnchorZ: z,
        tower_anchor_fraction: towerFraction, horizontal_distance_mm: Math.abs(deckX - anchorX),
        design_slope: (z - deckAnchorZ) / Math.max(1e-9, Math.abs(deckX - anchorX))
      });
    }
    return out;
  }

  function build(out, pRaw) {
    const p = effectiveParams(pRaw);
    const v = validate(p);
    if (!v.ok) throw new Error('BRDG-05 斜拉桥参数无效: ' + v.errors.join('; '));
    const L = Number(p.deck_length_mm), W = Number(p.deck_width_mm);
    const H = Number(p.tower_height_mm);
    const deckTop = Number(p.deck_level_mm || 0);
    const deckTopStruct = deckTop - Number(p.surface_thickness_mm);
    const deckBot = deckTopStruct - Number(p.deck_thickness_mm);
    const legX = Number(p.tower_leg_size_x_mm), legYSize = Number(p.tower_leg_size_y_mm);
    const beamThickX = Number(p.tower_cross_beam_depth_mm), beamDepthZ = Number(p.tower_cross_beam_width_mm);
    const towerTopZ = deckTop + H;
    const riverbed = Number(p.riverbed_level_mm);
    const fDepth = Number(p.tower_foundation_depth_mm);
    const fSizeX = Number(p.tower_foundation_size_x_mm), fSizeY = Number(p.tower_foundation_size_y_mm);
    const planes = Number(p.cable_planes);
    const legCenterY = p.effective_leg_y_mm;
    const planeYs = planes === 2 ? [-legCenterY, legCenterY] : [0];
    const towerXs = towerPositions(p);
    const prefix = out.meta.short_id || out.sceneId;
    const zone = prefix;

    /* 主梁（箱梁截面教学块）、桥面铺装/护栏（非结构） */
    const deckId = `${prefix}-DECK-GIRDER-01`;
    Lib.box(out, {
      id: deckId, type: 'box_girder_section', zone,
      min_mm: [0, -W / 2, deckBot], max_mm: [L, W / 2, deckTopStruct],
      attrs: {
        section_family: 'box', longitudinal_role: 'main_girder', deck_length_mm: L, deck_width_mm: W,
        deck_level_mm: deckTop, depth_mm: deckTopStruct - deckBot, supporting_system: 'cable_stayed_teaching'
      }
    });
    const barrierW = Number(p.barrier_width_mm), barrierH = Number(p.barrier_height_mm);
    for (const s of [-1, 1]) {
      Lib.box(out, {
        id: `${prefix}-BARRIER-${s < 0 ? 'LEFT-01' : 'RIGHT-02'}`, type: 'barrier', category: 'non_structural', zone,
        min_mm: [0, s < 0 ? -W / 2 : W / 2 - barrierW, deckTopStruct],
        max_mm: [L, s < 0 ? -W / 2 + barrierW : W / 2, deckTopStruct + barrierH],
        attrs: { visual_only: true, note: '护栏非结构占位，不参与支承' }
      });
    }
    const sw = Number(p.sidewalk_width_mm);
    Lib.box(out, {
      id: `${prefix}-LANE-SURFACE-01`, type: 'lane', category: 'non_structural', zone,
      min_mm: [0, -W / 2 + sw, deckTopStruct], max_mm: [L, W / 2 - sw, deckTop],
      attrs: { visual_only: true, note: '桥面铺装占位，非结构' }
    });

    /* 索塔与索塔基础、横梁、锚固块、拉索 */
    const towerIds = [], towerLegsByTower = [], towerPylonByTower = [], cableIds = [], anchorIds = [];
    const cableSchedule = [];
    towerXs.forEach((tx, ti) => {
      const tTag = String(ti + 1).padStart(2, '0');
      const towerId = `${prefix}-TOWER-${tTag}`;
      const shape = p.tower_shape;
      const baseHalf = legCenterY;
      const topHalf = shape === 'a' ? Math.max(legYSize / 2 + 400, baseHalf * 0.42) : baseHalf;
      const asm = Lib.buildTowerAssembly(out, {
        id: towerId, tower_shape: shape, zone, center_x_mm: tx, base_z_mm: riverbed, top_z_mm: towerTopZ,
        base_half_width_mm: baseHalf, top_half_width_mm: topHalf,
        leg_size_x_mm: legX, leg_size_y_mm: legYSize,
        cross_beam_thickness_x_mm: beamThickX, cross_beam_depth_z_mm: beamDepthZ,
        top_offset_mm: Number(p.tower_cross_beam_top_offset_mm), mid_offset_mm: Number(p.tower_cross_beam_mid_offset_mm)
      });
      towerIds.push(towerId);
      towerLegsByTower.push(asm.columns);
      /* 索塔基础：承台 + 群桩 */
      const capId = `${prefix}-TOWER-${tTag}-PILE-CAP`;
      Lib.box(out, {
        id: capId, type: 'pile_cap', zone,
        min_mm: [tx - fSizeX / 2, -fSizeY / 2, riverbed - fDepth], max_mm: [tx + fSizeX / 2, fSizeY / 2, riverbed],
        attrs: { tower_id: towerId, foundation_type: 'pile_cap_teaching', cap_top_z_mm: riverbed }
      });
      let pileN = 0;
      const [gx, gy] = p.tower_pile_grid.map(Number);
      const sp = Number(p.tower_pile_spacing_mm), pd = Number(p.tower_pile_diameter_mm), pl = Number(p.tower_pile_length_mm);
      for (let ix = 0; ix < gx; ix++) for (let iy = 0; iy < gy; iy++) {
        const px = tx + (ix - (gx - 1) / 2) * sp, py = (iy - (gy - 1) / 2) * sp;
        pileN++;
        const pid = `${prefix}-TOWER-${tTag}-PILE-${String(pileN).padStart(2, '0')}`;
        Lib.box(out, {
          id: pid, type: 'pile', zone,
          min_mm: [px - pd / 2, py - pd / 2, riverbed - fDepth - pl], max_mm: [px + pd / 2, py + pd / 2, riverbed - fDepth],
          attrs: { tower_id: towerId, pile_grid: [gx, gy], pile_index: pileN, pile_diameter_mm: pd, pile_length_mm: pl }
        });
        Lib.addRelation(out, 'support', capId, pid, 'fixed', '承台由群桩支承（教学示意）');
      }
      for (const colId of asm.columns) Lib.addRelation(out, 'support', colId, capId, 'tower_foundation', '塔柱由索塔承台支承（教学示意）');

      /* 单索面：中央塔柱教学示意，从桥面中心起至塔顶，与顶横梁相连 */
      let pylonId = null;
      if (planes === 1) {
        pylonId = `${prefix}-TOWER-${tTag}-PYLON`;
        Lib.box(out, {
          id: pylonId, type: 'tower_column', zone,
          min_mm: [tx - legX / 2, -legYSize / 2, deckTop], max_mm: [tx + legX / 2, legYSize / 2, towerTopZ],
          attrs: {
            tower_id: towerId, tower_shape: 'single_plane_central_pylon', leg_side: 'C',
            teaching_simplification: 'seated_on_deck_surface_without_slot', single_plane_cable_support: true
          }
        });
        Lib.addRelation(out, 'connect', pylonId, asm.beams[0], 'fixed', '单索面中央塔柱与顶横梁连接');
        Lib.addRelation(out, 'support', pylonId, deckId, 'surface', '单索面中央塔柱教学示意落于桥面中心（未建桥面开槽）');
      }
      towerPylonByTower.push(pylonId);

      /* 塔上锚固块（先建，拉索端点引用） */
      const anchorSize = p.anchor_block_size_mm.map(Number);
      const anchorScheduleByTower = [];
      planeYs.forEach((py, pi) => {
        const pTag = `P${pi + 1}`;
        for (const dir of [-1, 1]) {
          const side = dir < 0 ? 'L' : 'R';
          const extent = cableSideExtent(tx, dir, towerXs, L);
          const anchors = arrangementAnchors(p, tx, dir, extent, legCenterY);
          anchors.forEach(a => {
            const jTag = String(a.index).padStart(2, '0');
            const towerAnchorId = `${prefix}-ANCH-T${tTag}-${side}-${pTag}-${jTag}`;
            const taX = a.towerAnchorX, taY = py, taZ = a.towerAnchorZ;
            const halfX = anchorSize[0] / 2, halfY = anchorSize[1] / 2, halfZ = anchorSize[2] / 2;
            Lib.box(out, {
              id: towerAnchorId, type: 'cable_anchor', zone,
              min_mm: [taX - halfX, taY - halfY, taZ - halfZ], max_mm: [taX + halfX, taY + halfY, taZ + halfZ],
              attrs: {
                anchor_role: 'tower', anchor_for: 'stay_cable', tower_id: towerId,
                anchor_point_mm: [taX, taY, taZ], plane_index: pi, side,
                tower_anchor_z_mm: taZ, tower_anchor_fraction: a.tower_anchor_fraction
              }
            });
            anchorIds.push(towerAnchorId);
            const deckAnchorId = `${prefix}-DECK-ANCH-T${tTag}-${side}-${pTag}-${jTag}`;
            const deckZ = planes === 1 ? 180 : 0;
            if (planes === 1) {
              Lib.box(out, {
                id: deckAnchorId, type: 'cable_anchor', zone,
                min_mm: [a.deckX - halfX, -halfY, 0], max_mm: [a.deckX + halfX, halfY, 180],
                attrs: {
                  anchor_role: 'deck', anchor_for: 'stay_cable', anchor_point_mm: [a.deckX, 0, 180],
                  deck_anchor_x_mm: a.deckX, plane_index: pi, side, single_plane_anchor_block: true
                }
              });
            } else {
              const yMin = py > 0 ? W / 2 : -(legCenterY + anchorSize[1] + 280);
              const yMax = py > 0 ? (legCenterY + anchorSize[1] + 280) : -W / 2;
              Lib.box(out, {
                id: deckAnchorId, type: 'cable_anchor', zone,
                min_mm: [a.deckX - halfX, yMin, deckBot], max_mm: [a.deckX + halfX, yMax, 0],
                attrs: {
                  anchor_role: 'deck', anchor_for: 'stay_cable', anchor_point_mm: [a.deckX, py, 0],
                  deck_anchor_x_mm: a.deckX, plane_index: pi, side, edge_bracket: true
                }
              });
            }
            anchorIds.push(deckAnchorId);
            Lib.addRelation(out, 'support', deckAnchorId, deckId, 'deck_anchor', '梁端锚固块/锚固托架与主梁边缘连接');
            Lib.addRelation(out, 'attach', towerAnchorId, pylonId || asm.columns[dir < 0 ? 0 : (asm.columns.length > 1 ? 1 : 0)], 'tower_anchor', '塔上锚固块附着于塔柱/中央塔柱');
            const cableId = `${prefix}-CABLE-T${tTag}-${side}-${pTag}-${jTag}`;
            const cableZ0 = deckZ;
            const cable = Lib.segment(out, {
              id: cableId, type: 'stay_cable', zone,
              start_mm: [taX, taY, taZ], end_mm: [a.deckX, py, cableZ0],
              width_mm: Number(p.cable_diameter_mm), depth_mm: Number(p.cable_diameter_mm),
              attrs: {
                cable_role: 'stay_cable', tower_id: towerId, tower_index: ti + 1, side, plane_index: pi,
                arrangement: p.cable_arrangement, cable_index: a.index, cables_per_side: Number(p.cables_per_side),
                start_anchor_id: towerAnchorId, end_anchor_id: deckAnchorId,
                anchor_start_id: towerAnchorId, anchor_end_id: deckAnchorId,
                tower_anchor_point_mm: [taX, taY, taZ], deck_anchor_point_mm: [a.deckX, py, cableZ0],
                design_slope: a.design_slope, tower_anchor_fraction: a.tower_anchor_fraction,
                horizontal_span_mm: a.horizontal_distance_mm, plane_y_mm: py,
                note: '斜拉索教学几何；未计算索力/伸长/振动/疲劳'
              }
            });
            void cable;
            Lib.addRelation(out, 'attach', cableId, towerAnchorId, 'tower_anchor', '斜拉索起点锚固于塔上锚固块');
            Lib.addRelation(out, 'attach', cableId, deckAnchorId, 'deck_anchor', '斜拉索终点锚固于梁端锚固块');
            Lib.addRelation(out, 'support', deckId, cableId, 'deck_anchor', '主梁通过梁端锚固块由斜拉索支承（教学概念传力路径）');
            cableIds.push(cableId);
            cableSchedule.push({
              tower: ti + 1, side, plane_index: pi, cable_index: a.index,
              tower_anchor_mm: [taX, taY, taZ], deck_anchor_mm: [a.deckX, py, cableZ0],
              design_slope: a.design_slope, tower_anchor_fraction: a.tower_anchor_fraction,
              tower_anchor_id: towerAnchorId, deck_anchor_id: deckAnchorId
            });
            anchorScheduleByTower.push({ towerAnchorId, deckAnchorId, cableId, side, plane_index: pi });
          });
        }
      });
      /* 塔顶/中横梁与塔柱连接关系由 buildTowerAssembly 建立；塔上横梁整体位于塔顶下方 */
      void anchorScheduleByTower;
    });

    /* 桥面横梁（塔位处） */
    const crossBeamIds = [];
    towerXs.forEach((tx, ti) => {
      const tTag = String(ti + 1).padStart(2, '0');
      const cbId = `${prefix}-DECK-CROSS-BEAM-${tTag}`;
      Lib.box(out, {
        id: cbId, type: 'cross_beam', zone,
        min_mm: [tx - 450, -W / 2, deckBot - 800], max_mm: [tx + 450, W / 2, deckBot],
        attrs: { tower_id: towerIds[ti], deck_cross_beam: true, depth_mm: 800, note: '桥面横梁与主梁连接的教学示意' }
      });
      Lib.addRelation(out, 'connect', cbId, deckId, 'fixed', '桥面横梁连接主梁');
      crossBeamIds.push(cbId);
    });

    const zonesObj = {
      id: `${prefix}-ZONE-MAIN`, kind: 'cable_stayed_bridge', course: 'BRDG-05',
      deck_length_mm: L, deck_width_mm: W, deck_level_mm: deckTop, deck_soffit_level_mm: deckBot,
      tower_count: Number(p.tower_count), tower_x_mm: towerXs, tower_top_z_mm: towerTopZ, tower_height_mm: H,
      tower_shape: p.tower_shape, tower_ids: towerIds, tower_legs: towerLegsByTower, tower_pylons: towerPylonByTower,
      cable_planes: planes, cable_plane_y_mm: planes === 2 ? legCenterY : 0, cable_plane_y_list_mm: planeYs,
      cable_arrangement: p.cable_arrangement, cables_per_side: Number(p.cables_per_side), total_stay_cables: cableIds.length,
      cable_ids: cableIds, anchor_ids: anchorIds, cable_schedule: cableSchedule,
      deck_cross_beam_ids: crossBeamIds,
      riverbed_level_mm: riverbed,
      layers: ['deck', 'tower', 'cable', 'anchor', 'substructure', 'foundation', 'accessory'],
      explode_vectors_mm: Lib.LAYER_EXPLODE,
      decomposition_order: ['accessory', 'deck', 'tower', 'cable', 'anchor', 'foundation'],
      truthfulness_note: '斜拉索/索塔/主梁几何与锚固端点已验证，不代表真实内力/索力或抗风稳定。'
    };
    out.zones.push(zonesObj);
    return { deckId, towerIds, cableIds, anchorIds, crossBeamIds, towerXs, planeYs, towerTopZ };
  }

  const api = { validate, build, towerPositions, cableSideExtent, arrangementAnchors, effectiveParams };
  if (B24.builders) B24.builders.cable_stayed = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);