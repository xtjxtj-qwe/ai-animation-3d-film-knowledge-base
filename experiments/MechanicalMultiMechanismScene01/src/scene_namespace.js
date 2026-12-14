/* Scene namespace (Stage 13).
 *
 * One rule: every Object3D that a mechanism owns is addressed by a GLOBAL id
 * `<namespace>::<local id>`, never by the local id alone. Two instances may therefore own
 * parts with identical local names (both mechanisms have base_frame / drive_crank /
 * drive_pin) without one silently overwriting the other.
 *
 * Why a namespace instead of "rename the parts": the mechanism geometry modules are the
 * Stage 12 files, frozen. Prefixing at registration time keeps them untouched and keeps
 * frame data (which speaks local ids) unchanged - the translation happens once, here.
 *
 * Errors are loud, never silent:
 *   INVALID_NAMESPACE / INVALID_PART_ID / DUPLICATE_NAMESPACE / DUPLICATE_GLOBAL_ID
 *   MALFORMED_GLOBAL_ID
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SceneNamespace = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SEP = '::';
  var NS_RE = /^[A-Za-z][A-Za-z0-9_]{0,15}$/;
  var PART_RE = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

  function fail(code, detail) {
    var err = new Error(code + ': ' + detail);
    err.name = 'SceneNamespaceError';
    err.code = code;
    err.detail = detail;
    return err;
  }

  function assertNamespace(ns) {
    if (typeof ns !== 'string' || !NS_RE.test(ns)) {
      throw fail('INVALID_NAMESPACE', 'namespace must match /^[A-Za-z][A-Za-z0-9_]{0,15}$/ but got ' +
                 JSON.stringify(ns));
    }
    return ns;
  }

  function assertPartId(pid) {
    if (typeof pid !== 'string' || !PART_RE.test(pid)) {
      throw fail('INVALID_PART_ID', 'part id must match /^[A-Za-z][A-Za-z0-9_]{0,63}$/ but got ' +
                 JSON.stringify(pid));
    }
    return pid;
  }

  function create() {
    var byGlobal = {};       // global id -> {namespace, local_id, instance_id, object}
    var namespaces = {};     // namespace -> instance_id
    var order = [];
    var collisions_prevented = [];   // local ids that exist in >1 namespace

    function localIds() {
      var seen = {};
      order.forEach(function (gid) {
        var e = byGlobal[gid];
        seen[e.local_id] = (seen[e.local_id] || 0) + 1;
      });
      return seen;
    }

    /**
     * @param {object} def { instance_id, namespace, parts: { localId: Object3D } }
     * @returns {object} { globalId(localId), entries }
     */
    function registerInstance(def) {
      if (!def || !def.instance_id) throw fail('INVALID_INSTANCE', 'instance_id required');
      var ns = assertNamespace(def.namespace);
      if (namespaces[ns] !== undefined) {
        throw fail('DUPLICATE_NAMESPACE', 'namespace ' + ns + ' already used by instance ' +
                   namespaces[ns]);
      }
      namespaces[ns] = def.instance_id;
      var parts = def.parts || {};
      var added = [];
      Object.keys(parts).forEach(function (pid) {
        assertPartId(pid);
        var gid = ns + SEP + pid;
        if (byGlobal[gid]) {
          throw fail('DUPLICATE_GLOBAL_ID', 'global id ' + gid + ' already registered');
        }
        byGlobal[gid] = { namespace: ns, local_id: pid, instance_id: def.instance_id,
                          object: parts[pid] };
        order.push(gid);
        added.push(gid);
      });
      // record which local ids are now shared across namespaces (informational, proves the
      // collision was real and is now disambiguated)
      var counts = localIds();
      Object.keys(counts).forEach(function (lid) {
        if (counts[lid] > 1 && collisions_prevented.indexOf(lid) === -1) {
          collisions_prevented.push(lid);
        }
      });
      return added;
    }

    function globalId(namespace, localId) {
      assertNamespace(namespace);
      assertPartId(localId);
      return namespace + SEP + localId;
    }

    function parse(gid) {
      if (typeof gid !== 'string') throw fail('MALFORMED_GLOBAL_ID', 'not a string: ' + gid);
      var i = gid.indexOf(SEP);
      if (i <= 0 || i + SEP.length >= gid.length) {
        throw fail('MALFORMED_GLOBAL_ID', 'missing "' + SEP + '" separator: ' + gid);
      }
      return { namespace: gid.slice(0, i), local_id: gid.slice(i + SEP.length) };
    }

    function get(gid) {
      var e = byGlobal[gid];
      if (!e) throw fail('MALFORMED_GLOBAL_ID', 'unknown global id: ' + gid);
      return e;
    }

    function has(gid) { return !!byGlobal[gid]; }

    function ids() { return order.slice(); }

    function countByNamespace() {
      var out = {};
      order.forEach(function (gid) {
        var ns = byGlobal[gid].namespace;
        out[ns] = (out[ns] || 0) + 1;
      });
      return out;
    }

    function describe() {
      return {
        namespaces: Object.keys(namespaces).sort(),
        instances: Object.assign({}, namespaces),
        total_objects: order.length,
        count_by_namespace: countByNamespace(),
        shared_local_ids_disambiguated: collisions_prevented.slice(),
        separator: SEP
      };
    }

    /** Frame data speaks local ids; downstream validation speaks global ids. */
    function namespaceFrameState(instance, frameState) {
      if (!frameState || !frameState.mechanism || !frameState.mechanism.parts) {
        throw fail('MALFORMED_FRAME', 'frame state without mechanism.parts');
      }
      var parts = {};
      Object.keys(frameState.mechanism.parts).forEach(function (lid) {
        parts[globalId(instance.namespace, lid)] = frameState.mechanism.parts[lid];
      });
      return {
        frame_index: frameState.frame_index,
        time_s: frameState.time_s,
        camera: frameState.camera,
        mechanism: Object.assign({}, frameState.mechanism, {
          parts: parts,
          instance_id: instance.id,
          mechanism_id: instance.mechanism_id,
          local_parts: Object.keys(frameState.mechanism.parts)
        })
      };
    }

    return {
      registerInstance: registerInstance,
      globalId: globalId,
      parse: parse,
      get: get,
      has: has,
      ids: ids,
      countByNamespace: countByNamespace,
      describe: describe,
      namespaceFrameState: namespaceFrameState,
      SEPARATOR: SEP
    };
  }

  return { create: create, SEPARATOR: SEP };
});
