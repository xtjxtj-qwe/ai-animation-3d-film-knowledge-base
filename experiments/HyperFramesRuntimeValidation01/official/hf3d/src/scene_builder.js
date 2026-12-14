/* Build the real Three.js scene: meshes, materials, lights, camera.
 * No motion logic here. All part transforms are assigned later by frame_driver.js.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SceneBuilder = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var root = globalThis;

  var VIEWS = {
    iso:   { position: [0.50, -0.58, 0.44], up: [0, 0, 1], look_at: [0.11, 0, 0] },
    side:  { position: [0.11, -0.72, 0.20], up: [0, 0, 1], look_at: [0.11, 0, 0] },
    front: { position: [0.11, 0, 0.62], up: [0, 1, 0], look_at: [0.11, 0, 0] }
  };

  function build(canvas, data, options) {
    options = options || {};
    var spec = data.geometry;
    var THREE = root.THREE;
    var GG = root.GenevaGeometry;
    var CA = root.CoordinateAdapter;

    var renderer = new THREE.WebGLRenderer({
      canvas: canvas, antialias: true, preserveDrawingBuffer: true, alpha: false
    });
    renderer.setPixelRatio(1);
    renderer.setSize(1280, 720, false);
    renderer.setClearColor(0x0b1020, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(42, 1280 / 720, 0.01, 20);
    var view = VIEWS[options.view] || VIEWS.iso;
    camera.up.set(view.up[0], view.up[1], view.up[2]);
    camera.position.set(view.position[0], view.position[1], view.position[2]);
    camera.lookAt(view.look_at[0], view.look_at[1], view.look_at[2]);

    scene.add(new THREE.AmbientLight(0x9fb4d0, 1.25));
    var key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(0.35, -0.45, 0.85);
    scene.add(key);
    var fill = new THREE.DirectionalLight(0x6f9dff, 0.85);
    fill.position.set(-0.5, 0.6, 0.35);
    scene.add(fill);

    function mat(color, metalness, roughness) {
      return new THREE.MeshStandardMaterial({
        color: color, metalness: metalness === undefined ? 0.55 : metalness,
        roughness: roughness === undefined ? 0.42 : roughness,
        side: THREE.DoubleSide
      });
    }

    var rootGroup = new THREE.Group();
    rootGroup.name = 'mechanismRoot';
    scene.add(rootGroup);

    var objects = {};

    // static base plate + two bearing housings (grouped under base_frame id)
    var baseGroup = new THREE.Group();
    baseGroup.name = 'base_frame';
    var baseMesh = new THREE.Mesh(GG.buildBasePlate(spec), mat(0x26303f, 0.3, 0.75));
    baseMesh.position.set(spec.center_distance_m / 2.0, 0, -0.052);
    baseGroup.add(baseMesh);
    [0, spec.center_distance_m].forEach(function (x) {
      var h = new THREE.Mesh(GG.buildBearingHousing(0.030), mat(0x49586b, 0.6, 0.5));
      h.position.set(x, 0, -0.030);
      baseGroup.add(h);
    });
    rootGroup.add(baseGroup);
    objects.base_frame = baseGroup;

    // fixed shafts (static; never rotated)
    var inputShaft = new THREE.Mesh(GG.buildShaft(0.010, 0.15), mat(0xb8c2cc, 0.85, 0.25));
    inputShaft.position.set(0, 0, 0);
    rootGroup.add(inputShaft);
    objects.drive_axis = inputShaft;

    var outputShaft = new THREE.Mesh(GG.buildShaft(0.010, 0.15), mat(0xb8c2cc, 0.85, 0.25));
    outputShaft.position.set(spec.wheel_center_m[0], spec.wheel_center_m[1], 0);
    rootGroup.add(outputShaft);
    objects.wheel_axis = outputShaft;

    // moving crank, pin, wheel: direct children of unrotated root
    var crank = new THREE.Mesh(GG.buildCrank(spec), mat(0xff8a3d, 0.45, 0.38));
    rootGroup.add(crank);
    objects.drive_crank = crank;

    var pin = new THREE.Mesh(GG.buildPin(spec), mat(0xffd23f, 0.55, 0.3));
    rootGroup.add(pin);
    objects.drive_pin = pin;

    var wheel = new THREE.Mesh(GG.buildWheel(spec), mat(0x3fd0c9, 0.5, 0.35));
    rootGroup.add(wheel);
    objects.geneva_wheel = wheel;

    // axis / center-distance guides (LineSegments, static reference)
    var guides = new THREE.LineSegments(
      GG.buildAxisGuides(spec),
      new THREE.LineDashedMaterial({ color: 0x8fa9c8, dashSize: 0.012, gapSize: 0.008, transparent: true, opacity: 0.75 })
    );
    guides.computeLineDistances();
    rootGroup.add(guides);
    objects.axis_reference = guides;

    return {
      THREE: THREE, renderer: renderer, scene: scene, camera: camera,
      root: rootGroup, objects: objects, view: view, spec: spec,
      geometry_report: GG.geometryReport(spec)
    };
  }

  return { build: build, VIEWS: VIEWS };
});
