// Stage 27 Three.js 场景浏览器 QA（headless Chrome CDP，复用 Stage 25 browser_harness）
import fs from 'node:fs';
import path from 'node:path';
import { createRecorder, EXP_DIR } from './test_utils.mjs';
import { startSession, sleep } from '../../BridgeFoundation01/tests/browser_harness.mjs';

const R = createRecorder('Stage 27 Three.js browser QA');
const shotDir = path.join(EXP_DIR, 'renders', 'views');
fs.mkdirSync(shotDir, { recursive: true });
const session = await startSession({ debugPort: 9422, viewport: [1280, 720] });
const CANNOT_BROWSER = '只能证明本机 headless SwiftShader/Chrome 下页面可加载并渲染；不能证明其他 GPU/驱动/移动端兼容性或影片级视觉效果';

async function waitTerrain(timeoutMs = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const st = await session.evaluate('({ ready: !!(window.TERRAIN27 && window.TERRAIN27.ready === true), err: window.__initError || null, loading: (document.getElementById("loading")||{}).textContent || "" })').catch(() => ({}));
    if (st.ready) return st;
    if (st.err) throw new Error('init error: ' + st.err);
    await sleep(300);
  }
  throw new Error('terrain27 ready timeout; pageErrors=' + session.pageErrors.slice(0, 5).join(' | '));
}
async function shot(name) { return session.shot(path.join(shotDir, name)); }

let loaded = false;
try {
  const url = session.sceneUrl('experiments/TerrainFoundation02/src/scenes/terrain27.html');
  await session.navigate(url);
  await waitTerrain();
  await sleep(700);
  loaded = true;
} catch (e) {
  R.check('WEB-01', 'Stage 27 Three.js', '页面加载与首帧渲染', 'headless Chrome 打开 terrain27.html', 'ready=true 且无错误', { error: String(e && e.stack || e) }, false, CANNOT_BROWSER);
}
if (loaded) {
  try {
    const boot = await session.evaluate('({ ready: window.TERRAIN27.ready, initError: window.__initError || null, loadingHidden: document.getElementById("loading").classList.contains("hidden"), probe: window.TERRAIN27.probe(), info: window.TERRAIN27.getInfo(), three: window.THREE ? THREE.REVISION : null })');
    R.check('WEB-01', 'Stage 27 Three.js', '页面加载、场景初始化与首帧渲染', 'headless Chrome 打开 terrain27.html，轮询 window.TERRAIN27.ready，读取 probe()', 'ready=true、loading 隐藏、非背景像素占比 > 0.05、glError=0', boot, boot.ready === true && boot.initError === null && boot.loadingHidden === true && boot.probe.nonBackgroundRatio > 0.05 && boot.probe.glError === 0, CANNOT_BROWSER);
    await shot('stage27_01_terr04_v_canyon.png');

    const t4 = await session.evaluate(`(() => { window.TERRAIN27.setCourse('TERR-04'); const out = []; for (const id of ['v_canyon','u_canyon','box_canyon','vertical_cliff','steep_slope','talus_apron']) { const info = window.TERRAIN27.setFeature(id); const p = window.TERRAIN27.probe(); out.push({ id, returned: info.feature, kind: info.kind, vertices: info.vertices, triangles: info.triangles, validation_ok: info.validation ? info.validation.ok : null, nonBg: p.nonBackgroundRatio, glError: p.glError }); } return out; })()`);
    R.check('WEB-02', 'TERR-04 Three.js', '6 个峡谷/悬崖/陡坡案例逐一渲染与校验', 'setFeature(v_canyon/u_canyon/box_canyon/vertical_cliff/steep_slope/talus_apron) + probe()/getInfo()', '6/6 返回对应 feature、validation.ok=true、顶点>0、非背景比 >0.05、glError=0', t4, t4.length === 6 && t4.every(x => x.id === x.returned && x.validation_ok === true && x.vertices > 0 && x.triangles > 0 && x.nonBg > 0.05 && x.glError === 0), CANNOT_BROWSER);
    await shot('stage27_02_terr04_u_canyon.png');
    await session.evaluate(`window.TERRAIN27.setFeature('vertical_cliff'); window.TERRAIN27.probe();`); await sleep(120); await shot('stage27_03_terr04_vertical_cliff.png');

    const t5 = await session.evaluate(`(() => { window.TERRAIN27.setCourse('TERR-05'); const out = []; for (const id of ['river','lake','coast']) { const info = window.TERRAIN27.setFeature(id); const p = window.TERRAIN27.probe(); out.push({ id, returned: info.feature, kind: info.kind, vertices: info.vertices, triangles: info.triangles, mesh_count: info.mesh_count, water_material: info.water_material ? info.water_material.preset_key : null, validation_ok: info.validation ? info.validation.ok : null, nonBg: p.nonBackgroundRatio, glError: p.glError }); } return out; })()`);
    R.check('WEB-03', 'TERR-05 Three.js', '河流/湖泊/海岸 3 个水系案例渲染与校验', 'setFeature(river/lake/coast) + probe()/getInfo()', '3/3 feature 正确、mesh_count>=2、water_material 非空、validation.ok=true、非背景比 >0.05、glError=0', t5, t5.length === 3 && t5.every(x => x.id === x.returned && x.mesh_count >= 2 && !!x.water_material && x.validation_ok === true && x.nonBg > 0.05 && x.glError === 0), CANNOT_BROWSER);
    await shot('stage27_04_terr05_river.png');
    await session.evaluate(`window.TERRAIN27.setFeature('lake'); window.TERRAIN27.probe();`); await sleep(120); await shot('stage27_05_terr05_lake.png');
    await session.evaluate(`window.TERRAIN27.setFeature('coast'); window.TERRAIN27.probe();`); await sleep(120); await shot('stage27_06_terr05_coast.png');

    const t6 = await session.evaluate(`(() => { window.TERRAIN27.setCourse('TERR-06'); const out = []; for (const id of ['combined','height_slope','triplanar']) { const info = window.TERRAIN27.setFeature(id); const p = window.TERRAIN27.probe(); out.push({ id, returned: info.feature, vertices: info.vertices, triangles: info.triangles, validation_ok: info.validation ? info.validation.ok : null, material_counts: info.material_counts, nonBg: p.nonBackgroundRatio, glError: p.glError }); } return out; })()`);
    R.check('WEB-04', 'TERR-06 Three.js', '地表材质联合混合/高度坡度/三平面投影 3 个案例渲染', 'setFeature(combined/height_slope/triplanar) + probe()/getInfo()', '3/3 validation.ok=true、非背景比 >0.05、glError=0；前两者 material_counts 非空', t6, t6.length === 3 && t6.every(x => x.id === x.returned && x.validation_ok === true && x.nonBg > 0.05 && x.glError === 0) && !!t6[0].material_counts && !!t6[1].material_counts, CANNOT_BROWSER);
    await shot('stage27_07_terr06_combined.png');

    const dem = await session.evaluate(`(() => { const info = window.TERRAIN27.setCourse('DEM'); const p = window.TERRAIN27.probe(); return { info, nonBg: p.nonBackgroundRatio, glError: p.glError }; })()`);
    const d = dem.info.dem || {};
    const demOk = dem.info && d.source && d.source.underlying_dem.includes('Copernicus') && d.region.nx === 17 && d.region.ny === 17 && dem.info.vertices === 289 && dem.info.triangles === 512 && dem.info.validation.ok === true && dem.info.truthfulness_level === 'GEOMETRY_VALIDATED' && dem.nonBg > 0.05 && dem.glError === 0 && Math.abs(d.dx_m - 190.332348) < 1e-6 && Math.abs(d.dy_m - 276.35) < 1e-6 && Math.abs(d.extent_x_m - 3045.3176) < 0.01 && Math.abs(d.extent_y_m - 4421.6) < 0.01 && Math.abs(d.aspect_ratio_y_over_x - 1.451934) < 1e-6 && d.non_uniform_grid === true && d.spacing_mode === 'non_uniform_equirectangular_xy' && !(d.dx_m === d.dy_m) && Math.abs(d.dx_m - 233.341174) > 40 && d.horizontal_scale_modified === false && d.geometry_vertical_scale_unmodified === true && d.display_vertical_scale === 0.35 && d.geometry_report && d.geometry_report.ok === true && Math.abs(d.geometry_report.bounds.max[0] - 3045.3176) < 0.01 && Math.abs(d.geometry_report.bounds.max[1] - 4421.6) < 0.01;
    R.check('WEB-05', 'TASK-A Real DEM Three.js', '真实 DEM 采样数据在 Three.js 中加载并显示', 'setCourse(DEM) + probe()/getInfo()', '289 顶点 / 512 三角形、来源包含 Copernicus、17×17 区域、validation.ok=true、非背景比 >0.05、glError=0；DEM-XY-01：dx=190.332348、dy=276.35、物理范围 3045.3176×4421.6 m、aspect 1.451934、non_uniform_grid=true、显示层垂直缩放 0.35 与真实几何区分', dem, demOk, '仅证明真实 DEM 采样、非等距网格坐标与可视化管线；不证明测绘精度、严格 CRS 转换或 DTM 正确性');
    await shot('stage27_08_taskA_real_dem.png');

    const adv = await session.evaluate(`(() => { window.TERRAIN27.setCourse('ADV'); const out = []; for (const id of ['improved_normal','breakline_tin','subdivide_steep','cliff_wall']) { const info = window.TERRAIN27.setFeature(id); const p = window.TERRAIN27.probe(); out.push({ id, returned: info.feature, kind: info.kind, vertices: info.vertices, triangles: info.triangles, validation_ok: info.validation ? info.validation.ok : null, advanced_keys: info.advanced ? Object.keys(info.advanced) : [], nonBg: p.nonBackgroundRatio, glError: p.glError }); } return out; })()`);
    R.check('WEB-06', 'TASK-B 网格进阶 Three.js', '4 个网格进阶案例逐一渲染', 'setFeature(improved_normal/breakline_tin/subdivide_steep/cliff_wall) + probe()/getInfo()', '4/4 feature 正确、validation.ok=true、非背景比 >0.05、glError=0', adv, adv.length === 4 && adv.every(x => x.id === x.returned && x.validation_ok === true && x.vertices > 0 && x.advance_ok !== false && x.nonBg > 0.05 && x.glError === 0), CANNOT_BROWSER);
    await shot('stage27_09_taskB_improved_normal.png');
    await session.evaluate(`window.TERRAIN27.setFeature('breakline_tin'); window.TERRAIN27.probe();`); await sleep(120); await shot('stage27_10_taskB_breakline_tin.png');
    await session.evaluate(`window.TERRAIN27.setFeature('subdivide_steep'); window.TERRAIN27.probe();`); await sleep(120); await shot('stage27_11_taskB_subdivide_steep.png');
    await session.evaluate(`window.TERRAIN27.setFeature('cliff_wall'); window.TERRAIN27.probe();`); await sleep(120); await shot('stage27_12_taskB_cliff_wall.png');

    const modes = await session.evaluate(`(() => { window.TERRAIN27.setCourse('TERR-04'); window.TERRAIN27.setFeature('v_canyon'); const out = {}; for (const m of ['elevation','slope','wireframe','normals']) { const info = window.TERRAIN27.setDisplayMode(m); const p = window.TERRAIN27.probe(); out[m] = { display: info.display_mode, nonBg: p.nonBackgroundRatio, glError: p.glError }; } window.TERRAIN27.setDisplayMode('elevation'); return out; })()`);
    R.check('WEB-07', 'Stage 27 Three.js', '4 种显示方式切换均正常渲染', 'setDisplayMode(elevation/slope/wireframe/normals) + probe()', '4/4 非背景比 >0.05、glError=0', modes, Object.values(modes).every(m => m.nonBg > 0.05 && m.glError === 0), CANNOT_BROWSER);

    const views = await session.evaluate(`(() => { const out = {}; for (const v of ['iso','top','front','side']) { window.TERRAIN27.setView(v); const p = window.TERRAIN27.probe(); out[v] = { nonBg: p.nonBackgroundRatio, glError: p.glError }; } window.TERRAIN27.setView('iso'); return out; })()`);
    R.check('WEB-08', 'Stage 27 Three.js', 'iso/top/front/side 四种视角均正常渲染', 'setView 4 视角 + probe()', '4 视角非背景比 >0.03、glError=0', views, Object.values(views).every(v => v.nonBg > 0.03 && v.glError === 0), CANNOT_BROWSER);

    const neg = await session.evaluate(`(() => { const errs = {}; const t = (n, f) => { try { f(); errs[n] = 'NO_ERROR'; } catch (e) { errs[n] = String(e.message || e); } }; t('badCourse', () => window.TERRAIN27.setCourse('TERR-99')); t('badFeature', () => window.TERRAIN27.setFeature('not_a_feature')); t('wrongFeatureCourse', () => window.TERRAIN27.setFeature('river')); t('badDisplay', () => window.TERRAIN27.setDisplayMode('magic')); t('badView', () => window.TERRAIN27.setView('orbital')); return errs; })()`);
    R.check('WEB-09', 'Stage 27 Three.js', '非法课程/案例/显示模式/视图参数被拒绝', '5 个非法 API 调用', '5/5 抛错（不是 NO_ERROR）', neg, Object.values(neg).every(v => v !== 'NO_ERROR'), '仅证明前端 API 输入校验，不等于后端/文件容错');

    const errs = session.pageErrors.filter(e => !/favicon/i.test(e));
    R.check('WEB-10', 'Stage 27 Three.js', '页面全程无未捕获异常与 console.error', '收集 CDP Runtime.exceptionThrown 与 console.error', '0 条页面错误', errs, errs.length === 0, CANNOT_BROWSER);

    const screenshots = fs.readdirSync(shotDir).filter(f => f.startsWith('stage27_') && f.endsWith('.png'));
    R.check('WEB-11', 'Stage 27 Three.js', '渲染截图证据保存到 renders/views/', '检查 stage27_*.png 存在且非空', '>= 10 张截图，每张 > 10 KB', screenshots.map(f => ({ file: f, bytes: fs.statSync(path.join(shotDir, f)).size })), screenshots.length >= 10 && screenshots.every(f => fs.statSync(path.join(shotDir, f)).size > 10000), '截图仅为人眼辅助证据，不替代 DOM/数值验证');
  } catch (e) {
    R.check('WEB-99', 'Stage 27 Three.js 浏览器 QA 执行', 'QA 脚本整体执行', 'try/catch 捕获', '无异常', { error: String(e && e.stack || e) }, false, CANNOT_BROWSER);
  }
} else {
  R.check('WEB-00', 'Stage 27 Three.js 页面加载', '初始加载失败', 'waitTerrain', 'ready=true', { pageErrors: session.pageErrors }, false, CANNOT_BROWSER);
}
const pageErrors = session.pageErrors.slice(0, 20);
await session.close();
const summary = R.write('browser_qa_report.json', { scene: 'experiments/TerrainFoundation02/src/scenes/terrain27.html', viewport: [1280, 720], debug_port: 9422, page_errors: pageErrors, screenshots: fs.existsSync(shotDir) ? fs.readdirSync(shotDir).filter(f => f.startsWith('stage27_') && f.endsWith('.png')).map(f => 'renders/views/' + f) : [] });
process.exit(summary.ok ? 0 : 1);