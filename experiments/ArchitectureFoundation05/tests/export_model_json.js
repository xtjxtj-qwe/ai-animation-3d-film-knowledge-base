'use strict';
// Export all five scenario models to one JSON for Blender geometry checks / asset library.
const fs = require('node:fs');
const path = require('node:path');
const { EXP_DIR, M } = require('./helpers.js');
const out = { schema: 'arch17-blender-input-v1', generated_at: new Date().toISOString(), units: 'mm (Blender script converts to m)', scenarios: {} };
for (const s of ['A', 'B', 'C', 'D', 'TYPES']) {
  const m = M.build({ scenario: s });
  out.scenarios[s] = {
    label: m.summary.label, hash: m.hash, hashFull: m.hashFull,
    components: m.components.map(c => ({ id: c.id, type: c.type, group: c.group, role: c.role, system: c.system, bbox: c.bbox, size: c.size, center: c.center, attrs: c.attrs })),
    relations: m.relations.map(r => ({ id: r.id, kind: r.kind, from: r.from, to: r.to })),
    soil_layer_keys: m.soil.layers.map(L => L.key),
    space_ids: m.spaces.map(sp => sp.id)
  };
}
const file = path.join(EXP_DIR, 'assets', 'model_dump.json');
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify(out) + '\n');
console.log('WROTE', file, Object.fromEntries(Object.entries(out.scenarios).map(([k, v]) => [k, v.components.length])));