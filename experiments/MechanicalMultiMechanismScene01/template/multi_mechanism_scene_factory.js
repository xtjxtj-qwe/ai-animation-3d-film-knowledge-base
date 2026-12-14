/* Multi-mechanism scene factory (Stage 13).
 *
 * Browser-side bootstrap: renderer, scene, lights, camera and the HUD root are created ONCE
 * here, not per mechanism. The mechanisms themselves are mounted by the manager from config.
 *
 * This file contains no mechanism name and no mechanism branch - the same test the Stage 12
 * template passes (`scripts/measure_reuse.py` style scan) can be applied to it.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MultiMechanismSceneFactory = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var root = globalThis;

  function build(opts) {
    opts = opts || {};
    var THREE = root.THREE;
    if (!THREE) throw new Error('THREE not loaded');
    var cfg = opts.config || root.MULTI_SCENE_CONFIG;
    if (!cfg) throw new Error('scene config not loaded');

    var width = opts.width || cfg.scene.width;
    var height = opts.height || cfg.scene.height;
    var canvas = opts.canvas;
    if (!canvas) throw new Error('factory requires a canvas');

    var renderer = new THREE.WebGLRenderer({
      canvas: canvas, antialias: true, preserveDrawingBuffer: true, alpha: false
    });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.setClearColor(cfg.scene.background, 1);
    if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(cfg.scene.fov_deg, width / height,
                                            cfg.scene.near, cfg.scene.far);
    var viewName = opts.view && cfg.scene.views[opts.view] ? opts.view : 'wide';
    var v = cfg.scene.views[viewName];
    camera.up.set(v.up[0], v.up[1], v.up[2]);
    camera.position.set(v.position[0], v.position[1], v.position[2]);
    camera.lookAt(v.look_at[0], v.look_at[1], v.look_at[2]);

    // Lights are created by the manager (scene-level rig, one per station) so that the
    // headless Node build and the browser build produce the SAME scene graph.

    var manager = root.MultiMechanismSceneManager.create({
      THREE: THREE, scene: scene, camera: camera, renderer: renderer, config: cfg
    });

    return {
      THREE: THREE, config: cfg, renderer: renderer, scene: scene, camera: camera,
      manager: manager, view: viewName,
      views: cfg.scene.views,
      width: width, height: height,
      /** one absolute master frame -> one rendered image */
      renderFrame: function (frameIndex, o) {
        o = o || {};
        var r = manager.applyMasterFrame(frameIndex, {
          view: o.view || viewName,
          cameraMode: o.cameraMode || 'view',
          cameraOn: o.cameraOn !== false
        });
        manager.driver.render();
        return r;
      }
    };
  }

  return { build: build };
});
