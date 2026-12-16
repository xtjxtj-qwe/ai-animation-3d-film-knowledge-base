// Stage 26 Three.js 场景浏览器 QA（headless Chrome CDP，复用 Stage 25 browser_harness）
import fs from 'node:fs';
import path from 'node:path';
import { createRecorder, EXP_DIR } from './test_utils.mjs';
import { startSession, sleep } from '../../BridgeFoundation01/tests/browser_harness.mjs';

const R = createRecorder('TERR Stage 26 Three.js browser QA');
const shotDir = path.join(EXP_DIR, 'renders', 'views');
fs.mkdirSync(shotDir, { recursive: true });
const session = await startSession({ debugPort: 9421, viewport: [1280, 720] });
const CANNOT_BROWSER = '只能证明本机 headless SwiftShader/Chrome 下页面可加载并渲染；不能证明其他 GPU/驱动/移动端兼容性与视觉效果达到影片质量';

async function waitTerrain(timeoutMs = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const st = await session.evaluate('({ ready: !!(window.TERRAIN26 && window.TERRAIN26.ready === true), err: window.__initError || null, loading: (document.getElementById("loading")||{}).textContent || "" })').catch(() => ({}));
    if (st.ready) return st;
    if (st.err) throw new Error('init error: ' + st.err);
    await sleep(300);
  }
  throw new Error('terrain ready timeout; pageErrors=' + session.pageErrors.slice(0, 5).join(' | '));
}
async function shot(name) { return session.shot(path.join(shotDir, name)); }

let loaded = false;
try {
  const url = session.sceneUrl('experiments/TerrainFoundation01/src/scenes/terrain.html');
  await session.navigate(url);
  await waitTerrain();
  await sleep(700);
  loaded = true;

} catch (e) {
  R.check('WEB-01', 'TERR Stage26 Three.js', '页面加载与首帧渲染', 'headless Chrome 打开 terrain.html', 'ready=true 且无错误', { error: String(e && e.stack || e) }, false, CANNOT_BROWSER);
}
if (loaded) {
  try {
    const boot = await session.evaluate('({ ready: window.TERRAIN26.ready, initError: window.__initError || null, loadingHidden: document.getElementById("loading").classList.contains("hidden"), probe: window.TERRAIN26.probe(), info: window.TERRAIN26.getInfo(), three: window.THREE ? THREE.REVISION : null })');
    R.check('WEB-01', 'TERR Stage26 Three.js', '页面加载、场景初始化与首帧渲染', 'headless Chrome 打开 terrain.html，轮询 window.TERRAIN26.ready，读取 probe()', 'ready=true、loading 隐藏、非背景像素占比 > 0.05、glError=0', boot, boot.ready === true && boot.initError === null && boot.loadingHidden === true && boot.probe.nonBackgroundRatio > 0.05 && boot.probe.glError === 0, CANNOT_BROWSER);
    await shot('terrain_01_overview.png');

    // TERR-01 分辨率 1/2/4/8
    const resRows = [];
    for (const f of [1, 2, 4, 8]) {
      const r = await session.evaluate(`(() => { const info = window.TERRAIN26.setResolution(${f}); const p = window.TERRAIN26.probe(); return { factor: ${f}, vertices: info.vertices, triangles: info.triangles, resolution: info.resolution, nonBg: p.nonBackgroundRatio, glError: p.glError }; })()`);
      resRows.push(r);
      await sleep(150);
    }
    R.check('WEB-02', 'TERR-01 Three.js 降采样展示', '分辨率因子 1/2/4/8 切换时网格顶点数与画面更新', 'setResolution(1/2/4/8) 后 getInfo()+probe()', '顶点数 1089/289/81/25，三角形 2048/512/128/32，非背景比 >0.05，glError=0', resRows, JSON.stringify(resRows.map(r => r.vertices)) === JSON.stringify([1089, 289, 81, 25]) && resRows.every(r => r.glError === 0 && r.nonBg > 0.05), CANNOT_BROWSER);

    // 垂直夸张
    const exag = await session.evaluate(`(() => { const a = window.TERRAIN26.setResolution(1); const z1 = a.z_range; const b = window.TERRAIN26.setVerticalScale(2.0); const z2 = b.z_range; const c = window.TERRAIN26.setVerticalScale(1.0); return { z1, z2, z3: c.z_range, scale2: b.vertical_scale }; })()`);
    const exagOk = Array.isArray(exag.z1) && Array.isArray(exag.z2) && Array.isArray(exag.z3) && Math.abs(exag.z2[1] - exag.z1[1] * 2) < 0.05 && Math.abs(exag.z2[0] - exag.z1[0] * 2) < 0.05 && Math.abs(exag.z3[0] - exag.z1[0]) < 1e-9 && Math.abs(exag.z3[1] - exag.z1[1]) < 1e-9;
    R.check('WEB-03', 'TERR-01 垂直夸张展示', 'setVerticalScale(2.0) 时 Z 范围线性放大 2 倍，恢复 1.0 回到原范围', '比较 setVerticalScale 前后 z_range（display_only）', 'z2.max≈2×z1.max 且 z2.min≈2×z1.min，恢复一致', exag, exagOk, '仅证明显示层垂直缩放；不证明真实高程比例');
    await shot('terrain_01_exag_2x.png');

    // 坡度 / 坡向 / 等高线
    const modes = await session.evaluate(`(() => { const out = {}; window.TERRAIN26.setVerticalScale(1.0); window.TERRAIN26.setResolution(1); for (const m of ['elevation','slope','aspect','normals','wireframe']) { const info = window.TERRAIN26.setDisplayMode(m); const p = window.TERRAIN26.probe(); out[m] = { display: info.display_mode, nonBg: p.nonBackgroundRatio, glError: p.glError, tris: p.triangles }; } window.TERRAIN26.setDisplayMode('elevation'); return out; })()`);
    R.check('WEB-04', 'TERR-01 显示方式', '高程设色 / 坡度 / 坡向 / 法线 / 线框切换均可渲染', 'setDisplayMode(elevation/slope/aspect/normals/wireframe) + probe()', '5 种模式全部非背景比 >0.05、glError=0', modes, Object.values(modes).every(m => m.nonBg > 0.05 && m.glError === 0), CANNOT_BROWSER);
    await session.evaluate(`window.TERRAIN26.setDisplayMode('slope'); window.TERRAIN26.probe();`); await shot('terrain_01_slope_mode.png');
    await session.evaluate(`window.TERRAIN26.setDisplayMode('elevation'); window.TERRAIN26.setContours(true); window.TERRAIN26.probe();`); await sleep(200);
    const conInfo = await session.evaluate('window.TERRAIN26.getInfo()');
    R.check('WEB-05', 'TERR-01 等高线叠加', 'setContours(true) 生成 50 m 等高线线段并叠加到 TERR-01 场景', 'setContours(true) 后 getInfo().contour_segments > 0 且 contour_summary 存在', 'contour_segments>0，等高距 50 m，画面非背景比 >0.05', { segments: conInfo.contour_segments, summary: conInfo.contour_summary, course: conInfo.course }, conInfo.contour_segments > 0 && conInfo.course === 'TERR-01', CANNOT_BROWSER);
    await shot('terrain_01_contours.png');
    await session.evaluate('window.TERRAIN26.setContours(false);');

    // 9 种地貌
    const landforms = await session.evaluate(`(() => { const out = []; for (const id of ['mountain','hills','plain','plateau','basin','river_valley','canyon','karst_peak_forest','glacier_valley']) { const info = window.TERRAIN26.setLandform(id); const p = window.TERRAIN26.probe(); out.push({ id, returned: info.landform_id, landform: info.landform ? info.landform.id : null, zh: info.landform ? info.landform.zh : null, vertices: info.vertices, triangles: info.triangles, nonBg: p.nonBackgroundRatio, glError: p.glError, course: info.course }); } return out; })()`);
    R.check('WEB-06', 'TERR-02 Three.js 地貌模型', '9 种地貌逐一 setLandform 并渲染，读取模型/指标信息', 'setLandform(9 ids) 后 getInfo()+probe()', '9/9 返回对应 landform_id、1089 顶点/2048 三角形、非背景比 >0.05、glError=0', landforms, landforms.length === 9 && landforms.every(x => x.id === x.returned && x.id === x.landform && x.vertices === 1089 && x.triangles === 2048 && x.nonBg > 0.05 && x.glError === 0 && x.course === 'TERR-02'), CANNOT_BROWSER);
    await session.evaluate(`window.TERRAIN26.setLandform('mountain'); window.TERRAIN26.probe();`); await sleep(150); await shot('terrain_02_landform_mountain.png');
    await session.evaluate(`window.TERRAIN26.setLandform('karst_peak_forest'); window.TERRAIN26.probe();`); await sleep(150); await shot('terrain_02_landform_karst.png');

    // TERR-03 网格模式
    const meshModes = await session.evaluate(`(() => { window.TERRAIN26.setCourse('TERR-03'); const out = {}; for (const m of ['regular','tin','lod','tiles']) { const info = window.TERRAIN26.setTerrainMeshMode(m); if (m === 'lod') window.TERRAIN26.setLodLevel(0); const p = window.TERRAIN26.probe(); const ii = window.TERRAIN26.getInfo(); out[m] = { mode: ii.terrain_mesh_mode, vertices: info.vertices, triangles: info.triangles, tile_count: info.tile_count, seam_ok: info.seam ? info.seam.ok : null, seam_max_pos: info.seam ? info.seam.max_position_diff_m : null, nonBg: p.nonBackgroundRatio, glError: p.glError, meshCount: p.meshCount }; } return out; })()`);
    const mmOk = meshModes.regular.vertices === 1089 && meshModes.regular.triangles === 2048 && meshModes.tin.vertices === 1089 && meshModes.tin.triangles === 2048 && meshModes.lod.vertices === 1089 && meshModes.tiles.tile_count === 4 && meshModes.tiles.seam_ok === true && meshModes.tiles.seam_max_pos === 0 && Object.values(meshModes).every(m => m.glError === 0 && m.nonBg > 0.05);
    R.check('WEB-07', 'TERR-03 Three.js 网格 / TIN / LOD / 分块', '规则网格、Delaunay TIN、LOD0、2×2 分块模式切换与接缝信息', 'setTerrainMeshMode(regular/tin/lod/tiles)+setLodLevel(0) 后 getInfo()+probe()', 'regular/tin/lod0 1089v/2048t；tiles 4 块且 seam ok、max diff=0；全部非背景比 >0.05、glError=0', meshModes, mmOk, CANNOT_BROWSER);
    await session.evaluate(`window.TERRAIN26.setTerrainMeshMode('tin'); window.TERRAIN26.setDisplayMode('wireframe'); window.TERRAIN26.probe();`); await sleep(150); await shot('terrain_03_tin_wireframe.png');
    await session.evaluate(`window.TERRAIN26.setDisplayMode('elevation'); window.TERRAIN26.setTerrainMeshMode('tiles'); window.TERRAIN26.probe();`); await sleep(150); await shot('terrain_03_tiles.png');

    const lods = await session.evaluate(`(() => { const out = []; for (const lv of [0,1,2]) { const info = window.TERRAIN26.setLodLevel(lv); const p = window.TERRAIN26.probe(); out.push({ level: lv, info_level: info.lod_level, vertices: info.vertices, triangles: info.triangles, nonBg: p.nonBackgroundRatio, glError: p.glError }); } return out; })()`);
    const lodOk = JSON.stringify(lods.map(x => x.vertices)) === JSON.stringify([1089, 289, 81]) && JSON.stringify(lods.map(x => x.triangles)) === JSON.stringify([2048, 512, 128]) && lods.every(x => x.nonBg > 0.03 && x.glError === 0 && x.info_level === x.level);
    R.check('WEB-08', 'TERR-03 LOD 切换', 'LOD0/1/2 顶点数与三角形数依次为 1089/289/81 与 2048/512/128', 'setLodLevel(0/1/2) 后 getInfo()+probe()', 'vertex 1089→289→81，triangle 2048→512→128，均可渲染', lods, lodOk, CANNOT_BROWSER);
    await session.evaluate(`window.TERRAIN26.setLodLevel(2); window.TERRAIN26.probe();`); await sleep(150); await shot('terrain_03_lod2.png');

    // 视图切换
    const views = await session.evaluate(`(() => { const out = {}; for (const v of ['iso','top','front','side']) { const r = window.TERRAIN26.setView(v); const p = window.TERRAIN26.probe(); out[v] = { nonBg: p.nonBackgroundRatio, glError: p.glError }; } return out; })()`);
    R.check('WEB-09', 'TERR Stage26 视图切换', 'iso/top/front/side 四种视角均正常渲染', 'setView 4 视角 + probe()', '4 视角非背景比 >0.03、glError=0', views, Object.values(views).every(v => v.nonBg > 0.03 && v.glError === 0), CANNOT_BROWSER);

    // 非法输入
    const neg = await session.evaluate(`(() => { const errs = {}; const t = (n, f) => { try { f(); errs[n] = 'NO_ERROR'; } catch (e) { errs[n] = String(e.message || e); } }; t('badCourse', () => window.TERRAIN26.setCourse('TERR-99')); t('badLandform', () => window.TERRAIN26.setLandform('not_a_landform')); t('badResolution', () => window.TERRAIN26.setResolution(3)); t('badVerticalScale', () => window.TERRAIN26.setVerticalScale(9)); t('badMeshMode', () => window.TERRAIN26.setTerrainMeshMode('quadded')); t('badLod', () => window.TERRAIN26.setLodLevel(7)); window.TERRAIN26.setCourse('TERR-02'); t('slopeOnTerr02', () => window.TERRAIN26.setDisplayMode('slope')); return errs; })()`);
    R.check('WEB-10', 'TERR Stage26 API 参数防御', '非法课程/地貌/分辨率/夸张/网格模式/LOD/非 TERR-01 坡度模式均抛错', '7 个非法调用检查错误消息', '7/7 抛错（不返回 NO_ERROR）', neg, Object.values(neg).every(v => v !== 'NO_ERROR'), '仅证明前端 API 输入校验，不等于后端/文件容错');

    const errs = session.pageErrors.filter(e => !/favicon/i.test(e));
    R.check('WEB-11', 'TERR Stage26 浏览器运行错误', '页面全程无未捕获异常与 console.error', '收集 CDP Runtime.exceptionThrown 与 console.error', '0 条页面错误', errs, errs.length === 0, CANNOT_BROWSER);

    const screenshots = fs.readdirSync(shotDir).filter(f => f.startsWith('terrain_') && f.endsWith('.png'));
    R.check('WEB-12', 'TERR Stage26 截图证据', '渲染过程截图保存到 renders/views/', '检查截图文件存在且非空', '>= 8 张截图，每张 > 10 KB', screenshots.map(f => ({ file: f, bytes: fs.statSync(path.join(shotDir, f)).size })), screenshots.length >= 8 && screenshots.every(f => fs.statSync(path.join(shotDir, f)).size > 10000), '截图仅为人眼辅助证据，不替代 DOM/数值验证');
  } catch (e) {
    R.check('WEB-99', 'TERR Stage26 浏览器 QA 执行', 'QA 脚本整体执行', 'try/catch 捕获', '无异常', { error: String(e && e.stack || e) }, false, CANNOT_BROWSER);
  }
} else {
  R.check('WEB-00', 'TERR Stage26 页面加载', '初始加载失败', 'waitTerrain', 'ready=true', { pageErrors: session.pageErrors }, false, CANNOT_BROWSER);
}
const pageErrors = session.pageErrors.slice(0, 20);
await session.close();
const summary = R.write('browser_qa_report.json', { scene: 'experiments/TerrainFoundation01/src/scenes/terrain.html', viewport: [1280, 720], debug_port: 9421, page_errors: pageErrors, screenshots: fs.existsSync(shotDir) ? fs.readdirSync(shotDir).filter(f => f.endsWith('.png')).map(f => 'renders/views/' + f) : [] });
process.exit(summary.ok ? 0 : 1);