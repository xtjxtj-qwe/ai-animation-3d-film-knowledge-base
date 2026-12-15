/* Per-frame scene validation (Stage 15).
 *
 * Runs the classifier over the monitored pairs every output frame and reduces them to one status.
 * Reduction rules (deliberately pessimistic):
 *   any UNEXPECTED_COLLISION                  -> UNSAFE
 *   any UNKNOWN pair / unknown body state      -> UNKNOWN   (never promoted to SAFE)
 *   guard penetration > max_penetration_m      -> UNSAFE (PENETRATION_LIMIT)
 *   otherwise                                  -> SAFE
 *
 * The validator never reads the animation clock and never widens a collider gap to hide an
 * overlap: it measures the configured collider extents, which are the same numbers the physics
 * world was built from.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../validation/contact_classifier.js'));
  else root.STAGE15_VALIDATOR = factory(root.STAGE15_CONTACT);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Contact) {
  'use strict';

  var HALF_KEEP = {};

  function staticPose(center) {
    return { translation: [center[0], center[1], center[2]], rotation: [0, 0, 0, 1] };
  }

  function SceneValidator(cfg) {
    this.cfg = cfg;
    this.statics = {};
    this.statics[cfg.TABLE.id] = { pose: staticPose(cfg.TABLE.center_m), half: cfg.TABLE.half_m };
    cfg.RAILS.forEach(function (r) {
      this.statics[r.id] = { pose: staticPose(r.center_m), half: r.half_m };
    }, this);
  }

  /**
   * @param {object} o
   *   states: { bodyId: bodyState }, wheel: {center, radius, z0, z1}, phase: 'push'|'return'|'idle'
   */
  SceneValidator.prototype.validate = function (o) {
    var cfg = this.cfg, skin = cfg.PROCESS.contact_skin_m;
    var states = o.states || {};
    var pairs = [];
    var wp = states[cfg.WORKPIECE.id];
    var staged = states[cfg.STAGED_WORKPIECE.id];

    pairs.push(Contact.classify({
      name: 'pusher|workpiece', kind: 'design', phase: o.phase,
      a: { id: cfg.PUSHER.id, pose: states[cfg.PUSHER.id], half: cfg.PUSHER.half_m },
      b: { id: cfg.WORKPIECE.id, pose: wp, half: cfg.WORKPIECE.half_m },
      skin_m: skin
    }));
    pairs.push(Contact.classify({
      name: 'workpiece|table', kind: 'support',
      a: { id: cfg.WORKPIECE.id, pose: wp, half: cfg.WORKPIECE.half_m },
      b: { id: cfg.TABLE.id, pose: this.statics[cfg.TABLE.id].pose, half: cfg.TABLE.half_m },
      skin_m: skin
    }));
    var self = this;
    ['rail_high', 'rail_low', 'backstop'].forEach(function (id) {
      pairs.push(Contact.classify({
        name: 'workpiece|' + id, kind: 'guard',
        a: { id: cfg.WORKPIECE.id, pose: wp, half: cfg.WORKPIECE.half_m },
        b: { id: id, pose: self.statics[id].pose, half: self.statics[id].half },
        skin_m: skin
      }));
    });
    pairs.push(Contact.classifyCircle({
      name: 'workpiece|geneva_wheel', kind: 'unexpected',
      b: { id: cfg.WORKPIECE.id, pose: wp, half: cfg.WORKPIECE.half_m },
      circle: o.wheel, skin_m: skin
    }));
    // second dynamic body: resting only, proves unrelated bodies are not disturbed
    pairs.push(Contact.classify({
      name: 'staged|table', kind: 'support',
      a: { id: cfg.STAGED_WORKPIECE.id, pose: staged, half: cfg.STAGED_WORKPIECE.half_m },
      b: { id: cfg.TABLE.id, pose: this.statics[cfg.TABLE.id].pose, half: cfg.TABLE.half_m },
      skin_m: skin
    }));
    pairs.push(Contact.classify({
      name: 'staged|rail_high', kind: 'guard',
      a: { id: cfg.STAGED_WORKPIECE.id, pose: staged, half: cfg.STAGED_WORKPIECE.half_m },
      b: { id: 'rail_high', pose: this.statics['rail_high'].pose, half: this.statics['rail_high'].half },
      skin_m: skin
    }));

    var status = 'SAFE';
    var reasons = [];
    var maxGuardPen = 0;
    var wheelClearance = null;
    pairs.forEach(function (p) {
      if (p.status === 'UNEXPECTED_COLLISION') { status = 'UNSAFE'; reasons.push('UNEXPECTED:' + p.name); }
      else if (p.status === 'UNKNOWN' && status !== 'UNSAFE') { status = 'UNKNOWN'; reasons.push('UNKNOWN:' + p.name); }
      if ((p.kind === 'guard' || p.kind === 'unexpected') && p.depth_m) {
        if (p.depth_m > maxGuardPen) maxGuardPen = p.depth_m;
      }
      if (p.name === 'workpiece|geneva_wheel') wheelClearance = p.gap_m;
    });
    if (maxGuardPen > cfg.PROCESS.max_penetration_m && status !== 'UNKNOWN') {
      status = 'UNSAFE';
      reasons.push('PENETRATION_LIMIT');
    }
    return {
      status: status,
      reasons: reasons,
      pairs: pairs,
      max_guard_penetration_m: maxGuardPen,
      wheel_clearance_m: wheelClearance
    };
  };

  return { SceneValidator: SceneValidator };
});