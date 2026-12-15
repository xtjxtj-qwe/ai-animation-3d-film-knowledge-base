/* PhysicsSnapshotManager (Stage 14).
 *
 * Two random-access strategies, both explicit:
 *
 *   1. FULL REPLAY (always works): rebuild the world from its serializable initial spec and
 *      step to the target frame. O(target_frame * substeps), zero dependence on cached state.
 *   2. SNAPSHOT ACCELERATION (when supported): store Rapier binary snapshots at selected
 *      frames and restore the nearest one, then step the remainder.
 *
 * Rapier snapshots are engine-build-specific binary blobs; they are NOT cross-version and
 * NOT a deterministic-state guarantee across platforms. Every snapshot is therefore tagged
 * with {version, engine, frame, step, configHash} and validated before restore. The initial
 * spec hash guards against restoring a snapshot into a different scene configuration.
 *
 * Event-collector history is not part of the engine snapshot; callers decide whether event
 * logs are re-derived during replay (the driver does) or cleared.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./constants.js'));
  } else root.PHYS_SNAPSHOT = factory(root.PHYS_CONST);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C) {
  'use strict';

  var SNAPSHOT_FORMAT = 'stage14-physics-snapshot-v1';

  function hashString(str) {
    // Small deterministic FNV-1a 32-bit hash for config identity (not a security hash).
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return ('00000000' + (h >>> 0).toString(16)).slice(-8);
  }

  function PhysicsSnapshotManager(opts) {
    opts = opts || {};
    this.manager = opts.manager;
    this.maxSnapshots = opts.maxSnapshots || 32;
    this.engineTag = opts.engineTag || 'rapier3d-compat';
    this.configHash = hashString(JSON.stringify(this.manager.toJSON()));
    this._snapshots = new Map(); // frame -> envelope
  }

  PhysicsSnapshotManager.prototype.computeConfigHash = function () {
    this.configHash = hashString(JSON.stringify(this.manager.toJSON()));
    return this.configHash;
  };

  PhysicsSnapshotManager.prototype.capture = function (frame) {
    var bytes = this.manager.snapshot();
    var env = {
      format: SNAPSHOT_FORMAT,
      engine: this.engineTag,
      frame: frame,
      step: this.manager.stepIndex,
      configHash: this.configHash,
      bytes: bytes,
      byteLength: bytes.length,
      capturedAt: null // deliberately no wall clock: keeps logs reproducible
    };
    this._snapshots.set(frame, env);
    this._evict();
    return { frame: frame, step: env.step, byteLength: env.byteLength, configHash: env.configHash };
  };

  PhysicsSnapshotManager.prototype._evict = function () {
    if (this._snapshots.size <= this.maxSnapshots) return;
    var frames = Array.from(this._snapshots.keys()).sort(function (a, b) { return a - b; });
    while (this._snapshots.size > this.maxSnapshots) {
      this._snapshots.delete(frames.shift());
    }
  };

  PhysicsSnapshotManager.prototype.has = function (frame) { return this._snapshots.has(frame); };

  PhysicsSnapshotManager.prototype.nearestAtOrBefore = function (frame) {
    var best = null;
    this._snapshots.forEach(function (env, f) {
      if (f <= frame && (best === null || f > best)) best = f;
    });
    return best;
  };

  PhysicsSnapshotManager.prototype.restore = function (frame) {
    var env = this._snapshots.get(frame);
    if (!env) {
      var err = new Error('NO_SNAPSHOT: frame ' + frame);
      err.code = 'NO_SNAPSHOT';
      throw err;
    }
    if (env.format !== SNAPSHOT_FORMAT) {
      throw new Error('SNAPSHOT_FORMAT_MISMATCH: ' + env.format);
    }
    if (env.configHash !== this.configHash) {
      var e = new Error('SNAPSHOT_CONFIG_MISMATCH: snapshot ' + env.configHash + ' vs world ' + this.configHash);
      e.code = 'SNAPSHOT_CONFIG_MISMATCH';
      throw e;
    }
    this.manager.restoreSnapshot(env.bytes, env.step);
    return { frame: env.frame, step: env.step };
  };

  PhysicsSnapshotManager.prototype.clear = function () { this._snapshots.clear(); };

  PhysicsSnapshotManager.prototype.frames = function () {
    return Array.from(this._snapshots.keys()).sort(function (a, b) { return a - b; });
  };

  PhysicsSnapshotManager.prototype.stats = function () {
    var totalBytes = 0;
    this._snapshots.forEach(function (e) { totalBytes += e.byteLength; });
    return { count: this._snapshots.size, totalBytes: totalBytes, frames: this.frames() };
  };

  return {
    PhysicsSnapshotManager: PhysicsSnapshotManager,
    hashString: hashString,
    SNAPSHOT_FORMAT: SNAPSHOT_FORMAT
  };
});
