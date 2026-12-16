// Stage 24 SVG 图纸参数一致性与结构完整性检查
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const dump = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'assets', 'stage24_model_dump.json'), 'utf8'));
const drawDir = path.join(EXP_DIR, 'drawings', 'stage24');
const EXPECTED = [
  ['CS', 'plan'], ['CS', 'elevation'], ['CS', 'section'], ['CS', 'decomposition'],
  ['CSH', 'plan'], ['CSH', 'elevation'],
  ['SB', 'plan'], ['SB', 'elevation'], ['SB', 'section'], ['SB', 'decomposition'],
  ['SUB', 'plan'], ['SUB', 'elevation'], ['SUB', 'section'], ['SUB', 'decomposition'],
  ['LIB', 'plan'], ['LIB', 'elevation'], ['LIB', 'section']
];
const checks = [];
const lines = [];
function check(name, ok, detail) { checks.push({ name, ok: !!ok, detail: detail || '' }); if (!ok) { lines.push(`FAIL ${name} ${detail || ''}`); console.log(`FAIL ${name} ${detail || ''}`); } }
function decode(s) { return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"'); }
function expectedParams(id) {
  const model = dump.scenes[id], p = model.params, pairs = [];
  if (id === 'CS' || id === 'CSH') pairs.push(['deck_length_mm', p.deck_length_mm], ['deck_width_mm', p.deck_width_mm], ['tower_count', p.tower_count], ['tower_distance_mm', p.tower_distance_mm], ['tower_height_mm', p.tower_height_mm], ['tower_shape', p.tower_shape], ['cable_planes', p.cable_planes], ['cables_per_side', p.cables_per_side], ['cable_arrangement', p.cable_arrangement]);
  else if (id === 'SB') pairs.push(['main_span_mm', p.main_span_mm], ['side_span_mm', p.side_span_mm], ['deck_width_mm', p.deck_width_mm], ['tower_height_mm', p.tower_height_mm], ['sag_ratio', p.sag_ratio], ['cable_planes', p.cable_planes], ['hanger_spacing_mm', p.hanger_spacing_mm], ['hanger_count', p.hanger_count == null ? 'auto' : p.hanger_count], ['main_cable_segments', p.main_cable_segments]);
  else if (id === 'SUB') pairs.push(['spans_mm', p.spans_mm.join('x')], ['deck_width_mm', p.deck_width_mm], ['pier_column_count', p.pier_column_count], ['pile_grid_x', p.pile_grid_x], ['pile_grid_y', p.pile_grid_y], ['pile_spacing_x_mm', p.pile_spacing_x_mm], ['pile_spacing_y_mm', p.pile_spacing_y_mm], ['bearing_height_mm', p.bearing_height_mm], ['abutment_thickness_mm', p.abutment_thickness_mm]);
  else pairs.push(['catalog_row_spacing_mm', p.catalog_row_spacing_mm], ['catalog_col_spacing_mm', p.catalog_col_spacing_mm], ['catalog_origin_mm', p.catalog_origin_mm.join(',')], ['component_count', model.components.length]);
  return Object.fromEntries(pairs.map(([k, v]) => [k, String(v)]));
}

const rows = [];
const onDisk = fs.existsSync(drawDir) ? fs.readdirSync(drawDir).filter(f => f.endsWith('.svg')).sort() : [];
const expectedFiles = EXPECTED.map(([s, m]) => `${s}_${m}.svg`).sort();
check('图纸目录存在且 SVG 文件数不少于 17', onDisk.length >= 17, `onDisk=${onDisk.length}`);
check('全部期望图纸文件存在且无缺失', expectedFiles.every(f => onDisk.includes(f)), `missing=${expectedFiles.filter(f => !onDisk.includes(f)).join(',')}`);
for (const [scene, mode] of EXPECTED) {
  const rel = `drawings/stage24/${scene}_${mode}.svg`;
  const file = path.join(EXP_DIR, rel);
  const model = dump.scenes[scene];
  const errs = [];
  if (!fs.existsSync(file)) { errs.push('missing_file'); }
  let txt = '';
  if (!errs.length) {
    txt = fs.readFileSync(file, 'utf8');
    if (txt.length < 5000) errs.push('too_small');
    if (txt.includes('NaN') || txt.includes('undefined') || txt.includes('Infinity')) errs.push('non_finite_token');
    if (!txt.trim().startsWith('<?xml')) errs.push('xml_header');
    if (!txt.includes('</svg>')) errs.push('svg_not_closed');
    const svgTag = (txt.match(/<svg\b[^>]*>/) || [''])[0];
    const attr = k => { const m = svgTag.match(new RegExp(`${k}="([^"]*)"`)); return m ? decode(m[1]) : null; };
    if (attr('data-stage') !== '24') errs.push('stage');
    if (attr('data-scene') !== scene) errs.push('scene_attr');
    if (attr('data-mode') !== mode) errs.push('mode_attr');
    if (attr('data-variant') !== model.variant) errs.push('variant_attr');
    if (attr('data-hash') !== model.hash) errs.push('hash_attr');
    const cc = Number(attr('data-component-count'));
    if (cc !== model.components.length) errs.push(`component_count_attr:${cc}!=${model.components.length}`);
    const metaMatch = txt.match(/<metadata id="parameters">([\s\S]*?)<\/metadata>/);
    if (!metaMatch) errs.push('metadata_missing');
    else {
      try {
        const meta = JSON.parse(decode(metaMatch[1]));
        if (meta.scene !== scene || meta.mode !== mode || meta.variant !== model.variant || meta.hash !== model.hash) errs.push('metadata_identity');
        if (JSON.stringify(meta.params) !== JSON.stringify(model.params)) errs.push('metadata_params_mismatch');
        if (meta.component_count !== model.components.length) errs.push('metadata_component_count');
      } catch (e) { errs.push('metadata_json'); }
    }
    const title = (txt.match(/<title>([\s\S]*?)<\/title>/) || ['', ''])[1];
    if (!title.includes(scene) || !title.includes(mode === 'plan' ? '平面图' : mode === 'elevation' ? '立面图' : mode === 'section' ? '横断面' : '结构分解')) errs.push('title_mismatch');
    const footerM = txt.match(/<text id="param-footer"[^>]*>([\s\S]*?)<\/text>/);
    if (!footerM) errs.push('footer_missing');
    else {
      const footer = decode(footerM[1]);
      const got = {};
      for (const part of footer.split('|')) { const [k, ...rest] = part.trim().split('='); got[k.trim()] = rest.join('=').trim(); }
      const exp = expectedParams(scene);
      for (const [k, v] of Object.entries(exp)) {
        if (got[k] !== v) errs.push(`footer_${k}:${got[k]}!=${v}`);
      }
    }
    const polygonCount = (txt.match(/<polygon\b/g) || []).length;
    const lineCount = (txt.match(/<line\b/g) || []).length;
    const circleCount = (txt.match(/<circle\b/g) || []).length;
    if (polygonCount !== Number(attr('data-polygon-count'))) errs.push('polygon_attr_count');
    if (lineCount !== Number(attr('data-line-count'))) errs.push('line_attr_count');
    if (circleCount !== Number(attr('data-circle-count'))) errs.push('circle_attr_count');
    const shapeTotal = polygonCount + lineCount + circleCount;
    if (shapeTotal !== model.components.length) errs.push(`shape_count:${shapeTotal}!=${model.components.length}`);
    if (polygonCount < 1) errs.push('no_polygon');
    if (!txt.includes('STRUCTURE_VALIDATED')) errs.push('truthfulness_missing');
    if (!txt.includes('教学') || !txt.includes('未做')) errs.push('disclaimer_missing');
    if (txt.includes('ENGINEERING_VALIDATED') || txt.includes('PHYSICS_VALIDATED')) errs.push('overclaim_tag');
    const idsInSvg = (txt.match(/data-id="([^"]+)"/g) || []).map(s => s.slice(9, -1));
    if (new Set(idsInSvg).size !== model.components.length) errs.push(`shape_ids:${new Set(idsInSvg).size}!=${model.components.length}`);
    rows.push({ file: rel, scene, mode, variant: model.variant, hash: model.hash, components: model.components.length, polygons: polygonCount, lines: lineCount, circles: circleCount, ok: errs.length === 0, errors: errs });
    check(`图纸 ${scene}/${mode} 参数/哈希/构件 ID/形状数一致`, errs.length === 0, errs.join(',') || `shapes=${shapeTotal}, hash=${model.hash}`);
  } else {
    rows.push({ file: rel, scene, mode, ok: false, errors: errs });
    check(`图纸 ${scene}/${mode} 存在`, false, errs.join(','));
  }
}
const hashes = {};
for (const r of rows) if (r.scene) { (hashes[r.scene] = hashes[r.scene] || new Set()).add(r.hash); }
check('同场景不同视图使用同一模型哈希', Object.values(hashes).every(s => s.size === 1), JSON.stringify(Object.fromEntries(Object.entries(hashes).map(([k, v]) => [k, [...v]]))));
check('CS 与 CSH 对比场景哈希不同', dump.scenes.CS.hash !== dump.scenes.CSH.hash, `${dump.scenes.CS.hash} vs ${dump.scenes.CSH.hash}`);
check('全部图纸检查汇总', checks.every(c => c.ok), `checks=${checks.length} fail=${checks.filter(c => !c.ok).length}`);

const passed = checks.filter(c => c.ok).length, failed = checks.filter(c => !c.ok).length;
const report = {
  stage: 24, generated_at: new Date().toISOString(), total_files: expectedFiles.length, on_disk: onDisk.length,
  total_checks: checks.length, passed, failed, ok: failed === 0,
  expected_params_policy: '页脚字段与 assets/stage24_model_dump.json 中 model.params 独立比对；metadata 含完整 params 且与 dump 深等',
  checks, drawings: rows
};
fs.mkdirSync(path.join(EXP_DIR, 'validation'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage24_svg_parameter_report.json'), JSON.stringify(report, null, 2) + '\n');
lines.push(`STAGE24_SVG_CHECK files=${expectedFiles.length} checks=${checks.length} pass=${passed} fail=${failed} ok=${failed === 0}`);
console.log(lines[lines.length - 1]);
fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'logs', 'stage24_check_drawings.log'), lines.join('\n') + '\n');
process.exit(failed === 0 ? 0 : 1);