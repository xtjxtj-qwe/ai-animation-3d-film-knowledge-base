/* BRDG-14 桥梁域综合验证（Stage 25 桥梁专用模块 BRDG-M14）。
 * 综合场景 CMP：桥梁主体结构 + 桥面系 + 附属设施 + 桥墩基础 + 支座 + 连接节点 + 道路 + 河流 + 地形 + 周边环境
 *               + 统一装配系统（BRDG-10）+ 两阶段施工演示 + 8 s 结构展示动画。
 * 通过 GEN-CMP-01 场景组合系统按模块装配（ID 冲突检查、关系引用检查、模块索引），全部复用已有模块。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const B25 = (global.BRIDGEPARAMS25 = global.BRIDGEPARAMS25 || {});
  const Lib = isNode ? require('./component_library25.js') : B25.library;
  const Deck = isNode ? require('./bridge_deck.js') : B25.bridge.bridge_deck;
  const Asm = isNode ? require('./bridge_assembly.js') : B25.bridge.bridge_assembly;
  const Env = isNode ? require('./bridge_environment.js') : B25.bridge.bridge_environment;
  const Seq = isNode ? require('./generic/construction_sequence.js') : B25.generic.construction_sequence;
  const Kin = isNode ? require('./generic/kinematics.js') : B25.generic.kinematics;
  const Cmp = isNode ? require('./generic/scene_composer.js') : B25.generic.scene_composer;

  function validate(p) {
    const errors = Env.validate(p).errors.slice();
    if (!(p.construction_duration_s > 0)) errors.push('construction_duration_invalid');
    if (!(p.animation_duration_s > 0)) errors.push('animation_duration_invalid');
    return { ok: errors.length === 0, errors };
  }

  function buildComprehensive(out, p) {
    const v = validate(p);
    if (!v.ok) throw new Error('BRDG-14 综合场景参数无效: ' + v.errors.join('; '));
    const prefix = out.sceneId || p.__prefix || 'CMP';
    const composer = Cmp.createComposer({ scene_id: prefix, name: '桥梁域综合验证场景', meta: Object.assign({}, out.meta || {}) });
    let info = null, acc = null, env = null;
    Cmp.composeModule(composer, {
      module_id: 'BRDG-M09-M10-STRUCTURE-AND-DECK', domain: 'bridge_specific', prefix,
      builder: (tmp) => {
        info = Asm.buildBridgeStructure(tmp, p, { prefix });
        acc = Deck.buildDeckAccessories(tmp, p, { prefix });
        info.ids.accessories = acc;
      }
    });
    Cmp.composeModule(composer, {
      module_id: 'BRDG-M12-ENVIRONMENT', domain: 'bridge_specific', prefix,
      builder: (tmp) => { env = Env.buildEnvironmentGeometry(tmp, p, info); }
    });
    Cmp.composeModule(composer, {
      module_id: 'BRDG-M13-HOIST-AUX', domain: 'bridge_specific', prefix,
      builder: (tmp) => {
        const g2 = composer.components.find(x => x.id === `${prefix}-GIRDER-S1-02`);
        if (!g2) throw new Error('CMP 缺少纵梁 S1-02，无法布置吊装示意块体');
        Lib.box(tmp, { id: `${prefix}-HOIST-01`, type: 'hoist_block', zone: tmp.sceneId, min_mm: [g2.center[0] - 1300, g2.center[1] - 700, g2.center[2] + 2300 - 300], max_mm: [g2.center[0] + 1300, g2.center[1] + 700, g2.center[2] + 2300 + 300], attrs: { animation_only: true, role: 'constraint_follower', leader_id: g2.id, fixed_offset_mm: [0, 0, 2300], note: '吊装/约束跟随示意块体，不代表真实设备' } });
      }
    });
    const f1 = Cmp.finalizeComposer(composer);
    if (!f1.ok) throw new Error('综合场景模块组合失败: ' + f1.errors.slice(0, 8).join('; '));

    /* 合并到 out（保持 composer 与 out 共用同一组件/关系数组） */
    out.components = composer.components;
    out.relations = composer.relations;
    out.zones = composer.zones;
    out.assemblies = composer.assemblies;
    out.composer = composer;
    out.bridge_info = { prefix, z: info.z, supports: info.supports, piers: info.piers, abutments: info.abutments, ids: Object.assign({}, info.ids, { accessories: acc }) };
    out.environment = env;

    /* 统一装配关系体系（BRDG-10 复用） */
    const asm = Asm.buildAssemblySystem(out, p, info, {});
    const demo = Asm.buildAssemblyDemo(out, p, info, asm);
    out.assembly_system = asm; out.assembly_demo = demo; out.assembly_info = info;

    /* 施工演示（2 阶段） */
    const byId = new Map(out.components.map(c => [c.id, c]));
    const rest = (id) => byId.get(id).center.slice();
    const D = Number(p.construction_duration_s);
    const girderIds = info.ids.girders.filter(id => id.includes('-S1-'));
    const barrierIds = [`${prefix}-BARRIER-L-S1`, `${prefix}-BARRIER-R-S1`, `${prefix}-BARRIER-L-S2`, `${prefix}-BARRIER-R-S2`];
    const stages = [];
    {
      const comps = girderIds.slice();
      const ini = {}, win = {}, target = {};
      comps.forEach((id, i) => {
        const c = rest(id), g = byId.get(id), h = g.size[2];
        ini[id] = [c[0], c[1] + 6000, -1500 + h / 2];
        target[id] = c;
        win[id] = [0.8 * i / comps.length, 0.8 * (i + 1) / comps.length + 0.2];
      });
      stages.push({ stage_id: `${prefix}-S1`, stage_no: 1, name: '第一跨纵梁吊装就位（预制场 → 起吊 → 横移 → 落梁至支座）', components: comps, initial_positions_mm: ini, target_positions_mm: target, start_s: 0, end_s: D * 0.6, preconditions: [], trajectory: { kind: 'lift_travel_lower', lift_height_mm: 6500, easing: 'smoothstep' }, component_windows: win, transition: { type: 'time', condition: `t >= ${(D * 0.6).toFixed(2)}s` }, note: '程序化施工演示片段，非真实施工仿真。' });
    }
    {
      const comps = barrierIds.slice();
      const ini = {}, win = {}, target = {};
      comps.forEach((id, i) => { const c = rest(id); ini[id] = [c[0], c[1], c[2] + 2800]; target[id] = c; win[id] = [i / comps.length, (i + 1) / comps.length]; });
      stages.push({ stage_id: `${prefix}-S2`, stage_no: 2, name: '桥面防撞护栏安装', components: comps, initial_positions_mm: ini, target_positions_mm: target, start_s: D * 0.6, end_s: D, preconditions: [`${prefix}-S1`], trajectory: { kind: 'linear', easing: 'smoothstep' }, component_windows: win, transition: { type: 'time', condition: `t >= ${D.toFixed(2)}s` }, note: '护栏自上方落位至桥面板边缘。' });
    }
    const seq = Seq.createSequence({ sequence_id: `${prefix}-CONSTRUCTION-SEQUENCE`, name: '综合场景施工演示（2 阶段）', kind: 'bridge_comprehensive_construction', duration_s: D, stages, note: '综合场景内嵌施工演示片段（程序化）。' });
    const sv = Seq.validateSequence(seq, out);
    if (!sv.ok) throw new Error('CMP 施工序列无效: ' + sv.errors.slice(0, 8).join('; '));
    out.construction = seq;
    out.construction_info = { prefix, bridge_kind: 'beam_comprehensive', stage_count: seq.stages.length, duration_s: D, moving_component_count: seq.stages.reduce((a, s) => a + s.components.length, 0) };

    /* 动态结构展示（8 s，物体运动 + 镜头运动分离） */
    const A = Number(p.animation_duration_s), fps = Number(p.fps || 30);
    const tracks = [];
    const objTrack = (id, target, kfs, role, group) => ({ track_id: `TRK-OBJ-${id}`, target_id: target, kind: 'object', channel: 'translate', interpolation: 'smoothstep', role: role || 'object_motion', coordinated_group: group || null, keyframes: kfs.map(([t_s, offset_mm]) => ({ t_s, offset_mm })) });
    barrierIds.forEach((id, i) => tracks.push(objTrack(`BARRIER-${i + 1}`, id, [[0, [0, 0, 0]], [1, [0, 0, 0]], [2.5, [0, 0, 3000]], [5, [0, 0, 3000]], [6.5, [0, 0, 0]], [A, [0, 0, 0]]], 'multi_component_coordinated', 'cmp_barrier_group')));
    [girderIds[0], girderIds[2]].forEach((id, i) => tracks.push(objTrack(`GIRDER-GROUP-${i + 1}`, id, [[0, [0, 0, 0]], [2, [0, 0, 0]], [3, [0, 0, 1800]], [5.5, [0, 0, 1800]], [7, [0, 0, 0]], [A, [0, 0, 0]]], 'multi_component_coordinated', 'cmp_girder_group')));
    tracks.push(objTrack('GIRDER-SINGLE', girderIds[1], [[0, [0, 0, 0]], [2, [0, 0, 0]], [3, [0, 0, 1400]], [5.5, [0, 0, 1400]], [7, [0, 0, 0]], [A, [0, 0, 0]]], 'single_component_motion', 'cmp_single_girder'));
    tracks.push(objTrack('HOIST-FOLLOWER', `${prefix}-HOIST-01`, [[0, [0, 0, 0]], [A, [0, 0, 0]]], 'constraint_follower', null));
    [`${prefix}-PAVE-01`, `${prefix}-PAVE-02`].forEach((id, i) => tracks.push(objTrack(`PAVEMENT-${i + 1}`, id, [[0, [0, 0, 0]], [0.5, [0, 0, 0]], [1.5, [0, 0, 1200]], [5.5, [0, 0, 1200]], [7, [0, 0, 0]], [A, [0, 0, 0]]], 'layer_reveal', 'cmp_surface_layer')));
    tracks.push({ track_id: 'TRK-CAM-MAIN', target_id: 'CAMERA-MAIN', kind: 'camera', channel: 'camera', interpolation: 'easeInOutCubic', keyframes: [
      { t_s: 0, position_mm: [12000, -54000, 22000], target_mm: [12000, 0, -1500] },
      { t_s: 4, position_mm: [8000, -32000, 12000], target_mm: [10000, 0, -800] },
      { t_s: A, position_mm: [18000, -46000, 16000], target_mm: [13000, 0, -1200] }
    ] });
    const events = [
      { event_id: 'EVT-01', t_s: 0, type: 'phase', label: 'PHASE-1 综合场景总览（主体结构 + 桥面系 + 道路/河流/地形）' },
      { event_id: 'EVT-02', t_s: 1, type: 'phase', label: 'PHASE-2 防撞护栏协同抬升（拆解）' },
      { event_id: 'EVT-03', t_s: 2, type: 'phase', label: 'PHASE-3 纵梁抬升拆解' },
      { event_id: 'EVT-04', t_s: 5, type: 'phase', label: 'PHASE-4 构件回装与结构组合' },
      { event_id: 'EVT-05', t_s: A, type: 'camera_motion', label: '展示结束' }
    ];
    const constraints = [{ constraint_id: `${prefix}-CONSTRAINT-HOIST`, type: 'fixed_offset', leader_id: girderIds[1], follower_id: `${prefix}-HOIST-01`, offset_mm: [0, 0, 0], active_window_s: [2, 7], note: '吊装示意块体在 [2,7] s 内与 2 号纵梁刚性随动（块体初始位于梁顶上方 2300 mm）' }];
    const timeline = Kin.createTimeline({ timeline_id: `${prefix}-SHOWCASE-TIMELINE`, name: '综合场景动态展示时间轴', kind: 'bridge_comprehensive_showcase', duration_s: A, fps, tracks, events, constraints, boundary_note: '程序化运动学演示。' });
    const tv = Kin.validateTimeline(timeline, out);
    if (!tv.ok) throw new Error('CMP 时间轴无效: ' + tv.errors.slice(0, 8).join('; '));
    out.animation = timeline;
    out.animation_info = { prefix, timeline_id: timeline.timeline_id, duration_s: A, fps, object_tracks: tracks.filter(t => t.kind === 'object').length, camera_tracks: 1, moving_object_tracks: tracks.filter(t => t.kind === 'object' && Kin.trackDisplacement(t) > 1).length, coordinated_groups: ['cmp_barrier_group', 'cmp_girder_group', 'cmp_surface_layer'] };

    const f2 = Cmp.finalizeComposer(composer);
    if (!f2.ok) throw new Error('综合场景最终组合校验失败: ' + f2.errors.slice(0, 8).join('; '));
    out.comprehensive = {
      scene_id: prefix, composer_summary: f2.summary,
      modules: f2.summary.module_index,
      component_groups: {
        structure_and_deck: info.ids.slabs.length + info.ids.girders.length + info.ids.diaphragms.length + info.ids.piles.length + info.ids.pile_caps.length + info.ids.columns.length + info.ids.pier_caps.length + info.ids.abutments.length + info.ids.abutment_caps.length + info.ids.bearings.length,
        accessories: Object.values(acc).reduce((a, arr) => a + arr.length, 0),
        environment: env.terrain_ids.length + env.river_ids.length + env.roads.ids.left.length + env.roads.ids.right.length
      },
      env_summary: { env_type: env.env_type, terrain_patches: env.terrain_ids.length, river_components: env.river_ids.length, road_components: env.roads.ids.left.length + env.roads.ids.right.length, surrounding_count: Object.values(env.surrounding_ids).reduce((a, arr) => a + arr.length, 0) },
      assembly: { assembly_id: asm.assembly_id, nodes: asm.nodes.length, connections: asm.connections.length, steps: demo.sequence_steps.length, critical_joints: demo.critical_joints.length },
      construction: out.construction_info, animation: out.animation_info
    };
    return env;
  }

  const api = { validate, buildComprehensive };
  if (global.BRIDGEPARAMS25) global.BRIDGEPARAMS25.bridge = Object.assign(global.BRIDGEPARAMS25.bridge || {}, { bridge_comprehensive: api });
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);