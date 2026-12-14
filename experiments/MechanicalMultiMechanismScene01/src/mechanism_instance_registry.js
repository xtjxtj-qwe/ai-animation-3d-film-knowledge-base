/* Mechanism instance registry (Stage 13).
 *
 * Turns a scene config entry into a mounted, addressable mechanism instance:
 *
 *   config entry  ->  Stage-12 manifest (roles / basis / views / hud)   [registry lookup]
 *                 ->  Stage-12 geometry module .build(data)            [frozen module]
 *                 ->  THREE.Group mounted under the SCENE (mount TRS)  [one root per instance]
 *                 ->  SceneObjectRegistry keyed by GLOBAL ids          [Stage-12 validation]
 *
 * Hierarchy rule (requirement 8): the kinematics output stays LOCAL. The instance root
 * carries only the static mounting transform; the driver writes mechanism-local TRS into
 * the children, so world transforms come from the parent chain. No mechanism frame value
 * is ever rewritten with a scene offset.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MechanismInstanceRegistry = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var root = globalThis;

  function fail(code, detail) {
    var err = new Error(code + ': ' + detail);
    err.name = 'MechanismInstanceError';
    err.code = code;
    err.detail = detail;
    return err;
  }

  function resolveGlobal(name) {
    if (root[name] !== undefined) return root[name];
    if (root.window && root.window[name] !== undefined) return root.window[name];
    return undefined;
  }

  function create(opts) {
    opts = opts || {};
    var THREE = opts.THREE || root.THREE;
    var MR = opts.MechanismRegistry || root.MechanismRegistry;
    var SOF = opts.SceneObjectRegistry || root.SceneObjectRegistry;
    var NS = opts.namespace;
    var scene = opts.scene;
    if (!THREE) throw fail('MISSING_THREE', 'THREE required');
    if (!MR) throw fail('MISSING_REGISTRY', 'MechanismRegistry required');
    if (!SOF) throw fail('MISSING_OBJECT_REGISTRY', 'SceneObjectRegistry required');
    if (!NS) throw fail('MISSING_NAMESPACE', 'SceneNamespace required');
    if (!scene) throw fail('MISSING_SCENE', 'THREE.Scene required');

    var byId = {};
    var order = [];

    function deg2rad(d) { return d * Math.PI / 180; }

    /**
     * @param {object} cfg one config.instances entry
     * @param {object} [override] { data } for tests that inject corrupt data
     */
    function add(cfg, override) {
      override = override || {};
      if (!cfg || !cfg.id) throw fail('INVALID_INSTANCE', 'instance id required');
      if (byId[cfg.id]) throw fail('DUPLICATE_INSTANCE', 'instance ' + cfg.id + ' already added');

      var manifest = MR.get(cfg.mechanism_id);
      var data = override.data || resolveGlobal(cfg.data_global);
      if (!data) throw fail('MISSING_DATA', 'data global ' + cfg.data_global + ' not loaded');
      var geometryModule = resolveGlobal(manifest.geometry_global);
      if (!geometryModule) {
        throw fail('MISSING_GEOMETRY', 'geometry global ' + manifest.geometry_global + ' not loaded');
      }

      var geometry = geometryModule.build(data);

      // one root per instance: the mounting transform lives here and nowhere else
      var mountRoot = new THREE.Group();
      mountRoot.name = 'instance:' + cfg.id;
      var m = cfg.mount || {};
      var pos = m.position || [0, 0, 0];
      mountRoot.position.set(pos[0], pos[1], pos[2]);
      mountRoot.rotation.set(0, 0, deg2rad(m.rotation_z_deg || 0));
      mountRoot.add(geometry.root);
      scene.add(mountRoot);
      mountRoot.updateMatrixWorld(true);

      // global ids for every part the geometry produced
      var parts = {};
      Object.keys(geometry.objects).forEach(function (localId) {
        var obj = geometry.objects[localId];
        if (!obj) return;
        var gid = NS.globalId(cfg.namespace, localId);
        obj.name = gid;                     // scene graph speaks global ids
        parts[localId] = obj;
      });
      NS.registerInstance({ instance_id: cfg.id, namespace: cfg.namespace, parts: parts });

      // role table from the Stage-12 manifest, re-keyed to global ids
      var defs = {};
      Object.keys(manifest.roles).forEach(function (localId) {
        var gid = NS.globalId(cfg.namespace, localId);
        var obj = parts[localId] || null;
        if (!obj && manifest.roles[localId] !== 'OPTIONAL') {
          throw fail('MISSING_OBJECT3D',
                     'manifest declares ' + localId + ' as ' + manifest.roles[localId] +
                     ' but geometry produced no Object3D');
        }
        defs[gid] = { role: manifest.roles[localId], object: obj };
      });

      var registry = SOF.create({
        mechanism_id: cfg.id,
        basis: manifest.basis,
        unit: manifest.unit,
        objects: defs
      });
      registry.captureRest();               // rest pose includes the mount transform

      var instance = {
        id: cfg.id,
        label: cfg.label || manifest.label,
        namespace: cfg.namespace,
        mechanism_id: cfg.mechanism_id,
        manifest: manifest,
        data: data,
        mount: cfg.mount || {},
        time_map: cfg.time_map || { speed: 1, offset_frames: 0 },
        mountRoot: mountRoot,
        geometryRoot: geometry.root,
        geometry_report: geometry.geometry_report,
        parts: parts,                        // local id -> Object3D
        objects: geometry.objects,
        registry: registry,
        roles_global: (function () {
          var out = {};
          Object.keys(defs).forEach(function (gid) { out[gid] = defs[gid].role; });
          return out;
        })()
      };

      byId[cfg.id] = instance;
      order.push(cfg.id);
      return instance;
    }

    function get(id) {
      var i = byId[id];
      if (!i) throw fail('UNKNOWN_INSTANCE', 'instance ' + id + ' not registered (known: ' +
                         order.join(', ') + ')');
      return i;
    }

    function list() { return order.map(function (id) { return byId[id]; }); }
    function ids() { return order.slice(); }

    function stats() {
      var dynamic = 0, statik = 0, optional = 0, meshes = 0;
      order.forEach(function (id) {
        var inst = byId[id];
        dynamic += inst.registry.listByRole('REQUIRED_DYNAMIC').length;
        statik += inst.registry.listByRole('REQUIRED_STATIC').length;
        optional += inst.registry.listByRole('OPTIONAL').length;
        inst.mountRoot.traverse(function (o) { if (o.isMesh) meshes++; });
      });
      return { instances: order.length, required_dynamic: dynamic, required_static: statik,
               optional: optional, meshes: meshes,
               registered_objects: order.reduce(function (a, id) {
                 return a + byId[id].registry.order.length;
               }, 0) };
    }

    /** Drive counts without touching the scene - used by the performance test. */
    function drivenCount() {
      return order.reduce(function (a, id) {
        return a + byId[id].registry.listByRole('REQUIRED_DYNAMIC').length;
      }, 0);
    }

    return { add: add, get: get, list: list, ids: ids, stats: stats, drivenCount: drivenCount };
  }

  return { create: create };
});
