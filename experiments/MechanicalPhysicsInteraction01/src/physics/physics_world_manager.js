/* PhysicsWorldManager (Stage 14, work package B).
 *
 * Owns the Rapier world, body/collider/joint construction, the fixed timestep and world
 * destruction. All creation goes through explicit specs so a world can be rebuilt from the
 * same serializable initial configuration for replay / random-access (see SnapshotManager).
 *
 * Engine choice: Rapier 0.21 (`@dimforge/rapier3d-compat`). The module is UMD: in Node the
 * engine is require()d and init() awaited; in the browser `window.RAPIER` is used.
 *
 * Role mapping (B1):
 *   STATIC               -> RigidBodyDesc.fixed()
 *   DYNAMIC              -> RigidBodyDesc.dynamic() (+ mass / CCD / damping)
 *   KINEMATIC_POSITION   -> kinematicPositionBased(), targets via setNextKinematic*
 *   KINEMATIC_VELOCITY   -> kinematicVelocityBased(), targets via setLinvel
 * Dynamic bodies are NEVER teleported per frame by the driver; only kinematic targets and
 * genuine forces/impulses may move them.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('./constants.js'),
      require('./physics_body_registry.js'),
      require('./physics_event_collector.js')
    );
  } else {
    root.PHYS_WORLD = factory(root.PHYS_CONST, root.PHYS_REGISTRY, root.PHYS_EVENTS);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C, RegMod, EvtMod) {
  'use strict';

  var DEFAULT_GRAVITY = [0, 0, -9.81];

  function PhysicsWorldManager(opts) {
    opts = opts || {};
    this.gravity = opts.gravity || DEFAULT_GRAVITY.slice();
    this.physicsHz = opts.physicsHz || C.TIMING.PHYSICS_HZ;
    this.dt = 1 / this.physicsHz;
    this.rapier = opts.rapier || null;
    this.world = null;
    this.eventQueue = null;
    this.registry = new RegMod.PhysicsBodyRegistry({ reservedIds: opts.reservedIds });
    this.events = new EvtMod.PhysicsEventCollector({
      registry: this.registry,
      enableContactForces: !!opts.enableContactForces
    });
    this.joints = [];
    this.stepIndex = 0;
    this._specs = []; // serializable body specs for rebuild
    this._jointSpecs = [];
  }

  /** Initialise the WASM engine (Node only; browser passes global RAPIER). */
  PhysicsWorldManager.prototype.init = function (R) {
    var self = this;
    var engine = R || this.rapier;
    if (!engine) {
      try { engine = require('@dimforge/rapier3d-compat'); }
      catch (e) {
        return Promise.reject(new Error('Rapier engine not provided and require failed: ' + e.message));
      }
    }
    this.rapier = engine;
    var ready = typeof engine.init === 'function' ? engine.init() : Promise.resolve();
    return Promise.resolve(ready).then(function () {
      self._createWorld();
      return self;
    });
  };

  PhysicsWorldManager.prototype._createWorld = function () {
    var R = this.rapier;
    this.world = new R.World({ x: this.gravity[0], y: this.gravity[1], z: this.gravity[2] });
    // Fixed timestep; Rapier advances exactly dt per step() and never reads wall time.
    try {
      this.world.timestep = this.dt;
    } catch (e) { /* older bindings: integrationParameters.dt */
      if (this.world.integrationParameters) this.world.integrationParameters.dt = this.dt;
    }
    this.eventQueue = new R.EventQueue(true);
    this.stepIndex = 0;
    this.events.reset();
  };

  PhysicsWorldManager.prototype._shapeDesc = function (shape) {
    var R = this.rapier;
    if (!shape || !shape.type) throw new Error('INVALID_SHAPE: shape.type required');
    var d;
    switch (shape.type) {
      case 'box': // half extents [hx,hy,hz] (metres)
        if (!C.isFiniteVec3(shape.halfExtents)) throw new Error('INVALID_SHAPE: box.halfExtents must be [x,y,z]');
        d = R.ColliderDesc.cuboid(shape.halfExtents[0], shape.halfExtents[1], shape.halfExtents[2]);
        break;
      case 'ball':
        if (!(shape.radius > 0)) throw new Error('INVALID_SHAPE: ball.radius must be > 0');
        d = R.ColliderDesc.ball(shape.radius);
        break;
      case 'cylinder': // half-height + radius, axis along local Z? Rapier cylinder is along Y;
        // we rotate the collider when a z-axis cylinder is requested (see shape.axis).
        if (!(shape.radius > 0) || !(shape.halfHeight > 0)) {
          throw new Error('INVALID_SHAPE: cylinder radius/halfHeight must be > 0');
        }
        d = R.ColliderDesc.cylinder(shape.halfHeight, shape.radius);
        if (shape.axis === 'z') d.setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }); // Y -> Z
        break;
      case 'capsule':
        d = R.ColliderDesc.capsule(shape.halfHeight, shape.radius);
        if (shape.axis === 'z') d.setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 });
        break;
      default:
        throw new Error('UNSUPPORTED_SHAPE: ' + shape.type + ' (use trimesh/convex for complex geometry)');
    }
    if (shape.friction !== undefined) d.setFriction(shape.friction);
    if (shape.restitution !== undefined) d.setRestitution(shape.restitution);
    if (shape.density !== undefined) d.setDensity(shape.density);
    if (shape.sensor) d.setSensor(true);
    if (shape.activeCollisionEvents !== false) {
      // COLLISION_EVENTS is opt-in per collider in Rapier.
      try { d.setActiveEvents(R.ActiveEvents.COLLISION_EVENTS); } catch (e) { /* ignore */ }
    }
    if (shape.contactForceEvents) {
      try {
        d.setActiveEvents(R.ActiveEvents.COLLISION_EVENTS | R.ActiveEvents.CONTACT_FORCE_EVENTS);
        if (shape.contactForceThreshold !== undefined) {
          d.setContactForceEventThreshold(shape.contactForceThreshold);
        }
      } catch (e) { /* binding without force events */ }
    }
    return d;
  };

  /**
   * Create and register a body.
   * @param {object} spec id, role, translation, rotation(xyzw), linearVelocity,
   *   shapes:[{type,...}], mass (optional override), ccd, damping, threeObjectId
   * @param {boolean} [remember=true] store spec for rebuild
   */
  PhysicsWorldManager.prototype.createBody = function (spec, remember) {
    var R = this.rapier;
    if (!spec || typeof spec.id !== 'string') throw new Error('INVALID_BODY_SPEC: id required');
    if (this.registry.has(spec.id)) throw new Error('DUPLICATE_BODY_ID: ' + spec.id);

    var role = spec.role || C.BODY_ROLE.DYNAMIC;
    var desc;
    switch (role) {
      case C.BODY_ROLE.STATIC:
        desc = R.RigidBodyDesc.fixed();
        break;
      case C.BODY_ROLE.KINEMATIC_POSITION:
        desc = R.RigidBodyDesc.kinematicPositionBased();
        break;
      case C.BODY_ROLE.KINEMATIC_VELOCITY:
        desc = R.RigidBodyDesc.kinematicVelocityBased();
        break;
      case C.BODY_ROLE.DYNAMIC:
      default:
        desc = R.RigidBodyDesc.dynamic();
        break;
    }

    var p = spec.translation || [0, 0, 0];
    if (!C.isFiniteVec3(p)) throw new Error('INVALID_TRANSFORM: ' + spec.id + ' translation must be finite [x,y,z]');
    desc.setTranslation(p[0], p[1], p[2]);
    if (spec.rotation) {
      desc.setRotation(C.quat(spec.rotation));
    }
    if (role === C.BODY_ROLE.DYNAMIC) {
      if (spec.linearDamping !== undefined) desc.setLinearDamping(spec.linearDamping);
      if (spec.angularDamping !== undefined) desc.setAngularDamping(spec.angularDamping);
      if (spec.ccd) desc.setCcdEnabled(true);
    }

    var body = this.world.createRigidBody(desc);

    if (role === C.BODY_ROLE.DYNAMIC && spec.mass !== undefined) {
      if (!(spec.mass > 0)) throw new Error('INVALID_MASS: ' + spec.id + ' mass must be > 0');
      // Additional mass applies on top of density-derived collider mass; for simple
      // single-collider bodies callers usually set density instead.
      try { body.setAdditionalMass(spec.mass); } catch (e) { /* fallback: density */ }
    }
    if (spec.linearVelocity && role === C.BODY_ROLE.DYNAMIC) {
      body.setLinvel({ x: spec.linearVelocity[0], y: spec.linearVelocity[1], z: spec.linearVelocity[2] }, true);
    }

    var colliders = [];
    var self = this;
    (spec.shapes || []).forEach(function (shape) {
      var cd = self._shapeDesc(shape);
      var col = self.world.createCollider(cd, body);
      colliders.push(col);
    });

    var rec = this.registry.register({
      id: spec.id,
      role: role,
      body: body,
      colliders: colliders,
      threeObjectId: spec.threeObjectId,
      ownsThreeObject: spec.ownsThreeObject,
      userData: spec.userData
    });

    if (remember !== false) this._specs.push(JSON.parse(JSON.stringify(spec)));
    return rec;
  };

  /**
   * Create an impulse joint between two registered bodies.
   * @param {object} spec {type, bodyA, bodyB, anchorA:[x,y,z], anchorB, axis?, limits?}
   */
  PhysicsWorldManager.prototype.createJoint = function (spec, remember) {
    var R = this.rapier;
    var a = this.registry.get(spec.bodyA);
    var b = this.registry.get(spec.bodyB);
    var aa = C.vec3(spec.anchorA || [0, 0, 0]);
    var ab = C.vec3(spec.anchorB || [0, 0, 0]);
    var axis = C.vec3(spec.axis || [0, 0, 1]);
    var data;
    var jtype = String(spec.type || '').toUpperCase();
    switch (jtype) {
      case C.JOINT_TYPE.REVOLUTE:
      case 'HINGE': // common alias
        data = R.JointData.revolute(aa, ab, axis);
        if (spec.limits && data.limits) {
          data.limitsEnabled = true;
          data.limits = [spec.limits[0], spec.limits[1]];
        }
        break;
      case C.JOINT_TYPE.PRISMATIC:
      case 'SLIDER':
        data = R.JointData.prismatic(aa, ab, axis);
        if (spec.limits) {
          data.limitsEnabled = true;
          data.limits = [spec.limits[0], spec.limits[1]];
        }
        break;
      case C.JOINT_TYPE.FIXED:
      case 'LOCK':
        data = R.JointData.fixed(aa, C.quat(spec.rotA || [0, 0, 0, 1]),
                                ab, C.quat(spec.rotB || [0, 0, 0, 1]));
        break;
      case C.JOINT_TYPE.SPHERICAL:
      case 'BALL':
        data = R.JointData.spherical(aa, ab);
        break;
      default:
        throw new Error('UNSUPPORTED_JOINT: ' + spec.type);
    }
    var joint = this.world.createImpulseJoint(data, a.body, b.body, true);
    var rec = { type: jtype, bodyA: spec.bodyA, bodyB: spec.bodyB, joint: joint, spec: spec };
    this.joints.push(rec);
    if (remember !== false) this._jointSpecs.push(JSON.parse(JSON.stringify(spec)));
    return rec;
  };

  /** Set a kinematic-position target (called by the frame driver before each substep). */
  PhysicsWorldManager.prototype.setKinematicTarget = function (id, translation, rotation) {
    var rec = this.registry.get(id);
    if (rec.role !== C.BODY_ROLE.KINEMATIC_POSITION) {
      throw new Error('NOT_KINEMATIC_POSITION: ' + id + ' is ' + rec.role);
    }
    var t = C.vec3(translation);
    rec.body.setNextKinematicTranslation(t);
    if (rotation) {
      rec.body.setNextKinematicRotation(C.quat(rotation));
    }
  };

  PhysicsWorldManager.prototype.setKinematicVelocity = function (id, vel) {
    var rec = this.registry.get(id);
    if (rec.role !== C.BODY_ROLE.KINEMATIC_VELOCITY) {
      throw new Error('NOT_KINEMATIC_VELOCITY: ' + id + ' is ' + rec.role);
    }
    var v = C.vec3(vel);
    rec.body.setLinvel(v, true);
  };

  /** Advance exactly one fixed physics step and drain events. */
  PhysicsWorldManager.prototype.step = function (frameTag) {
    this.world.step(this.eventQueue);
    var drained = this.events.drainStep(this.eventQueue, this.stepIndex);
    if (frameTag !== undefined) {
      drained.started.forEach(function (e) { e.frame = frameTag; });
      drained.ended.forEach(function (e) { e.frame = frameTag; });
    }
    this.stepIndex += 1;
    return drained;
  };

  /** Read the current transform + velocity of one body as plain arrays. */
  PhysicsWorldManager.prototype.bodyState = function (id) {
    var rec = this.registry.get(id);
    var t = rec.body.translation();
    var q = rec.body.rotation();
    var v = typeof rec.body.linvel === 'function' ? rec.body.linvel() : { x: 0, y: 0, z: 0 };
    var av = typeof rec.body.angvel === 'function' ? rec.body.angvel() : { x: 0, y: 0, z: 0 };
    return {
      id: id,
      role: rec.role,
      step: this.stepIndex,
      translation: [t.x, t.y, t.z],
      rotation: [q.x, q.y, q.z, q.w],
      linearVelocity: [v.x, v.y, v.z],
      angularVelocity: [av.x, av.y, av.z]
    };
  };

  PhysicsWorldManager.prototype.allBodyStates = function () {
    var self = this;
    return this.registry.ids().map(function (id) { return self.bodyState(id); });
  };

  PhysicsWorldManager.prototype.snapshot = function () {
    return this.world.takeSnapshot();
  };

  /**
   * Restore engine state from bytes. Handles are stable across restore, so the registry
   * (keyed by body/collider handles) remains valid; event logs and step counter are reset
   * by the caller/driver to match the snapshot frame.
   */
  PhysicsWorldManager.prototype.restoreSnapshot = function (bytes, stepIndex) {
    var R = this.rapier;
    var restored = R.World.restoreSnapshot(bytes);
    this.world = restored;
    try { this.world.timestep = this.dt; } catch (e) { /* ignore */ }
    this.eventQueue = new R.EventQueue(true);
    this.stepIndex = typeof stepIndex === 'number' ? stepIndex : 0;
    this.events.reset();

    // restoreSnapshot creates a NEW wasm world. The JS RigidBody/Collider wrappers held by the
    // registry point at the previous world and must be replaced. In this build handle->object
    // lookup (getRigidBody(handle)) is unreliable for index>=1 (exposed numeric handles are
    // re-encoded), so re-bind by body ENUMERATION ORDER, which Rapier preserves and which matches
    // registry insertion order (creation order). Colliders are enumerated per body.
    var restoredBodies = [];
    if (typeof restored.forEachRigidBody === 'function') {
      restored.forEachRigidBody(function (rb) { restoredBodies.push(rb); });
    }
    var ids = this.registry.ids();
    ids.forEach(function (id, i) {
      var rec = this.registry.get(id);
      var rb = restoredBodies[i];
      if (!rb) return;
      rec.body = rb;
      var cols = [];
      if (typeof rb.forEachCollider === 'function') {
        rb.forEachCollider(function (c) { cols.push(c); });
      }
      if (cols.length) rec.colliders = cols;
    }, this);
    this.registry.reindexHandles();
    // Impulse-joint wrappers are not re-fetched here (binding-specific handle API). Jointed
    // scenes use residue-free rebuild replay; see DETERMINISTIC_PHYSICS.md / GAPS.
    this._jointWrappersStale = this.joints.length > 0;
    return this;
  };

  /**
   * Destroy the current world and rebuild every body/joint from stored specs at the initial
   * transform. This is the guaranteed residue-free reset used by random-access replay.
   */
  PhysicsWorldManager.prototype.rebuild = function () {
    var R = this.rapier;
    this.registry.clear();
    this.joints = [];
    this._createWorld();
    var bodySpecs = this._specs.slice();
    var jointSpecs = this._jointSpecs.slice();
    this._specs = [];
    this._jointSpecs = [];
    var self = this;
    bodySpecs.forEach(function (s) { self.createBody(s, true); });
    jointSpecs.forEach(function (s) { self.createJoint(s, true); });
    return this;
  };

  PhysicsWorldManager.prototype.destroy = function () {
    try { if (this.world && this.world.free) this.world.free(); } catch (e) { /* ignore */ }
    this.world = null;
    this.registry.clear();
    this.joints = [];
    this._specs = [];
    this._jointSpecs = [];
  };

  PhysicsWorldManager.prototype.toJSON = function () {
    return {
      gravity: this.gravity,
      physicsHz: this.physicsHz,
      dt: this.dt,
      stepIndex: this.stepIndex,
      bodies: this._specs,
      joints: this._jointSpecs
    };
  };

  return { PhysicsWorldManager: PhysicsWorldManager };
});
