/* MultiMechanismPhysicsRuntime (Stage 15) - the whole data path in one place.
 *
 *   Master Timeline (frozen Stage 13/11 data)
 *     -> mechanism kinematics (frozen exports, read-only)
 *     -> mechanism coordination (ProcessStateMachine: permits, delay, verdicts)
 *     -> kinematic rigid bodies (pusher, Geneva wheel)
 *     -> Rapier world (fixed 1/120 s step, 5 substeps per 24 fps frame)
 *     -> dynamic workpieces (never teleported by this file)
 *     -> physics state validation (OBB classifier + per-frame scene validator)
 *     -> Three.js (one-way snapshot of body states, see scene/multi_mechanism_physics.js)
 *
 * Deterministic access
 *   reset()        rebuild every body from its spec (no residue)
 *   gotoFrame(f)   replay from a fresh world; {replay:true} forces it
 *   snapshot()     engine bytes + process state, restored by restore()
 *
 * Interlock (Stage 15 FIX)
 *   MechanismScheduler owns two clocks (Geneva, feeder). A refused step HOLDS a clock instead of
 *   letting the mechanism keep following its export, so `permits` has a real behavioural effect:
 *   no stroke starts during an index, no index starts before the feeder is clear and retracting.
 *   Holds open only at motion boundaries; no mechanism is ever frozen mid-stroke, no pose jumps,
 *   and the dynamic workpiece is still moved by Rapier only.
 *
 * Deliberate boundaries
 *   * The runtime never writes a dynamic body transform. Only kinematic targets are set.
 *   * The runtime does not know Three.js. Rendering reads `states` / `trace`.
 *   * Interlock refusals act on the two kinematic clocks, never on the dynamic workpiece.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('../coordination/process_state_machine.js'),
      require('../coordination/workpiece_zone.js'),
      require('../coordination/mechanism_scheduler.js'),
      require('../adapters/feeder_clock_bridge.js'),
      require('../validation/scene_validator.js'),
      require('../validation/obb.js')
    );
  } else {
    root.STAGE15_RUNTIME = factory(root.STAGE15_FSM, root.STAGE15_ZONE, root.STAGE15_SCHEDULER,
      root.STAGE15_FEEDER_CLOCK, root.STAGE15_VALIDATOR, root.STAGE15_OBB);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (FSMMod, ZoneMod, SchedMod, FeederClockMod, ValMod, OBB) {
  'use strict';

  var D2R = Math.PI / 180, R2D = 180 / Math.PI;

  function fnv1a(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return ('00000000' + h.toString(16)).slice(-8);
  }

  function q(n) {
    if (typeof n !== 'number' || !isFinite(n)) return 'x';
    return n.toFixed(9);
  }

  /**
   * @param {object} opts
   *   rapier         Rapier module (Node: require('@dimforge/rapier3d-compat'), browser: ESM import)
   *   deps           { PhysicsWorldManager, PhysicsFrameDriver, FeederKinematicBridge, ContactGeometry }
   *   data           { feeder, geneva, sceneConfig }
   *   config         Stage 15 config (config/scene_config.js)
   *   scenario       optional overrides (see scenarios/scenario_defs.js)
   */
  function MultiMechanismPhysicsRuntime(opts) {
    opts = opts || {};
    if (!opts.config) throw new Error('MISSING_CONFIG');
    if (!opts.deps) throw new Error('MISSING_DEPS');
    if (!opts.data) throw new Error('MISSING_DATA');
    this.cfg = opts.config;
    this.deps = opts.deps;
    this.data = opts.data;
    this.rapier = opts.rapier || null;
    this.scenario = Object.assign({
      id: 'nominal',
      workpiece_offset_y_m: 0,
      workpiece_start_x_m: this.cfg.WORKPIECE.start_translation_m[0],
      workpiece_initial_velocity_m_s: [0, 0, 0],
      workpiece_yaw_rad: 0,
      feeder_offset_override: null,
      friction_override: null,
      drop_workpiece_observation: false,
      feed_request_frames: []
    }, opts.scenario || {});

    this.fsm = new FSMMod.ProcessStateMachine({ config: this.cfg });
    this.scheduler = new SchedMod.MechanismScheduler({ config: this.cfg });
    this.validator = new ValMod.SceneValidator(this.cfg);
    this.manager = null;
    this.driver = null;
    this.feederBridge = null;
    this.feederClock = null;
    this.genevaBridge = null;
    this.frame = 0;
    this.trace = [];
    this.stepSamples = [];
    this._indexPermit = true;
    this._lastFace = null;
    this._hashes = [];
    this._maxPen = 0;
    this._wheelClearanceMin = Infinity;
    this._generation = 0;
    /* Per-output-frame clocks. Index = output frame. Clocks are held (not advanced) by the
     * scheduler, so `clock[f] <= f` always; the identity case clock[f] === f is the nominal run. */
    this._genevaClocks = [0];
    this._feedClocks = [0];
    this._genevaMovedPrev = false;
    this.schedule = null;
  }

  /* ------------------------------------------------------------------ construction ------------- */

  MultiMechanismPhysicsRuntime.prototype.init = function () {
    var self = this;
    var cfg = this.cfg, D = this.deps;
    var indexer = this.data.sceneConfig.instances.find(function (i) { return i.id === 'indexer'; });
    var feederInst = this.data.sceneConfig.instances.find(function (i) { return i.id === 'feeder'; });

    return new D.PhysicsWorldManager({
      rapier: this.rapier,
      gravity: [0, 0, -9.81],
      physicsHz: cfg.TIMING.physics_hz,
      enableContactForces: false,
      reservedIds: ['indexer', 'feeder', 'payload']  // Stage 13 mechanism namespaces stay reserved
    }).init(this.rapier).then(function (mgr) {
      self.manager = mgr;
      self._buildBodies();
      self.feederBridge = new D.FeederKinematicBridge({
        data: self.data.feeder,
        speed: feederInst.time_map.speed,
        offset: self.scenario.feeder_offset_override === null
          ? feederInst.time_map.offset_frames
          : self.scenario.feeder_offset_override,
        mount: feederInst.mount,
        bodyId: cfg.PUSHER.id,
        halfExtents: cfg.PUSHER.half_m
      });
      /* The frozen Stage 14 bridge is wrapped, not modified: only its time base becomes
       * schedulable (see src/adapters/feeder_clock_bridge.js). */
      self.feederClock = new FeederClockMod.FeederClockBridge({ bridge: self.feederBridge });
      self.feederClock.clockAt = SchedMod.clockSeries(self._feedClocks);
      return self;
    });
  };

  MultiMechanismPhysicsRuntime.prototype._buildBodies = function () {
    var cfg = this.cfg, mgr = this.manager, sc = this.scenario;

    mgr.createBody({
      id: cfg.TABLE.id, role: 'STATIC',
      translation: cfg.TABLE.center_m,
      shapes: [{ type: 'box', halfExtents: cfg.TABLE.half_m, friction: cfg.TABLE.friction }]
    });
    cfg.RAILS.forEach(function (r) {
      mgr.createBody({
        id: r.id, role: 'STATIC',
        translation: r.center_m,
        shapes: [{ type: 'box', halfExtents: r.half_m, friction: 0.5 }]
      });
    });

    var startX = sc.workpiece_start_x_m;
    var startY = sc.workpiece_offset_y_m;
    var startYaw = sc.workpiece_yaw_rad || 0;
    mgr.createBody({
      id: cfg.WORKPIECE.id, role: 'DYNAMIC',
      translation: [startX, startY, cfg.WORKPIECE.start_translation_m[2]],
      rotation: [0, 0, Math.sin(startYaw / 2), Math.cos(startYaw / 2)],
      linearVelocity: sc.workpiece_initial_velocity_m_s,
      ccd: true,
      linearDamping: cfg.WORKPIECE.linear_damping,
      angularDamping: cfg.WORKPIECE.angular_damping,
      shapes: [{
        type: 'box', halfExtents: cfg.WORKPIECE.half_m,
        density: cfg.WORKPIECE.density_kg_m3,
        friction: sc.friction_override === null ? cfg.WORKPIECE.friction : sc.friction_override,
        restitution: cfg.WORKPIECE.restitution
      }]
    });

    mgr.createBody({
      id: cfg.STAGED_WORKPIECE.id, role: 'DYNAMIC',
      translation: cfg.STAGED_WORKPIECE.translation_m,
      rotation: [0, 0, 0, 1],
      ccd: false,
      linearDamping: cfg.WORKPIECE.linear_damping,
      angularDamping: cfg.WORKPIECE.angular_damping,
      shapes: [{
        type: 'box', halfExtents: cfg.STAGED_WORKPIECE.half_m,
        density: cfg.STAGED_WORKPIECE.density_kg_m3,
        friction: cfg.WORKPIECE.friction,
        restitution: cfg.WORKPIECE.restitution
      }]
    });

    /* Kinematic bodies are created at their frame-0 poses so a rebuild is residue-free. */
    var pusherPose = this._feederPoseAt(0);
    mgr.createBody({
      id: cfg.PUSHER.id, role: 'KINEMATIC_POSITION',
      translation: pusherPose.translation, rotation: pusherPose.rotation,
      shapes: [{ type: 'box', halfExtents: cfg.PUSHER.half_m, friction: cfg.PUSHER.friction }]
    });

    var genevaPose = this._genevaPoseAt(0);
    mgr.createBody({
      id: cfg.GENEVA.id, role: 'KINEMATIC_POSITION',
      translation: genevaPose.translation, rotation: genevaPose.rotation,
      shapes: [{
        type: 'cylinder', radius: this._genevaRadius(), halfHeight: cfg.GENEVA.thickness_m / 2,
        axis: 'z', sensor: cfg.GENEVA.sensor, friction: cfg.GENEVA.friction
      }]
    });
  };

  /* Bridges are created after init(); these thin accessors keep body construction independent of
   * bridge instances (frame-0 pose is also what the spec stores for rebuild). */
  MultiMechanismPhysicsRuntime.prototype._feederPoseAt = function (f) {
    if (this.feederClock) return this.feederClock.poseAt(f);
    if (this.feederBridge) return this.feederBridge.poseAt(f);
    var inst = this.data.sceneConfig.instances.find(function (i) { return i.id === 'feeder'; });
    var offset = this.scenario.feeder_offset_override === null
      ? inst.time_map.offset_frames : this.scenario.feeder_offset_override;
    var idx = Math.max(0, Math.min(this.data.feeder.frames.length - 1, Math.round(f + offset)));
    var p = this.data.feeder.frames[idx].mechanism.parts.slider.position_m;
    var rot = inst.mount.rotation_z_deg * Math.PI / 180;
    var c = Math.cos(rot), s = Math.sin(rot);
    return {
      translation: [c * p[0] - s * p[1] + inst.mount.position[0],
                    s * p[0] + c * p[1] + inst.mount.position[1],
                    p[2] + inst.mount.position[2]],
      rotation: { x: 0, y: 0, z: Math.sin(rot / 2), w: Math.cos(rot / 2) }
    };
  };

  MultiMechanismPhysicsRuntime.prototype._genevaPoseAt = function (f) {
    if (this.genevaBridge) return this.genevaBridge.poseAt(f);
    var inst = this.data.sceneConfig.instances.find(function (i) { return i.id === 'indexer'; });
    var g = this.data.geneva, geo = g.geometry;
    var rot = inst.mount.rotation_z_deg * Math.PI / 180;
    var cx = Math.cos(rot) * geo.wheel_center_m[0] - Math.sin(rot) * geo.wheel_center_m[1] + inst.mount.position[0];
    var cy = Math.sin(rot) * geo.wheel_center_m[0] + Math.cos(rot) * geo.wheel_center_m[1] + inst.mount.position[1];
    var a = g.frames[Math.max(0, Math.min(g.frames.length - 1, Math.round(f)))].mechanism.parts.geneva_wheel.angle_rad;
    return {
      translation: [cx, cy, this.cfg.GENEVA.z_center_m],
      rotation: { x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) }
    };
  };

  MultiMechanismPhysicsRuntime.prototype._genevaRadius = function () {
    return this.data.geneva.geometry.wheel_radius_m;
  };

  /** Attach the Geneva bridge (needs data + mount) and build the frame driver. */
  MultiMechanismPhysicsRuntime.prototype.attachGenevaBridge = function (GenevaBridgeCtor) {
    var Inst = this.data.sceneConfig.instances.find(function (i) { return i.id === 'indexer'; });
    this.genevaBridge = new GenevaBridgeCtor({
      data: this.data.geneva,
      mount: Inst.mount,
      bodyId: this.cfg.GENEVA.id,
      zCenter: this.cfg.GENEVA.z_center_m
    });
    /* Time base becomes schedulable: the bridge keeps its frozen kinematics and only reads the
     * wheel angle at clockAt(f) instead of at f (identity in the nominal run). */
    this.genevaBridge.clockAt = SchedMod.clockSeries(this._genevaClocks);
    return this;
  };

  MultiMechanismPhysicsRuntime.prototype.createDriver = function () {
    var self = this, cfg = this.cfg, D = this.deps;
    var feederProvider = this.feederClock.provider();
    var genevaProvider = this.genevaBridge.provider();
    this.driver = new D.PhysicsFrameDriver({
      manager: this.manager,
      fps: cfg.TIMING.output_fps,
      substeps: cfg.TIMING.substeps_per_frame,
      maxFrames: cfg.TIMING.last_frame,
      kinematicProvider: function (continuousFrame) {
        var out = {};
        var p = feederProvider(continuousFrame);
        Object.keys(p).forEach(function (k) { out[k] = p[k]; });
        var g = genevaProvider(continuousFrame);
        Object.keys(g).forEach(function (k) { out[k] = g[k]; });
        return out;
      },
      onStep: function (info) { self._onSubstep(info); }
    });
    return this;
  };

  MultiMechanismPhysicsRuntime.prototype._onSubstep = function (info) {
    var cfg = this.cfg;
    var wp = this.manager.bodyState(cfg.WORKPIECE.id);
    var pp = this.manager.bodyState(cfg.PUSHER.id);
    var yaw = OBB.yawFromQuatZ(wp.rotation);
    var G = this.deps.ContactGeometry;
    var gap = null;
    if (yaw !== null) {
      gap = G.signedXGap(
        pp.translation[0], G.projectedHalfX([cfg.PUSHER.half_m[0], cfg.PUSHER.half_m[1]], 0),
        wp.translation[0], G.projectedHalfX([cfg.WORKPIECE.half_m[0], cfg.WORKPIECE.half_m[1]], yaw)
      );
      /* Same lane band as _observe: an out-of-lane blank must not look like a 120 Hz contact. */
      var yGap = Math.abs(wp.translation[1] - pp.translation[1]) -
        (cfg.PUSHER.half_m[1] + cfg.WORKPIECE.half_m[1]);
      if (!(yGap <= cfg.PROCESS.contact_skin_m)) gap = null;
    }
    this.stepSamples.push({
      step: info.step,
      frame: info.frameTo,
      gap_m: gap,
      workpiece_speed: Math.hypot(wp.linearVelocity[0], wp.linearVelocity[1], wp.linearVelocity[2]),
      workpiece_x: wp.translation[0]
    });
  };

  /** One call that leaves the runtime ready at frame 0 (init -> bridges -> driver -> reset). */
  MultiMechanismPhysicsRuntime.prototype.boot = function (GenevaBridgeCtor) {
    var self = this;
    return this.init().then(function () {
      self.attachGenevaBridge(GenevaBridgeCtor);
      self.createDriver();
      self.reset();
      return self;
    });
  };

  /* ------------------------------------------------------------------ frame engine ------------- */

  MultiMechanismPhysicsRuntime.prototype.reset = function () {
    this.frame = 0;
    this.trace = [];
    this.stepSamples = [];
    this._hashes = [];
    this._maxPen = 0;
    this._wheelClearanceMin = Infinity;
    this._indexPermit = true;
    this._lastFace = null;
    this._genevaMovedPrev = false;
    /* Reset the clock arrays in place: the bridge closures hold these array references. */
    this._genevaClocks.length = 1; this._genevaClocks[0] = 0;
    this._feedClocks.length = 1;   this._feedClocks[0] = 0;
    this.scheduler.reset();
    this.schedule = null;
    this.fsm.reset();
    this.driver.reset();               // rebuilds every body from spec, applies frame-0 targets
    this._observe(0, { initialize: true });
    return this;
  };

  /** One output frame = 5 fixed physics substeps.
   *
   * Stage 15 FIX: the frame is first handed to MechanismScheduler, which decides whether each
   * mechanism clock advances or is held. Holding is what makes the interlock real; the physics
   * step itself is unchanged (1/120 s solver step, 5 substeps per 24 fps frame). */
  MultiMechanismPhysicsRuntime.prototype.advanceOneFrame = function () {
    var cfg = this.cfg;
    var f = this.frame + 1;
    if (f > cfg.TIMING.last_frame) {
      var e = new Error('FRAME_OUT_OF_RANGE: ' + f);
      e.code = 'FRAME_OUT_OF_RANGE';
      throw e;
    }
    var gc = this._genevaClocks[this._genevaClocks.length - 1];
    var fc = this._feedClocks[this._feedClocks.length - 1];
    var genevaDataMoving =
      Math.abs((this.genevaBridge.dataAngleAt(gc + 1) - this.genevaBridge.dataAngleAt(gc)) * R2D) >
      cfg.PROCESS.geneva_motion_tol_deg_per_frame;
    this.schedule = this.scheduler.plan(f, {
      genevaDataMoving: genevaDataMoving,
      genevaInMotion: this._genevaMovedPrev,
      indexPermit: this.fsm.permits.index,
      indexReasons: this.fsm.permits.index_reasons,
      feedAdvancingNext: this.feederClock.wouldAdvanceAtClock(fc)
    });
    this._genevaClocks.push(this.schedule.genevaClock);
    this._feedClocks.push(this.schedule.feedClock);
    this.driver.advanceOneFrame();
    this.frame = f;
    this._observe(f, {});
    if (this.scenario.feed_request_frames.indexOf(f) >= 0) this.requestFeed(f);
    return this.trace[this.trace.length - 1];
  };

  /**
   * Feed stroke request from the process layer / a test.
   * Never throws for a refusal: the refusal is a scheduled deferral, and the caller gets a record
   * that says so. A granted request is one the machine is actually allowed to run now.
   */
  MultiMechanismPhysicsRuntime.prototype.requestFeed = function (frame) {
    var f = (frame === undefined) ? this.frame : frame;
    var res;
    try {
      this.fsm.requestFeed();
      res = { request_frame: f, granted: true, deferred: false, reason: null, resolved_frame: f };
    } catch (err) {
      if (err.code !== 'FEED_NOT_PERMITTED') throw err;
      res = {
        request_frame: f, granted: false, deferred: true,
        reason: (this.fsm.permits.feed_reasons || []).join('|') || 'GENEVA_INDEXING',
        resolved_frame: null
      };
    }
    return this.scheduler.registerRequest(res);
  };

  /** Geneva clock lag in frames (0 in the nominal run, >0 while an index is deferred). */
  MultiMechanismPhysicsRuntime.prototype.clockLag = function () {
    var f = this.frame;
    return {
      geneva: +(f - this._genevaClocks[f]).toFixed(6),
      feed: +(f - this._feedClocks[f]).toFixed(6)
    };
  };

  MultiMechanismPhysicsRuntime.prototype.advanceTo = function (target) {
    while (this.frame < target) this.advanceOneFrame();
    return this.trace[this.trace.length - 1];
  };

  MultiMechanismPhysicsRuntime.prototype.gotoFrame = function (target, mode) {
    mode = mode || {};
    var cfg = this.cfg;
    if (typeof target !== 'number' || !isFinite(target) || Math.floor(target) !== target) {
      var e0 = new Error('INVALID_FRAME: ' + target); e0.code = 'INVALID_FRAME'; throw e0;
    }
    if (target < 0 || target > cfg.TIMING.last_frame) {
      var e1 = new Error('FRAME_OUT_OF_RANGE: ' + target); e1.code = 'FRAME_OUT_OF_RANGE'; throw e1;
    }
    if (mode.replay || target < this.frame || target === 0) this.reset();
    while (this.frame < target) this.advanceOneFrame();
    return this.trace[this.trace.length - 1];
  };

  MultiMechanismPhysicsRuntime.prototype.walk = function (until) {
    var end = until === undefined ? this.cfg.TIMING.last_frame : until;
    this.reset();
    while (this.frame < end) this.advanceOneFrame();
    return this.trace.slice();
  };

  /* ------------------------------------------------------------------ observation --------------- */

  MultiMechanismPhysicsRuntime.prototype._observe = function (f, o) {
    var cfg = this.cfg, mgr = this.manager;
    var states = {};
    mgr.allBodyStates().forEach(function (s) { states[s.id] = s; });

    var face = states[cfg.PUSHER.id].translation[0] - cfg.PUSHER.half_m[0];
    var rate = (this._lastFace === null) ? 0 : (face - this._lastFace);
    this._lastFace = face;

    var wpState = states[cfg.WORKPIECE.id];
    var yaw = OBB.yawFromQuatZ(wpState.rotation);
    var G = this.deps.ContactGeometry;
    // Face-to-face X gap: positive = separated, negative = overlap. Measured from the actual body
    // transforms (not from the commanded trajectory).
    var gap = null;
    if (yaw !== null) {
      var wHx = G.projectedHalfX([cfg.WORKPIECE.half_m[0], cfg.WORKPIECE.half_m[1]], yaw);
      gap = face - (wpState.translation[0] + wHx);
      /* A face gap alone is not a contact: the part may be far out of the pusher's Y band (for
       * example a blank parked beside the station). Report null unless the two bodies share the
       * lane within the contact skin, otherwise an off-lane blank looks permanently "touched". */
      var yGap = Math.abs(wpState.translation[1] - states[cfg.PUSHER.id].translation[1]) -
        (cfg.PUSHER.half_m[1] + cfg.WORKPIECE.half_m[1]);
      if (!(yGap <= cfg.PROCESS.contact_skin_m)) gap = null;
    }

    var angleApplied = this.genevaBridge.appliedAngleAt(f);
    var anglePrev = this.genevaBridge.appliedAngleAt(f - 1);
    var movingDeg = Math.abs((angleApplied - anglePrev) * R2D);
    var moving = movingDeg > cfg.PROCESS.geneva_motion_tol_deg_per_frame;
    if (o.initialize) moving = false;
    this._genevaMovedPrev = moving;
    /* Commanded (export) direction of the feeder for the next step - the permit needs to know that
     * a stroke is ABOUT to start, not only that the face is already in the lane. */
    var feedClockNow = this._feedClocks[f];
    var genevaClockNow = this._genevaClocks[f];
    var advancingNext = this.feederClock.wouldAdvanceAtClock(feedClockNow);

    var wp = ZoneMod.detect(wpState, cfg);
    if (this.scenario.drop_workpiece_observation) {
      // Fault injection of the OBSERVATION channel only: the body is still simulated and the
      // validator still measures it, but the process layer is blind. It must refuse, not guess.
      wp = ZoneMod.unknown('OBSERVATION_DROPPED');
    }
    var clearance = ZoneMod.wheelClearance(wpState, cfg.WORKPIECE.half_m, this._wheelDescriptor(), cfg);

    this.fsm.observe({
      frame: f,
      geneva: { angle: angleApplied, moving: moving, moving_deg: movingDeg,
                commanded_angle: this.genevaBridge.dataAngleAt(f), delay: f - genevaClockNow,
                clock: genevaClockNow },
      pusher: { face: face, rate: rate, gap_to_workpiece: gap, advancing_next: advancingNext,
                clock: feedClockNow },
      workpiece: wp,
      wheel_clearance_m: clearance
    });
    this._indexPermit = this.fsm.permits.index;

    var phase = (this.fsm.state === 'FEED_ADVANCE' || this.fsm.state === 'FEED_CONTACT' ||
                 this.fsm.state === 'FEED_PUSH') ? 'push'
              : (this.fsm.state === 'FEED_RETURN' ? 'return' : 'idle');
    /* A stroke that starts with the part already in the receiver can only re-touch the delivered
     * part. That is NOT a design push, and the classifier is told so explicitly. */
    if (phase === 'push' && this.fsm.cycle && this.fsm.cycle.zone_at_start) phase = 'recontact';
    var validation = this.validator.validate({
      states: states,
      wheel: this._wheelDescriptor(),
      phase: phase
    });
    if (validation.max_guard_penetration_m > this._maxPen) this._maxPen = validation.max_guard_penetration_m;
    if (clearance !== null && clearance < this._wheelClearanceMin) this._wheelClearanceMin = clearance;

    var staged = states[cfg.STAGED_WORKPIECE.id];
    var rec = {
      frame: f,
      time_s: +(f / cfg.TIMING.output_fps).toFixed(6),
      physics_step: mgr.stepIndex,
      state: this.fsm.state,
      cycle: this.fsm.cycle ? this.fsm.cycle.index : null,
      geneva: {
        angle_deg: +(angleApplied * R2D).toFixed(4),
        commanded_deg: +(this.genevaBridge.dataAngleAt(f) * R2D).toFixed(4),
        moving: moving,
        delay_frames: f - genevaClockNow,
        clock_frames: genevaClockNow
      },
      pusher: { face_x: +face.toFixed(6), rate_m_per_frame: +rate.toFixed(6),
                gap_mm: gap === null ? null : +(gap * 1000).toFixed(3),
                advancing_next: advancingNext, clock_frames: feedClockNow },
      workpiece: {
        x: +wpState.translation[0].toFixed(6),
        y: +wpState.translation[1].toFixed(6),
        z: +wpState.translation[2].toFixed(6),
        yaw_deg: yaw === null ? null : +(yaw * R2D).toFixed(4),
        speed: +Math.hypot(wpState.linearVelocity[0], wpState.linearVelocity[1], wpState.linearVelocity[2]).toFixed(6),
        in_zone: wp.in_zone,
        at_rest: wp.at_rest,
        in_lane: wp.in_lane,
        known: wp.known,
        status: wp.status
      },
      staged: { x: +staged.translation[0].toFixed(6), y: +staged.translation[1].toFixed(6), z: +staged.translation[2].toFixed(6) },
      validation: {
        status: validation.status,
        reasons: validation.reasons,
        max_guard_penetration_m: +validation.max_guard_penetration_m.toFixed(6),
        wheel_clearance_m: validation.wheel_clearance_m === null ? null : +validation.wheel_clearance_m.toFixed(6),
        contacts: validation.pairs.filter(function (p) {
          return p.status !== 'SEPARATED';
        }).map(function (p) { return { name: p.name, status: p.status, depth_mm: p.depth_m === null ? null : +(p.depth_m * 1000).toFixed(4) }; })
      },
      permits: { index: this.fsm.permits.index, feed: this.fsm.permits.feed, reasons: this.fsm.permits.index_reasons },
      schedule: this.schedule ? {
        geneva_advanced: this.schedule.genevaAdvance,
        feed_advanced: this.schedule.feedAdvance,
        geneva_hold_reason: this.schedule.genevaHoldReason,
        feed_hold_reason: this.schedule.feedHoldReason
      } : null,
      hash: null
    };
    rec.hash = this.hashObservation(rec, states);
    this.trace.push(rec);
    this._hashes.push(rec.hash);
  };

  MultiMechanismPhysicsRuntime.prototype._wheelDescriptor = function () {
    var c = this.genevaBridge.center;
    return {
      center: c,
      radius: this.genevaBridge.radius,
      z0: c[2] - this.cfg.GENEVA.thickness_m / 2,
      z1: c[2] + this.cfg.GENEVA.thickness_m / 2
    };
  };

  /** Canonical state string -> FNV hash. Includes process state so a verdict change is visible. */
  MultiMechanismPhysicsRuntime.prototype.hashObservation = function (rec, states) {
    var parts = [
      'f' + rec.frame,
      's' + rec.state,
      'c' + rec.cycle,
      'v' + (rec.validation.status),
      'dc' + this.fsm.deliveredCount,
      'cy' + this.fsm.cycles.length,
      'dl' + rec.geneva.delay_frames
    ];
    Object.keys(states).sort().forEach(function (id) {
      var s = states[id];
      parts.push(id + ':' + s.translation.map(q).join(',') + '|' + s.rotation.map(q).join(',') + '|' +
        s.linearVelocity.map(q).join(',') + '|' + s.angularVelocity.map(q).join(','));
    });
    return fnv1a(parts.join(';'));
  };

  /* ------------------------------------------------------------------ snapshot ------------------ */

  MultiMechanismPhysicsRuntime.prototype.snapshot = function () {
    return {
      frame: this.frame,
      step: this.manager.stepIndex,
      bytes: this.manager.snapshot(),
      fsm: this.fsm.snapshot(),
      scheduler: this.scheduler.snapshot(),
      geneva_clocks: this._genevaClocks.slice(),
      feed_clocks: this._feedClocks.slice(),
      index_permit: this._indexPermit,
      geneva_moved_prev: this._genevaMovedPrev,
      last_face: this._lastFace,
      trace_len: this.trace.length,
      hashes: this._hashes.slice()
    };
  };

  MultiMechanismPhysicsRuntime.prototype.restore = function (snap) {
    this.manager.restoreSnapshot(snap.bytes, snap.step);
    this.fsm.restore(snap.fsm);
    this.scheduler.restore(snap.scheduler);
    this._genevaClocks.length = 0;
    snap.geneva_clocks.forEach(function (c) { this._genevaClocks.push(c); }, this);
    this._feedClocks.length = 0;
    snap.feed_clocks.forEach(function (c) { this._feedClocks.push(c); }, this);
    this._indexPermit = snap.index_permit;
    this._genevaMovedPrev = snap.geneva_moved_prev;
    this._lastFace = snap.last_face;
    this.frame = snap.frame;
    this.driver.currentFrame = snap.frame;
    this.trace = [];
    this.stepSamples = [];
    this._hashes = [];
    return this;
  };

  /* ------------------------------------------------------------------ reporting ----------------- */

  MultiMechanismPhysicsRuntime.prototype.summary = function () {
    var cfg = this.cfg;
    var t = this.trace;
    var last = t[t.length - 1];
    var wp0 = t[0].workpiece, wpEnd = last.workpiece;
    var speeds = t.map(function (r) { return r.workpiece.speed; });
    var contactFrames = t.filter(function (r) { return r.workpiece.in_zone; }).map(function (r) { return r.frame; });
    var pusherContactFrames = t.filter(function (r) {
      return r.pusher.gap_mm !== null && r.pusher.gap_mm <= cfg.PROCESS.contact_skin_m * 1000;
    }).map(function (r) { return r.frame; });
    return {
      scenario: this.scenario.id,
      frames: t.length,
      timing: {
        output_fps: cfg.TIMING.output_fps,
        physics_hz: cfg.TIMING.physics_hz,
        substeps_per_frame: cfg.TIMING.substeps_per_frame,
        physics_step: this.manager.stepIndex,
        physics_dt_s: 1 / cfg.TIMING.physics_hz
      },
      workpiece: {
        start_x_m: wp0.x,
        end_x_m: wpEnd.x,
        displacement_mm: +((wpEnd.x - wp0.x) * 1000).toFixed(3),
        start_y_m: wp0.y,
        end_y_m: wpEnd.y,
        end_z_m: wpEnd.z,
        max_speed_m_s: +Math.max.apply(null, speeds).toFixed(5),
        max_abs_yaw_deg: +Math.max.apply(null, t.map(function (r) { return Math.abs(r.workpiece.yaw_deg || 0); })).toFixed(4),
        zone_frames: contactFrames,
        first_zone_frame: contactFrames.length ? contactFrames[0] : null,
        last_zone_frame: contactFrames.length ? contactFrames[contactFrames.length - 1] : null,
        pusher_contact_frames: pusherContactFrames,
        final_speed_m_s: +wpEnd.speed.toFixed(6),
        teleport_violations: this._countTeleports()
      },
      staged_body: {
        start: last && t[0].staged,
        end: last && last.staged,
        max_drift_m: this._stagedDrift()
      },
      geneva: {
        start_angle_deg: t[0].geneva.angle_deg,
        end_angle_deg: last.geneva.angle_deg,
        index_starts: this.fsm.indexStarts.slice(),
        delay_frames: last.geneva.delay_frames,
        moving_frames: t.filter(function (r) { return r.geneva.moving; }).length
      },
      validation: {
        worst_status: this._worstStatus(),
        max_guard_penetration_mm: +(this._maxPen * 1000).toFixed(4),
        min_wheel_clearance_mm: isFinite(this._wheelClearanceMin) ? +(this._wheelClearanceMin * 1000).toFixed(3) : null
      },
      process: {
        states: this._stateCounts(),
        cycles: this.fsm.cycles,
        delivered_count: this.fsm.deliveredCount,
        violations: this.fsm.violations,
        transitions: this.fsm.transitions
      },
      schedule: this.scheduler.summary(),
      hashes: this._hashes.slice()
    };
  };

  MultiMechanismPhysicsRuntime.prototype._countTeleports = function () {
    // A dynamic body cannot legally jump more than a few mm per 1/24 s at these speeds. A frame to
    // frame X jump beyond 20 mm would prove a hand-set transform.
    var bad = 0;
    for (var i = 1; i < this.trace.length; i++) {
      var d = Math.abs(this.trace[i].workpiece.x - this.trace[i - 1].workpiece.x);
      if (d > 0.020) bad += 1;
    }
    return bad;
  };

  MultiMechanismPhysicsRuntime.prototype._stagedDrift = function () {
    if (!this.trace.length) return 0;
    var a = this.trace[0].staged, worst = 0;
    this.trace.forEach(function (r) {
      worst = Math.max(worst, Math.hypot(r.staged.x - a.x, r.staged.y - a.y, r.staged.z - a.z));
    });
    return +worst.toFixed(6);
  };

  MultiMechanismPhysicsRuntime.prototype._worstStatus = function () {
    var order = { SAFE: 0, UNKNOWN: 1, UNSAFE: 2 };
    var worst = 'SAFE';
    this.trace.forEach(function (r) {
      if (order[r.validation.status] > order[worst]) worst = r.validation.status;
    });
    return worst;
  };

  MultiMechanismPhysicsRuntime.prototype._stateCounts = function () {
    var counts = {};
    this.fsm.transitions.forEach(function (t) { counts[t.to] = (counts[t.to] || 0) + 1; });
    return counts;
  };

  return { MultiMechanismPhysicsRuntime: MultiMechanismPhysicsRuntime, fnv1a: fnv1a };
});