/* HUD readout renderer (Stage 12 template).
 *
 * Why this file exists: the raw JS used to contain
 *     if (mechanism_id === 'geneva_...') { ... } else { ... }
 * in the shared scene page AND in the official wrapper. That is a mechanism branch in
 * shared code - exactly what this stage forbids. The mechanism now DECLARES what to show:
 *
 *   hud.readouts = [
 *     { label: 'phase', source: 'phase', kind: 'phase' },
 *     { label: 'output wheel', source: 'part_angle:geneva_wheel', digits: 1, unit: '\u00b0' },
 *     { label: 'slider x', source: 'motion.slider_x_m', digits: 4, unit: ' m' }
 *   ]
 *
 * Source grammar (deliberately tiny, no eval, no expressions):
 *   'phase'                -> frameState.mechanism.phase          (string)
 *   'input_angle'          -> frameState.mechanism.input_state.input_angle_rad  (rad -> deg)
 *   'part_angle:<part-id>' -> frameState.mechanism.parts[<id>].angle_rad         (rad -> deg)
 *   'motion.<key>'         -> frameState.mechanism.motion_parameters.<key>       (number)
 *
 * Anything else is rejected loudly instead of silently rendering NaN.
 *
 * UMD: browser -> window.HudRenderer, Node -> module.exports.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HudRenderer = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var RAD_TO_DEG = 180 / Math.PI;

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function mechanismOf(frameState) {
    if (!frameState) throw new Error('HudRenderer: frameState required');
    return frameState.mechanism || frameState;
  }

  function num(v, digits) {
    if (typeof v !== 'number' || !isFinite(v)) return null;
    return v.toFixed(digits === undefined ? 3 : digits);
  }

  /** Resolve one declared readout against one absolute frame state. */
  function resolve(frameState, spec) {
    var m = mechanismOf(frameState);
    if (!spec || typeof spec.source !== 'string') {
      throw new Error('HudRenderer: readout needs a string source');
    }
    var src = spec.source;

    if (src === 'phase') {
      return { text: m.phase === undefined ? null : String(m.phase), kind: spec.kind || 'phase' };
    }
    if (src === 'input_angle') {
      var ia = m.input_state && m.input_state.input_angle_rad;
      return { text: num(typeof ia === 'number' ? ia * RAD_TO_DEG : ia, spec.digits), kind: spec.kind };
    }
    if (src.indexOf('part_angle:') === 0) {
      var pid = src.slice('part_angle:'.length);
      var part = m.parts && m.parts[pid];
      if (!part) throw new Error('HudRenderer: unknown part id in readout: ' + pid);
      var ang = part.angle_rad;
      return { text: num(typeof ang === 'number' ? ang * RAD_TO_DEG : ang, spec.digits), kind: spec.kind };
    }
    if (src.indexOf('motion.') === 0) {
      var key = src.slice('motion.'.length);
      var mp = m.motion_parameters || {};
      return { text: num(mp[key], spec.digits), kind: spec.kind };
    }
    throw new Error('HudRenderer: unsupported readout source: ' + src);
  }

  function line(frameState, spec) {
    var r = resolve(frameState, spec);
    var label = esc(spec.label || spec.source);
    if (r.text === null) {
      return label + ' <b style="color:#ff6b6b">n/a</b>';
    }
    var text = esc(r.text + (spec.unit || ''));
    if (r.kind === 'phase') {
      var color = (r.text === 'index') ? '#ffd23f' : '#6ee7d6';
      return label + ' <b style="color:' + color + '">' + text + '</b>';
    }
    return label + ' <b style="color:#dbe7ff">' + text + '</b>';
  }

  /** All declared readouts, in declaration order, as HTML lines. */
  function lines(frameState, readouts) {
    if (!readouts || !readouts.length) return [];
    return readouts.map(function (spec) { return line(frameState, spec); });
  }

  return { resolve: resolve, line: line, lines: lines, escape: esc };
});
