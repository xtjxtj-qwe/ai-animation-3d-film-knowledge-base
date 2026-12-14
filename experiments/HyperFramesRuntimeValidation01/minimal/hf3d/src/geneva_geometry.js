/* Procedural 3D geometry for the external Geneva drive (Stage 11).
 *
 * Geometry parameters come ONLY from the stage-10 GenevaSpec exported by
 * generate_scene_data.py. This module constructs meshes; it contains NO kinematics.
 * The slot profile algorithm mirrors the verified Stage 6 build_geneva_wheel()
 * (local XY, real radial slots, extruded along Z), so slots are actual geometry,
 * not decorative lines.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('three'));
  else root.GenevaGeometry = factory(root.THREE);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE) {
  'use strict';

  /** 2D wheel outline with real radial slots. Exposed for geometry tests. */
  function wheelProfilePoints(spec) {
    var rOut = spec.wheel_radius_m;
    var rIn = spec.slot_inner_radius_m;
    var hw = spec.slot_half_width_rad;
    var angles = spec.slot_angles_rad;
    var pts = [];
    for (var j = 0; j < angles.length; j++) {
      var a = angles[j];
      var start = a - hw, end = a + hw;
      pts.push([rOut * Math.cos(start), rOut * Math.sin(start)]);   // outer rim, slot start
      pts.push([rIn * Math.cos(start), rIn * Math.sin(start)]);     // slot wall inward
      pts.push([rIn * Math.cos(end), rIn * Math.sin(end)]);         // slot bottom
      pts.push([rOut * Math.cos(end), rOut * Math.sin(end)]);       // slot wall outward
      var nextStart = angles[(j + 1) % angles.length] - hw;
      if (j === angles.length - 1) nextStart += 2.0 * Math.PI;
      var span = nextStart - end;
      for (var s = 1; s < 4; s++) {
        var ang = end + span * s / 4.0;
        pts.push([rOut * Math.cos(ang), rOut * Math.sin(ang)]);     // rim arc sampling
      }
    }
    return pts;
  }

  function extrude(points, depth, centered) {
    var shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (var i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
    shape.closePath();
    var geo = new THREE.ExtrudeGeometry(shape, {
      depth: depth, bevelEnabled: false, steps: 1, curveSegments: 4
    });
    if (centered !== false) geo.translate(0, 0, -depth / 2.0);
    geo.computeVertexNormals();
    return geo;
  }

  function buildWheel(spec) {
    return extrude(wheelProfilePoints(spec), spec.thickness_m, true);
  }

  function buildCrank(spec) {
    var r = spec.pin_orbit_radius_m;
    var w = Math.max(0.010, 0.09 * r);
    var t = 0.014;
    return extrude([[0, -w / 2], [r, -w / 2], [r, w / 2], [0, w / 2]], t, true);
  }

  function buildPin(spec) {
    var g = new THREE.CylinderGeometry(spec.pin_radius_m, spec.pin_radius_m,
                                       spec.thickness_m * 1.8, 24, 1, false);
    g.rotateX(Math.PI / 2); // cylinder axis local Y -> local Z (mechanism rotation axis)
    return g;
  }

  function buildShaft(radius, length) {
    var g = new THREE.CylinderGeometry(radius, radius, length, 32, 1, false);
    g.rotateX(Math.PI / 2);
    return g;
  }

  function buildBasePlate(spec) {
    var cx = spec.center_distance_m / 2.0;
    var width = spec.center_distance_m + 0.22;
    var height = Math.max(0.30, 2.2 * spec.wheel_radius_m);
    return new THREE.BoxGeometry(width, height, 0.016);
  }

  function buildBearingHousing(radius) {
    var g = new THREE.CylinderGeometry(radius, radius, 0.018, 32, 1, false);
    g.rotateX(Math.PI / 2);
    return g;
  }

  /** Center-distance + axis reference lines (visual aids, not mechanical parts). */
  function buildAxisGuides(spec) {
    var pts = [];
    var z0 = -0.075, z1 = 0.075;
    // input axis (Z through origin)
    pts.push(0, 0, z0, 0, 0, z1);
    // output axis (Z through wheel center)
    var wc = spec.wheel_center_m;
    pts.push(wc[0], wc[1], z0, wc[0], wc[1], z1);
    // center distance line (X from input to output)
    pts.push(0, 0, z1, wc[0], wc[1], z1);
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return geo;
  }

  /** Geometry sanity report used by QA (not a kinematics check). */
  function geometryReport(spec) {
    var pts = wheelProfilePoints(spec);
    var rOut = spec.wheel_radius_m;
    var rIn = spec.slot_inner_radius_m;
    var slotBottoms = pts.filter(function (p) {
      return Math.abs(Math.sqrt(p[0] * p[0] + p[1] * p[1]) - rIn) < 1e-9;
    });
    var radial = pts.map(function (p) { return Math.sqrt(p[0] * p[0] + p[1] * p[1]); });
    return {
      profile_point_count: pts.length,
      expected_point_count: spec.slots * 7,
      slot_bottom_count: slotBottoms.length,
      expected_slot_bottom_count: spec.slots * 2,
      min_radius_m: Math.min.apply(null, radial),
      max_radius_m: Math.max.apply(null, radial),
      expected_inner_m: rIn,
      expected_outer_m: rOut,
      slots_have_real_depth: (rOut - rIn) > 0.5 * spec.pin_orbit_radius_m,
      pin_radius_m: spec.pin_radius_m,
      center_distance_m: spec.center_distance_m,
      wheel_center_m: spec.wheel_center_m
    };
  }

  return {
    wheelProfilePoints: wheelProfilePoints,
    buildWheel: buildWheel,
    buildCrank: buildCrank,
    buildPin: buildPin,
    buildShaft: buildShaft,
    buildBasePlate: buildBasePlate,
    buildBearingHousing: buildBearingHousing,
    buildAxisGuides: buildAxisGuides,
    geometryReport: geometryReport
  };
});
