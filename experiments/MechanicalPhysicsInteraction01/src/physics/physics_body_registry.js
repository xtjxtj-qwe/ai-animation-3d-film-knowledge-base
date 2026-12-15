/* PhysicsBodyRegistry (Stage 14, work package B).
 *
 * Stable string IDs <-> engine handles <-> Three.js object IDs. The registry is the ONLY
 * place allowed to know that a physics body and a render object belong together, and it
 * refuses ambiguous wiring (duplicate ids, unknown handles, missing Object3D bindings).
 *
 * Iteration order is insertion order: Rapier determinism depends on body/collider creation
 * order, so all managers iterate registry.ids() instead of an object's unordered keys.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./constants.js'));
  } else root.PHYS_REGISTRY = factory(root.PHYS_CONST);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C) {
  'use strict';

  function PhysicsBodyRegistry(opts) {
    opts = opts || {};
    this._bodies = new Map();       // id -> record
    this._handleToId = new Map();   // engine body handle -> id
    this._colliderToBody = new Map(); // collider handle -> body id
    this._reservedIds = new Set(opts.reservedIds || []); // e.g. mechanism namespace IDs
  }

  PhysicsBodyRegistry.prototype._fail = function (code, detail) {
    var err = new Error(code + ': ' + detail);
    err.name = 'PhysicsRegistryError';
    err.code = code;
    err.detail = detail;
    throw err;
  };

  PhysicsBodyRegistry.prototype.reserveId = function (id) {
    this._reservedIds.add(id);
    return this;
  };

  /**
   * @param {object} spec
   * @param {string} spec.id stable scene-unique id (e.g. 'workpiece', 'table', 'pusher')
   * @param {string} spec.role one of C.BODY_ROLE
   * @param {object} spec.body engine rigid body
   * @param {number} [spec.handle] engine body handle (defaults to body.handle)
   * @param {object[]} [spec.colliders] engine colliders
   * @param {string} [spec.threeObjectId] id of the Three.js object driven by this body
   * @param {boolean} [spec.ownsThreeObject] true when the adapter writes physics -> Three
   * @param {object} [spec.userData] free-form serializable metadata
   */
  PhysicsBodyRegistry.prototype.register = function (spec) {
    if (!spec || typeof spec.id !== 'string' || !spec.id) {
      this._fail('INVALID_BODY_ID', 'body id must be a non-empty string');
    }
    if (this._bodies.has(spec.id)) {
      this._fail('DUPLICATE_BODY_ID', "physics body id '" + spec.id + "' is already registered");
    }
    if (this._reservedIds.has(spec.id) && !spec.allowReserved) {
      this._fail('ID_NAMESPACE_COLLISION',
        "physics id '" + spec.id + "' collides with a reserved mechanism/object namespace id");
    }
    if (!spec.role || Object.keys(C.BODY_ROLE).indexOf(spec.role) === -1) {
      this._fail('INVALID_BODY_ROLE', "id '" + spec.id + "' has unknown role: " + spec.role);
    }
    if (!spec.body || typeof spec.body !== 'object') {
      this._fail('MISSING_BODY', "id '" + spec.id + "' requires an engine rigid body");
    }
    var handle = spec.handle !== undefined ? spec.handle : spec.body.handle;
    if (handle === undefined || handle === null) {
      this._fail('MISSING_HANDLE', "id '" + spec.id + "' body has no engine handle");
    }
    if (this._handleToId.has(handle)) {
      this._fail('DUPLICATE_HANDLE',
        "engine handle " + handle + " already maps to '" + this._handleToId.get(handle) + "'");
    }

    var colliders = Array.isArray(spec.colliders) ? spec.colliders : [];
    var colliderHandles = [];
    var self = this;
    colliders.forEach(function (col) {
      if (!col || col.handle === undefined) {
        self._fail('INVALID_COLLIDER', "id '" + spec.id + "' has a collider without handle");
      }
      if (self._colliderToBody.has(col.handle)) {
        self._fail('DUPLICATE_COLLIDER_HANDLE', 'collider handle ' + col.handle + ' registered twice');
      }
      self._colliderToBody.set(col.handle, spec.id);
      colliderHandles.push(col.handle);
    });

    var rec = {
      id: spec.id,
      role: spec.role,
      body: spec.body,
      handle: handle,
      colliders: colliders,
      colliderHandles: colliderHandles,
      threeObjectId: spec.threeObjectId || null,
      ownsThreeObject: spec.ownsThreeObject !== false,
      userData: spec.userData || {}
    };
    this._bodies.set(spec.id, rec);
    this._handleToId.set(handle, spec.id);
    return rec;
  };

  PhysicsBodyRegistry.prototype.get = function (id) {
    var rec = this._bodies.get(id);
    if (!rec) this._fail('UNKNOWN_BODY_ID', "no physics body registered as '" + id + "'");
    return rec;
  };

  PhysicsBodyRegistry.prototype.has = function (id) { return this._bodies.has(id); };

  PhysicsBodyRegistry.prototype.idForHandle = function (handle) {
    var id = this._handleToId.get(handle);
    if (id === undefined) this._fail('UNKNOWN_BODY_HANDLE', 'no body for handle ' + handle);
    return id;
  };

  /** Collider handles can be registered before/after the body; this never throws. */
  PhysicsBodyRegistry.prototype.idForColliderHandle = function (h) {
    return this._colliderToBody.get(h) || null;
  };

  /**
   * Rebuild handle -> id maps from current records after an engine snapshot restore, where
   * body/collider wrapper objects (and possibly their exposed handle tokens) are replaced.
   */
  PhysicsBodyRegistry.prototype.reindexHandles = function () {
    this._handleToId.clear();
    this._colliderToBody.clear();
    var self = this;
    this._bodies.forEach(function (rec, id) {
      rec.handle = rec.body.handle;
      self._handleToId.set(rec.handle, id);
      (rec.colliders || []).forEach(function (col, i) {
        var h = col.handle;
        if (!rec.colliderHandles) rec.colliderHandles = [];
        rec.colliderHandles[i] = h;
        self._colliderToBody.set(h, id);
      });
    });
    return this;
  };

  PhysicsBodyRegistry.prototype.ids = function () { return Array.from(this._bodies.keys()); };

  PhysicsBodyRegistry.prototype.records = function () { return Array.from(this._bodies.values()); };

  PhysicsBodyRegistry.prototype.idsByRole = function (role) {
    return this.records().filter(function (r) { return r.role === role; }).map(function (r) { return r.id; });
  };

  PhysicsBodyRegistry.prototype.bindThreeObject = function (id, threeObjectId) {
    var rec = this.get(id);
    if (!threeObjectId) this._fail('INVALID_THREE_ID', 'threeObjectId must be non-empty');
    rec.threeObjectId = threeObjectId;
    return rec;
  };

  PhysicsBodyRegistry.prototype.unregister = function (id) {
    var rec = this.get(id);
    rec.colliderHandles.forEach(function (h) { this._colliderToBody.delete(h); }, this);
    this._handleToId.delete(rec.handle);
    this._bodies.delete(id);
    return true;
  };

  PhysicsBodyRegistry.prototype.clear = function () {
    this._bodies.clear();
    this._handleToId.clear();
    this._colliderToBody.clear();
  };

  PhysicsBodyRegistry.prototype.size = function () { return this._bodies.size; };

  return { PhysicsBodyRegistry: PhysicsBodyRegistry };
});
