#!/usr/bin/env node
// FIX-06: real WebGL rendering validation for the formal housing GLB.
// Distinguishes GLTFLoader.parse, scene creation, WebGL context creation,
// actual renderer.render(), and non-empty canvas pixels. No Blender/CSS/SVG
// substitute is used; screenshots come from the WebGL canvas dataURL.

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(TASK, '../../../..');
const GLB = path.join(TASK, 'evidence/raw/sculta/bearing_housing.glb');
const OUT_DIR = path.join(TASK, 'evidence/webgl');
const SHOT_DIR = path.join(OUT_DIR, 'screenshots');
const ENV_OUT = path.join(OUT_DIR, 'environment.json');
const RESULT_OUT = path.join(OUT_DIR, 'render_result.json');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PUPPETEER_DIR = path.join(ROOT, 'artifacts/TC-001/node_modules/puppeteer-core');
const THREE_DIR = path.join(ROOT, 'tools/ScultaFoundation01/.sculta-env/node_modules/three');
requireRelative(PUPPETEER_DIR);

function requireRelative(dir) {
  const req = createRequire(import.meta.url);
  return req(dir);
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Stage B WebGL validation</title>
<script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script>
<style>html,body{margin:0;background:#20242b;overflow:hidden}canvas{display:block}</style>
</head><body>
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from '/three/examples/jsm/loaders/GLTFLoader.js';

window.__webglDone = false;
window.__webglError = null;
window.__webglEnv = null;
window.__webglViews = [];

const BG = { r: 32, g: 36, b: 43 };
function canvasStats(canvas, gl) {
  const w = canvas.width, h = canvas.height;
  const px = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let nonBackground = 0;
  const colours = new Set();
  for (let i = 0; i < px.length; i += 4) {
    const dr = Math.abs(px[i] - BG.r), dg = Math.abs(px[i + 1] - BG.g), db = Math.abs(px[i + 2] - BG.b);
    if (dr + dg + db > 24) nonBackground++;
    if (colours.size < 5000) colours.add((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]);
  }
  return { width: w, height: h, non_background_pixels: nonBackground, distinct_sampled_colours: colours.size };
}

try {
  const canvas = document.createElement('canvas');
  canvas.width = 1280; canvas.height = 720;
  document.body.appendChild(canvas);
  const gl2 = canvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true });
  const gl = gl2 || canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true });
  if (!gl) throw new Error('WebGL context creation returned null');
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  window.__webglEnv = {
    context_created: true,
    is_webgl2: !!gl2,
    three_revision: THREE.REVISION,
    version: gl.getParameter(gl.VERSION),
    shading_language_version: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
    vendor: gl.getParameter(gl.VENDOR),
    renderer: gl.getParameter(gl.RENDERER),
    unmasked_vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : null,
    unmasked_renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null,
  };

  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(canvas.width, canvas.height, false);
  renderer.setClearColor(0x20242b, 1);

  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('/model.glb');
  const model = gltf.scene;
  let housing = null;
  let meshCount = 0, vertices = 0, triangles = 0;
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    meshCount++;
    const pos = obj.geometry.getAttribute('position');
    if (pos) vertices += pos.count;
    const idx = obj.geometry.getIndex();
    triangles += idx ? idx.count / 3 : (pos ? pos.count / 3 : 0);
    if (obj.name === 'housing' || !housing) housing = obj;
  });
  if (!housing) throw new Error('no mesh named housing in glTF scene');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x20242b);
  scene.add(model);
  scene.add(new THREE.AmbientLight(0xffffff, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(0.4, 1, 0.6);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x9db4d0, 0.9);
  fill.position.set(-0.7, 0.3, -0.5);
  scene.add(fill);

  const box = new THREE.Box3().setFromObject(model);
  const centre = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const dist = Math.max(size.x, size.y, size.z) * 2.1;
  const camera = new THREE.PerspectiveCamera(42, canvas.width / canvas.height, 0.01, 1000);
  const views = [
    { name: 'front', pos: [centre.x, centre.y, centre.z + dist] },
    { name: 'side', pos: [centre.x + dist, centre.y, centre.z] },
    { name: 'three_quarter', pos: [centre.x + dist * 0.9, centre.y + dist * 0.45, centre.z + dist * 0.9] },
  ];

  window.__webglScene = {
    scene_object_created: true,
    mesh_count: meshCount,
    housing_mesh_name: housing.name,
    vertices, triangles,
    bbox_min: box.min.toArray(), bbox_max: box.max.toArray(),
  };

  for (const view of views) {
    while (gl.getError() !== gl.NO_ERROR) {}
    camera.position.set(view.pos[0], view.pos[1], view.pos[2]);
    camera.lookAt(centre);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    const glError = gl.getError();
    const stats = canvasStats(canvas, gl);
    window.__webglViews.push({
      name: view.name,
      camera_position: view.pos,
      render_calls: renderer.info.render.calls,
      rendered_triangles: renderer.info.render.triangles,
      gl_error: glError,
      ...stats,
      data_url: canvas.toDataURL('image/png'),
    });
  }
  window.__webglDone = true;
} catch (e) {
  window.__webglError = String(e && e.stack ? e.stack : e);
  window.__webglDone = true;
}
</script></body></html>`;

function createServer() {
  const serveFile = (res, file, type) => {
    if (!fs.existsSync(file)) { res.writeHead(404); res.end('missing ' + file); return; }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(fs.readFileSync(file));
  };
  return http.createServer((req, res) => {
    const p = new URL(req.url, 'http://127.0.0.1').pathname;
    if (p === '/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); return; }
    if (p === '/model.glb') return serveFile(res, GLB, 'model/gltf-binary');
    if (p === '/three/build/three.module.js') return serveFile(res, path.join(THREE_DIR, 'build/three.module.js'), 'text/javascript');
    if (p === '/three/examples/jsm/loaders/GLTFLoader.js') return serveFile(res, path.join(THREE_DIR, 'examples/jsm/loaders/GLTFLoader.js'), 'text/javascript');
    if (p === '/three/examples/jsm/utils/BufferGeometryUtils.js') return serveFile(res, path.join(THREE_DIR, 'examples/jsm/utils/BufferGeometryUtils.js'), 'text/javascript');
    res.writeHead(404); res.end('not found ' + p);
  });
}

async function main() {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const browserConsole = [];
  const pageErrors = [];
  let server, browser;
  const result = {
    task: 'TASK-SCULTA-03-GEOMETRY-02-STAGE-B-01-FIX-06',
    tool: 'render_webgl_validation.mjs',
    status: 'NOT_TESTED',
    source_glb: 'evidence/raw/sculta/bearing_housing.glb',
    renderer_source: 'Three.js WebGLRenderer in real Chrome WebGL context; canvas.toDataURL screenshots only',
    stages: {},
    browser_console: browserConsole,
    page_errors: pageErrors,
  };
  try {
    const puppeteer = requireRelative(PUPPETEER_DIR);
    const threePkg = readJson(path.join(THREE_DIR, 'package.json'));
    const ppPkg = readJson(path.join(PUPPETEER_DIR, 'package.json'));
    server = createServer();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    browser = await puppeteer.launch({
      executablePath: CHROME,
      headless: 'new',
      args: [
        '--no-sandbox', '--disable-setuid-sandbox', '--force-device-scale-factor=1',
        '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
        '--window-size=1280,720',
      ],
    });
    const browserVersion = await browser.version();
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
    page.on('console', (msg) => browserConsole.push({ type: msg.type(), text: msg.text() }));
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    await page.goto('http://127.0.0.1:' + port + '/', { waitUntil: 'networkidle0', timeout: 60000 });
    await page.waitForFunction(() => window.__webglDone === true, { timeout: 90000 });
    const browserError = await page.evaluate(() => window.__webglError);
    if (browserError) throw new Error(browserError);

    const env = await page.evaluate(() => window.__webglEnv);
    const scene = await page.evaluate(() => window.__webglScene);
    const views = await page.evaluate(() => window.__webglViews);
    const unmasked = [env.unmasked_renderer, env.renderer].filter(Boolean).join(' ');
    const software = /swiftshader|llvmpipe|software/i.test(unmasked);
    const environment = {
      node: process.version,
      chrome_executable: CHROME,
      chrome_version: browserVersion,
      three_version: threePkg.version,
      three_source: THREE_DIR,
      puppeteer_core_version: ppPkg.version,
      headless: 'new',
      launch_flags: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
      webgl: env,
      software_rendering: software,
      gpu_hardware_accelerated: !software,
      classification: software ? 'software WebGL backend (SwiftShader/ANGLE)' : 'hardware or unspecified WebGL backend',
    };
    fs.writeFileSync(ENV_OUT, JSON.stringify(environment, null, 2));

    const shots = [];
    for (const v of views) {
      const match = /^data:image\/png;base64,(.*)$/.exec(v.data_url);
      if (!match) throw new Error('view ' + v.name + ' has no PNG dataURL');
      const buf = Buffer.from(match[1], 'base64');
      if (buf.length < 1000) throw new Error('view ' + v.name + ' screenshot too small: ' + buf.length);
      const file = path.join(SHOT_DIR, v.name + '.png');
      fs.writeFileSync(file, buf);
      const { data_url, ...meta } = v;
      shots.push({ ...meta, screenshot: path.relative(TASK, file).replace(/\\/g, '/'), bytes: buf.length, sha256: sha256(buf) });
    }

    const parseStatus = scene && scene.mesh_count === 1 && scene.housing_mesh_name === 'housing' ? 'PASS' : 'FAIL';
    const contextStatus = env.context_created ? 'PASS' : 'FAIL';
    const sceneStatus = scene && scene.scene_object_created ? 'PASS' : 'FAIL';
    const renderStatus = shots.length === 3 && shots.every((v) => v.render_calls > 0 && v.rendered_triangles > 0) ? 'PASS' : 'FAIL';
    const noErrors = shots.every((v) => v.gl_error === 0) && pageErrors.length === 0;
    const canvasStatus = shots.every((v) => v.non_background_pixels > 5000 && v.distinct_sampled_colours > 50) ? 'PASS' : 'FAIL';
    result.stages.gltf_loader = { status: parseStatus, detail: 'formal GLB loaded by GLTFLoader.loadAsync; housing mesh found' };
    result.stages.webgl_context = { status: contextStatus, detail: env };
    result.stages.scene_object = { status: sceneStatus, detail: scene };
    result.stages.render_call = { status: renderStatus, detail: shots.map((v) => ({ name: v.name, calls: v.render_calls, triangles: v.rendered_triangles, gl_error: v.gl_error })) };
    result.stages.canvas_content = { status: canvasStatus, detail: shots.map((v) => ({ name: v.name, non_background_pixels: v.non_background_pixels, distinct_sampled_colours: v.distinct_sampled_colours, bytes: v.bytes })) };
    result.stages.webgl_errors = { status: noErrors ? 'PASS' : 'FAIL', gl_errors: shots.map((v) => v.gl_error), page_errors: pageErrors };

    const screenshotStatus = shots.length === 3 && shots.every((v) => v.bytes > 1000) ? 'PASS' : 'FAIL';
    result.stages.canvas_screenshots = { status: screenshotStatus, views: shots };
    const allPass = Object.values(result.stages).every((s) => s.status === 'PASS');
    result.status = allPass ? 'PASS' : 'FAIL';
    result.environment = environment;
    result.views = shots;
    result.summary = {
      webgl_context: contextStatus,
      gltf_parse: parseStatus,
      scene_object: sceneStatus,
      render_call: renderStatus,
      canvas_content: canvasStatus,
      webgl_errors: noErrors ? 'PASS' : 'FAIL',
      screenshots: screenshotStatus,
      software_rendering: software,
      view_count: shots.length,
    };
    result.note = allPass
      ? 'PASS means a real WebGL context executed renderer.render() three times and the canvas contained non-background pixels. It does NOT mean geometry is fully accepted.'
      : 'FAIL: see stage statuses; no pass was inferred from GLTFLoader.parse or scene creation alone.';
    result.browser_console = browserConsole;
    result.page_errors = pageErrors;
  } catch (e) {
    result.status = 'FAIL';
    result.fatal_error = String(e && e.stack ? e.stack : e);
    result.note = 'WebGL validation failed or could not be established; NOT_TESTED/FAIL must be preserved, never reported as PASS.';
  } finally {
    if (browser) await browser.close();
    if (server) await new Promise((resolve) => server.close(resolve));
    fs.writeFileSync(RESULT_OUT, JSON.stringify(result, null, 2));
    console.log(JSON.stringify({
      status: result.status,
      summary: result.summary ?? null,
      fatal_error: result.fatal_error ?? null,
      stages: Object.fromEntries(Object.entries(result.stages || {}).map(([k, v]) => [k, v.status ?? null])),
      views: (result.views || []).map((v) => ({ name: v.name, bytes: v.bytes, calls: v.render_calls, triangles: v.rendered_triangles, pixels: v.non_background_pixels, gl_error: v.gl_error })),
      console_errors: browserConsole.filter((m) => m.type === 'error'),
      page_errors: pageErrors,
    }, null, 2));
  }
  process.exit(result.status === 'PASS' ? 0 : 1);
}

main();
