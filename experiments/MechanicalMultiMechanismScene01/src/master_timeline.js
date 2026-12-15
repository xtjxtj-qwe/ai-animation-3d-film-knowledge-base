/* Master timeline (Stage 13).
 *
 * ONE clock for the whole station. A master frame index is mapped to a data frame index
 * for every instance through an explicit, inspectable mapping:
 *
 *     data_frame = master_frame * speed + offset_frames      (speed defaults to 1)
 *
 * Why not start both at 0: the Stage-12 exports differ in crank speed (indexer 150 deg/s,
 * feeder 120 deg/s); Stage 13 re-samples the feeder at 150 deg/s from the same solve, so one
 * master frame advances both cranks and only a constant offset is free - derived from the
 * index windows, not taste: IDX speed 1 / offset 0, FEED speed 1 / offset_frames = 29
 * (config). Windows 0..14 / 58..72 / 116..129 open at feeder frame 29 / 87 / 145 =
 * 81.25 / 83.75 / 86.25 deg past TDC (feeder frame 16 = master -13): already retracting.
 *
 * Guarantees
 *   * pure: evaluate(f) depends on f only - no cursor, no accumulated time;
 *   * total: every master frame in [0, total-1] maps to an in-range data frame, and an
 *     out-of-range mapping throws instead of silently clamping (a wrong mapping must be a
 *     loud configuration error, not a mechanism that freezes);
 *   * reproducible random lists: delegates the LCG to the Stage-12 TimelineController so
 *     the browser QA and the Node tests sample the SAME frames for the same seed.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MasterTimeline = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var root = globalThis;

  function fail(code, detail) {
    var err = new Error(code + ': ' + detail);
    err.name = 'MasterTimelineError';
    err.code = code;
    err.detail = detail;
    return err;
  }

  function create(opts) {
    opts = opts || {};
    var fps = opts.fps || 24;
    var total = opts.total_frames || 144;
    var instances = (opts.instances || []).map(function (i) {
      var tm = i.time_map || {};
      var speed = tm.speed === undefined ? 1 : Number(tm.speed);
      var offset = tm.offset_frames === undefined ? 0 : Number(tm.offset_frames);
      if (!isFinite(speed) || speed <= 0) throw fail('INVALID_TIME_MAP', 'speed must be > 0');
      if (!isFinite(offset)) throw fail('INVALID_TIME_MAP', 'offset must be finite');
      if (!i.data || !i.data.frames || !i.data.frames.length) {
        throw fail('MISSING_INSTANCE_DATA', 'instance ' + i.id + ' has no frame data');
      }
      return { id: i.id, data: i.data, speed: speed, offset: offset,
               data_total: i.data.total_frames || i.data.frames.length };
    });

    if (!instances.length) throw fail('NO_INSTANCES', 'timeline requires at least one instance');

    var byId = {};
    instances.forEach(function (i) { byId[i.id] = i; });

    var TC = root.TimelineController;
    var sampler = TC ? TC.create({ fps: fps, total_frames: total }) : null;

    function clampFrame(f) {
      if (typeof f !== 'number' || !isFinite(f)) throw fail('INVALID_FRAME', 'frame must be finite');
      return Math.max(0, Math.min(total - 1, Math.floor(f)));
    }

    /** Exact (possibly fractional) data frame for one instance at one master frame. */
    function rawDataFrame(id, masterFrame) {
      var inst = byId[id];
      if (!inst) throw fail('UNKNOWN_INSTANCE', 'no instance ' + id + ' on this timeline');
      return masterFrame * inst.speed + inst.offset;
    }

    function dataFrameFor(id, masterFrame) {
      var inst = byId[id];
      var raw = rawDataFrame(id, masterFrame);
      var idx = Math.round(raw);
      if (idx < 0 || idx > inst.data_total - 1) {
        throw fail('TIME_MAP_OUT_OF_RANGE',
                   'instance ' + id + ' needs data frame ' + idx + ' (raw ' + raw.toFixed(3) +
                   ') at master frame ' + masterFrame + '; data has 0..' + (inst.data_total - 1) +
                   ' - fix time_map or export a longer range');
      }
      return { data_frame: idx, raw: raw, offset_error_frames: Math.abs(raw - idx),
               frame_state: inst.data.frames[idx] };
    }

    /**
     * Evaluate one master frame.
     * @returns {object} absolute, per-instance frame states + coordination facts
     */
    function evaluate(masterFrame) {
      var f = clampFrame(masterFrame);
      var out = {
        master_frame_index: f,
        time_s: f / fps,
        fps: fps,
        total_frames: total,
        instances: {},
        indexer_phase: null
      };
      var maxOffsetError = 0;
      instances.forEach(function (inst) {
        var m = dataFrameFor(inst.id, f);
        maxOffsetError = Math.max(maxOffsetError, m.offset_error_frames);
        out.instances[inst.id] = {
          instance_id: inst.id,
          data_frame: m.data_frame,
          time_s: m.frame_state.time_s,
          frame_state: m.frame_state,
          phase: m.frame_state.mechanism && m.frame_state.mechanism.phase
        };
        if (out.indexer_phase === null && m.frame_state.mechanism &&
            m.frame_state.mechanism.phase) {
          out.indexer_phase = m.frame_state.mechanism.phase;
        }
      });
      out.max_offset_error_frames = maxOffsetError;
      return out;
    }

    function sampleFrames(count, seed) {
      if (sampler) return sampler.sampleFrames(count, seed);
      throw fail('MISSING_SAMPLER', 'TimelineController is required for reproducible sampling');
    }

    function allFrames() {
      var out = [];
      for (var i = 0; i < total; i++) out.push(i);
      return out;
    }

    /** Proof that the mapping is total (no clamping anywhere). */
    function coverage() {
      var out = {};
      instances.forEach(function (inst) {
        var lo = rawDataFrame(inst.id, 0);
        var hi = rawDataFrame(inst.id, total - 1);
        out[inst.id] = {
          speed: inst.speed,
          offset_frames: inst.offset,
          data_total_frames: inst.data_total,
          first_master_frame_maps_to: Math.round(lo),
          last_master_frame_maps_to: Math.round(hi),
          in_range: Math.round(lo) >= 0 && Math.round(hi) <= inst.data_total - 1,
          unused_data_frames: inst.data_total - (Math.round(hi) - Math.round(lo) + 1)
        };
      });
      out.all_in_range = Object.keys(out).every(function (k) {
        return out[k] && out[k].in_range !== undefined ? out[k].in_range : true;
      });
      return out;
    }

    /**
     * Index windows measured from the indexer's own exported data - never assumed.
     * @returns [{start, end, length, mid_frame, start_s, end_s, mid_s}]
     */
    function indexWindows(indexerId, phaseName) {
      var inst = byId[indexerId];
      if (!inst) throw fail('UNKNOWN_INSTANCE', 'no indexer ' + indexerId);
      var phase = phaseName || 'index';
      var windows = [], cur = null;
      inst.data.frames.forEach(function (fr, i) {
        var p = fr.mechanism && fr.mechanism.phase;
        if (p === phase) {
          if (!cur) cur = { start: i, end: i };
          else cur.end = i;
        } else if (cur) { windows.push(cur); cur = null; }
      });
      if (cur) windows.push(cur);
      return windows.map(function (w) {
        var mid = (w.start + w.end) / 2;
        return {
          start: w.start, end: w.end, length: w.end - w.start + 1,
          mid_frame: mid,
          start_s: w.start / fps, end_s: w.end / fps, mid_s: mid / fps
        };
      });
    }

    function report(indexerId) {
      var cov = coverage();
      var rep = {
        fps: fps,
        total_frames: total,
        duration_s: total / fps,
        mapping_rule: 'data_frame = round(master_frame * speed + offset_frames)',
        instances: {},
        coverage: cov
      };
      instances.forEach(function (inst) {
        rep.instances[inst.id] = {
          speed: inst.speed,
          offset_frames: inst.offset,
          source_frames: inst.data_total,
          source_fps: inst.data.fps,
          crank_deg_per_s: inst.data.frames.length > 1
            ? Math.round(Math.abs(inst.data.frames[1].mechanism.input_state.input_angle_rad -
                inst.data.frames[0].mechanism.input_state.input_angle_rad) * 180 / Math.PI * fps * 1e6) / 1e6
            : null
        };
      });
      if (indexerId) {
        rep.index_windows = indexWindows(indexerId).map(function (w) {
          return { start: w.start, end: w.end, length: w.length, mid_frame: w.mid_frame };
        });
      }
      return rep;
    }

    function mapTable() {
      var rows = [];
      for (var f = 0; f < total; f++) {
        var row = { master_frame: f, time_s: f / fps, data_frames: {} };
        instances.forEach(function (inst) {
          row.data_frames[inst.id] = Math.round(rawDataFrame(inst.id, f));
        });
        rows.push(row);
      }
      return rows;
    }

    return {
      fps: fps,
      total_frames: total,
      duration_s: total / fps,
      instance_ids: instances.map(function (i) { return i.id; }),
      clampFrame: clampFrame,
      dataFrameFor: dataFrameFor,
      rawDataFrame: rawDataFrame,
      evaluate: evaluate,
      sampleFrames: sampleFrames,
      allFrames: allFrames,
      coverage: coverage,
      indexWindows: indexWindows,
      report: report,
      mapTable: mapTable
    };
  }

  return { create: create };
});
