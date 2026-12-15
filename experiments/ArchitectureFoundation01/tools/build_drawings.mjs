// ArchitectureFoundation01 / export 2D drawings from the parametric model.
//   node tools/build_drawings.mjs
// Outputs drawings/*.svg + validation/drawing_model.json + logs/drawings.log
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');

global.ARCHKB = {};
require('../src/core/units.js');
require('../src/core/grid.js');
require('../src/core/params.js');
require('../src/components/members.js');
require('../src/core/model.js');
require('../src/validation/geometry.js');
require('../src/validation/checks.js');
require('../src/validation/grading.js');
require('../src/drawings/builders.js');
require('../src/drawings/svg.js');
require('../src/drawings/drawing_checks.js');

const K = global.ARCHKB;
const cfg = require('../config/building_default.js');
const model = K.model.build(cfg);

const outDir = path.join(EXP, 'drawings');
fs.mkdirSync(outDir, { recursive: true });

const sheets = [];
for (const level of model.params.stories.names) {
  const doc = K.drawings.plan(model, level);
  const svg = K.svg.serialize(doc, { target_width_px: 1400 });
  const file = `plan_${level}.svg`;
  fs.writeFileSync(path.join(outDir, file), svg);
  sheets.push({ file, view: 'plan', level, cut_z_mm: doc.cut_z_mm, entities: doc.entities.length, provenance: doc.provenance.length, bytes: Buffer.byteLength(svg), sha256: crypto.createHash('sha256').update(svg).digest('hex') });
}

const elev = K.drawings.elevation(model, 'south');
const elevSvg = K.svg.serialize(elev, { target_width_px: 1400 });
fs.writeFileSync(path.join(outDir, 'elevation_south.svg'), elevSvg);
sheets.push({ file: 'elevation_south.svg', view: 'elevation', side: 'south', entities: elev.entities.length, provenance: elev.provenance.length, bytes: Buffer.byteLength(elevSvg), sha256: crypto.createHash('sha256').update(elevSvg).digest('hex') });

const sect = K.drawings.section(model, model.params.drawings.section_axis);
const sectSvg = K.svg.serialize(sect, { target_width_px: 1400 });
fs.writeFileSync(path.join(outDir, `section_${sect.axis}.svg`), sectSvg);
sheets.push({ file: `section_${sect.axis}.svg`, view: 'section', axis: sect.axis, cut_y_mm: sect.cut_y_mm, entities: sect.entities.length, provenance: sect.provenance.length, bytes: Buffer.byteLength(sectSvg), sha256: crypto.createHash('sha256').update(sectSvg).digest('hex') });

const dc = K.drawingChecks.run(model);
const report = {
  generated_by: 'tools/build_drawings.mjs',
  model: { name: model.meta.name, hash: model.hash, components: model.components.length },
  units: 'mm',
  note: 'SVG 由模型投影生成；data-cid 属性可回溯到构件 ID；未注比例（等比缩放）',
  sheets,
  cross_checks: { summary: dc.summary, checks: dc.checks },
  drawings: dc.drawings
};
fs.writeFileSync(path.join(EXP, 'validation', 'drawing_model.json'), JSON.stringify(report, null, 2));
fs.mkdirSync(path.join(EXP, 'logs'), { recursive: true });
const log = [
  `model ${model.meta.name} hash ${model.hash} components ${model.components.length}`,
  ...sheets.map(s => `${s.file}\t${s.entities} entities\t${s.provenance} provenance\t${s.bytes} B\tsha256 ${s.sha256.slice(0, 16)}`),
  `cross-checks ${dc.summary.passed}/${dc.summary.total}`,
  ...dc.checks.map(c => `${c.pass ? 'PASS' : 'FAIL'} ${c.id} ${c.detail}`)
];
fs.writeFileSync(path.join(EXP, 'logs', 'drawings.log'), log.join('\n') + '\n');
console.log(log.join('\n'));