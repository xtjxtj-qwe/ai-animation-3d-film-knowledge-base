/* Headless-browser screenshot of the Stage 13 scene page (real WebGL, real page).
 *
 * usage: node scripts/screenshot.js <out.png> [frame] [view] [cameraMode] [mode]
 *   view       : wide | index_closeup | feed_closeup | top
 *   cameraMode : view | orbit | off
 *   mode       : frame | qa
 *
 * Why a browser shot at all: the Node suites prove the numbers; only the browser proves
 * that the page the official HyperFrames render will load actually draws the station.
 * The two are kept as separate evidence classes in STAGE13_REPORT.md.
 */
'use strict';

const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CHROME = process.env.CHROME_PATH ||
  'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PAGE = path.join(ROOT, 'scene', 'index.html');

const out = path.resolve(process.argv[2] || path.join(ROOT, 'renders', 'shot.png'));
const frame = process.argv[3] || '0';
const view = process.argv[4] || 'wide';
const cam = process.argv[5] || 'view';
const mode = process.argv[6] || 'frame';

fs.mkdirSync(path.dirname(out), { recursive: true });
const url = 'file:///' + PAGE.replace(/\\/g, '/') +
  '?mode=' + encodeURIComponent(mode) +
  '&frame=' + encodeURIComponent(frame) +
  '&view=' + encodeURIComponent(view) +
  '&camera=' + encodeURIComponent(cam);

const args = [
  '--headless=new', '--disable-gpu-sandbox', '--no-sandbox', '--hide-scrollbars',
  '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader',
  '--window-size=1280,720', '--force-device-scale-factor=1',
  '--virtual-time-budget=6000',
  '--screenshot=' + out,
  url
];
const r = spawnSync(CHROME, args, { encoding: 'utf8', timeout: 120000 });
if (r.error) { console.error('SPAWN_FAILED', r.error.message); process.exit(1); }
if (!fs.existsSync(out)) {
  console.error('NO_OUTPUT', (r.stderr || '').slice(-600));
  process.exit(1);
}
console.log(JSON.stringify({ out, bytes: fs.statSync(out).size, frame, view, cam, mode }));
