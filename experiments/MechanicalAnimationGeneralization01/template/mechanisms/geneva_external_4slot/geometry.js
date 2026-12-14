/* Geneva external 4-slot - mechanism-owned 3D geometry + assembly (Stage 12 template).
 *
 * Derived from Stage 11 experiments/Mechanical3DRenderingHyperFrames01/src/geneva_geometry.js
 * and its scene_builder.js assembly. The Stage 11 files stay frozen; this module is the
 * mechanism-specific half of the template (geometry is allowed to differ per mechanism,
 * everything else is shared).
 *
 * Contains NO kinematics: every transform is assigned by the universal frame driver.
 * The slot profile mirrors the verified Stage 6 build_geneva_wheel() (real radial slots).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('three'));
  else root.GenevaMechanismGeometry = factory(root.THREE);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE) {
  'use strict';

  function wheelProfilePoints(spec) {
    var rOut = spec.wheel_radius_m;
    var rIn = spec.slot_inner_radius_m;
    var hw = spec.slot_half_width_rad;
    var angles = spec.slot_angles_rad;
    var pts = [];
    for (var j = 0; j < angles.length; j++) {
      var a = angles[j];
      var start = a - hw, end = a + hw;
      pts.push([rOut * Math.cos(start), rOut * Math.sin(start)]);
      pts.push([rIn * Math.cos(start), rIn * Math.sin(start)]);
      pts.push([rIn * Math.cos(end), rIn * Math.sin(end)]);
      pts.push([rOut * Math.cos(end), rOut * Math.sin(end)]);
      var nextStart = angles[(j + 1) % angles.length] - hw;
      if (j === angles.length - 1) nextStart += 2.0 * Math.PI;
      var span = nextStart - end;
      for (var s = 1; s < 4; s++) {
        var ang = end + span * s / 4.0;
        pts.push([rOut * Math.cos(ang), rOut * Math.sin(ang)]);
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

  function buildWheel(spec) { return extrude(wheelProfilePoints(spec), spec.thickness_m, true); }

  function buildCrank(spec) {
    var r = spec.pin_orbit_radius_m;
    var w = Math.max(0.010, 0.09 * r);
    return extrude([[0, -w / 2], [r, -w / 2], [r, w / 2], [0, w / 2]], 0.014, true);
  }

  function buildPin(spec) {
    var g = new THREE.CylinderGeometry(spec.pin_radius_m, spec.pin_radius_m,
                                       spec.thickness_m * 1.8, 24, 1, false);
    g.rotateX(Math.PI / 2);
    return g;
  }

  function buildShaft(radius, length) {
    var g = new THREE.CylinderGeometry(radius, radius, length, 32, 1, false);
    g.rotateX(Math.PI / 2);
    return g;
  }

  function buildBasePlate(spec) {
    var width = spec.center_distance_m + 0.22;
    var height = Math.max(0.30, 2.2 * spec.wheel_radius_m);
    return new THREE.BoxGeometry(width, height, 0.016);
  }

  function buildBearingHousing(radius) {
    var g = new THREE.CylinderGeometry(radius, radius, 0.018, 32, 1, false);
    g.rotateX(Math.PI / 2);
    return g;
  }

  function buildAxisGuides(spec) {
    var pts = [];
    var z0 = -0.075, z1 = 0.075;
    pts.push(0, 0, z0, 0, 0, z1);
    var wc = spec.wheel_center_m;
    pts.push(wc[0], wc[1], z0, wc[0], wc[1], z1);
    pts.push(0, 0, z1, wc[0], wc[1], z1);
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return geo;
  }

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
      slots_have_real_depth: (rOut - rIn) > 0.5 * spec.pin_orbit_radius_m,
      mesh_count: 7
    };
  }

  /** Assemble the mechanism. Every Object3D is a child of an UNROTATED root. */
  function build(data) {
    var spec = data.geometry;
    var rootGroup = new THREE.Group();
    rootGroup.name = 'mechanismRoot';
    var objects = {};

    function mat(color, metalness, roughness) {
      return new THREE.MeshStandardMaterial({
        color: color, metalness: metalness, roughness: roughness, side: THREE.DoubleSide
      });
    }

    var baseGroup = new THREE.Group();
    baseGroup.name = 'base_frame';
    var plate = new THREE.Mesh(buildBasePlate(spec), mat(0x26303f, 0.3, 0.75));
    plate.position.set(spec.center_distance_m / 2.0, 0, -0.052);
    baseGroup.add(plate);
    [0, spec.center_distance_m].forEach(function (x) {
      var h = new THREE.Mesh(buildBearingHousing(0.030), mat(0x49586b, 0.6, 0.5));
      h.position.set(x, 0, -0.030);
      baseGroup.add(h);
    });
    rootGroup.add(baseGroup);
    objects.base_frame = baseGroup;

    var inputShaft = new THREE.Mesh(buildShaft(0.010, 0.15), mat(0xb8c2cc, 0.85, 0.25));
    rootGroup.add(inputShaft);
    objects.drive_axis = inputShaft;

    var outputShaft = new THREE.Mesh(buildShaft(0.010, 0.15), mat(0xb8c2cc, 0.85, 0.25));
    outputShaft.position.set(spec.wheel_center_m[0], spec.wheel_center_m[1], 0);
    rootGroup.add(outputShaft);
    objects.wheel_axis = outputShaft;

    var crank = new THREE.Mesh(buildCrank(spec), mat(0xff8a3d, 0.45, 0.38));
    rootGroup.add(crank);
    objects.drive_crank = crank;

    var pin = new THREE.Mesh(buildPin(spec), mat(0xffd23f, 0.55, 0.3));
    rootGroup.add(pin);
    objects.drive_pin = pin;

    var wheel = new THREE.Mesh(buildWheel(spec), mat(0x3fd0c9, 0.5, 0.35));
    rootGroup.add(wheel);
    objects.geneva_wheel = wheel;

    var guides = new THREE.LineSegments(buildAxisGuides(spec),
      new THREE.LineDashedMaterial({ color: 0x8fa9c8, dashSize: 0.012, gapSize: 0.008,
                                     transparent: true, opacity: 0.75 }));
    guides.computeLineDistances();
    rootGroup.add(guides);
    objects.axis_reference = guides;

    return { root: rootGroup, objects: objects, geometry_report: geometryReport(spec) };
  }

  return {
    build: build,
    wheelProfilePoints: wheelProfilePoints,
    geometryReport: geometryReport,
    wheel_radius: function (spec) { return spec.wheel_radius_m; }
  };
});
