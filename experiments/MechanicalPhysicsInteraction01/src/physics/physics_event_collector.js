/* PhysicsEventCollector (Stage 14).
 *
 * Wraps a Rapier EventQueue and turns raw collider-handle pairs into stable, serializable
 * contact records keyed by body string IDs. Rapier reports collision START/STOP; contact
 * FORCE events are a separate opt-in channel and are only drained when the engine build and
 * collider configuration support them (see reports - do not equate a collision event with a
 * solved contact force).
 *
 * Stability: within one physics step the engine may report pairs in any order, so records
 * are sorted by (step, bodyIdA, bodyIdB, kind). The collector keeps a compact per-step log
 * plus cumulative counters for tests.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./constants.js'));
  } else root.PHYS_EVENTS = factory(root.PHYS_CONST);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C) {
  'use strict';

  function PhysicsEventCollector(opts) {
    opts = opts || {};
    this.registry = opts.registry;
    this.enableContactForces = !!opts.enableContactForces;
    this.reset();
  }

  PhysicsEventCollector.prototype.reset = function () {
    this.stepCount = 0;
    this.started = [];   // all collision-start records, in stable order
    this.ended = [];     // all collision-stop records
    this.forces = [];    // contact-force records (when supported/enabled)
    this._activePairs = new Set(); // "a|b" of currently touching body ids
    return this;
  };

  PhysicsEventCollector.prototype._pairKey = function (a, b) {
    return [a, b].sort().join('|');
  };

  PhysicsEventCollector.prototype._bodyIdForCollider = function (colliderHandle) {
    if (!this.registry) return 'collider:' + colliderHandle;
    var id = this.registry.idForColliderHandle(colliderHandle);
    if (id) return id;
    // fall back to body handle mapping
    return 'collider:' + colliderHandle;
  };

  /**
   * Drain one physics step's queue.
   * @param {object} eventQueue Rapier EventQueue (drainCollisionEvents / drainContactForceEvents)
   * @param {number} step global physics step index
   * @returns {{started:object[], ended:object[], forces:object[]}}
   */
  PhysicsEventCollector.prototype.drainStep = function (eventQueue, step) {
    var self = this;
    var stepStarted = [];
    var stepEnded = [];
    var stepForces = [];

    if (eventQueue && typeof eventQueue.drainCollisionEvents === 'function') {
      eventQueue.drainCollisionEvents(function (h1, h2, colliding) {
        var idA = self._bodyIdForCollider(h1);
        var idB = self._bodyIdForCollider(h2);
        var key = self._pairKey(idA, idB);
        var rec = {
          step: step,
          frame: null, // filled by driver if known
          bodyA: idA,
          bodyB: idB,
          pair: key,
          colliderHandles: [h1, h2]
        };
        if (colliding) {
          if (!self._activePairs.has(key)) {
            self._activePairs.add(key);
            stepStarted.push(rec);
          }
        } else {
          self._activePairs.delete(key);
          stepEnded.push(rec);
        }
      });
    }

    if (this.enableContactForces && eventQueue &&
        typeof eventQueue.drainContactForceEvents === 'function') {
      eventQueue.drainContactForceEvents(function (forceEvent) {
        // Rapier ContactForceEvent: { collider1(), collider2(), totalForceMagnitude, ... }
        try {
          var h1 = forceEvent.collider1 ? forceEvent.collider1().handle : null;
          var h2 = forceEvent.collider2 ? forceEvent.collider2().handle : null;
          stepForces.push({
            step: step,
            bodyA: self._bodyIdForCollider(h1),
            bodyB: self._bodyIdForCollider(h2),
            total_force_magnitude: typeof forceEvent.totalForceMagnitude === 'number'
              ? forceEvent.totalForceMagnitude : null
          });
        } catch (e) {
          stepForces.push({ step: step, error: e.message });
        }
      });
    }

    var sortFn = function (r) { return [r.step, r.bodyA, r.bodyB].join('|'); };
    stepStarted.sort(function (a, b) { return sortFn(a) < sortFn(b) ? -1 : 1; });
    stepEnded.sort(function (a, b) { return sortFn(a) < sortFn(b) ? -1 : 1; });
    stepForces.sort(function (a, b) { return sortFn(a) < sortFn(b) ? -1 : 1; });

    this.started.push.apply(this.started, stepStarted);
    this.ended.push.apply(this.ended, stepEnded);
    this.forces.push.apply(this.forces, stepForces);
    this.stepCount = step + 1;

    return { started: stepStarted, ended: stepEnded, forces: stepForces };
  };

  PhysicsEventCollector.prototype.activePairs = function () {
    return Array.from(this._activePairs.values()).sort();
  };

  /** Collision intervals per unordered body pair: [{pair,startStep,endStep|null}]. */
  PhysicsEventCollector.prototype.intervals = function () {
    var open = new Map();
    var out = [];
    this.started.forEach(function (e) {
      if (!open.has(e.pair)) open.set(e.pair, { pair: e.pair, bodyA: e.bodyA, bodyB: e.bodyB, startStep: e.step, endStep: null });
    });
    this.ended.forEach(function (e) {
      var iv = open.get(e.pair);
      if (iv && iv.endStep === null) {
        iv.endStep = e.step;
        out.push(iv);
        open.delete(e.pair);
      }
    });
    open.forEach(function (iv) { out.push(iv); }); // still touching at end
    return out.sort(function (a, b) { return a.startStep - b.startStep || (a.pair < b.pair ? -1 : 1); });
  };

  PhysicsEventCollector.prototype.counts = function () {
    return {
      collision_started: this.started.length,
      collision_ended: this.ended.length,
      contact_force_events: this.forces.length,
      active_pairs: this._activePairs.size
    };
  };

  return { PhysicsEventCollector: PhysicsEventCollector };
});
