/* Process coordination + interlock (Stage 13).
 *
 * The station runs one process: the indexer indexes a rotary table and the feeder loads a
 * pallet into the slot that the index presents. The interlock is not a colour on screen -
 * it is a state machine over MEASURED facts:
 *
 *   facts per master frame (all read from exported frame data)
 *     indexer phase      'index' | 'dwell'
 *     feeder slider x    metres, mechanism output
 *     feeder dx          x(f) - x(f-1)   (mechanism-local, reported only)
 *     pusher dclearance  clearance(f) - clearance(f-1)  (drives FEEDING vs RETRACTING)
 *     pusher clearance   radial distance of the pusher face outboard of the station
 *     payload mode/pos   from PayloadCarrier (fed | carried)
 *
 *   states
 *     INDEXING    indexer phase == 'index'
 *     DWELL       indexer at rest, feeder still clear of the transfer envelope
 *     FEEDING     feeder inside the envelope and moving towards the station
 *     RETRACTING  feeder inside the envelope and moving away
 *     READY       feeder clear again -> indexing may start
 *     INTERLOCKED  any rule violated; the run is refused in strict mode
 *
 * Rules (each has a stable code, the frame, and both instance ids)
 *   R1 INTERLOCK_FEED_DURING_INDEX          indexing while clearance < face_clear_m
 *   R2 INTERLOCK_INDEX_START_NOT_RETRACTED  an index window starts with the feeder not clear
 *   R3 INTERLOCK_PAYLOAD_PUSHED_DURING_INDEX payload moved by the pusher while indexing
 *   R4 INTERLOCK_ILLEGAL_TRANSITION         state sequence outside the legal graph
 *   R5 INTERLOCK_MISSING_STATE              facts unavailable / non-finite -> refuse, never guess
 *   R6 INTERLOCK_MISSING_MECHANISM          an instance the process needs is absent
 *
 * R1/R3/R5 are stateless (safe under random access). R2/R4 need the sequential walk, which
 * this module also provides; the walk is a pure function of the timeline (no runtime state
 * is fed back into the scene).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ProcessInterlock = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var LEGAL = {
    START: ['INDEXING', 'DWELL'],
    INDEXING: ['DWELL'],
    DWELL: ['FEEDING', 'READY'],
    FEEDING: ['RETRACTING'],
    RETRACTING: ['READY', 'FEEDING'],
    READY: ['INDEXING'],
    INTERLOCKED: []
  };

  function create(opts) {
    opts = opts || {};
    var cfg = opts.process;
    var timeline = opts.timeline;
    var carrier = opts.carrier;
    if (!cfg) throw new Error('process config required');
    if (!timeline) throw new Error('timeline required');
    if (!carrier) throw new Error('payload carrier required');

    var indexerId = cfg.indexer_instance;
    var feederId = cfg.feeder_instance;
    // Radial clearance the pusher face must keep outboard of the station. Expressed as a
    // length (not a local slider coordinate) so it stays meaningful for any mounting, and
    // measured through the carrier, which owns the push axis.
    var clearMin = cfg.face_clear_m;

    function violation(code, frame, detail, extra) {
      var v = {
        code: code, frame: frame, time_s: frame / timeline.fps,
        instance_ids: [indexerId, feederId], detail: detail
      };
      if (extra) Object.keys(extra).forEach(function (k) { v[k] = extra[k]; });
      return v;
    }

    /** Raw facts for one master frame. Throws nothing; reports 'missing' instead. */
    function facts(frame) {
      var out = { frame: frame, phase: null, slider_x: null, dx: null,
                  clearance: null, dclearance: null,
                  payload_mode: null, payload: null, ok: true, problems: [] };
      var idx, fed;
      try { idx = timeline.dataFrameFor(indexerId, frame); }
      catch (e) { out.ok = false; out.problems.push('indexer: ' + e.code); }
      try { fed = timeline.dataFrameFor(feederId, frame); }
      catch (e) { out.ok = false; out.problems.push('feeder: ' + e.code); }
      if (idx) {
        var mech = idx.frame_state.mechanism;
        out.phase = mech.phase;
        var wheel = mech.parts && mech.parts.geneva_wheel;
        out.wheel_angle_deg = wheel ? (wheel.angle_rad || 0) * 180 / Math.PI : null;
        out.indexer_data_frame = idx.data_frame;
      }
      if (fed) {
        var mp = fed.frame_state.mechanism.motion_parameters || {};
        out.slider_x = mp.slider_x_m;
        out.feeder_data_frame = fed.data_frame;
        if (frame > 0) {
          try {
            var prev = timeline.dataFrameFor(feederId, frame - 1);
            out.dx = mp.slider_x_m -
                     prev.frame_state.mechanism.motion_parameters.slider_x_m;
          } catch (e) { out.ok = false; out.problems.push('feeder prev: ' + e.code); }
        } else {
          out.dx = 0;
        }
      }
      var p = carrier.poseAt(frame);
      out.payload = p;
      out.payload_mode = p.mode;
      try {
        out.clearance = carrier.clearanceAt(frame);
        // Direction of travel must be read from the clearance, not from the mechanism-local
        // slider x: a 180 deg mounting reverses the local sign but not the physics.
        out.dclearance = frame > 0
          ? out.clearance - carrier.clearanceAt(frame - 1)
          : 0;
      } catch (e) { out.ok = false; out.problems.push('clearance: ' + (e.code || e.message)); }

      if (out.phase !== 'index' && out.phase !== 'dwell') {
        out.ok = false; out.problems.push('unknown indexer phase ' + JSON.stringify(out.phase));
      }
      if (typeof out.slider_x !== 'number' || !isFinite(out.slider_x)) {
        out.ok = false; out.problems.push('slider x not finite');
      }
      if (typeof out.dx !== 'number' || !isFinite(out.dx)) {
        out.ok = false; out.problems.push('slider dx not finite');
      }
      if (typeof out.clearance !== 'number' || !isFinite(out.clearance)) {
        out.ok = false; out.problems.push('pusher clearance not finite');
      }
      if (typeof out.dclearance !== 'number' || !isFinite(out.dclearance)) {
        out.ok = false; out.problems.push('pusher clearance rate not finite');
      }
      return out;
    }

    /** True when the pusher face is far enough outboard that indexing may start. */
    function feederClear(f) { return f.clearance >= clearMin; }

    /** Stateless classification: needs no history, so random access is safe. */
    function classifyStateless(f) {
      if (!f.ok) return 'INTERLOCKED';
      if (f.phase === 'index') return 'INDEXING';
      return null;    // dwell: FEEDING / RETRACTING / DWELL / READY need dx + history
    }

    /** Stateless rules (R1, R3, R5). Safe to call on any single frame. */
    function checkStateless(frame) {
      var f = facts(frame);
      var out = [];
      if (!f.ok) {
        out.push(violation('INTERLOCK_MISSING_STATE', frame,
          'coordination facts unavailable: ' + f.problems.join('; '),
          { facts: { phase: f.phase, slider_x: f.slider_x, dx: f.dx } }));
        return { facts: f, violations: out, state: 'INTERLOCKED' };
      }
      if (f.phase === 'index' && !feederClear(f)) {
        out.push(violation('INTERLOCK_FEED_DURING_INDEX', frame,
          'indexer is indexing while the pusher face is only ' +
          f.clearance.toFixed(6) + ' m outboard of the station (need ' + clearMin + ' m)',
          { clearance_m: f.clearance, face_clear_m: clearMin, slider_x: f.slider_x }));
      }
      if (f.phase === 'index' && f.payload_mode === 'fed') {
        var prev = frame > 0 ? carrier.poseAt(frame - 1) : null;
        if (prev && prev.mode === 'fed' && f.payload.position[0] < prev.position[0] - 1e-12) {
          out.push(violation('INTERLOCK_PAYLOAD_PUSHED_DURING_INDEX', frame,
            'payload advanced by the pusher during indexing: x ' + prev.position[0].toFixed(6) +
            ' -> ' + f.payload.position[0].toFixed(6),
            { payload_x: f.payload.position[0], previous_x: prev.position[0] }));
        }
      }
      return { facts: f, violations: out,
               state: out.length ? 'INTERLOCKED' : (f.phase === 'index' ? 'INDEXING' : 'DWELL') };
    }

    /**
     * Sequential walk: derives the flat state sequence, checks R2/R4 and the stateless rules
     * on every frame. Pure function of the timeline.
     */
    function walk() {
      var events = [];
      var violations = [];
      var prevState = 'START';
      var prevFacts = null;
      var hasFedThisDwell = false;
      var transitions = [];
      var counts = {};
      // Once a frame is refused the run is over: cascading transition errors would bury the
      // root cause, so only the FIRST interlocked state emits a transition record.
      var locked = false;

      for (var f = 0; f < timeline.total_frames; f++) {
        var factsF = facts(f);
        var state;

        if (!factsF.ok) {
          state = 'INTERLOCKED';
          violations.push(violation('INTERLOCK_MISSING_STATE', f,
            'coordination facts unavailable: ' + factsF.problems.join('; ')));
        } else if (factsF.phase === 'index') {
          state = 'INDEXING';
          hasFedThisDwell = false;
          if (!feederClear(factsF)) {
            violations.push(violation('INTERLOCK_FEED_DURING_INDEX', f,
              'indexing with the pusher face only ' + factsF.clearance.toFixed(6) +
              ' m outboard of the station (need ' + clearMin + ' m)',
              { clearance_m: factsF.clearance, face_clear_m: clearMin,
                slider_x: factsF.slider_x }));
          }
          if (prevFacts && prevFacts.phase === 'dwell' && !feederClear(prevFacts)) {
            violations.push(violation('INTERLOCK_INDEX_START_NOT_RETRACTED', f,
              'index window starts while the pusher face was only ' +
              prevFacts.clearance.toFixed(6) + ' m outboard of the station',
              { clearance_m: prevFacts.clearance, face_clear_m: clearMin,
                slider_x: prevFacts.slider_x }));
          }
          if (factsF.payload_mode === 'fed' && prevFacts && prevFacts.payload &&
              prevFacts.payload.mode === 'fed' &&
              factsF.payload.position[0] < prevFacts.payload.position[0] - 1e-12) {
            violations.push(violation('INTERLOCK_PAYLOAD_PUSHED_DURING_INDEX', f,
              'payload advanced by the pusher during indexing',
              { payload_x: factsF.payload.position[0] }));
          }
        } else {
          // dwell: sub-state from the feeder only
          if (!feederClear(factsF)) {
            state = factsF.dclearance < 0 ? 'FEEDING' : 'RETRACTING';
            if (state === 'FEEDING') hasFedThisDwell = true;
          } else {
            state = hasFedThisDwell ? 'READY' : 'DWELL';
          }
        }

        if (state !== 'INTERLOCKED' && !locked) {
          var legal = LEGAL[prevState] || [];
          if (legal.indexOf(state) === -1 && state !== prevState) {
            violations.push(violation('INTERLOCK_ILLEGAL_TRANSITION', f,
              'transition ' + prevState + ' -> ' + state + ' is not in the legal graph',
              { from: prevState, to: state, legal_from_here: legal.slice() }));
            state = 'INTERLOCKED';
          }
        }
        if (state === 'INTERLOCKED') locked = true;
        if (state !== prevState) transitions.push({ frame: f, from: prevState, to: state });
        counts[state] = (counts[state] || 0) + 1;

        events.push({
          frame: f, time_s: f / timeline.fps, state: state,
          indexer_phase: factsF.phase,
          feeder_data_frame: factsF.feeder_data_frame,
          slider_x_m: factsF.slider_x, slider_dx_m: factsF.dx,
          clearance_m: factsF.clearance, clearance_rate_m: factsF.dclearance,
          clearance_m: factsF.clearance,
          feeder_clear: factsF.ok ? feederClear(factsF) : null,
          payload_mode: factsF.payload_mode,
          payload_position_m: factsF.payload ? factsF.payload.position.map(round9) : null,
          wheel_angle_deg: factsF.wheel_angle_deg === undefined ? null : factsF.wheel_angle_deg
        });

        prevState = state;
        prevFacts = factsF;
      }

      var byCode = {};
      violations.forEach(function (v) { byCode[v.code] = (byCode[v.code] || 0) + 1; });

      return {
        ok: violations.length === 0,
        frames: timeline.total_frames,
        states: counts,
        transitions: transitions,
        violations: violations,
        violations_by_code: byCode,
        events: events,
        thresholds: { face_clear_m: clearMin },
        payload: { delivered_frame: carrier.delivered_frame },
        note: 'R1/R3/R5 are stateless; R2/R4 come from this sequential walk.'
      };
    }

    /** Strict gate used by the scene manager: refuse a frame whose facts break a rule. */
    function assertFrame(frame) {
      var r = checkStateless(frame);
      if (r.violations.length) {
        var err = new Error('interlock refused frame ' + frame + ': ' +
          r.violations.map(function (v) { return v.code; }).join(', '));
        err.name = 'ProcessInterlockError';
        err.code = 'PROCESS_INTERLOCK';
        err.frame = frame;
        err.violations = r.violations;
        throw err;
      }
      return r;
    }

    /** Pure transition check - usable on its own, and by the negative tests. */
    function checkTransition(from, to) {
      var legal = LEGAL[from];
      if (!legal) {
        return { ok: false, from: from, to: to, legal: [],
                 reason: 'unknown source state ' + JSON.stringify(from) };
      }
      if (from === to) return { ok: true, from: from, to: to, legal: legal.slice(), self: true };
      return { ok: legal.indexOf(to) !== -1, from: from, to: to, legal: legal.slice() };
    }

    return {
      facts: facts,
      classifyStateless: classifyStateless,
      checkStateless: checkStateless,
      checkTransition: checkTransition,
      walk: walk,
      assertFrame: assertFrame,
      face_clear_m: clearMin,
      legal_graph: LEGAL
    };
  }

  function round9(v) { return Math.round(v * 1e9) / 1e9; }

  return { create: create, LEGAL: LEGAL };
});
