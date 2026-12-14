/* Payload (workpiece) carrier (Stage 13).
 *
 * The workpiece is the only object in the scene that belongs to neither mechanism, and it
 * is the thing that makes "feed" and "index" one process instead of two animations.
 *
 * Motion source - one real signal, no invented choreography:
 *   The pallet position is the running minimum of (pusher face - half pallet), clamped at
 *   the station. That single monotone rule is the physical statement "a pusher can push,
 *   it cannot pull, and the station stop holds the part": no easing curve, no timer, and
 *   the pallet can never move while the pusher is moving away.
 *
 * Axis generalisation (this is what makes the layout fixable):
 *   The push axis is derived from the mounts, not assumed to be world +X:
 *       axis  a = normalize(feeder_mount - indexer_wheel_centre)
 *       u       = feeder local +X in world = (cos rot, sin rot)
 *       face    = (mount - wheel_centre).a + cx * (u.a) - slider_half
 *   i.e. the station-side END of the slider block (for either mounting sign). With the
 *   feeder rotated 180 deg the term (u.a) is -1, so increasing local slider x moves the
 *   face TOWARDS the station - the interlock therefore compares a RADIAL clearance,
 *   never a raw local coordinate. The slider body always lies OUTBOARD of this face.
 *
 * What is deliberately NOT modelled: carrying the pallet on the wheel. Measured reason in
 * config/scene_config.js (3): the indexer crank web sweeps |p - C| <= 0.163, which covers
 * wheel angles 177..273 deg, and the pin orbit passes r = 0.1556 exactly there. A pallet
 * riding in the disc plane would be struck during every revolution. The station is placed
 * outside the rim instead and the limitation is documented as GAP-13-02.
 *
 * No clock, no delta time, no state carried between frames at runtime: the monotone series
 * is built once per timeline (144 comparisons) into a table, and poseAt(f) is a pure lookup.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PayloadCarrier = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function fail(code, detail) {
    var err = new Error(code + ': ' + detail);
    err.name = 'PayloadCarrierError';
    err.code = code;
    err.detail = detail;
    return err;
  }

  function rotZ(deg) {
    var a = deg * Math.PI / 180;
    return { c: Math.cos(a), s: Math.sin(a) };
  }

  /**
   * @param {object} opts
   *   payload  : config.process.payload
   *   feeder   : { mount:{position,rotation_z_deg}, geometry:{slider_len_m}, data }
   *   indexer  : { mount:{position,rotation_z_deg}, geometry:{wheel_center_m}, data }
   *   timeline : MasterTimeline
   */
  function create(opts) {
    opts = opts || {};
    var cfg = opts.payload;
    var feeder = opts.feeder;
    var indexer = opts.indexer;
    var timeline = opts.timeline;
    if (!cfg) throw fail('MISSING_PAYLOAD_CONFIG', 'process.payload required');
    if (!feeder || !indexer) throw fail('MISSING_INSTANCE', 'feeder and indexer required');
    if (!timeline) throw fail('MISSING_TIMELINE', 'timeline required');

    var halfX = cfg.size_m[0] / 2;
    var stationX = cfg.station_m[0];
    var retractedX = cfg.retracted_x_m;
    var sliderHalf = feeder.geometry.slider_len_m / 2;

    // ---- indexer wheel centre in world = mount + Rz(mount_rot) * local wheel centre ----
    var idxRot = rotZ(indexer.mount.rotation_z_deg || 0);
    var wc = indexer.geometry.wheel_center_m;
    var wheelCentre = [
      indexer.mount.position[0] + idxRot.c * wc[0] - idxRot.s * wc[1],
      indexer.mount.position[1] + idxRot.s * wc[0] + idxRot.c * wc[1],
      indexer.mount.position[2] + (wc[2] || 0)
    ];

    // ---- push axis derived from the mounts, not assumed ----
    var fm = feeder.mount.position;
    var dx = fm[0] - wheelCentre[0];
    var dy = fm[1] - wheelCentre[1];
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (!(dist > 1e-6)) {
      throw fail('DEGENERATE_PUSH_AXIS',
                 'feeder mount coincides with the indexer wheel centre');
    }
    var axis = [dx / dist, dy / dist];              // wheel centre -> feeder mount
    var fRot = rotZ(feeder.mount.rotation_z_deg || 0);
    var u = [fRot.c, fRot.s];                       // feeder local +X in world
    var align = u[0] * axis[0] + u[1] * axis[1];    // +1 same way, -1 flipped mount
    var axisOffset = dx * axis[0] + dy * axis[1];   // == dist, kept explicit

    /**
     * Radial coordinate of the pusher's LEADING face (the slider end nearest the station),
     * measured outward from the wheel centre along the push axis (metres). Larger ==
     * further from the station.
     */
    function faceCoord(masterFrame) {
      var m = timeline.dataFrameFor(feeder.id, masterFrame);
      var cx = m.frame_state.mechanism.parts.slider.position_m[0];
      // The slider spans local x [cx - h, cx + h]. Along the push axis the station-side
      // end is the MINIMUM of {axisOffset + (cx-h)*align, axisOffset + (cx+h)*align}
      // = axisOffset + cx*align - h. (The old expression (cx - h)*align was the OUTBOARD
      // end for a 180 deg mount, which made the pallet sit inside the 55 mm slider body;
      // the spatial check caught it as surface_intersection on 11 of 19 frames.)
      return axisOffset + cx * align - sliderHalf;
    }

    /** How far outboard of the station the pusher face currently is (metres, signed). */
    function clearanceAt(masterFrame) {
      return faceCoord(masterFrame) - stationX;
    }

    function wheelAngleDeg(masterFrame) {
      var m = timeline.dataFrameFor(indexer.id, masterFrame);
      var part = m.frame_state.mechanism.parts.geneva_wheel;
      return (part.angle_rad || 0) * 180 / Math.PI;
    }

    var table = null;
    var deliveredFrame = null;

    function buildTable() {
      var rows = [];
      var p = retractedX;                       // a pusher can only push
      for (var f = 0; f < timeline.total_frames; f++) {
        var face = faceCoord(f);
        var push = face - halfX;
        if (push < p) p = push;
        if (p < stationX) p = stationX;          // the station stop holds it
        rows.push({ frame: f, fed_x: p, face_coord: face, clearance: face - stationX });
      }
      var tol = cfg.delivery_tolerance_m === undefined ? 5e-4 : cfg.delivery_tolerance_m;
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].fed_x - stationX < tol) { deliveredFrame = i; break; }
      }
      if (deliveredFrame === null) {
        throw fail('PAYLOAD_NEVER_DELIVERED',
                   'pallet never reaches the station x=' + stationX + ' within ' +
                   timeline.total_frames + ' frames');
      }
      table = rows;
      return { rows: rows, delivered_frame: deliveredFrame };
    }

    /**
     * Absolute payload pose for one master frame.
     * @returns {{mode:'fed', position:number[], angle_rad:number,
     *            fed_x_m:number, face_coord_m:number, clearance_m:number,
     *            wheel_angle_deg:number, frame:number}}
     */
    function poseAt(masterFrame) {
      if (!table) buildTable();
      var f = timeline.clampFrame(masterFrame);
      var row = table[f];
      return {
        mode: 'fed',
        position: [row.fed_x, cfg.station_m[1], cfg.station_m[2]],
        angle_rad: 0,
        fed_x_m: row.fed_x,
        face_coord_m: row.face_coord,
        clearance_m: row.clearance,
        wheel_angle_deg: wheelAngleDeg(f),
        frame: f
      };
    }

    function describe() {
      if (!table) buildTable();
      var faces = table.map(function (r) { return r.face_coord; });
      var feds = table.map(function (r) { return r.fed_x; });
      return {
        id: cfg.id,
        size_m: cfg.size_m,
        station_m: cfg.station_m,
        push_axis: axis,
        align: align,
        wheel_centre_world_m: wheelCentre,
        feeder_face_coord_range_m: [Math.min.apply(null, faces), Math.max.apply(null, faces)],
        feeder_face_clearance_range_m: [
          Math.min.apply(null, faces) - stationX,
          Math.max.apply(null, faces) - stationX],
        fed_x_range_m: [Math.min.apply(null, feds), Math.max.apply(null, feds)],
        delivered_frame: deliveredFrame,
        mode_per_frame: table.map(function () { return 'fed'; }),
        note: 'linear pusher only; pallet is not carried by the wheel (see GAP-13-02)'
      };
    }

    return {
      id: cfg.id,
      poseAt: poseAt,
      faceCoord: faceCoord,
      clearanceAt: clearanceAt,
      wheelAngleDeg: wheelAngleDeg,
      buildTable: buildTable,
      describe: describe,
      table: function () { if (!table) buildTable(); return table; },
      get delivered_frame() { if (!table) buildTable(); return deliveredFrame; },
      get station_x() { return stationX; }
    };
  }

  return { create: create };
});
