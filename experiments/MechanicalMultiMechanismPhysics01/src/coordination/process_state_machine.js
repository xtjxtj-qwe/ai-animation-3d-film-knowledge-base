/* Process coordination state machine (Stage 15).
 *
 * What this module is
 *   A supervisor for the two-mechanism feed/index cycle. It decides NOTHING from the playback
 *   clock: every transition is driven by measured mechanism pose (Geneva wheel angle, pusher
 *   leading face + its per-frame rate) and measured physical workpiece state (position, speed,
 *   zone membership). Frame numbers appear only in the log for traceability.
 *
 * What it is allowed to do
 *   * grant / refuse an index start  -> MechanismScheduler HOLDS the Geneva clock when refused, so
 *     a refusal stops the wheel at its dwell pose instead of letting it creep
 *   * grant / refuse a feed stroke   -> the same scheduler HOLDS the feeder clock, so a stroke that
 *     arrives during an index is deferred to the next legal window (Stage 15 FIX; before the fix
 *     this refusal existed only as a flag and the pusher kept moving - see GAP-091)
 *   * record violations and a per-cycle verdict
 *
 * The permit is a PREDICTION on purpose: `FEEDER_ADVANCING` uses the commanded export direction
 * (`pusher.advancing_next`), so a stroke that is about to start already blocks the index. A purely
 * measured rate cannot see that, and an index that starts one frame before a stroke would then have
 * to be frozen mid-slot.
 *
 * Verdict vocabulary
 *   DELIVERED              part entered the receiver zone, settled, feeder safely retracted
 *   BLOCKED_NO_WORKPIECE   a feed stroke ran with no part in the transfer lane (never a success)
 *   BLOCKED_INCOMPLETE     a part was in the lane but did not settle in the receiver zone
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.STAGE15_FSM = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var STATES = Object.freeze({
    BOOT: 'BOOT',
    INDEXING: 'INDEXING',
    DWELL_READY: 'DWELL_READY',
    FEED_ADVANCE: 'FEED_ADVANCE',
    FEED_CONTACT: 'FEED_CONTACT',
    FEED_PUSH: 'FEED_PUSH',
    FEED_RETURN: 'FEED_RETURN',
    RETRACTED_SAFE: 'RETRACTED_SAFE'
  });

  function err(code, message, extra) {
    var e = new Error(message || code);
    e.code = code;
    if (extra) Object.keys(extra).forEach(function (k) { e[k] = extra[k]; });
    return e;
  }

  function ProcessStateMachine(opts) {
    opts = opts || {};
    if (!opts.config) throw new Error('MISSING_CONFIG');
    this.cfg = opts.config;
    this.reset();
  }

  ProcessStateMachine.prototype.reset = function () {
    this.state = STATES.BOOT;
    this.frame = -1;
    this.cycleIndex = -1;
    this.cycle = null;
    this.cycles = [];
    this.deliveredCount = 0;
    this.violations = [];
    this.indexStarts = [];
    this.transitions = [];
    this.delayFrames = 0;
    this.permits = { index: false, feed: false, index_reasons: [], feed_reasons: [] };
    this._dwellRun = 0;
    this._zoneEntryFrame = null;
    this._restRun = 0;
    this._violationLatch = {};
    this._lastPusherFace = null;
    this._lastAngle = null;
    this.workpieceEverSeen = false;
    return this;
  };

  ProcessStateMachine.prototype._setState = function (next, frame, info) {
    var prev = this.state;
    this.state = next;
    this.transitions.push({ frame: frame, from: prev, to: next, reason: (info && info.reason) || null });
  };

  ProcessStateMachine.prototype._violate = function (code, frame, detail) {
    // one record per contiguous occurrence keeps the log readable and the JSON small
    var key = code;
    if (this._violationLatch[key]) {
      this._violationLatch[key].last_frame = frame;
      this._violationLatch[key].count += 1;
      return this._violationLatch[key];
    }
    var v = { code: code, first_frame: frame, last_frame: frame, count: 1, detail: detail || null };
    this.violations.push(v);
    this._violationLatch[key] = v;
    return v;
  };

  ProcessStateMachine.prototype._startCycle = function (frame, wp) {
    this.cycleIndex += 1;
    this.cycle = {
      index: this.cycleIndex,
      start_frame: frame,
      /* A part already sitting in the receiver at cycle start was delivered by an EARLIER cycle.
       * This cycle can never claim it: delivery requires a transition into the zone during the
       * cycle (see the delivery block in observe()). */
      zone_at_start: !!(wp && wp.known && wp.in_zone),
      empty_stroke: null,
      contact_seen: false,
      contact_first_frame: null,
      delivered: false,
      zone_entry_frame: null,
      rest_confirmed_frame: null,
      zone_exit_frame: null,
      left_zone_after_delivery: false,
      stroke_start_frame: null,
      retracted_safe_frame: null,
      verdict: null,
      verdict_frame: null,
      verdict_trigger: null
    };
    this._zoneEntryFrame = null;
    this._restRun = 0;
    return this.cycle;
  };

  ProcessStateMachine.prototype._finalizeCycle = function (trigger, frame) {
    var c = this.cycle;
    if (!c || c.verdict) return c;
    if (c.delivered) c.verdict = 'DELIVERED';
    else if (c.empty_stroke === true) c.verdict = 'BLOCKED_NO_WORKPIECE';
    else c.verdict = 'BLOCKED_INCOMPLETE';
    c.verdict_frame = frame;
    c.verdict_trigger = trigger;
    if (c.verdict === 'DELIVERED') this.deliveredCount += 1;
    this.cycles.push(c);
    this.cycle = null;
    return c;
  };

  /**
   * One observation per output frame, taken AFTER the frame's physics substeps.
   * @param {object} o
   *   frame, geneva:{angle, moving, moving_deg}, pusher:{face, rate, gap_to_workpiece},
   *   workpiece: result of workpiece_zone.detect(), wheel_clearance_m
   */
  ProcessStateMachine.prototype.observe = function (o) {
    var self = this;
    var P = this.cfg.PROCESS;
    this.frame = o.frame;
    var wp = o.workpiece || { known: false, status: 'UNKNOWN' };
    var moving = !!o.geneva.moving;
    var face = o.pusher.face;
    var rate = o.pusher.rate;
    var gap = o.pusher.gap_to_workpiece;
    if (wp.known) this.workpieceEverSeen = true;

    /* ---- 1. mechanism phase ------------------------------------------------------------- */
    if (moving) {
      if (this.state !== STATES.INDEXING) {
        // A cycle that reaches an index start is judged here, before the index runs.
        this._finalizeCycle('INDEX_START', o.frame);
        if (!(face >= P.feeder_clear_face_x_m)) {
          this._violate('INDEX_WITHOUT_RETRACT', o.frame, { face: face, clear: P.feeder_clear_face_x_m });
        }
        this._setState(STATES.INDEXING, o.frame, { reason: 'GENEVA_MOVING' });
        this.indexStarts.push(o.frame);
      }
      this._dwellRun = 0;
    } else if (this.state === STATES.INDEXING) {
      this._dwellRun += 1;
      if (this._dwellRun >= P.dwell_confirm_frames) {
        this._setState(STATES.DWELL_READY, o.frame, { reason: 'GENEVA_AT_REST' });
        this._startCycle(o.frame, wp);
      }
    }

    /* ---- 2. feed stroke phase (only possible while the indexer is at rest) ---------------- */
    if (!moving) {
      var inFeedState = this.state === STATES.FEED_ADVANCE || this.state === STATES.FEED_CONTACT ||
                        this.state === STATES.FEED_PUSH || this.state === STATES.FEED_RETURN;
      if ((this.state === STATES.DWELL_READY || this.state === STATES.RETRACTED_SAFE) &&
          rate !== null && rate < -P.advance_rate_tol_m_per_frame) {
        if (this.cycle && this.cycle.empty_stroke === null) {
          this.cycle.empty_stroke = !(wp.known && wp.in_lane);
          this.cycle.stroke_start_frame = o.frame;
        }
        this._setState(STATES.FEED_ADVANCE, o.frame, { reason: 'PUSHER_ADVANCING' });
        inFeedState = true;
      }
      if (inFeedState) {
        if (this.cycle && gap !== null && gap !== undefined && gap <= P.contact_skin_m) {
          if (!this.cycle.contact_seen) {
            this.cycle.contact_seen = true;
            this.cycle.contact_first_frame = o.frame;
          }
          if (this.state === STATES.FEED_ADVANCE) {
            this._setState(STATES.FEED_CONTACT, o.frame, { reason: 'GEOMETRIC_CONTACT' });
          } else if (this.state === STATES.FEED_CONTACT && wp.known && wp.speed > 0.01) {
            this._setState(STATES.FEED_PUSH, o.frame, { reason: 'PART_MOVING_UNDER_CONTACT' });
          }
        }
        if (rate !== null && rate > P.advance_rate_tol_m_per_frame) {
          if (this.state !== STATES.FEED_RETURN) this._setState(STATES.FEED_RETURN, o.frame, { reason: 'PUSHER_RETRACTING' });
        }
        if (this.state === STATES.FEED_RETURN && face >= P.feeder_clear_face_x_m) {
          this._setState(STATES.RETRACTED_SAFE, o.frame, { reason: 'PUSHER_CLEAR' });
          if (this.cycle) this.cycle.retracted_safe_frame = o.frame;
        }
      } else if (this.state === STATES.FEED_RETURN && face >= P.feeder_clear_face_x_m) {
        this._setState(STATES.RETRACTED_SAFE, o.frame, { reason: 'PUSHER_CLEAR' });
      }
    }

    /* ---- 3. delivery evidence (geometry + rest, never the clock) --------------------------- */
    if (this.cycle && !this.cycle.zone_at_start) {
      if (wp.known && wp.in_zone) {
        if (this._zoneEntryFrame === null) {
          this._zoneEntryFrame = o.frame;
          if (this.cycle.zone_entry_frame === null) this.cycle.zone_entry_frame = o.frame;
        }
        if (!this.cycle.delivered) {
          if (wp.at_rest) {
            this._restRun += 1;
            if (this._restRun >= this.cfg.ZONE.rest_frames_required) {
              this.cycle.delivered = true;
              this.cycle.rest_confirmed_frame = o.frame;
            }
          } else {
            this._restRun = 0;
          }
        }
      } else if (wp.known && !wp.in_zone && this._zoneEntryFrame !== null && !this.cycle.delivered) {
        this.cycle.zone_exit_frame = o.frame;
        this._zoneEntryFrame = null;
        this._restRun = 0;
      }
      if (this.cycle.delivered && wp.known && !wp.in_zone) this.cycle.left_zone_after_delivery = true;
    } else if (this.cycle && this.cycle.zone_at_start && wp.known && !wp.in_zone) {
      this.cycle.left_zone_after_delivery = true;
    }

    /* ---- 4. violations ------------------------------------------------------------------- */
    if (moving && rate !== null && rate < -P.advance_rate_tol_m_per_frame && face < P.lane_x_m[1]) {
      this._violate('FEED_ADVANCE_DURING_INDEX', o.frame, { face: face, lane_entry_x: P.lane_x_m[1] });
    }
    if (wp.known && wp.in_allowed_region === false) {
      this._violate('PART_OUT_OF_ALLOWED_REGION', o.frame, { x: wp.x, y: wp.y });
    }
    if (!wp.known) {
      this._violate('WORKPIECE_STATE_UNKNOWN', o.frame, { reason: wp.reason });
    }
    if (o.wheel_clearance_m !== undefined && o.wheel_clearance_m !== null) {
      if (!isFinite(o.wheel_clearance_m) || o.wheel_clearance_m < 0) {
        this._violate('WHEEL_KEEPOUT_BREACH', o.frame, { clearance_m: o.wheel_clearance_m });
      }
    }

    /* ---- 5. permits for the NEXT frame --------------------------------------------------- */
    /* The index guard is about the FEEDER and about provable safety, not about a part waiting in
     * the lane: Stage 13 deliberately parks the pallet at the station while the wheel indexes, so
     * "part in lane" is not a refusal reason. What is refused:
     *   * feeder not clear of the transfer lane (the actual rule from the task book)
     *   * feeder is advancing, or the export says it is about to advance (Stage 15 FIX: this is
     *     what stops an index from starting one frame before a stroke, which used to end up as a
     *     mid-index feed conflict)
     *   * workpiece state unknown / unsafe (UNKNOWN is never treated as SAFE)
     *   * workpiece inside the Geneva keep-out band
     */
    var indexReasons = [];
    if (!wp.known) indexReasons.push('WORKPIECE_STATE_UNKNOWN');
    if (wp.known && wp.status !== 'SAFE') indexReasons.push('WORKPIECE_NOT_SAFE');
    if (!(face >= P.feeder_clear_face_x_m)) indexReasons.push('FEEDER_NOT_CLEAR');
    if ((rate !== null && rate < -P.advance_rate_tol_m_per_frame) || o.pusher.advancing_next === true) {
      indexReasons.push('FEEDER_ADVANCING');
    }
    if (o.wheel_clearance_m !== undefined &&
        (o.wheel_clearance_m === null || !isFinite(o.wheel_clearance_m) || o.wheel_clearance_m < 0)) {
      indexReasons.push('WHEEL_KEEPOUT');
    }
    this.permits = {
      index: indexReasons.length === 0,
      feed: !moving,
      index_reasons: indexReasons,
      feed_reasons: moving ? ['GENEVA_INDEXING'] : []
    };

    this._lastPusherFace = face;
    this._lastAngle = o.geneva.angle;
    return this.snapshot();
  };

  /** Guard used by tests / callers: an index start must be permitted and legal. */
  ProcessStateMachine.prototype.requestIndex = function () {
    if (!this.permits.index) {
      throw err('INDEX_NOT_PERMITTED', 'index refused: ' + this.permits.index_reasons.join(','), {
        reasons: this.permits.index_reasons.slice()
      });
    }
    if (this.state !== STATES.DWELL_READY && this.state !== STATES.RETRACTED_SAFE) {
      throw err('ILLEGAL_TRANSITION', 'index refused: state ' + this.state);
    }
    return true;
  };

  ProcessStateMachine.prototype.requestFeed = function () {
    if (this.state === STATES.INDEXING) throw err('FEED_NOT_PERMITTED', 'feed refused during indexing');
    return true;
  };

  ProcessStateMachine.prototype.snapshot = function () {
    return {
      frame: this.frame,
      state: this.state,
      cycle_index: this.cycleIndex,
      cycle: this.cycle ? JSON.parse(JSON.stringify(this.cycle)) : null,
      cycles: JSON.parse(JSON.stringify(this.cycles)),
      delivered_count: this.deliveredCount,
      violations: JSON.parse(JSON.stringify(this.violations)),
      index_starts: this.indexStarts.slice(),
      transitions: this.transitions.slice(),
      delay_frames: this.delayFrames,
      permits: JSON.parse(JSON.stringify(this.permits)),
      _dwell_run: this._dwellRun,
      _zone_entry_frame: this._zoneEntryFrame,
      _rest_run: this._restRun,
      _violation_latch: JSON.parse(JSON.stringify(this._violationLatch))
    };
  };

  ProcessStateMachine.prototype.restore = function (s) {
    this.frame = s.frame;
    this.state = s.state;
    this.cycleIndex = s.cycle_index;
    this.cycle = s.cycle ? JSON.parse(JSON.stringify(s.cycle)) : null;
    this.cycles = JSON.parse(JSON.stringify(s.cycles));
    this.deliveredCount = s.delivered_count;
    this.violations = JSON.parse(JSON.stringify(s.violations));
    this.indexStarts = s.index_starts.slice();
    this.transitions = s.transitions.slice();
    this.delayFrames = s.delay_frames;
    this.permits = JSON.parse(JSON.stringify(s.permits));
    this._dwellRun = s._dwell_run;
    this._zoneEntryFrame = s._zone_entry_frame;
    this._restRun = s._rest_run;
    this._violationLatch = JSON.parse(JSON.stringify(s._violation_latch || {}));
    return this;
  };

  return { ProcessStateMachine: ProcessStateMachine, STATES: STATES };
});