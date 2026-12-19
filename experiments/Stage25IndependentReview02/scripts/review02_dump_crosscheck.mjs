// Stage 25 第二轮独立审核：dump 与模型构建/构件 ID 对应关系独立交叉核对
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUDIT = path.resolve(__dirname, '..');
const WT = path.resolve(AUDIT, '..', '..');
const dump = JSON.parse(fs.readFileSync(path.join(WT, 'experiments/BridgeFoundation01/assets/stage25_model_dump.json'), 'utf8'));
const rec = JSON.parse(fs.readFileSync(path.join(AUDIT, 'evidence/recompute_results.json'), 'utf8'));
const rows = [];
let allMatch = true;
for (const sid of dump.order) {
  const s = dump.scenes[sid];
  const m = rec.model_sizes[sid] || rec.model_sizes.scenes[sid];
  const ids = s.components.map(c => c.id);
  const dup = ids.length - new Set(ids).size;
  const row = {
    scene: sid, course: s.course, variant: s.variant,
    dump_components: s.components.length, standard_components: m.standard_components, standard_hash: m.standard_hash,
    dump_hash: s.hash, wide_components: m.wide_components, wide_hash: m.wide_hash, dump_wide_component_count: s.wide_component_count,
    duplicate_ids: dup, component_count_field: s.component_count,
    counts_match: s.components.length === m.standard_components && s.components.length === s.component_count,
    hash_match: s.hash === m.standard_hash,
    wide_counts_match: s.wide_component_count === m.wide_components, wide_hash_match: s.wide_hash === m.wide_hash,
  };
  if (!(row.counts_match && row.hash_match && row.wide_counts_match && row.wide_hash_match && dup === 0)) allMatch = false;
  rows.push(row);
}
const out = { task: 'TASK-STAGE25-INDEPENDENT-REVIEW-02', generated_at: new Date().toISOString(), standard_total: rows.reduce((a, r) => a + r.dump_components, 0), wide_total: rows.reduce((a, r) => a + r.wide_components, 0), scene_count: rows.length, all_match: allMatch, rows };
fs.writeFileSync(path.join(AUDIT, 'evidence/model_dump_crosscheck.json'), JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify(out, null, 2));
process.exit(allMatch ? 0 : 1);