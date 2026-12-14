/* Mechanism scene factory (Stage 12 template).
 *
 * Builds everything that is NOT mechanism-specific: renderer, scene, lights, camera,
 * role registry, universal driver. The mechanism supplies only its geometry module
 * (via the manifest's geometry_global) and its data global.
 *
 * There is deliberately no mechanism name in this file.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MechanismSceneFactory = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var root = globalThis;

  var WIDTH = 1280, HEIGHT = 720;
  var BACKGROUND = 0x0b1020;

  function build(opts) {
    if (!opts || !opts.canvas) throw new Error('factory requires a canvas');
    var R = root.MechanismRegistry;
    var manifest = R.get(opts.mechanismId);
    var THREE = root.THREE;
    var CA = root.CoordinateAdapter;
    var data = opts.data || root[manifest.data_global];
    if (!data) throw new Error('data global missing: ' + manifest.data_global);
    var geometryModule = root[manifest.geometry_global];
    if (!geometryModule) throw new Error('geometry module missing: ' + manifest.geometry_global);

    var width = opts.width || WIDTH, height = opts.height || HEIGHT;
    var renderer = new THREE.WebGLRenderer({
      canvas: opts.canvas, antialias: true, preserveDrawingBuffer: true, alpha: false
    });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.setClearColor(BACKGROUND, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(42, width / height, 0.005, 20);
    var views = manifest.views;
    var viewName = opts.view && views[opts.view] ? opts.view : 'iso';
    var view = views[viewName];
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

    var geometry = geometryModule.build(data);
    scene.add(geometry.root);

    // role registry: manifest declares roles, geometry supplies Object3D instances
    var defs = {};
    Object.keys(manifest.roles).forEach(function (partId) {
      defs[partId] = { role: manifest.roles[partId], object: geometry.objects[partId] || null };
    });
    var registry = root.SceneObjectRegistry.create({
      mechanism_id: manifest.id,
      basis: manifest.basis,
      unit: manifest.unit,
      objects: defs
    });

    var driver = root.UniversalFrameDriver.create({
      scene: scene, camera: camera, renderer: renderer, registry: registry
    });

    return {
      THREE: THREE,
      CA: CA,
      manifest: manifest,
      data: data,
      renderer: renderer,
      scene: scene,
      camera: camera,
      driver: driver,
      registry: registry,
      geometry: geometry,
      geometry_report: geometry.geometry_report,
      views: views,
      view: viewName,
      width: width,
      height: height
    };
  }

  /** Manifest discovery used by tooling / QA (no Three.js needed). */
  function describeRegistered() {
    return root.MechanismRegistry.list();
  }

  return { build: build, describeRegistered: describeRegistered, WIDTH: WIDTH, HEIGHT: HEIGHT };
});
