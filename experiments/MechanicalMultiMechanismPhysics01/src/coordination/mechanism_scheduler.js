/* MechanismScheduler (Stage 15 FIX) - the module that actually STOPS a mechanism.
 *
 * Why this file exists
 *   Before this fix the interlock only recorded violations. `ProcessStateMachine.permits` was
 *   computed every frame but the feeder kept following its own data clock, so `feed_during_index`
 *   produced a `FEED_ADVANCE_DURING_INDEX` record while the pusher really did advance into the
 *   transfer lane during indexing. Detecting a bad motion is not an interlock.
 *
 * What the scheduler does
 *   It owns two CLOCKS, one per mechanism:
 *       genevaClock(f)    in master-frame units, handed to GenevaKinematicBridge
 *       feedClock(f)      in master-frame units, handed to FeederClockBridge
 *   A clock advances by exactly one master frame per output frame, or it is HELD. Holding a clock
 *   is a time remap, not a freeze:
 *     * the pose is continuous (a held clock keeps the last pose; it never jumps),
 *     * the mechanism is never parked mid-motion (a Geneva index that has started is completed),
 *     * a hold is only opened at a motion boundary, where the mechanism is at rest by construction.
 *
 * Priority rules (the handshake)
 *   R1  Geneva may ENTER a moving segment only when the index permit is true. The permit already
 *       requires the feeder to be clear AND not advancing, so an index can never be requested
 *       while a feed stroke is in progress.
 *   R2  A Geneva segment, once entered, is completed: a pin in a slot cannot be stopped mid-index.
 *       Because of R1 the feeder is idle during that window, so nothing has to be frozen.
 *   R3  The feeder may advance only while the Geneva wheel is NOT moving during that frame.
 *       Retracting is always allowed (a withdrawing ram is never a collision risk).
 *   Consequence: holds open at rest boundaries only. `summary().mid_stroke_holds` is the audit
 *   number that proves it - it must stay 0.
 *
 * Requests
 *   `registerRequest()` queues a feed request that arrived in a forbidden window and
 *   `_resolveRequests()` stamps `resolved_frame` when the feed really starts to advance again.
 *   A request is therefore never "granted" by pretending; it is either executed later or left
 *   unresolved (reported as BLOCKED by the scenario layer).
 *
 * Determinism
 *   The clocks are pure functions of (previous clock, permit, data direction). No wall clock, no
 *   render rate, no randomness. `snapshot()`/`restore()` round-trip the whole scheduler state so a
 *   restored world continues with identical clocks.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.STAGE15_SCHEDULER = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function MechanismScheduler(opts) {
    opts = opts || {};
    if (!opts.config) throw new Error('MISSING_CONFIG');
    this.cfg = opts.config;
    this.reset();
  }

  MechanismScheduler.prototype.reset = function () {
    this.genevaClock = 0;
    this.feedClock = 0;
    this.genevaHolds = [];
    this.feedHolds = [];
    this.deferrals = [];
    this.requests = [];
    this._openGenevaHold = null;
    this._openFeedHold = null;
    this._openDeferral = null;
    this._prevFeedAdvance = false;
    this.framesGenevaHeld = 0;
    this.framesFeedHeld = 0;
    return this;
  };

  MechanismScheduler.prototype._run = function (list, openKey, frame, reason, impact) {
    var open = this[openKey];
    var tokens = String(reason).split(/[+|]/).filter(function (t) { return t.length > 0; });
    if (open && open.last_frame === frame - 1) {
      open.last_frame = frame;
      open.frames += 1;
      tokens.forEach(function (tok) {
        if (open.reasons.indexOf(tok) < 0) open.reasons.push(tok);
      });
      open.reason = open.reasons.join('+');
      return open;
    }
    var run = {
      from_frame: frame,
      last_frame: frame,
      frames: 1,
      reason: tokens.join('+'),
      reasons: tokens,
      impact: impact || null
    };
    list.push(run);
    this[openKey] = run;
    return run;
  };

  /**
   * Decide the clocks for output frame `frame` (one output frame = 5 physics substeps).
   *
   * @param {number} frame   the frame about to be simulated
   * @param {object} ctx
   *   genevaDataMoving   the frozen Geneva export moves during (clock, clock+1]
   *   genevaInMotion     the wheel already moved during the previous output frame
   *   indexPermit        ProcessStateMachine.permits.index from the previous frame
   *   indexReasons       why the permit was refused (for the deferral record)
   *   feedAdvancingNext  the feeder export would extend the pusher during (clock, clock+1]
   * @returns {{genevaAdvance:boolean, feedAdvance:boolean, genevaClock:number, feedClock:number,
   *            genevaHoldReason:?string, feedHoldReason:?string}}
   */
  MechanismScheduler.prototype.plan = function (frame, ctx) {
    ctx = ctx || {};
    var genevaAdvance = true, genevaHoldReason = null;

    if (ctx.genevaDataMoving) {
      if (ctx.genevaInMotion) {
        genevaAdvance = true;                       // R2: finish the segment, never park mid-index
      } else if (ctx.indexPermit) {
        genevaAdvance = true;                       // R1 satisfied
      } else {
        genevaAdvance = false;
        genevaHoldReason = (ctx.indexReasons && ctx.indexReasons.length)
          ? ctx.indexReasons.join('|') : 'INDEX_NOT_PERMITTED';
        this._run(this.deferrals, '_openDeferral', frame, genevaHoldReason, null);
        this.framesGenevaHeld += 1;
      }
    }
    if (genevaAdvance) this.genevaClock += 1;

    /* The wheel really moves during this output frame only if its export moves across the step that
     * was just granted. A held clock means "no motion", which is what the feeder gate reacts to. */
    var genevaWillMove = !!ctx.genevaDataMoving && genevaAdvance;

    var feedAdvance = true, feedHoldReason = null;
    if (ctx.feedAdvancingNext && genevaWillMove) {
      feedAdvance = false;                          // R3
      feedHoldReason = 'GENEVA_INDEXING';
      this._run(this.feedHolds, '_openFeedHold', frame, feedHoldReason,
        this._prevFeedAdvance ? 'MID_STROKE' : 'STROKE_START');
      this.framesFeedHeld += 1;
    }
    if (feedAdvance) {
      this.feedClock += 1;
      this._prevFeedAdvance = !!ctx.feedAdvancingNext;
      if (ctx.feedAdvancingNext) this._resolveRequests(frame);
    } else {
      this._prevFeedAdvance = false;
    }

    return {
      genevaAdvance: genevaAdvance,
      feedAdvance: feedAdvance,
      genevaClock: this.genevaClock,
      feedClock: this.feedClock,
      genevaHoldReason: genevaHoldReason,
      feedHoldReason: feedHoldReason,
      genevaWillMove: genevaWillMove
    };
  };

  /* ------------------------------------------------------------------ feed requests ------------ */

  /** Queue a feed request. A request made in a forbidden window stays unresolved until it runs. */
  MechanismScheduler.prototype.registerRequest = function (req) {
    this.requests.push(req);
    return req;
  };

  MechanismScheduler.prototype._resolveRequests = function (frame) {
    for (var i = 0; i < this.requests.length; i++) {
      var r = this.requests[i];
      if (r.deferred && r.resolved_frame === null) r.resolved_frame = frame;
    }
  };

  MechanismScheduler.prototype.pendingRequests = function () {
    return this.requests.filter(function (r) { return r.deferred && r.resolved_frame === null; });
  };

  /* ------------------------------------------------------------------ reporting ----------------- */

  MechanismScheduler.prototype.summary = function () {
    var midStroke = this.feedHolds.filter(function (h) { return h.impact === 'MID_STROKE'; });
    return {
      geneva_clock: this.genevaClock,
      feed_clock: this.feedClock,
      geneva_holds: this.genevaHolds.slice(),
      feed_holds: this.feedHolds.slice(),
      deferrals: this.deferrals.slice(),
      requests: this.requests.map(function (r) { return Object.assign({}, r); }),
      frames_geneva_held: this.framesGenevaHeld,
      frames_feed_held: this.framesFeedHeld,
      mid_stroke_holds: midStroke.length,
      unresolved_requests: this.pendingRequests().length
    };
  };

  MechanismScheduler.prototype.snapshot = function () {
    return {
      geneva_clock: this.genevaClock,
      feed_clock: this.feedClock,
      geneva_holds: JSON.parse(JSON.stringify(this.genevaHolds)),
      feed_holds: JSON.parse(JSON.stringify(this.feedHolds)),
      deferrals: JSON.parse(JSON.stringify(this.deferrals)),
      requests: JSON.parse(JSON.stringify(this.requests)),
      prev_feed_advance: this._prevFeedAdvance,
      frames_geneva_held: this.framesGenevaHeld,
      frames_feed_held: this.framesFeedHeld
    };
  };

  MechanismScheduler.prototype.restore = function (s) {
    this.genevaClock = s.geneva_clock;
    this.feedClock = s.feed_clock;
    this.genevaHolds = JSON.parse(JSON.stringify(s.geneva_holds));
    this.feedHolds = JSON.parse(JSON.stringify(s.feed_holds));
    this.deferrals = JSON.parse(JSON.stringify(s.deferrals));
    this.requests = JSON.parse(JSON.stringify(s.requests));
    this._prevFeedAdvance = s.prev_feed_advance;
    this.framesGenevaHeld = s.frames_geneva_held;
    this.framesFeedHeld = s.frames_feed_held;
    this._openGenevaHold = null;
    this._openFeedHold = null;
    this._openDeferral = null;
    if (this.feedHolds.length) this._openFeedHold = this.feedHolds[this.feedHolds.length - 1];
    if (this.genevaHolds.length) this._openGenevaHold = this.genevaHolds[this.genevaHolds.length - 1];
    if (this.deferrals.length) this._openDeferral = this.deferrals[this.deferrals.length - 1];
    return this;
  };

  /** Clock series helper: an array of per-frame clocks -> a piecewise linear clock function.
   *  The identity fast path is what keeps the nominal run bit-identical to the pre-fix baseline. */
  function clockSeries(clocks) {
    return function (frameFloat) {
      var f0 = Math.floor(frameFloat);
      var t = frameFloat - f0;
      var c0 = clocks[f0];
      if (c0 === undefined) c0 = clocks.length ? clocks[clocks.length - 1] : frameFloat;
      var c1 = clocks[f0 + 1];
      if (c1 === undefined) c1 = c0;
      if (c0 === f0 && c1 === f0 + 1) return frameFloat;   // 1:1 clock: identical arithmetic
      return c0 + (c1 - c0) * t;
    };
  }

  return { MechanismScheduler: MechanismScheduler, clockSeries: clockSeries };
});