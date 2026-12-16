// Stage 25 模型统一导出（供 Blender、浏览器、测试与文档复用；单一数据源 model25.js）
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const Model = require('../src/core/stage25/model25.js');
const B25 = global.BRIDGEPARAMS25;

const lines = [];
const log = s => { lines.push(s); console.log(s); };
const dump = {
  stage: 25,
  generated_at: new Date().toISOString(),
  source: 'experiments/BridgeFoundation01/src/core/stage25/model25.js',
  units: 'mm',
  coordinate_system: 'X 顺桥向 / Y 横桥向 / Z 竖向（向上为正），单位 mm；Three.js 与 Blender 仅在展示/资产创建边界统一 /1000 转为 m',
  truthfulness_level: B25.meta.truthfulness_level,
  grading_ceiling: B25.meta.grading_ceiling,
  truthfulness_note: B25.meta.engineering_boundary,
  kinematics_scope: B25.meta.kinematics_scope,
  variant_labels: Object.fromEntries(Object.entries(B25.variants).map(([k, v]) => [k, v.label])),
  scene_names: Object.fromEntries(Model.SCENE_IDS.map(id => [id, B25.scenes[id].name])),
  course_of_scene: Object.fromEntries(Model.SCENE_IDS.map(id => [id, B25.scenes[id].course])),
  generic_modules: B25.genericModules,
  bridge_modules: B25.bridgeModules,
  scenes: {},
  order: [...Model.SCENE_IDS]
};
for (const id of Model.SCENE_IDS) {
  const m = Model.build(id, { variant: 'standard' });
  const w = Model.build(id, { variant: 'wide' });
  const entry = {
    sceneId: m.sceneId, variant: m.variant, course: m.meta.course,
    hash: m.hash, hash_full: m.hash_full, wide_hash: w.hash, wide_hash_full: w.hash_full,
    wide_component_count: w.components.length,
    meta: m.meta, params: m.params, layout: m.layout,
    component_count: m.components.length, relation_count: m.relations.length,
    assembly_count: m.assemblies.length, zone_count: m.zones.length,
    components: m.components, relations: m.relations, assemblies: m.assemblies, zones: m.zones,
    deck_system: m.deck_system, assembly_system: m.assembly_system, assembly_demo: m.assembly_demo,
    construction: m.construction, construction_info: m.construction_info,
    animation: m.animation, animation_info: m.animation_info,
    environment: m.environment, comprehensive: m.comprehensive
  };
  dump.scenes[id] = entry;
  const byGroup = {};
  for (const c of m.components) byGroup[c.group] = (byGroup[c.group] || 0) + 1;
  log(`${id}\tcomponents=${m.components.length}\trelations=${m.relations.length}\tsystems=${m.assembly_system ? 'asm' : '-'}${m.construction ? ',con' : ''}${m.animation ? ',anim' : ''}${m.environment ? ',env' : ''}\thash=${m.hash}\twide_hash=${w.hash}\twide_components=${w.components.length}\tgroups=${JSON.stringify(byGroup)}`);
}
const outFile = path.join(EXP_DIR, 'assets', 'stage25_model_dump.json');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(dump, null, 2) + '\n');
const total = Object.values(dump.scenes).reduce((s, x) => s + x.component_count, 0);
log(`STAGE25_MODEL_DUMP scenes=${Object.keys(dump.scenes).length} total_components=${total} file=${path.relative(EXP_DIR, outFile)} bytes=${fs.statSync(outFile).size}`);
fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'logs', 'stage25_export_model_dump.log'), lines.join('\n') + '\n');