/* PhysicsThreeAdapter (Stage 14).
 *
 * One-way transform sync:
 *
 *     physics body  ->  Three.js Object3D   (DYNAMIC and physics-owned proxies)
 *     kinematic source (mechanism data) -> physics target   (via FeederKinematicBridge)
 *
 * The adapter NEVER writes physics transforms back into the deterministic mechanism
 * objects owned by Stage 13, and NEVER reads a dynamic Object3D's position as a physics
 * input (that would create a bidirectional loop). Mechanism meshes stay owned by the
 * Stage 13 frame driver; only their measured poses are sampled to drive kinematic colliders.
 *
 * Coordinates: both Rapier and the repo's Three scenes are right-handed, z-up, metres,
 * xyzw quaternions, so no axis permutation is needed. Any mm/deg conversion happens in the
 * bridge, not here.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../physics/constants.js'));
  } else root.PHYS_THREE_ADAPTER = factory(root.PHYS_CONST);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C) {
  'use strict';

  function PhysicsThreeAdapter(opts) {
    opts = opts || {};
    this.registry = opts.registry;
    this.objects = new Map(); // physics id -> THREE.Object3D
    this.three = opts.THREE || (typeof THREE !== 'undefined' ? THREE : null);
    this.syncCount = 0;
  }

  PhysicsThreeAdapter.prototype.bind = function (physicsId, object3D) {
    if (!object3D) throw new Error('MISSING_OBJECT3D: cannot bind ' + physicsId);
    this.objects.set(physicsId, object3D);
    if (this.registry) this.registry.bindThreeObject(physicsId, object3D.uuid || physicsId);
    return this;
  };

  PhysicsThreeAdapter.prototype.unbind = function (physicsId) {
    this.objects.delete(physicsId);
    return this;
  };

  /**
   * Copy body states into bound Object3Ds.
   * @param {object} bodies map id -> bodyState (from driver.evaluate().bodies)
   * @param {object} [opts] onlyRoles e.g. [DYNAMIC] to avoid touching kinematic visuals
   */
  PhysicsThreeAdapter.prototype.sync = function (bodies, opts) {
    opts = opts || {};
    var onlyRoles = opts.onlyRoles || null;
    var self = this;
    var moved = [];
    this.objects.forEach(function (obj, id) {
      var st = bodies[id];
      if (!st) return;
      if (onlyRoles && onlyRoles.indexOf(st.role) === -1) return;
      obj.position.set(st.translation[0], st.translation[1], st.translation[2]);
      obj.quaternion.set(st.rotation[0], st.rotation[1], st.rotation[2], st.rotation[3]);
      moved.push(id);
    });
    this.syncCount += 1;
    return moved;
  };

  /**
   * Extract a world-space pose from a Three.Object3D for a KINEMATIC collider target.
   * The object must already have an updated matrixWorld (caller updates the scene graph).
   * Returns plain arrays; does NOT mutate the object.
   */
  PhysicsThreeAdapter.prototype.readWorldPose = function (object3D) {
    if (!object3D) throw new Error('MISSING_OBJECT3D');
    if (object3D.updateWorldMatrix) object3D.updateWorldMatrix(true, false);
    var e = object3D.matrixWorld.elements; // column-major
    // translation in elements 12,13,14
    var t = [e[12], e[13], e[14]];
    var q = new (this.three ? this.three.Quaternion : Object)();
    if (this.three) {
      q.setFromRotationMatrix(object3D.matrixWorld);
      return { translation: t, rotation: [q.x, q.y, q.z, q.w] };
    }
    // Minimal fallback: callers in Node use the coordinate bridge instead.
    return { translation: t, rotation: [0, 0, 0, 1] };
  };

  PhysicsThreeAdapter.prototype.reset = function () {
    this.syncCount = 0;
    return this;
  };

  return { PhysicsThreeAdapter: PhysicsThreeAdapter };
});
