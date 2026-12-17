import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { makeRunner, assert, assertClose } from './helpers.mjs';
import { simulateDune2D } from '../src/exner2d.js';
import { createGrid, getSampleAreaWeights } from '../src/grid32.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const sha256 = (obj) => crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');

function canonicalHash(p) {
  const clone = { ...p };
  delete clone.sourceDataHash_sha256;
  return sha256(clone);
}

export function runVisualizationTests() {
  const r = makeRunner();
  const payload = readJson('data/stage32_visualization_payload.json');
  const report = readJson('validation/stage32_cross_engine_report.json');
  const html = fs.readFileSync(path.join(ROOT, 'renders/stage32_dune_3d.html'), 'utf8');
  const log = fs.readFileSync(path.join(ROOT, 'logs/stage32_render.log'), 'utf8');

  r.check('V-01 同源 payload schema 与哈希自洽', () => {
    assert(payload.schema === 'stage32-aeolian-visualization-v1', 'schema');
    assert(canonicalHash(payload) === payload.sourceDataHash_sha256, 'hash recomputed');
    assert(payload.snapshots.length === 7, '7 snapshots');
    assert(payload.grid.width === 20 && payload.grid.height === 20, '20x20 grid');
    assert(payload.grid.dx_m === 10 && payload.grid.dy_m === 30, 'nonuniform dx/dy');
    assert(payload.dimensions.verticalExaggeration === 1, 'no vertical exaggeration');
    return { input: 'data/stage32_visualization_payload.json', expected: payload.sourceDataHash_sha256, actual: canonicalHash(payload), unit: 'sha256', tolerance: 'exact' };
  });

  r.check('V-02 HTML 嵌入完整哈希，渲染日志 10/10 PASS，引擎等级如实记录', () => {
    assert(html.includes(payload.sourceDataHash_sha256), 'HTML contains full hash');
    assert(/consistency checks: 10\/10 PASS/.test(log), 'render log 10/10');
    assert(/three_revision=160/.test(log), 'Three.js revision read');
    assert(report.engine.threejs.executed === true, 'threejs executed');
    assert(report.engine.threejs.webgl_raster_executed === false, 'WebGL not claimed');
    assert(report.engine.blender.executed === false, 'Blender not claimed');
    assert(report.checks.passed === 10 && report.checks.total === 10, '10 checks');
    assert(report.data.frame_count === 7 && report.data.quads_per_frame === 361, 'frames/quads');
    return { input: { html: 'renders/stage32_dune_3d.html', log: 'logs/stage32_render.log' }, expected: '10/10 PASS; threejs r160 projection; WebGL/Blender false', actual: { passed: report.checks.passed, total: report.checks.total, threejs: report.engine.threejs.revision, webgl: report.engine.threejs.webgl_raster_executed, blender: report.engine.blender.executed }, unit: '-', tolerance: 'exact' };
  });

  r.check('V-03 剖面与最终网格逐点一致（沿风向 / 垂直风向）', () => {
    const W = payload.grid.width;
    const H = payload.grid.height;
    const finalEl = payload.final.bedElevation_m;
    const finalTh = payload.final.sandThickness_m;
    assert(payload.profiles.alongWind.length === W, 'along profile length W');
    assert(payload.profiles.crossWind.length === H, 'cross profile length H');
    for (const p of payload.profiles.alongWind) {
      const k = p.j * W + p.i;
      assertClose(p.bedElevation_m, finalEl[k], 1e-12, 'along elevation');
      assertClose(p.sandThickness_m, finalTh[k], 1e-12, 'along thickness');
    }
    for (const p of payload.profiles.crossWind) {
      const k = p.j * W + p.i;
      assertClose(p.bedElevation_m, finalEl[k], 1e-12, 'cross elevation');
      assertClose(p.sandThickness_m, finalTh[k], 1e-12, 'cross thickness');
    }
    return { input: { points: [W, H] }, expected: 'all match', actual: 'all match', unit: 'm', tolerance: 1e-12 };
  });

  r.check('V-04 时间序列最终帧与 final 字段一致，质心与账本自洽', () => {
    const snaps = payload.snapshots;
    const last = snaps[snaps.length - 1];
    assert(JSON.stringify(last.sandThickness_m) === JSON.stringify(payload.final.sandThickness_m), 'final thickness match');
    assert(JSON.stringify(last.bedElevation_m) === JSON.stringify(payload.final.bedElevation_m), 'final elevation match');
    for (let i = 1; i < snaps.length; i++) assert(snaps[i].time_s > snaps[i - 1].time_s, 'time increases');
    const L = payload.ledger;
    const closure = L.initialVolume_m3 - L.boundaryOutflowVolume_m3 - L.finalVolume_m3;
    assertClose(closure, L.residual_m3, 1e-6, 'closure');
    assert(Math.abs(L.residual_m3) < 1e-6, 'residual small');
    assert(L.erosionVolume_m3 > 0 && L.depositionVolume_m3 > 0 && L.boundaryOutflowVolume_m3 > 0, 'active process');
    return { input: { snapshots: snaps.length }, expected: 'final match, residual~0', actual: { residual: L.residual_m3, closure }, unit: 'm3', tolerance: 1e-6 };
  });

  r.check('V-05 可视化数据与重新运行同参数模拟逐字段确定一致', () => {
    const W = payload.grid.width;
    const H = payload.grid.height;
    const dx = payload.grid.dx_m;
    const dy = payload.grid.dy_m;
    const thick = new Array(W * H);
    const elev = new Array(W * H);
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const k = j * W + i;
        const h = 3.0 * Math.exp(-0.5 * (Math.pow((i - 9.5) / 2.2, 2) + Math.pow((j - 9.5) / 2.2, 2)));
        thick[k] = h;
        elev[k] = 20 + h;
      }
    }
    const grid = createGrid({
      id: 'stage32-synthetic-dune-20x20',
      name: 'Stage32 synthetic teaching dune field (20x20, dx=10 m, dy=30 m)',
      width: W, height: H, dx_m: dx, dy_m: dy, elevation: elev,
      samplingLayout: 'cell_centered', truthfulness_level: 'P2_EMPIRICAL_PROCESS',
      processScope: 'Stage32 2D aeolian sand transport teaching experiment; not dune-field or engineering prediction',
      source: { kind: 'synthetic', name: 'Stage32 gaussian synthetic dune', license: 'CC0-1.0 generated in repository' },
      accuracyScope: 'synthetic/teaching geometry and parameters only; not field survey or calibrated prediction'
    });
    const rerun = simulateDune2D({
      grid, sandThickness_m: thick, windFromDeg: 270, saturationLength_m: 10,
      frictionVelocity_m_s: 0.45, dt_s: 300, steps: 120, sampleEvery: 20
    });
    let maxDiff = 0;
    for (let k = 0; k < W * H; k++) {
      maxDiff = Math.max(maxDiff, Math.abs(rerun.sandThickness_m[k] - payload.final.sandThickness_m[k]));
    }
    assert(maxDiff < 1e-12, 'deterministic rerun thickness');
    assertClose(rerun.ledger.initialVolume_m3, payload.ledger.initialVolume_m3, 1e-9, 'initial volume');
    assertClose(rerun.ledger.boundaryOutflowVolume_m3, payload.ledger.boundaryOutflowVolume_m3, 1e-9, 'outflow');
    assertClose(rerun.migration.centroidDisplacementX_m, payload.migration.centroidDisplacementX_m, 1e-9, 'displacement');
    return { input: { steps: 120, dt_s: 300 }, expected: 're-run identical', actual: { maxDiff, residual: rerun.ledger.residual_m3 }, unit: 'm', tolerance: 1e-12 };
  });

  r.check('V-06 三维页面包含交互控件与明确显示边界标注', () => {
    assert(html.includes('非 WebGL 光栅渲染'), 'no-WebGL label');
    assert(html.includes('未运行 Blender'), 'no-Blender label');
    assert(html.includes('id="slider"') && html.includes('id="playBtn"') && html.includes('id="modeFlux"'), 'interactive controls');
    assert(html.includes('profileAlong') && html.includes('profileCross'), 'two profiles');
    assert(html.includes('垂直夸张') && html.includes('1:1'), 'scale note');
    assert(!/WebGLRenderer/.test(html), 'no hidden WebGL renderer');
    return { input: 'renders/stage32_dune_3d.html', expected: 'controls + labels present; no WebGLRenderer', actual: 'present', unit: '-', tolerance: 'exact' };
  });

  return r.results;
}
