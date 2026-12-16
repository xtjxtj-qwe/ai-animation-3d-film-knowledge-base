// Stage 24 多组参数变体检查（跨 CS/CSH/SB/SUB/LIB 与 standard/wide）
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const Model = require('../src/core/stage24/model24.js');
const Checks = require('../src/validation/stage24_checks.js');

const cases = [
  { id: 'CS_single_radial', scene: 'CS', variant: 'standard', overrides: { cable_planes: 1, cables_per_side: 4, cable_arrangement: 'radial' } },
  { id: 'CS_single_fan6', scene: 'CS', variant: 'standard', overrides: { cable_planes: 1 } },
  { id: 'CS_single_harp3', scene: 'CS', variant: 'standard', overrides: { cable_planes: 1, cables_per_side: 3, cable_arrangement: 'harp' } },
  { id: 'CS_three_towers_fan', scene: 'CS', variant: 'standard', overrides: { tower_count: 3, deck_length_mm: 60000, tower_distance_mm: 18000 } },
  { id: 'CS_three_towers_single_radial', scene: 'CS', variant: 'standard', overrides: { tower_count: 3, deck_length_mm: 54000, tower_distance_mm: 15000, cable_planes: 1, cables_per_side: 3, cable_arrangement: 'radial' } },
  { id: 'CS_one_tower_fan', scene: 'CS', variant: 'standard', overrides: { tower_count: 1, deck_length_mm: 30000 } },
  { id: 'CS_wide_h8', scene: 'CS', variant: 'wide', overrides: { cables_per_side: 8, tower_height_mm: 26000 } },
  { id: 'CS_portal_radial10', scene: 'CS', variant: 'standard', overrides: { tower_shape: 'portal', cables_per_side: 10, cable_arrangement: 'radial' } },
  { id: 'CS_short_dense_fan', scene: 'CS', variant: 'standard', overrides: { deck_length_mm: 24000, tower_distance_mm: 12000, tower_height_mm: 16000, cables_per_side: 3, cable_arrangement: 'fan' } },
  { id: 'CS_wide_single_harp4', scene: 'CS', variant: 'wide', overrides: { cable_planes: 1, cables_per_side: 4, cable_arrangement: 'harp' } },
  { id: 'CSH_radial3', scene: 'CSH', variant: 'standard', overrides: { cables_per_side: 3, cable_arrangement: 'radial' } },
  { id: 'CSH_wide_three_towers_single_harp', scene: 'CSH', variant: 'wide', overrides: { tower_count: 3, deck_length_mm: 60000, tower_distance_mm: 18000, cable_planes: 1, cables_per_side: 4, cable_arrangement: 'harp' } },
  { id: 'CSH_portal_fan8', scene: 'CSH', variant: 'standard', overrides: { tower_shape: 'portal', cables_per_side: 8, tower_height_mm: 28000 } },
  { id: 'SB_single_span', scene: 'SB', variant: 'standard', overrides: { side_span_mm: 0 } },
  { id: 'SB_explicit_hanger12', scene: 'SB', variant: 'standard', overrides: { hanger_count: 12, sag_ratio: 0.15 } },
  { id: 'SB_long_wide', scene: 'SB', variant: 'wide', overrides: { main_span_mm: 48000, side_span_mm: 16000, hanger_spacing_mm: 2000, tower_height_mm: 30000 } },
  { id: 'SB_single_plane', scene: 'SB', variant: 'standard', overrides: { cable_planes: 1, cable_plane_y_ratio: 0, hanger_spacing_mm: 2200 } },
  { id: 'SB_short_shallow', scene: 'SB', variant: 'standard', overrides: { main_span_mm: 24000, side_span_mm: 8000, sag_ratio: 0.05, hanger_count: 8 } },
  { id: 'SB_deep_sag_wide', scene: 'SB', variant: 'wide', overrides: { sag_ratio: 0.20, main_cable_segments: 32, side_cable_segments: 6, hanger_spacing_mm: 1600 } },
  { id: 'SB_dense_explicit', scene: 'SB', variant: 'standard', overrides: { hanger_count: 24, main_span_mm: 42000, side_span_mm: 14000 } },
  { id: 'SUB_wide_piles', scene: 'SUB', variant: 'wide', overrides: { pile_grid_x: 3, pile_grid_y: 2, pile_spacing_x_mm: 2000, pile_spacing_y_mm: 2400 } },
  { id: 'SUB_three_span_single_col', scene: 'SUB', variant: 'standard', overrides: { spans_mm: [10000, 10000, 10000], pier_column_count: 1, pile_grid_x: 2, pile_grid_y: 2 } },
  { id: 'SUB_3col_4x4', scene: 'SUB', variant: 'standard', overrides: { pier_column_count: 3, pile_grid_x: 4, pile_grid_y: 4, pile_spacing_x_mm: 1500, pile_spacing_y_mm: 1500 } },
  { id: 'SUB_three_span_wide', scene: 'SUB', variant: 'wide', overrides: { spans_mm: [9000, 11000, 9000], pier_column_count: 2, pile_grid_x: 3, pile_grid_y: 2, pile_spacing_x_mm: 2000, pile_spacing_y_mm: 2200 } },
  { id: 'SUB_bearing_wing_approach', scene: 'SUB', variant: 'standard', overrides: { bearing_elastomeric_size_mm: [600, 700, 120], bearing_pot_size_mm: [760, 760, 120], wing_wall_length_mm: 3600, approach_length_mm: 5000 } },
  { id: 'SUB_two_span_asym', scene: 'SUB', variant: 'standard', overrides: { spans_mm: [15000, 9000], pier_column_count: 1, pile_grid_x: 2, pile_grid_y: 3, pile_spacing_x_mm: 1900, pile_spacing_y_mm: 1900 } },
  { id: 'LIB_origin_shift', scene: 'LIB', variant: 'standard', overrides: { catalog_origin_mm: [-20000, -15000, 0] } },
  { id: 'LIB_wide_spacing', scene: 'LIB', variant: 'wide', overrides: { catalog_col_spacing_mm: 14000 } },
  { id: 'LIB_compact', scene: 'LIB', variant: 'standard', overrides: { catalog_row_spacing_mm: 8500, catalog_col_spacing_mm: 11000 } }
];

const lines = [];
const log = s => { lines.push(s); console.log(s); };
const rows = [];
let allOk = true;
for (const tc of cases) {
  const base = Model.build(tc.scene, { variant: tc.variant });
  let m = null, res = null, err = null;
  try {
    m = Model.build(tc.scene, { variant: tc.variant, overrides: tc.overrides });
    res = Checks.run(m);
  } catch (e) { err = String(e && e.message || e); }
  const ok = !!res && res.ok && !err && m.hash !== base.hash;
  if (!ok) allOk = false;
  const failed = res ? res.results.filter(r => r.status === 'FAIL') : [];
  rows.push({
    id: tc.id, scene: tc.scene, variant: tc.variant, overrides: tc.overrides,
    hash: m ? m.hash : null, base_hash: base.hash, hash_changed: !!m && m.hash !== base.hash,
    components: m ? m.components.length : null, relations: m ? m.relations.length : null,
    zones: m ? m.zones.length : null, assemblies: m ? m.assemblies.length : null,
    checks: res ? { total: res.total, applicable: res.applicable, passed: res.passed, failed: res.failed, not_applicable: res.not_applicable, ok: res.ok } : null,
    failed_details: failed.map(r => ({ id: r.id, detail: r.detail })),
    error: err, ok
  });
  log(`${ok ? 'PASS' : 'FAIL'}\t${tc.id}\t${tc.scene}/${tc.variant}\tcomps=${m ? m.components.length : '-'}\trels=${m ? m.relations.length : '-'}\thash=${m ? m.hash : '-'}\tP=${res ? res.passed : '-'}\tF=${res ? res.failed : '-'}\tNA=${res ? res.not_applicable : '-'}${err ? '\tERR=' + err : ''}${failed.length ? '\tFAILED=' + failed.map(x => x.id).join(',') : ''}`);
  for (const f of failed) log(`  ${f.id}: ${f.detail}`);
}
const report = {
  stage: 24, generated_at: new Date().toISOString(),
  description: '参数变体测试：每个变体构建后执行完整 48 项检查，并确认 hash 相对同场景同 variant 基线发生变化。',
  total: rows.length, passed: rows.filter(r => r.ok).length, failed: rows.filter(r => !r.ok).length,
  allOk, variants: rows
};
fs.mkdirSync(path.join(EXP_DIR, 'validation'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage24_variant_test_results.json'), JSON.stringify(report, null, 2) + '\n');
log(`STAGE24_VARIANT_TESTS total=${report.total} pass=${report.passed} fail=${report.failed} allOk=${allOk}`);
fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'logs', 'stage24_variant_tests.log'), lines.join('\n') + '\n');
process.exit(allOk ? 0 : 1);