/* Slider-crank (inline, centric) - mechanism-owned 3D geometry (Stage 12 template).
 *
 * Mechanism frame (from experiments/MechanicalSliderCrank01/scripts/slider_kinematics.py):
 *   A = (0,0), crank pin B = (r cosθ, r sinθ), slider C = (x, 0),  plane = (x, z),
 *   out-of-plane thickness = y.  Rotation axis of the crank = -Y.
 * The template maps this to Three.js with basis mech_xz_axis_neg_y:
 *   three = (mech_x, -mech_z, mech_y)   (proper rotation, det = +1).
 *
 * Geometry is authored in each part's LOCAL frame:
 *   crank  : box from x=0 to x=+r along local +X (pivot at origin)
 *   rod    : box from x=-L/2 to x=+L/2 along local +X (centred)
 *   pin/slider : boxes/cylinders centred at their own origin
 * Transforms are assigned by the universal frame driver from exported frame data.
 *
 * Contains NO kinematics: the closed-form solve() lives in the Stage 5 module and is
 * called only by scripts/export_slider_frames.py.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('three'));
  else root.SliderCrankMechanismGeometry = factory(root.THREE);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE) {
  'use strict';

  function mat(color, metalness, roughness) {
    return new THREE.MeshStandardMaterial({
      color: color, metalness: metalness, roughness: roughness, side: THREE.DoubleSide
    });
  }

  function boxAlongX(len, thick, depth, offset) {
    var g = new THREE.BoxGeometry(len, thick, depth);
    g.translate(offset || 0, 0, 0);
    return g;
  }

  function cylinderAlongZ(radius, len, segments) {
    var g = new THREE.CylinderGeometry(radius, radius, len, segments || 24, 1, false);
    g.rotateX(Math.PI / 2);
    return g;
  }

  function build(data) {
    var spec = data.geometry;
    var r = spec.crank_radius_m;
    var L = spec.rod_length_m;
    var t = spec.thickness_m;
    var rootGroup = new THREE.Group();
    rootGroup.name = 'mechanismRoot';
    var objects = {};

    // ---- rotating input: crank web, pivot at local origin, extends to +X = pin ----
    // In Three space the motion plane is X-Y and the thickness axis is Z, so the web is
    // thin along Z and has its web height along Y.
    // web is taller (Y) than the rod so it stays readable when the rod overlaps it,
    // and offset slightly in Z so the two never z-fight
    var crankGeo = boxAlongX(r, 0.026, 0.012, r / 2);
    crankGeo.translate(0, 0, -0.005);
    var crank = new THREE.Mesh(crankGeo, mat(0xff8a3d, 0.45, 0.38));
    rootGroup.add(crank);
    objects.drive_crank = crank;

    // ---- crank pin: sits at B, driven by absolute Cartesian position ----
    var pin = new THREE.Mesh(cylinderAlongZ(spec.pin_radius_m, t * 1.5, 20), mat(0xffd23f, 0.55, 0.3));
    rootGroup.add(pin);
    objects.drive_pin = pin;

    // ---- connecting rod: centred box of length L along local +X ----
    var rod = new THREE.Mesh(boxAlongX(L, 0.020, t * 0.45, 0), mat(0x8ea8ff, 0.55, 0.35));
    rootGroup.add(rod);
    objects.connecting_rod = rod;

    // ---- slider block on the guide ----
    var slider = new THREE.Mesh(
      new THREE.BoxGeometry(spec.slider_len_m, spec.slider_h_m, spec.slider_depth_m),
      mat(0x3fd0c9, 0.5, 0.35)
    );
    rootGroup.add(slider);
    objects.slider = slider;

    // ---- static structure ------------------------------------------------------
    // Vertical back plate in the Three X-Y plane (mechanism plane), thin along Z.
    var staticGroup = new THREE.Group();
    staticGroup.name = 'base_frame';

    // frame plate must also carry the crank bearing at A (x = 0), otherwise the input
    // shaft would float in air - geometric consistency, not decoration
    var plateX0 = -0.048;
    var plateX1 = spec.guide_x_range_m[1] + 0.030;
    var plate = new THREE.Mesh(new THREE.BoxGeometry(plateX1 - plateX0, 0.126, 0.010),
                               mat(0x212b3a, 0.35, 0.75));
    plate.position.set((plateX0 + plateX1) / 2, -0.008, -0.050);
    staticGroup.add(plate);

    // bearing boss around the crank centre A (sits on the back plate)
    var boss = new THREE.Mesh(cylinderAlongZ(0.024, 0.020, 32), mat(0x49586b, 0.6, 0.5));
    boss.position.set(0, 0, -0.026);
    staticGroup.add(boss);

    // guide rail under the slider, spanning the stroke plus clearance
    var railLen = spec.guide_x_range_m[1] - spec.guide_x_range_m[0];
    var railTop = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.010, 0.042),
                                 mat(0x6f7d90, 0.7, 0.4));
    railTop.position.set((spec.guide_x_range_m[0] + spec.guide_x_range_m[1]) / 2,
                         -spec.slider_h_m / 2 - 0.005, 0);
    staticGroup.add(railTop);
    // two rail supports down to the back plate
    [spec.guide_x_range_m[0] + 0.015, spec.guide_x_range_m[1] - 0.015].forEach(function (x) {
      var s = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.050, 0.012), mat(0x49586b, 0.6, 0.5));
      s.position.set(x, -spec.slider_h_m / 2 - 0.030, -0.032);
      staticGroup.add(s);
    });
    rootGroup.add(staticGroup);
    objects.base_frame = staticGroup;

    // fixed input shaft: short front hub (visible) + rear stub through the plate
    var hub = new THREE.Mesh(cylinderAlongZ(0.0085, 0.030, 28), mat(0xb8c2cc, 0.85, 0.25));
    hub.position.set(0, 0, 0.019);
    rootGroup.add(hub);
    objects.drive_axis = hub;

    // guide centre line + stroke end ticks (visual aid, static, OPTIONAL role)
    var x0 = spec.guide_x_range_m[0], x1 = spec.guide_x_range_m[1];
    var pts = [
      x0, 0, 0.027, x1, 0, 0.027,          // guide centre line (the slider's stroke axis)
      x0, -0.014, 0.027, x0, 0.014, 0.027, // stroke start tick
      x1, -0.014, 0.027, x1, 0.014, 0.027  // stroke end tick
    ];
    var guides = new THREE.BufferGeometry();
    guides.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    var ref = new THREE.LineSegments(guides, new THREE.LineBasicMaterial({
      color: 0x7f97b8, transparent: true, opacity: 0.38
    }));
    rootGroup.add(ref);
    objects.axis_reference = ref;

    return {
      root: rootGroup,
      objects: objects,
      geometry_report: {
        crank_radius_m: r,
        rod_length_m: L,
        stroke_m: 2 * r,
        slider_x_range_m: [L - r, L + r],
        slot_bottom_count: 0,
        slots_have_real_depth: false,
        mesh_count: 8,
        note: 'slider-crank has no slots; stroke = 2r with centric inline layout'
      }
    };
  }

  return { build: build };
});
