// 独立抽查探针（只读运行于测试工作树，不修改任何被审核文件）
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REV = path.resolve(__dirname, '..');
const BASE = 'E:/stage24-review01-test-wt/experiments/BridgeFoundation01';
const Model = require(`${BASE}/src/core/stage24/model24.js`);
const Checks = require(`${BASE}/src/validation/stage24_checks.js`);
const clone = m => JSON.parse(JSON.stringify(m));

const out = { generated_at: new Date().toISOString(), note: '独立抽查探针：正常样例、非法参数、单点破坏负向、参数边界绕过探针；运行时只操作内存对象。', normal_and_negative: [], boundary_bypass_probes: [] };

const normal = Model.build('CS', { variant: 'standard' });
const normalChecks = Checks.run(normal);
out.normal_and_negative.push({ id: 'NORMAL_CS', description: '标准 CS 场景正常构建并运行 48 项检查', components: normal.components.length, relations: normal.relations.length, hash: normal.hash, applicable: normalChecks.results.filter(r => r.status !== 'NOT_APPLICABLE').length, pass: normalChecks.results.filter(r => r.status === 'PASS').length, fail: normalChecks.results.filter(r => r.status === 'FAIL').length, not_applicable: normalChecks.results.filter(r => r.status === 'NOT_APPLICABLE').length });

const invalidParam = Model.validateParams('CS', { overrides: { tower_height_mm: -1 } });
out.normal_and_negative.push({ id: 'INVALID_PARAM_NEG', description: '非法参数 tower_height_mm=-1 应被 validateParams 拒绝', validate: invalidParam });

const mut = clone(normal);
const cableIdx = mut.components.findIndex(c => c.type === 'stay_cable');
mut.components.splice(cableIdx, 1);
const mutChecks = Checks.run(mut);
out.normal_and_negative.push({ id: 'MUTATION_REMOVE_CABLE', description: '独立删除一根 stay_cable，检查 CS03 必须 FAIL', cs03: mutChecks.results.find(r => r.id === 'CS03'), cs04: mutChecks.results.find(r => r.id === 'CS04'), failed_ids: mutChecks.results.filter(r => r.status === 'FAIL').map(r => r.id) });

const mut2 = clone(normal);
const cable = mut2.components.find(c => c.type === 'stay_cable');
cable.endpoints.start[0] += 300; cable.connection_points.start[0] += 300;
const mut2Checks = Checks.run(mut2);
out.normal_and_negative.push({ id: 'MUTATION_MOVE_CABLE', description: '独立将首根拉索塔端 X 偏移 300mm，检查 CS04 必须 FAIL', cs04: mut2Checks.results.find(r => r.id === 'CS04'), failed_ids: mut2Checks.results.filter(r => r.status === 'FAIL').map(r => r.id) });

function probe(id, scene, overrides, description) {
  let validate, build;
  try { validate = Model.validateParams(scene, { overrides }); } catch (e) { validate = { threw: e.message }; }
  try { const m = Model.build(scene, { overrides }); build = { built: true, components: m.components.length, relations: m.relations.length, hash: m.hash }; } catch (e) { build = { built: false, error: e.message }; }
  out.boundary_bypass_probes.push({ id, scene, description, overrides, validate, build });
}
probe('P1', 'CS', { tower_anchor_min_ratio: 'abc' }, '非数值 tower_anchor_min_ratio 应由 validateParams 返回结构化错误');
probe('P2', 'CS', { tower_anchor_max_ratio: 'oops' }, '非数值 tower_anchor_max_ratio 应由 validateParams 返回结构化错误');
probe('P3', 'SB', { side_cable_diameter_mm: -5 }, '负值边跨主缆直径应被 validateParams 拒绝');
probe('P4', 'LIB', { catalog_origin_mm: [0, 0, 'x'] }, '非数值 catalog_origin_mm 应被 validateParams 拒绝');
probe('P5', 'SUB', { deck_width_mm: 24000, pier_cap_width_ratio: 1.0, bearing_elastomeric_size_mm: [3000, 3000, 120] }, '支座平面尺寸超出 config bounds.bearing_sizes [200,2500] 仍应被拒绝');
probe('P6', 'SUB', { pier_column_count: 4 }, 'config bounds.pier_column_count 允许 4，但 validator 只允许 1~3');
probe('P7', 'CS', { cable_diameter_mm: 100000 }, '超大拉索直径无上限校验');
probe('P8', 'CS', { foo_unknown_key: 123 }, '未知 overrides 键被并入 params 且 validateParams 返回 ok');

fs.writeFileSync(path.join(REV, 'evidence', 'code_probe_results.json'), JSON.stringify(out, null, 2) + '\n');
for (const x of out.normal_and_negative) console.log('NEG', x.id, JSON.stringify(x).slice(0, 260));
for (const x of out.boundary_bypass_probes) console.log('PROBE', x.id, 'validate=' + JSON.stringify(x.validate).slice(0, 140), 'build=' + JSON.stringify(x.build).slice(0, 160));