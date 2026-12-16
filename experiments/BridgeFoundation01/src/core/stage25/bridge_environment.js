/* BRDG-12 桥梁与道路、河流、山地组合（Stage 25 桥梁专用模块 BRDG-M12）。
 * 复用 GEN-ROAD-01 道路系统、GEN-WAT-01 河流水域系统、GEN-TER-01 地形系统与 BRDG-09/10 桥面/主体，
 * 构建三种环境：平原河流（plain_river）、山谷跨越（valley）、城市道路衔接（urban）。
 * 环境全部为三维实体构件（地形分块、河床/河岸/水面体、道路面层/基层/标线），不使用平面背景图。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const B25 = (global.BRIDGEPARAMS25 = global.BRIDGEPARAMS25 || {});
  const Lib = isNode ? require('./component_library25.js') : B25.library;
  const Deck = isNode ? require('./bridge_deck.js') : B25.bridge.bridge_deck;
  const Asm = isNode ? require('./bridge_assembly.js') : B25.bridge.bridge_assembly;
  const Road = isNode ? require('./generic/road_generator.js') : B25.generic.road_generator;
  const River = isNode ? require('./generic/water_river.js') : B25.generic.water_river;
  const Terrain = isNode ? require('./generic/terrain.js') : B25.generic.terrain;

  const ENV_TYPES = ['plain_river', 'valley', 'urban'];

  function validate(p) {
    const errors = [];
    if (!ENV_TYPES.includes(p.env_type)) errors.push('env_type_invalid');
    const bv = Asm.validate(p);
    errors.push(...bv.errors);
    if (errors.length) return { ok: false, errors };
    if (!(p.terrain_top_level_mm < 0)) errors.push('terrain_top_level_must_be_below_deck');
    if (!(p.water_level_mm > p.riverbed_level_mm)) errors.push('water_below_riverbed');
    if (!(p.terrain_top_level_mm > p.water_level_mm)) errors.push('riverbank_not_above_water');
    if (!(p.road_grade >= 0 && p.road_grade <= 0.12)) errors.push('road_grade_out_of_bounds');
    return { ok: errors.length === 0, errors };
  }

  function buildTerrainForEnv(p) {
    const top = Number(p.terrain_top_level_mm), thk = Number(p.terrain_thickness_mm), yh = Number(p.terrain_y_half_mm);
    if (p.env_type === 'valley') {
      return Terrain.createTerrain({ terrain_id: 'VALLEY-TERRAIN', name: '山谷地形剖面', thickness_mm: thk, y_half_mm: yh, profile_type: 'valley_profile', profile: p.valley_profile_mm.map(a => ({ x_min_mm: a[0], x_max_mm: a[1], top_z_mm: a[2] })), note: '山谷 17 段剖面实体（谷底 -9600 / 山顶 +2000）' });
    }
    const cx = Number(p.river_center_x_mm), bed = Number(p.river_bed_width_mm), bank = Number(p.bank_slope_width_mm);
    const rMin = cx - bed / 2 - bank, rMax = cx + bed / 2 + bank;
    const n = Math.max(2, Math.floor(Number(p.terrain_patch_count_per_side || 4)));
    const profile = [];
    const xMin = Number(p.terrain_x_min_mm), xMax = Number(p.terrain_x_max_mm);
    for (let i = 0; i < n; i++) profile.push({ x_min_mm: xMin + (rMin - xMin) * i / n, x_max_mm: xMin + (rMin - xMin) * (i + 1) / n, top_z_mm: top });
    profile.push({ x_min_mm: rMin, x_max_mm: rMax, top_z_mm: Number(p.riverbed_level_mm) - 600 });
    for (let i = 0; i < n; i++) profile.push({ x_min_mm: rMax + (xMax - rMax) * i / n, x_max_mm: rMax + (xMax - rMax) * (i + 1) / n, top_z_mm: top });
    return Terrain.createTerrain({ terrain_id: `${p.env_type.toUpperCase()}-TERRAIN`, name: p.env_type === 'urban' ? '城市河岸阶地地形' : '平原河流阶地地形', thickness_mm: thk, y_half_mm: yh, profile_type: 'flat_terrace_split', profile, note: '两岸平坦阶地分段实体，河槽区域由河流模块（河床/河岸/水面）填充' });
  }

  function buildEnvironmentGeometry(out, p, bridgeInfo) {
    const prefix = bridgeInfo.prefix || p.__prefix || out.sceneId;
    const L = bridgeInfo.layout.total;
    const terrain = buildTerrainForEnv(p);
    const tv = Terrain.validateTerrain(terrain);
    if (!tv.ok) throw new Error('地形无效: ' + tv.errors.join('; '));
    const terrainIds = Terrain.buildTerrain(out, Lib, terrain, prefix);

    /* 河流 */
    let bankTop;
    if (p.env_type === 'valley') {
      const prof = p.valley_profile_mm; const floor = prof.find(a => a[2] === Number(p.riverbed_level_mm));
      bankTop = Number(p.valley_floor_x_mm) + 0; /* 取河槽两侧剖面顶 */
      const leftNeighbor = prof.find(a => a[1] === 15000), rightNeighbor = prof.find(a => a[0] === 18000);
      bankTop = Math.max(leftNeighbor ? leftNeighbor[2] : Number(p.riverbed_level_mm) + 1000, rightNeighbor ? rightNeighbor[2] : Number(p.riverbed_level_mm) + 1000);
    } else bankTop = Number(p.terrain_top_level_mm);
    const river = River.createRiver({
      river_id: `${prefix}-RIVER`, name: p.env_type === 'valley' ? '谷底河流' : '平原河道',
      center_x_mm: Number(p.river_center_x_mm), bed_width_mm: Number(p.river_bed_width_mm), bank_slope_width_mm: Number(p.bank_slope_width_mm),
      bank_top_level_mm: bankTop, water_level_mm: Number(p.water_level_mm), riverbed_level_mm: Number(p.riverbed_level_mm), y_half_mm: Number(p.river_y_half_mm)
    });
    const rv = River.validateRiver(river, B25.bounds);
    if (!rv.ok) throw new Error('河流无效: ' + rv.errors.join('; '));
    const riverIds = River.buildRiver(out, Lib, river, prefix);

    /* 道路：左右桥头引道（纵坡 + 横坡 + 车道/路肩/中央分隔带/标线/路基） */
    const roadSpecs = [];
    const roadIds = {};
    const roadPrefix = prefix;
    const leftOuterX = p.env_type === 'valley' ? Number(p.tunnel_portal_x_mm) : -Number(p.approach_length_mm);
    const leftOuterZ = Terrain.terrainHeightAt(terrain, leftOuterX);
    const rightOuterX = p.env_type === 'valley' ? L + 12000 : L + Number(p.approach_length_mm);
    const rightOuterZ = Terrain.terrainHeightAt(terrain, rightOuterX);
    const commonRoad = { lane_count: p.lane_count, lane_width_mm: p.lane_width_mm, shoulder_width_mm: p.shoulder_width_mm, median_width_mm: p.median_width_mm, curb_width_mm: p.curb_width_mm, marking_width_mm: p.marking_width_mm, surface_thickness_mm: p.pavement_thickness_mm, base_thickness_mm: p.approach_thickness_mm, cross_slope: 0.02, segment_count: 2 };
    const leftRoad = Road.createRoad(Object.assign({}, commonRoad, { road_id: `${prefix}-ROAD-LEFT`, name: '左侧桥头引道', x_from_mm: leftOuterX, x_to_mm: 0, z_from_mm: leftOuterZ, z_to_mm: 0 }));
    const rightRoad = Road.createRoad(Object.assign({}, commonRoad, { road_id: `${prefix}-ROAD-RIGHT`, name: '右侧桥头引道', x_from_mm: L, x_to_mm: rightOuterX, z_from_mm: 0, z_to_mm: rightOuterZ }));
    for (const [k, rd] of [['left', leftRoad], ['right', rightRoad]]) {
      const v = Road.validateRoad(rd, B25.bounds);
      if (!v.ok) throw new Error(`道路无效(${k}): ` + v.errors.join('; '));
      roadSpecs.push(rd);
    }
    roadIds.left = Road.buildRoad(out, Lib, leftRoad, `${roadPrefix}-RDL`);
    roadIds.right = Road.buildRoad(out, Lib, rightRoad, `${roadPrefix}-RDR`);
    /* 桥台-引道关系 */
    const leftAb = bridgeInfo.ids.abutments[0], rightAb = bridgeInfo.ids.abutments[1];
    if (leftAb) Lib.addRelation(out, 'interface', roadIds.left[0], leftAb, 'approach_interface', '左侧引道与桥台衔接（教学）');
    if (rightAb) Lib.addRelation(out, 'interface', roadIds.right[0], rightAb, 'approach_interface', '右侧引道与桥台衔接（教学）');

    /* 周边环境 */
    const surroundingIds = { trees: [], buildings: [], street_lights: [], slope_protection: [], tunnel: [], riverside_walkways: [] };
    const groundAt = (x) => Terrain.terrainHeightAt(terrain, x);
    if (p.env_type === 'urban') {
      /* 交叉道路（沿 Y 方向，简化实体 + 标线） */
      const cw = Number(p.cross_street_width_mm || 8000);
      (p.cross_street_x_mm || []).forEach((xc, i) => {
        const g = groundAt(Number(xc));
        if (g == null) return;
        const baseId = `${prefix}-XROAD-${i + 1}-DECK`;
        Lib.box(out, { id: baseId, type: 'road_lane', zone: out.sceneId, min_mm: [xc - cw / 2, -16000, g - 300], max_mm: [xc + cw / 2, 16000, g + 60], attrs: { cross_street: true, center_x_mm: xc } });
        surroundingIds.cross_roads = surroundingIds.cross_roads || [];
        surroundingIds.cross_roads.push(baseId);
        for (let k = 1; k <= 3; k++) {
          const mid = `${prefix}-XROAD-${i + 1}-MARK-${k}`;
          const xm = xc - cw / 2 + cw * k / 4;
          Lib.box(out, { id: mid, type: 'road_marking', zone: out.sceneId, min_mm: [xm - 75, -15800, g + 60], max_mm: [xm + 75, 15800, g + 68], attrs: { cross_street: true } });
          surroundingIds.cross_roads.push(mid);
        }
      });
      /* 滨河步道（两侧河岸顶面外缘） */
      for (const s of [-1, 1]) {
        const xEdge = river.center_x_mm + s * (river.total_top_width_mm / 2 + 600);
        const id = `${prefix}-RIVERSIDE-WALKWAY-${s < 0 ? 'L' : 'R'}`;
        Lib.box(out, { id, type: 'riverside_walkway', zone: out.sceneId, min_mm: [Math.min(xEdge, xEdge + s * 1000), -18000, terrain.profile[0].top_z_mm - 100], max_mm: [Math.max(xEdge, xEdge + s * 1000), 18000, terrain.profile[0].top_z_mm + 40], attrs: { part: 'riverside_walkway' } });
        surroundingIds.riverside_walkways.push(id);
      }
    }
    /* 植被占位 */
    const treeN = Math.max(0, Math.floor(Number(p.tree_count_per_side || 4)));
    for (let i = 0; i < treeN; i++) {
      for (const s of [-1, 1]) {
        const x = p.env_type === 'valley' ? (i < Math.ceil(treeN / 2) ? -8000 - i * 800 : L + 4000 + (i - Math.ceil(treeN / 2)) * 1200) : (river.x_min_mm - 2500 - i * 1500);
        const y = s * (11000 + (i % 3) * 2500);
        const g = groundAt(x);
        if (g == null) continue;
        const id = `${prefix}-TREE-${s < 0 ? 'L' : 'R'}-${String(i + 1).padStart(2, '0')}`;
        Lib.box(out, { id, type: 'tree_placeholder', zone: out.sceneId, min_mm: [x - 800, y - 800, g], max_mm: [x + 800, y + 800, g + 3200], attrs: { side: s < 0 ? 'L' : 'R', tree_index: i + 1 } });
        surroundingIds.trees.push(id);
      }
    }
    if (p.env_type !== 'valley') {
      const bN = Math.max(0, Math.floor(Number(p.building_count || 0)));
      for (let i = 0; i < bN; i++) {
        const left = i % 2 === 0;
        const x = left ? (-26000 + (i % 4) * 4500) : (L + 8000 + (i % 4) * 4000);
        const y = (i % 4 < 2 ? 1 : -1) * (12000 + (i % 3) * 3500);
        const g = groundAt(x);
        if (g == null) continue;
        const h = 6000 + (i % 4) * 1800;
        const id = `${prefix}-BUILDING-${String(i + 1).padStart(2, '0')}`;
        Lib.box(out, { id, type: 'building_block', zone: out.sceneId, min_mm: [x - 2200, y - 3000, g], max_mm: [x + 2200, y + 3000, g + h], attrs: { building_index: i + 1, height_mm: h } });
        surroundingIds.buildings.push(id);
      }
    }
    if (p.env_type === 'urban') {
      const sN = Math.max(0, Math.floor(Number(p.street_light_count || 6)));
      for (let i = 0; i < sN; i++) {
        const left = i % 2 === 0;
        const x = left ? (-18000 + (i % 3) * 5000) : (L + 4000 + (i % 3) * 5000);
        const y = left ? -1 : 1;
        const g = groundAt(x);
        if (g == null) continue;
        const id = `${prefix}-STREETLIGHT-${String(i + 1).padStart(2, '0')}`;
        Lib.box(out, { id, type: 'street_light_pole', zone: out.sceneId, min_mm: [x - 80, y * 7600 - 80, g], max_mm: [x + 80, y * 7600 + 80, g + 6000], attrs: { street_light: true } });
        Lib.box(out, { id: `${id}-FIXTURE`, type: 'street_light_fixture', zone: out.sceneId, min_mm: [x - 250, y * 7600 - 150, g + 5800], max_mm: [x + 250, y * 7600 + 150, g + 5950], attrs: { street_light: true } });
        surroundingIds.street_lights.push(id, `${id}-FIXTURE`);
      }
    }
    if (p.env_type === 'valley') {
      const spN = Math.max(0, Math.floor(Number(p.slope_protection_count || 4)));
      const spots = [[6000, -12000], [6000, 12000], [30000, -12000], [30000, 12000], [9000, 0], [27000, 0]];
      for (let i = 0; i < spN && i < spots.length; i++) {
        const x = spots[i][0], y = spots[i][1];
        const g = groundAt(x);
        if (g == null) continue;
        const id = `${prefix}-SLOPE-PROTECT-${String(i + 1).padStart(2, '0')}`;
        Lib.box(out, { id, type: 'slope_protection', zone: out.sceneId, min_mm: [x - 1400, y - 2600, g - 150], max_mm: [x + 1400, y + 2600, g + 250], attrs: { slope_index: i + 1, ground_level_mm: g } });
        surroundingIds.slope_protection.push(id);
      }
      /* 隧道洞门示意（左端洞口） */
      const tx = Number(p.tunnel_portal_x_mm || -16000), g = groundAt(tx);
      const roadHalf = (leftRoad.cross_section.total_width_mm) / 2;
      const yOuter = roadHalf + 1100, wallT = 700, hTop = 2400;
      for (const s of [-1, 1]) {
        const id = `${prefix}-TUNNEL-WALL-${s < 0 ? 'L' : 'R'}`;
        Lib.box(out, { id, type: 'tunnel_portal_wall', zone: out.sceneId, min_mm: [tx - 300, s < 0 ? -yOuter : roadHalf + 400, g], max_mm: [tx + 300, s < 0 ? -(roadHalf + 400) : yOuter, g + hTop], attrs: { portal_side: s < 0 ? 'L' : 'R', opening_width_mm: roadHalf * 2 } });
        surroundingIds.tunnel.push(id);
      }
      const roofId = `${prefix}-TUNNEL-ROOF`;
      Lib.box(out, { id: roofId, type: 'tunnel_portal_roof', zone: out.sceneId, min_mm: [tx - 300, -yOuter, g + hTop], max_mm: [tx + 300, yOuter, g + hTop + 600], attrs: { portal_roof: true } });
      surroundingIds.tunnel.push(roofId);
    }

    /* 结构-地形融合检查所需的结构摘要（供验证与文档） */
    const structureRefs = {
      foundations: bridgeInfo.ids.abutments.concat(bridgeInfo.ids.abutment_caps, bridgeInfo.ids.pile_caps),
      decks: [`${prefix}-SLAB-01`, `${prefix}-SLAB-${String(bridgeInfo.ids.slabs.length).padStart(2, '0')}`]
    };
    return {
      env_type: p.env_type, prefix,
      terrain, terrain_ids: terrainIds, terrain_stats: tv.stats,
      river, river_ids: riverIds,
      roads: { left: leftRoad, right: rightRoad, ids: roadIds, specs: roadSpecs },
      surrounding_ids: surroundingIds,
      structure_refs: structureRefs,
      spatial: {
        bridge_deck_level_mm: 0,
        terrain_top_level_mm: terrain.profile[0].top_z_mm,
        water_level_mm: river.water_level_mm,
        river_center_x_mm: river.center_x_mm,
        bridge_total_length_mm: L,
        left_road_length_mm: leftRoad.length_mm, right_road_length_mm: rightRoad.length_mm,
        left_road_grade: leftRoad.grade, right_road_grade: rightRoad.grade,
        pier_in_water: bridgeInfo.piers.map(pi => ({ tag: pi.tag, x_mm: pi.x_mm, in_water: River.pierInWater(river, pi.x_mm, Number(p.pier_column_size_x_mm) / 2 + 400) }))
      },
      note: '环境全部为三维实体构件；地形/河流/道路为教学简化模型，未做水文、冲刷、道路竖曲线或规范验算。'
    };
  }

  function buildEnvironment(out, p) {
    const v = validate(p);
    if (!v.ok) throw new Error('BRDG-12 环境参数无效: ' + v.errors.join('; '));
    const prefix = p.__prefix || out.sceneId;
    const info = Asm.buildBridgeStructure(out, p, { prefix });
    const acc = Deck.buildDeckAccessories(out, p, { prefix });
    info.ids.accessories = acc;
    const env = buildEnvironmentGeometry(out, p, info);
    out.environment = env;
    out.bridge_info = { prefix, z: info.z, supports: info.supports, piers: info.piers, abutments: info.abutments, ids: info.ids };
    return env;
  }

  const api = { ENV_TYPES, validate, buildTerrainForEnv, buildEnvironmentGeometry, buildEnvironment };
  if (global.BRIDGEPARAMS25) global.BRIDGEPARAMS25.bridge = Object.assign(global.BRIDGEPARAMS25.bridge || {}, { bridge_environment: api });
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);