// ArchitectureFoundation01 / rasterise the SVG sheets for quick review + delivery previews.
//   node tools/preview_drawings.mjs
import fs from 'node:fs';
import path from 'node:path';
import { startSession, EXP_DIR } from '../tests/browser_harness.mjs';

const SHEETS = ['plan_F1.svg', 'plan_F2.svg', 'plan_F3.svg', 'elevation_south.svg', 'section_B.svg'];
const s = await startSession({ debugPort: 9348, viewport: [1500, 1150] });
const outDir = path.join(EXP_DIR, 'renders', 'drawings_preview');
fs.mkdirSync(outDir, { recursive: true });

for (const sheet of SHEETS) {
  const rel = `experiments/ArchitectureFoundation01/drawings/${sheet}`;
  await s.navigate(s.sceneUrl(rel));
  await s.sleep(700);
  const file = path.join(outDir, sheet.replace('.svg', '.png'));
  await s.shot(file);
  console.log(sheet, '->', path.relative(EXP_DIR, file), fs.statSync(file).size, 'B');
}
if (s.pageErrors.length) console.log('PAGE ERRORS', s.pageErrors.length);
await s.close();