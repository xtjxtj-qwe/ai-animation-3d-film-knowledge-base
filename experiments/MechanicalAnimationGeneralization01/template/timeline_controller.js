/* Timeline controller (Stage 12 template).
 *
 * Frame-index policy only: clamping, looping, time<->frame conversion, and
 * reproducible random frame lists. It never advances a mechanism; it produces
 * frame indices that are then fed to UniversalFrameDriver.applyFrame().
 *
 * Determinism note: the LCG here exists so that "random access" tests are
 * reproducible run to run. It is NOT used to generate motion.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TimelineController = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function create(opts) {
    opts = opts || {};
    var fps = opts.fps || 24;
    var totalFrames = opts.total_frames || 144;
    var durationS = opts.duration_s || (totalFrames / fps);

    function clamp(i) {
      if (typeof i !== 'number' || !isFinite(i)) throw new Error('frame index must be finite');
      return Math.max(0, Math.min(totalFrames - 1, Math.floor(i)));
    }

    function wrap(i) {
      if (typeof i !== 'number' || !isFinite(i)) throw new Error('frame index must be finite');
      var n = Math.floor(i) % totalFrames;
      return n < 0 ? n + totalFrames : n;
    }

    function frameToTime(i) { return clamp(i) / fps; }
    function timeToFrame(t) { return clamp(Math.round(t * fps)); }

    function lcg(seed) {
      var s = (seed >>> 0) || 1;
      return function () { s = (1664525 * s + 1013904223) >>> 0; return s / 4294967296; };
    }

    /** Reproducible sample of `count` distinct frame indices. */
    function sampleFrames(count, seed) {
      if (count > totalFrames) throw new Error('cannot sample more frames than exist');
      var rng = lcg(seed === undefined ? 20261214 : seed);
      var picked = [], seen = {};
      while (picked.length < count) {
        var f = Math.floor(rng() * totalFrames);
        if (!seen[f]) { seen[f] = true; picked.push(f); }
      }
      return picked;
    }

    function allFrames() {
      var out = [];
      for (var i = 0; i < totalFrames; i++) out.push(i);
      return out;
    }

    return {
      fps: fps, total_frames: totalFrames, duration_s: durationS,
      clamp: clamp, wrap: wrap,
      frameToTime: frameToTime, timeToFrame: timeToFrame,
      sampleFrames: sampleFrames, allFrames: allFrames,
      lcg: lcg
    };
  }

  return { create: create };
});
