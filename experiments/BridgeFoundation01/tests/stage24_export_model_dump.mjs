// Stage 24 模型统一导出（供图纸、Blender、浏览器与跨课程验证复用；单一数据源 model24.js）
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const Model = require('../src/core/stage24/model24.js');
const B24 = global.BRIDGEPARAMS24;

const lines = [];
const log = s => { lines.push(s); console.log(s); };
const dump = {
  stage: 24,
  generated_at: new Date().toISOString(),
  source: 'experiments/BridgeFoundation01/src/core/stage24/model24.js',
  units: 'mm',
  coordinate_system: 'X 顺桥向 / Y 横桥向 / Z 竖向（向上为正），单位 mm；Three.js 与 Blender 仅在展示/资产创建边界统一 /1000 转为 m',
  truthfulness_level: B24.meta.truthfulness_level,
  truthfulness_note: B24.meta.engineering_boundary,
  variant_labels: Object.fromEntries(Object.entries(B24.variants).map(([k, v]) => [k, v.label])),
  scene_names: { ...Model.SCENE_NAMES },
  scenes: {},
  order: [...Model.SCENE_IDS]
};
for (const id of Model.SCENE_IDS) {
  const m = Model.build(id, { variant: 'standard' });
  const w = Model.build(id, { variant: 'wide' });
  const entry = {
    sceneId: m.sceneId, variant: m.variant, course: m.meta.course,
    hash: m.hash, hash_full: m.hash_full, wide_hash: w.hash, wide_hash_full: w.hash_full,
    meta: m.meta, params: m.params, layout: m.layout,
    component_count: m.components.length, relation_count: m.relations.length,
    assembly_count: m.assemblies.length, zone_count: m.zones.length,
    components: m.components, relations: m.relations, assemblies: m.assemblies, zones: m.zones
  };
  dump.scenes[id] = entry;
  const byGroup = {};
  for (const c of m.components) byGroup[c.group] = (byGroup[c.group] || 0) + 1;
  log(`${id}\tcomponents=${m.components.length}\trelations=${m.relations.length}\tassemblies=${m.assemblies.length}\thash=${m.hash}\twide_hash=${w.hash}\tgroups=${JSON.stringify(byGroup)}`);
}
const outFile = path.join(EXP_DIR, 'assets', 'stage24_model_dump.json');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(dump, null, 2) + '\n');
const total = Object.values(dump.scenes).reduce((s, x) => s + x.component_count, 0);
log(`STAGE24_MODEL_DUMP scenes=${Object.keys(dump.scenes).length} total_components=${total} file=${path.relative(EXP_DIR, outFile)} bytes=${fs.statSync(outFile).size}`);
fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'logs', 'stage24_export_model_dump.log'), lines.join('\n') + '\n');