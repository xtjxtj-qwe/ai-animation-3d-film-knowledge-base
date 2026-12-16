/* Stage 25 通用模块 GEN-KIN-01：构件运动与动画时间轴系统（跨工程动画 / 拆解动画 / Remotion / Three.js / Blender 复用）。
 * 研究并实现：时间轴管理、关键帧、插值方式、路径运动、构件定位、约束运动、父子对象运动、多构件协同运动、
 * 场景状态切换、镜头运动、运动节奏、动画事件触发、暂停/继续/回放。
 * 镜头轨道（kind=camera）与物体轨道（kind=object）严格分离、可分别开关。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;

  const INTERPOLATIONS = ['linear', 'smoothstep', 'easeInOutCubic', 'step'];
  const TRACK_KINDS = ['object', 'camera'];

  /* 缓动函数：u ∈ [0,1] → [0,1] */
  function easeSmooth(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
  function easeCubic(u) { u = Math.max(0, Math.min(1, u)); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
  function interpolate(kind, u) {
    if (kind === 'linear') return Math.max(0, Math.min(1, u));
    if (kind === 'smoothstep') return easeSmooth(u);
    if (kind === 'easeInOutCubic') return easeCubic(u);
    if (kind === 'step') return u >= 1 ? 1 : 0;
    throw new Error('未知插值方式: ' + kind);
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpVec(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }

  function createTimeline(spec) {
    if (!spec || !spec.timeline_id) throw new Error('createTimeline 需要 timeline_id');
    return {
      schema: 'generic-kinematics-timeline-v1',
      timeline_id: spec.timeline_id,
      name: spec.name || spec.timeline_id,
      kind: spec.kind || 'generic_animation',
      duration_s: Number(spec.duration_s),
      fps: Number(spec.fps || 30),
      tracks: copy(spec.tracks || []),
      events: copy(spec.events || []),
      constraints: copy(spec.constraints || []),
      boundary_note: spec.boundary_note || '程序化运动学时间轴：仅验证位姿/时间顺序/约束/轨迹，不代表真实物理仿真。'
    };
  }

  function trackKeyframeValue(track, kf, channel) {
    if (channel === 'offset') return kf.offset_mm || [0, 0, 0];
    if (channel === 'position') return kf.position_mm || [0, 0, 0];
    if (channel === 'target') return kf.target_mm || [0, 0, 0];
    if (channel === 'explode') return kf.explode == null ? 0 : Number(kf.explode);
    if (channel === 'visible') return kf.visible !== false;
    return 0;
  }

  function sampleTrack(track, t) {
    const kfs = track.keyframes || [];
    const interp = track.interpolation || 'smoothstep';
    if (!kfs.length) return null;
    if (t <= kfs[0].t_s) return { t_s: kfs[0].t_s, offset_mm: (kfs[0].offset_mm || [0, 0, 0]).slice(), position_mm: kfs[0].position_mm ? kfs[0].position_mm.slice() : undefined, target_mm: kfs[0].target_mm ? kfs[0].target_mm.slice() : undefined };
    if (t >= kfs[kfs.length - 1].t_s) { const k = kfs[kfs.length - 1]; return { t_s: k.t_s, offset_mm: (k.offset_mm || [0, 0, 0]).slice(), position_mm: k.position_mm ? k.position_mm.slice() : undefined, target_mm: k.target_mm ? k.target_mm.slice() : undefined }; }
    let i = 0;
    while (i < kfs.length - 2 && t > kfs[i + 1].t_s) i++;
    const a = kfs[i], b = kfs[i + 1];
    const span = b.t_s - a.t_s;
    const u = span > 0 ? (t - a.t_s) / span : 0;
    const w = interpolate(interp, u);
    const out = { segment_index: i, t_s: t };
    if (a.offset_mm || b.offset_mm) out.offset_mm = lerpVec(trackKeyframeValue(track, a, 'offset'), trackKeyframeValue(track, b, 'offset'), w);
    if (a.position_mm || b.position_mm) out.position_mm = lerpVec(trackKeyframeValue(track, a, 'position'), trackKeyframeValue(track, b, 'position'), w);
    if (a.target_mm || b.target_mm) out.target_mm = lerpVec(trackKeyframeValue(track, a, 'target'), trackKeyframeValue(track, b, 'target'), w);
    if (a.visible !== undefined || b.visible !== undefined) out.visible = w >= 0.5;
    return out;
  }

  function trackDisplacement(track) {
    const kfs = track.keyframes || [];
    if (!kfs.length) return 0;
    let maxD = 0;
    const first = kfs[0].offset_mm || [0, 0, 0];
    for (const k of kfs) {
      const o = k.offset_mm || [0, 0, 0];
      maxD = Math.max(maxD, Math.hypot(o[0] - first[0], o[1] - first[1], o[2] - first[2]));
    }
    return maxD;
  }

  function evaluateTimeline(timeline, t, opts) {
    opts = opts || {};
    const objDisabled = opts.objectMotion === false;
    const tt = Math.max(0, Math.min(timeline.duration_s, Number(t) || 0));
    const object_offsets = {}, tracks_state = {};
    let camera = { defined: false, position_mm: null, target_mm: null, track_id: null };
    for (const track of timeline.tracks) {
      const s = sampleTrack(track, tt);
      tracks_state[track.track_id] = s;
      if (track.kind === 'camera') {
        camera = { defined: true, position_mm: s && s.position_mm ? s.position_mm : [30000, -40000, 24000], target_mm: s && s.target_mm ? s.target_mm : [12000, 0, -1000], track_id: track.track_id };
      } else {
        object_offsets[track.target_id] = objDisabled ? [0, 0, 0] : (s && s.offset_mm ? s.offset_mm : [0, 0, 0]);
      }
    }
    /* 约束运动：fixed_offset 跟随（在激活时间窗内覆盖 follower 自身轨道偏移）；物体运动关闭时不施加 */
    const constraints_applied = [];
    if (!objDisabled) for (const c of timeline.constraints || []) {
      const win = c.active_window_s || [0, timeline.duration_s];
      if (c.type === 'fixed_offset' && tt >= win[0] - 1e-9 && tt <= win[1] + 1e-9) {
        const leader = object_offsets[c.leader_id] || [0, 0, 0];
        const off = c.offset_mm || [0, 0, 0];
        object_offsets[c.follower_id] = [leader[0] + off[0], leader[1] + off[1], leader[2] + off[2]];
        constraints_applied.push(c.constraint_id);
      }
    }
    const fired = (timeline.events || []).filter(e => e.t_s <= tt + 1e-9);
    let phase = null;
    for (const e of fired) if (e.type === 'phase') phase = e;
    return { t: tt, duration_s: timeline.duration_s, object_offsets, object_motion_disabled: objDisabled, camera: opts.cameraMotion === false ? { defined: false, position_mm: null, target_mm: null, track_id: null, disabled: true } : camera, active_constraints: constraints_applied, fired_events: fired, current_phase: phase, tracks_state };
  }

  function validateTimeline(timeline, model) {
    const errors = [];
    if (!timeline || timeline.schema !== 'generic-kinematics-timeline-v1') errors.push('timeline_schema_invalid');
    if (!(timeline.duration_s > 0)) errors.push('duration_invalid');
    if (!(timeline.fps >= 24 && timeline.fps <= 60)) errors.push('fps_out_of_bounds');
    const tracks = timeline.tracks || [];
    if (tracks.length < 2) errors.push('tracks_too_few');
    const compIds = new Set((model && model.components ? model.components : []).map(c => c.id));
    const tids = new Set(); const targets = new Set();
    let camCount = 0, objCount = 0;
    for (const tr of tracks) {
      if (!tr.track_id) errors.push('track_id_missing');
      if (tids.has(tr.track_id)) errors.push('track_id_duplicate:' + tr.track_id);
      tids.add(tr.track_id);
      if (!TRACK_KINDS.includes(tr.kind)) errors.push('track_kind_invalid:' + tr.track_id);
      if (!INTERPOLATIONS.includes(tr.interpolation || 'smoothstep')) errors.push('interpolation_invalid:' + tr.track_id);
      if (tr.kind === 'camera') camCount++; else {
        objCount++; targets.add(tr.target_id);
        if (model && !compIds.has(tr.target_id)) errors.push('track_target_missing:' + tr.target_id);
        if (tr.target_id === 'CAMERA-MAIN') errors.push('object_track_target_is_camera');
      }
      const kfs = tr.keyframes || [];
      if (kfs.length < 2) errors.push('keyframes_too_few:' + tr.track_id);
      for (let i = 0; i < kfs.length; i++) {
        const k = kfs[i];
        if (!Number.isFinite(k.t_s)) errors.push('keyframe_time_invalid:' + tr.track_id);
        if (k.t_s < -1e-9 || k.t_s > timeline.duration_s + 1e-9) errors.push('keyframe_time_out_of_range:' + tr.track_id);
        if (i > 0 && k.t_s < kfs[i - 1].t_s - 1e-9) errors.push('keyframe_time_not_monotonic:' + tr.track_id);
        if (tr.kind === 'camera') {
          if (!Array.isArray(k.position_mm) || k.position_mm.length !== 3 || k.position_mm.some(v => !Number.isFinite(v))) errors.push('camera_position_invalid:' + tr.track_id);
          if (!Array.isArray(k.target_mm) || k.target_mm.length !== 3 || k.target_mm.some(v => !Number.isFinite(v))) errors.push('camera_target_invalid:' + tr.track_id);
        } else if (k.offset_mm !== undefined) {
          if (!Array.isArray(k.offset_mm) || k.offset_mm.length !== 3 || k.offset_mm.some(v => !Number.isFinite(v))) errors.push('offset_invalid:' + tr.track_id);
        }
      }
      if (kfs.length && Math.abs(kfs[0].t_s) > 1e-9) errors.push('keyframe_not_start_at_zero:' + tr.track_id);
      if (kfs.length && Math.abs(kfs[kfs.length - 1].t_s - timeline.duration_s) > 1e-9) errors.push('keyframe_not_end_at_duration:' + tr.track_id);
    }
    if (camCount < 1) errors.push('camera_track_missing');
    if (objCount < 1) errors.push('object_track_missing');
    for (let i = 0; i < (timeline.events || []).length; i++) {
      const e = timeline.events[i];
      if (!e.event_id || !Number.isFinite(e.t_s)) errors.push('event_invalid');
      if (e.t_s < -1e-9 || e.t_s > timeline.duration_s + 1e-9) errors.push('event_time_out_of_range:' + e.event_id);
      if (i > 0 && e.t_s < timeline.events[i - 1].t_s - 1e-9) errors.push('events_not_sorted:' + e.event_id);
    }
    if (!(timeline.events || []).length) errors.push('events_missing');
    for (const c of timeline.constraints || []) {
      if (c.type !== 'fixed_offset') errors.push('constraint_type_invalid:' + c.constraint_id);
      if (!targets.has(c.leader_id) || !targets.has(c.follower_id)) errors.push('constraint_target_missing:' + c.constraint_id);
      if (c.leader_id === c.follower_id) errors.push('constraint_self:' + c.constraint_id);
      if (!Array.isArray(c.offset_mm) || c.offset_mm.length !== 3 || c.offset_mm.some(v => !Number.isFinite(v))) errors.push('constraint_offset_invalid:' + c.constraint_id);
      const w = c.active_window_s || [0, timeline.duration_s];
      if (!Array.isArray(w) || w.length !== 2 || !(w[1] >= w[0]) || w[0] < -1e-9 || w[1] > timeline.duration_s + 1e-9) errors.push('constraint_window_invalid:' + c.constraint_id);
    }
    const moving = tracks.filter(tr => tr.kind === 'object' && trackDisplacement(tr) > 1);
    return { ok: errors.length === 0, errors, stats: { tracks: tracks.length, camera_tracks: camCount, object_tracks: objCount, moving_object_tracks: moving.length, events: (timeline.events || []).length, constraints: (timeline.constraints || []).length } };
  }

  /* 播放控制状态机：play / pause / resume / replay / seek / step（不依赖定时器，渲染循环自行推进）。 */
  function createPlayback(timeline, opts) {
    opts = opts || {};
    let t = 0, playing = false, loop = !!opts.loop, speed = opts.speed || 1, playCount = 0;
    return {
      get state() { return { t, playing, loop, speed, playCount, duration_s: timeline.duration_s }; },
      play() { playing = true; playCount++; return this.state; },
      pause() { playing = false; return this.state; },
      resume() { if (t >= timeline.duration_s) { t = 0; playCount++; } playing = true; return this.state; },
      replay() { t = 0; playing = true; playCount++; return this.state; },
      seek(nt) { t = Math.max(0, Math.min(timeline.duration_s, Number(nt) || 0)); return this.state; },
      step(dt) { if (!playing) return this.state; t += (Number(dt) || 0) * speed; if (t >= timeline.duration_s) { if (loop) t = t % timeline.duration_s; else { t = timeline.duration_s; playing = false; } } return this.state; },
      evaluate(eopts) { return evaluateTimeline(timeline, t, eopts); }
    };
  }

  const api = { INTERPOLATIONS, TRACK_KINDS, interpolate, createTimeline, sampleTrack, trackDisplacement, evaluateTimeline, validateTimeline, createPlayback };
  if (global.BRIDGEPARAMS25) global.BRIDGEPARAMS25.generic = Object.assign(global.BRIDGEPARAMS25.generic || {}, { kinematics: api });
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);