/* BRDG-13 桥梁结构展示动画（Stage 25 桥梁专用模块 BRDG-M13）。
 * 使用 GEN-KIN-01 时间轴系统：镜头轨道（camera）与物体轨道（object）严格分离、可分别开关；
 * 含单构件运动、多构件协同运动、桥面层拆解/回装、环境空间展示、约束跟随（吊块与纵梁固定偏置）、事件触发与播放控制。
 * ANIM 场景 = 两跨简支梁桥 + 桥面系 + 平原河流环境 + 展示时间轴（15 s / 30 fps / 16:9 样片数据源）。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const B25 = (global.BRIDGEPARAMS25 = global.BRIDGEPARAMS25 || {});
  const Lib = isNode ? require('./component_library25.js') : B25.library;
  const Env = isNode ? require('./bridge_environment.js') : B25.bridge.bridge_environment;
  const Kin = isNode ? require('./generic/kinematics.js') : B25.generic.kinematics;

  function validate(p) {
    const errors = Env.validate(p).errors.slice();
    if (!(p.duration_s >= 6 && p.duration_s <= 120)) errors.push('duration_out_of_bounds');
    if (!(p.fps >= 24 && p.fps <= 60)) errors.push('fps_out_of_bounds');
    return { ok: errors.length === 0, errors };
  }

  function buildShowcase(out, p) {
    const v = validate(p);
    if (!v.ok) throw new Error('BRDG-13 动画模型参数无效: ' + v.errors.join('; '));
    const prefix = out.sceneId;
    const env = Env.buildEnvironment(out, p);
    const ids = out.bridge_info.ids;
    const byId = new Map(out.components.map(c => [c.id, c]));
    const girder2 = byId.get(`${prefix}-GIRDER-S1-02`);
    if (!girder2) throw new Error('ANIM 缺少纵梁 S1-02');
    /* 约束跟随辅助块体（吊装示意，非真实设备模型） */
    const hoistId = `${prefix}-HOIST-01`;
    const hoistOffset = [0, 0, 2300];
    Lib.box(out, {
      id: hoistId, type: 'hoist_block', zone: out.sceneId,
      min_mm: [girder2.center[0] - 1300, girder2.center[1] - 700, girder2.center[2] + hoistOffset[2] - 300],
      max_mm: [girder2.center[0] + 1300, girder2.center[1] + 700, girder2.center[2] + hoistOffset[2] + 300],
      attrs: { animation_only: true, role: 'constraint_follower', leader_id: girder2.id, fixed_offset_mm: hoistOffset.slice(), note: '吊装/约束跟随示意块体，不代表真实设备' }
    });

    const D = Number(p.duration_s), fps = Number(p.fps);
    const objTrack = (id, target, kfs, role, group) => ({
      track_id: `TRK-OBJ-${id}`, target_id: target, kind: 'object', channel: 'translate', interpolation: 'smoothstep',
      role: role || 'object_motion', coordinated_group: group || null,
      keyframes: kfs.map(([t_s, offset_mm]) => ({ t_s, offset_mm }))
    });
    const tracks = [];
    /* 1) 多构件协同：4 段防撞护栏整体抬升/回装 */
    const barrierIds = ['BARRIER-L-S1', 'BARRIER-R-S1', 'BARRIER-L-S2', 'BARRIER-R-S2'].map(s => `${prefix}-${s}`);
    barrierIds.forEach((id, i) => tracks.push(objTrack(`BARRIER-${i + 1}`, id, [[0, [0, 0, 0]], [2, [0, 0, 0]], [4, [0, 0, 3200]], [11, [0, 0, 3200]], [12.5, [0, 0, 0]], [D, [0, 0, 0]]], 'multi_component_coordinated', 'deck_accessory_layer')));
    /* 2) 桥面内部层次逐层显现：铺装层 → 防水层 */
    ids.accessories.pavement.forEach((id, i) => tracks.push(objTrack(`PAVEMENT-${String(i + 1).padStart(2, '0')}`, id, [[0, [0, 0, 0]], [3, [0, 0, 0]], [4.2, [0, 0, 2600]], [12, [0, 0, 2600]], [13, [0, 0, 0]], [D, [0, 0, 0]]], 'layer_reveal', 'pavement_layer_group')));
    ids.accessories.waterproof.forEach((id, i) => tracks.push(objTrack(`WATERPROOF-${String(i + 1).padStart(2, '0')}`, id, [[0, [0, 0, 0]], [3.2, [0, 0, 0]], [4.4, [0, 0, 1900]], [12.2, [0, 0, 1900]], [13.2, [0, 0, 0]], [D, [0, 0, 0]]], 'layer_reveal', 'waterproof_layer_group')));
    /* 3) 单构件拆解：2 号纵梁抬升 + 横移 + 回装 */
    tracks.push(objTrack('GIRDER-02', girder2.id, [[0, [0, 0, 0]], [4, [0, 0, 0]], [5, [0, 0, 1400]], [6.5, [0, 3600, 1400]], [10.5, [0, 3600, 1400]], [11.5, [0, 0, 1400]], [12.5, [0, 0, 0]], [D, [0, 0, 0]]], 'single_component_motion', 'single_girder_hoist'));
    /* 4) 多构件协同：3 片纵梁同步抬升/回装 */
    [`${prefix}-GIRDER-S1-01`, `${prefix}-GIRDER-S1-03`, `${prefix}-GIRDER-S1-04`].forEach((id, i) => tracks.push(objTrack(`GIRDER-GROUP-${i + 1}`, id, [[0, [0, 0, 0]], [7.5, [0, 0, 0]], [8.5, [0, 0, 2400]], [10.5, [0, 0, 2400]], [12, [0, 0, 0]], [D, [0, 0, 0]]], 'multi_component_coordinated', 'girder_group_lift')));
    /* 5) 约束跟随：吊装示意块体自身轨道静止，激活窗口内按 fixed_offset 跟随 2 号纵梁 */
    tracks.push(objTrack('HOIST-FOLLOWER', hoistId, [[0, [0, 0, 0]], [D, [0, 0, 0]]], 'constraint_follower', null));
    /* 6) 镜头轨道（与物体轨道分离） */
    tracks.push({
      track_id: 'TRK-CAM-MAIN', target_id: 'CAMERA-MAIN', kind: 'camera', channel: 'camera', interpolation: 'easeInOutCubic',
      keyframes: [
        { t_s: 0, position_mm: [12000, -46000, 16000], target_mm: [12000, 0, -1200] },
        { t_s: 4, position_mm: [4000, -36000, 14000], target_mm: [9000, 0, 0] },
        { t_s: 7.5, position_mm: [-2000, -24000, 9000], target_mm: [7000, 1000, 0] },
        { t_s: 11, position_mm: [12000, -38000, 18000], target_mm: [12000, 0, -1400] },
        { t_s: 13.5, position_mm: [26000, -42000, 14000], target_mm: [16000, 0, -1500] },
        { t_s: 15, position_mm: [12000, -50000, 20000], target_mm: [12000, 0, -1500] }
      ]
    });
    const events = [
      { event_id: 'EVT-01', t_s: 0, type: 'phase', label: 'PHASE-1 桥梁整体结构展示（环境 + 桥面系 + 下部结构）' },
      { event_id: 'EVT-02', t_s: 1.5, type: 'stage_switch', label: '切入桥面层拆解阶段', payload: { stage: 'layer_explode' } },
      { event_id: 'EVT-03', t_s: 2, type: 'phase', label: 'PHASE-2 桥面附属层拆解（护栏 / 铺装 / 防水层逐层显现）' },
      { event_id: 'EVT-04', t_s: 4, type: 'explode', label: '约束跟随窗口启动（吊块 → 2 号纵梁）', payload: { constraint: 'ANIM-CONSTRAINT-HOIST' } },
      { event_id: 'EVT-05', t_s: 4, type: 'phase', label: 'PHASE-3 单构件拆解（2 号纵梁吊移）' },
      { event_id: 'EVT-06', t_s: 7.5, type: 'phase', label: 'PHASE-4 多构件协同拆解（3 片纵梁同步抬升）' },
      { event_id: 'EVT-07', t_s: 11, type: 'phase', label: 'PHASE-5 构件回装与结构组合' },
      { event_id: 'EVT-08', t_s: 13, type: 'phase', label: 'PHASE-6 桥梁与环境空间展示（河道 / 地形 / 引道）' },
      { event_id: 'EVT-09', t_s: D, type: 'camera_motion', label: '动画结束（回到总览机位）' }
    ];
    const constraints = [{ constraint_id: `${prefix}-CONSTRAINT-HOIST`, type: 'fixed_offset', leader_id: girder2.id, follower_id: hoistId, offset_mm: [0, 0, 0], active_window_s: [4, 12.5], note: '吊装示意块体在激活窗口内与 2 号纵梁刚性随动（块体初始安装位在梁顶上方 2300 mm，随动位移与纵梁一致）；窗口外由自身轨道保持静止。' }];
    const timeline = Kin.createTimeline({ timeline_id: `${prefix}-SHOWCASE-TIMELINE`, name: '桥梁结构展示动画时间轴', kind: 'bridge_structural_showcase', duration_s: D, fps, tracks, events, constraints, boundary_note: '程序化运动学时间轴：真实构件位移/拆解/回装为演示运动，非施工工艺或物理仿真。' });
    const tv = Kin.validateTimeline(timeline, out);
    if (!tv.ok) throw new Error('ANIM 时间轴无效: ' + tv.errors.slice(0, 8).join('; '));
    out.animation = timeline;
    out.animation_info = {
      prefix, timeline_id: timeline.timeline_id, duration_s: D, fps,
      object_tracks: tracks.filter(t => t.kind === 'object').length,
      camera_tracks: tracks.filter(t => t.kind === 'camera').length,
      moving_object_tracks: tracks.filter(t => t.kind === 'object' && Kin.trackDisplacement(t) > 1).length,
      coordinated_groups: ['deck_accessory_layer', 'girder_group_lift', 'pavement_layer_group', 'waterproof_layer_group'],
      single_motion_target: girder2.id, constraint_leader: girder2.id, constraint_follower: hoistId,
      constraint_window_s: [4, 12.5],
      phases: events.filter(e => e.type === 'phase').map(e => ({ t_s: e.t_s, label: e.label })),
      camera_separately_controllable: true, object_motion_separately_controllable: true,
      environment_ref: { terrain: env.terrain_ids.length, river: env.river_ids.length, roads: env.roads.ids.left.length + env.roads.ids.right.length }
    };
    return out;
  }

  const api = { validate, buildShowcase };
  if (global.BRIDGEPARAMS25) global.BRIDGEPARAMS25.bridge = Object.assign(global.BRIDGEPARAMS25.bridge || {}, { bridge_showcase: api });
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);