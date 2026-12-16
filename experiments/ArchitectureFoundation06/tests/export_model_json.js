'use strict';
/* 导出 10 个 ARCH-18 场景模型为统一 JSON，供 Blender 几何检查与资产库构建使用。 */
const fs = require('node:fs');
const path = require('node:path');
const { EXP_DIR, M, P, SCENARIOS } = require('./helpers.js');

const out = {
  schema: 'arch18-blender-input-v1',
  generated_by: 'tests/export_model_json.js',
  generated_at: new Date().toISOString(),
  units: 'mm (Blender 脚本需换算为 m)',
  source: 'config/basement.js + src/core/model18.js',
  scenarios: {}
};
for (const s of SCENARIOS) {
  const m = M.build({ scenario: s });
  out.scenarios[s] = {
    label: m.scenarioLabel, hash: m.hash, hashFull: m.hashFull,
    components: m.components.map(c => ({
      id: c.id, type: c.type, role: c.role, group: c.group, system: c.system,
      bbox: c.bbox, size: c.size, center: c.center, attrs: c.attrs
    })),
    relations: m.relations.map(r => ({ id: r.id, kind: r.kind, from: r.from, to: r.to })),
    soil_layer_keys: m.soil.layers.map(L => L.key),
    groundwater_z: P.soil.groundwater_z,
    space_ids: m.spaces.map(sp => sp.id)
  };
}
const file = path.join(EXP_DIR, 'assets', 'model_dump.json');
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify(out) + '\n');
console.log('WROTE', path.relative(EXP_DIR, file),
  Object.fromEntries(Object.entries(out.scenarios).map(([k, v]) => [k, v.components.length])));
