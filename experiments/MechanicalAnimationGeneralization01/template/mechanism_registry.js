/* Mechanism registry (Stage 12 template).
 *
 * Holds mechanism DESCRIPTORS only - never geometry algorithms, never kinematics.
 * A new mechanism is added by writing one manifest that declares:
 *   id, label, data global, geometry module global, coordinate basis, part roles,
 *   camera views, HUD text, and mechanism-specific QA checks.
 *
 * The scene factory and the universal frame driver consume these descriptors, so the
 * shared code contains no `if (mechanism === 'geneva')` branch anywhere.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MechanismRegistry = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var entries = {};
  var order = [];

  function register(manifest) {
    if (!manifest || !manifest.id) throw new Error('manifest requires id');
    if (entries[manifest.id]) throw new Error('mechanism already registered: ' + manifest.id);
    if (!manifest.roles) throw new Error('manifest ' + manifest.id + ' requires roles');
    Object.keys(manifest.roles).forEach(function (partId) {
      var role = manifest.roles[partId];
      if (['REQUIRED_DYNAMIC', 'REQUIRED_STATIC', 'OPTIONAL', 'CAMERA'].indexOf(role) === -1) {
        throw new Error('manifest ' + manifest.id + ' part ' + partId + ' has invalid role ' + role);
      }
    });
    entries[manifest.id] = manifest;
    order.push(manifest.id);
    return manifest;
  }

  function get(id) {
    if (!entries[id]) throw new Error('unknown mechanism: ' + id + ' (registered: ' + order.join(', ') + ')');
    return entries[id];
  }

  function list() {
    return order.map(function (id) {
      var m = entries[id];
      return {
        id: m.id,
        label: m.label,
        evidence_level: m.evidence_level,
        kinematics_source: m.kinematics_source,
        parts: Object.keys(m.roles)
      };
    });
  }

  return { register: register, get: get, list: list, ids: function () { return order.slice(); } };
});
