/* PhysicsFrameDriver (Stage 14, work packages B/C).
 *
 * Maps an absolute master frame to a deterministic number of fixed physics steps and gives
 * sequential, random and repeat access with NO leftover velocity/state:
 *
 *   master frame f  <=>  f * SUBSTEPS physics steps   (default 24 fps output, 120 Hz physics)
 *
 * Random/backward access is implemented as a residue-free REPLAY: the world is rebuilt from
 * its initial spec (or restored from a validated snapshot) and advanced to the requested
 * frame. We never teleport a DYNAMIC body to a cached transform and call it physics.
 *
 * The driver is engine-facing only. It does not know about Three.js; rendering reads
 * bodyStates() through PhysicsThreeAdapter.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./constants.js'));
  } else root.PHYS_DRIVER = factory(root.PHYS_CONST);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C) {
  'use strict';

  function PhysicsFrameDriver(opts) {
    opts = opts || {};
    if (!opts.manager) throw new Error('MISSING_MANAGER: PhysicsFrameDriver requires a PhysicsWorldManager');
    this.manager = opts.manager;
    this.fps = opts.fps || C.TIMING.OUTPUT_FPS;
    this.substeps = opts.substeps || C.TIMING.SUBSTEPS_PER_FRAME;
    this.maxFrames = opts.maxFrames || 144;
    /**
     * kinematicProvider(masterFrameFloat) -> { bodyId: {translation:[x,y,z], rotation:[x,y,z,w]} }
     * Called once per physics substep with an interpolated frame so position-based kinematic
     * bodies move smoothly instead of jumping once per output frame.
     */
    this.kinematicProvider = opts.kinematicProvider || null;
    this.snapshots = opts.snapshots || null;
    /**
     * Optional callback after EVERY fixed physics substep:
     *   onStep({ step, frameTo, continuousFrame, manager })
     * Used by experiments that need sub-step contact geometry that the engine's
     * broadphase collision events do not precisely represent (see contact_geometry.js).
     */
    this.onStep = typeof opts.onStep === 'function' ? opts.onStep : null;

    this.currentFrame = 0;
    this.frameLog = []; // per-output-frame event summaries for the last run
    this._lastFrameEvents = { started: [], ended: [] };
  }

  PhysicsFrameDriver.prototype._applyKinematicTargets = function (continuousFrame) {
    if (!this.kinematicProvider) return;
    var targets = this.kinematicProvider(continuousFrame) || {};
    var self = this;
    Object.keys(targets).forEach(function (id) {
      var t = targets[id];
      if (t.translation) {
        self.manager.setKinematicTarget(id, t.translation, t.rotation || null);
      } else if (t.linearVelocity) {
        self.manager.setKinematicVelocity(id, t.linearVelocity);
      }
    });
  };

  /** Rebuild the world to master frame 0 and sync initial kinematic poses. */
  PhysicsFrameDriver.prototype.reset = function () {
    // Prefer an explicit frame-0 snapshot (captured after initial target sync) if present;
    // otherwise rebuild from serializable specs.
    if (this.snapshots && this.snapshots.has(0)) {
      this.snapshots.restore(0);
    } else {
      this.manager.rebuild();
    }
    this.currentFrame = 0;
    this.frameLog = [];
    this._lastFrameEvents = { started: [], ended: [] };
    this._applyKinematicTargets(0);
    return this.evaluate(0, { record: false });
  };

  /**
   * Advance exactly one output frame (substeps fixed physics steps).
   * Kinematic targets are sampled at the END of each substep interval: while advancing
   * (f-1) -> f, substep k uses continuous frame (f-1) + k/substeps.
   */
  PhysicsFrameDriver.prototype.advanceOneFrame = function () {
    var from = this.currentFrame;
    var to = from + 1;
    if (to > this.maxFrames) {
      var e = new Error('FRAME_OUT_OF_RANGE: ' + to + ' > maxFrames ' + this.maxFrames);
      e.code = 'FRAME_OUT_OF_RANGE';
      throw e;
    }
    var started = [], ended = [];
    for (var k = 1; k <= this.substeps; k++) {
      var alpha = from + k / this.substeps;
      this._applyKinematicTargets(alpha);
      var drained = this.manager.step(to);
      if (this.onStep) {
        this.onStep({
          step: this.manager.stepIndex - 1,
          frameTo: to,
          continuousFrame: alpha,
          manager: this.manager,
          drained: drained
        });
      }
      started.push.apply(started, drained.started);
      ended.push.apply(ended, drained.ended);
    }
    this.currentFrame = to;
    this._lastFrameEvents = { started: started, ended: ended };
    var summary = {
      frame: to,
      physicsSteps: this.manager.stepIndex,
      collisionStarted: started.length,
      collisionEnded: ended.length
    };
    this.frameLog.push(summary);
    return this.evaluate(to, { record: false, events: { started: started, ended: ended } });
  };

  PhysicsFrameDriver.prototype.evaluate = function (frame, opts) {
    opts = opts || {};
    var states = this.manager.allBodyStates();
    var bodies = {};
    states.forEach(function (s) { bodies[s.id] = s; });
    return {
      frame: frame,
      time_s: frame / this.fps,
      physics_step: this.manager.stepIndex,
      substeps_per_frame: this.substeps,
      bodies: bodies,
      events: opts.events || this._lastFrameEvents
    };
  };

  /**
   * Absolute frame access.
   * @param {number} target integer master frame in [0,maxFrames]
   * @param {object} [mode]
   *   mode.replay=true      always rebuild + replay (fresh-world verification)
   *   mode.useSnapshots=true allow restoring nearest snapshot for forward replay
   */
  PhysicsFrameDriver.prototype.gotoFrame = function (target, mode) {
    mode = mode || {};
    if (typeof target !== 'number' || !isFinite(target) || Math.floor(target) !== target) {
      var e0 = new Error('INVALID_FRAME: target must be an integer, got ' + target);
      e0.code = 'INVALID_FRAME';
      throw e0;
    }
    if (target < 0 || target > this.maxFrames) {
      var e1 = new Error('FRAME_OUT_OF_RANGE: ' + target + ' not in [0,' + this.maxFrames + ']');
      e1.code = 'FRAME_OUT_OF_RANGE';
      throw e1;
    }

    // Idempotent only for the live current frame; callers verifying repeatability across
    // independent accesses use replay=true (fresh world), not this shortcut.
    if (!mode.replay && target === this.currentFrame) {
      return this.evaluate(target);
    }

    var baseFrame = 0;
    var restoredFromSnapshot = false;
    if (!mode.replay && mode.useSnapshots && this.snapshots) {
      var sf = this.snapshots.nearestAtOrBefore(target);
      if (sf !== null && sf < target) {
        this.snapshots.restore(sf);
        this.currentFrame = sf;
        baseFrame = sf;
        restoredFromSnapshot = true;
      }
    }

    if (!restoredFromSnapshot && (mode.replay || target < this.currentFrame ||
        (target === 0 && this.currentFrame !== 0))) {
      // Backward/random access or explicit replay: residue-free rebuild.
      if (this.snapshots && this.snapshots.has(0) && !mode.ignoreFrameZeroSnapshot) {
        this.snapshots.restore(0);
        this.currentFrame = 0;
      } else {
        this.manager.rebuild();
        this.currentFrame = 0;
      }
      this.frameLog = [];
      this._applyKinematicTargets(0);
    }

    while (this.currentFrame < target) this.advanceOneFrame();
    // target < currentFrame cannot happen after the rebuild branch (we reset to 0).
    return this.evaluate(target);
  };

  /** Sequential walk 0..maxFrames (or to `until`), returning per-frame evaluations. */
  PhysicsFrameDriver.prototype.walk = function (until) {
    var end = until === undefined ? this.maxFrames : until;
    this.reset();
    var frames = [this.evaluate(0)];
    while (this.currentFrame < end) frames.push(this.advanceOneFrame());
    return frames;
  };

  return { PhysicsFrameDriver: PhysicsFrameDriver };
});
