// M6 Three.js 动态场景浏览器烟测（真实数据 + 交互 + 截图 + 帧步进 MP4 证据）。
// 运行：node tests/m6_viewer_smoke.mjs
// 依赖：Chrome/Edge（CHROME_PATH 可覆盖）与仓库内 artifacts/TC-001 的 puppeteer-core/pngjs。
// 不新增 npm 依赖；静态服务由 Node 内置 http 模块临时启动，脚本结束后关闭。

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ROOT, '../..');
const VIZ_PATH = path.join(ROOT, 'outputs/visualization/m6_demo_visualization.json');
const EVIDENCE_DIR = path.join(ROOT, 'outputs/visualization/viewer_evidence');
const FRAME_DIR = path.join(EVIDENCE_DIR, 'mp4_frames');
const REPORT_JSON = path.join(EVIDENCE_DIR, 'm6_viewer_smoke.json');
const REPORT_MD = path.join(EVIDENCE_DIR, 'm6_viewer_smoke.md');

fs.mkdirSync(FRAME_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png'
};

function createStaticServer() {
  return http.createServer((req, res) => {
    try {
      const urlPath = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
      const rel = urlPath.replace(/^\/+/, '') || 'index.html';
      const file = path.resolve(ROOT, rel);
      if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
        res.writeHead(403).end('forbidden');
        return;
      }
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404).end('not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    } catch (e) {
      res.writeHead(500).end(String(e));
    }
  });
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  ].filter(Boolean);
  const hit = candidates.find(p => fs.existsSync(p));
  if (!hit) throw new Error('未找到 Chrome/Edge；请设置 CHROME_PATH');
  return hit;
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const checks = [];
function check(name, pass, detail = null) {
  checks.push({ name, pass: Boolean(pass), detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ' ' + JSON.stringify(detail) : ''}`);
}

function pixelStats(file) {
  const { PNG } = require(path.join(REPO_ROOT, 'artifacts/TC-001/node_modules/pngjs'));
  const png = PNG.sync.read(fs.readFileSync(file));
  let nonBg = 0;
  for (let i = 0; i < png.data.length; i += 4) {
    const dr = Math.abs(png.data[i] - 11);
    const dg = Math.abs(png.data[i + 1] - 18);
    const db = Math.abs(png.data[i + 2] - 32);
    if (dr > 12 || dg > 12 || db > 12) nonBg++;
  }
  return { width: png.width, height: png.height, nonBackgroundRatio: nonBg / (png.width * png.height) };
}

async function main() {
  const viz = JSON.parse(fs.readFileSync(VIZ_PATH, 'utf8'));
  const puppeteer = require(path.join(REPO_ROOT, 'artifacts/TC-001/node_modules/puppeteer-core'));
  const server = createStaticServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const browser = await puppeteer.launch({
    executablePath: findChrome(),
    headless: true,
    args: [
      '--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
      '--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=1440,900'
    ]
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
    const consoleErrors = [];
    page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', e => consoleErrors.push(String(e)));

    await page.goto(`http://127.0.0.1:${port}/visualization/viewer/index.html`, { waitUntil: 'networkidle0', timeout: 30000 });
    await page.waitForFunction(() => window.__viz && window.__viz.state && window.__viz.state.data, { timeout: 30000 });
    await page.evaluate(() => window.__viz.ready);
    await sleep(250);

    const status = await page.$eval('#status', e => e.textContent);
    check('页面加载 60 帧真实数据', status.includes(`已加载 ${viz.frames.length} 帧真实数据`), { status });
    check('truth_label 保持 P2', await page.evaluate(() => window.__viz.state.data.truth_label) === 'P2_TEACHING_APPROXIMATION');
    check('无页面/控制台错误', consoleErrors.length === 0, { consoleErrors });

    // 指定帧原始数据核对
    const target = 29;
    await page.evaluate(i => window.__viz.setFrame(i), target);
    await sleep(150);
    const actualFrame = await page.evaluate(() => window.__viz.getFrame());
    const expectedFrame = viz.frames[target];
    check('setFrame(29) 返回原始帧一致', JSON.stringify(actualFrame) === JSON.stringify(expectedFrame), {
      physical_time_s: actualFrame.physical_time_s,
      H_center: actualFrame.channels.H[Math.floor(actualFrame.channels.H.length / 2)]
    });
    const hud = await page.evaluate(() => ({
      hmax: document.getElementById('m-hmax').textContent,
      vol: document.getElementById('m-vol').textContent,
      frame: document.getElementById('hud-frame').textContent
    }));
    const ch = expectedFrame.channels;
    check('HUD 数值来自当前帧', hud.hmax === Math.max(...ch.H).toFixed(3) + ' m' && hud.vol === ch.V_ice.toFixed(1) + ' m³' && hud.frame === '30/60', hud);

    // 播放 / 暂停
    await page.evaluate(() => window.__viz.setFrame(0));
    await page.click('#btn-play');
    await sleep(900);
    const playedFrame = await page.evaluate(() => window.__viz.state.frame);
    await page.click('#btn-pause');
    await sleep(120);
    const pausedA = await page.evaluate(() => window.__viz.state.frame);
    await sleep(450);
    const pausedB = await page.evaluate(() => window.__viz.state.frame);
    check('播放推进帧', playedFrame > 0, { playedFrame });
    check('暂停后帧号稳定', pausedA === pausedB, { pausedA, pausedB });

    // 时间轴 / 倍速 / 垂直夸张
    await page.$eval('#timeline', e => { e.value = '45'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    check('时间轴拖动定位到指定帧', await page.evaluate(() => window.__viz.state.frame) === 45);
    await page.$eval('#speed', e => { e.value = '2'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    check('倍速控件生效', await page.$eval('#speed-label', e => e.textContent) === '2×');
    await page.$eval('#vexag', e => { e.value = '12'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    check('垂直夸张显式显示', (await page.$eval('#hud-scale', e => e.textContent)).includes('垂直夸张 ×12'));
    await page.$eval('#vexag', e => { e.value = '8'; e.dispatchEvent(new Event('input', { bubbles: true })); });

    // 通道开关：以动态场景对象计数验证
    const sceneBefore = await page.evaluate(() => window.__viz.getSceneInfo());
    await page.click('#c-flow');
    const sceneOff = await page.evaluate(() => window.__viz.getSceneInfo());
    await page.click('#c-flow');
    const sceneOn = await page.evaluate(() => window.__viz.getSceneInfo());
    check('冰流通道可关闭/恢复', Boolean(sceneBefore.dynamic.arrows) && !sceneOff.dynamic.arrows && Boolean(sceneOn.dynamic.arrows), {
      before: sceneBefore.dynamic.arrows, off: sceneOff.dynamic.arrows || 0, on: sceneOn.dynamic.arrows
    });
    check('重建场景无运行时错误', (await page.evaluate(() => window.__viz.getError())) === null);

    // 相机：旋转、缩放、重置
    const cam0 = await page.evaluate(() => window.__viz.getSceneInfo().camera);
    await page.mouse.move(500, 400);
    await page.mouse.down();
    await page.mouse.move(570, 440, { steps: 6 });
    await page.mouse.up();
    await sleep(100);
    const camRot = await page.evaluate(() => window.__viz.getSceneInfo().camera);
    check('左键拖动旋转相机', JSON.stringify(cam0) !== JSON.stringify(camRot), { cam0, camRot });
    await page.mouse.wheel({ deltaY: 300 });
    await sleep(100);
    const camZoom = await page.evaluate(() => window.__viz.getSceneInfo().camera);
    check('滚轮缩放相机', JSON.stringify(camRot) !== JSON.stringify(camZoom));
    await page.click('#btn-reset');
    await sleep(100);
    const camReset = await page.evaluate(() => window.__viz.getSceneInfo().camera);
    check('重置视角恢复初始相机', JSON.stringify(cam0) === JSON.stringify(camReset), { camReset });

    // 截图证据：三帧页面截图 + 画布像素分析
    for (const i of [0, 29, 59]) {
      await page.evaluate(v => window.__viz.setFrame(v), i);
      await sleep(180);
      await page.screenshot({ path: path.join(EVIDENCE_DIR, `frame_${String(i).padStart(3, '0')}.png`) });
      const canvas = await page.$('#canvas-wrap canvas');
      const canvasPath = path.join(EVIDENCE_DIR, `canvas_${String(i).padStart(3, '0')}.png`);
      await canvas.screenshot({ path: canvasPath });
      const stats = pixelStats(canvasPath);
      check(`第 ${i + 1} 帧画布非空`, stats.nonBackgroundRatio > 0.01, stats);
    }

    // 帧步进 MP4：30 个真实帧，15 fps；明确非实时录屏
    console.log('开始帧步进截图（共 30 帧）');
    for (let i = 0, k = 0; i < viz.frames.length; i += 2, k++) {
      await page.evaluate(v => window.__viz.setFrame(v), i);
      await sleep(60);
      await page.screenshot({ path: path.join(FRAME_DIR, `frame_${String(k).padStart(3, '0')}.png`) });
      if ((k + 1) % 10 === 0) console.log(`  已完成 ${k + 1}/30`);
    }
    console.log('开始 ffmpeg 合成 MP4');
    const mp4Path = path.join(EVIDENCE_DIR, 'm6_demo_frame_step.mp4');
    const ffmpegArgs = [
      '-y', '-threads', '1', '-framerate', '15', '-i', path.join(FRAME_DIR, 'frame_%03d.png'),
      '-c:v', 'libx264', '-threads', '1', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', mp4Path
    ];
    const ok = r => r.status === 0 && fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 10000;
    // 截图刚落盘时偶发 ffmpeg 读到不完整帧：等待后重试一次，断言阈值不变。
    let ffmpeg = spawnSync('ffmpeg', ffmpegArgs, { encoding: 'utf8' });
    let mp4Retries = 0;
    if (!ok(ffmpeg)) {
      mp4Retries = 1;
      await sleep(300);
      ffmpeg = spawnSync('ffmpeg', ffmpegArgs, { encoding: 'utf8' });
    }
    check('帧步进 MP4 生成', ok(ffmpeg), {
      status: ffmpeg.status,
      size: fs.existsSync(mp4Path) ? fs.statSync(mp4Path).size : 0,
      retries: mp4Retries,
      stderrTail: ffmpeg.stderr.slice(-300)
    });
    check('烟测结束仍无运行时错误', (await page.evaluate(() => window.__viz.getError())) === null && consoleErrors.length === 0, { consoleErrors });

    const report = {
      generated_at: new Date().toISOString(),
      data_url: '/outputs/visualization/m6_demo_visualization.json',
      frames: viz.frames.length,
      chrome: findChrome(),
      checks,
      passed: checks.filter(c => c.pass).length,
      failed: checks.filter(c => !c.pass).length,
      evidence: {
        screenshots: [0, 29, 59].map(i => `viewer_evidence/frame_${String(i).padStart(3, '0')}.png`),
        mp4: 'viewer_evidence/m6_demo_frame_step.mp4',
        mp4_note: '由真实 JSON 帧逐步渲染合成，非实时屏幕录制',
        mp4_retries: mp4Retries
      }
    };
    fs.writeFileSync(REPORT_JSON, JSON.stringify(report, null, 2), 'utf8');
    const lines = [
      '# M6 Three.js 动态场景烟测报告（自动生成）',
      '',
      `- 时间：${report.generated_at}`,
      `- 数据：${report.data_url}（${report.frames} 帧真实求解器输出）`,
      `- 结果：${report.passed} PASS / ${report.failed} FAIL`,
      `- 浏览器：${report.chrome}`,
      '',
      '| 检查项 | 结果 | 详情 |',
      '|---|---|---|',
      ...checks.map(c => `| ${c.name} | ${c.pass ? 'PASS' : 'FAIL'} | ${c.detail ? '`' + JSON.stringify(c.detail).replace(/\|/g, '\\|') + '`' : '—'} |`),
      '',
      '## 证据',
      '',
      '- `viewer_evidence/frame_000.png`、`frame_029.png`、`frame_059.png`：真实帧页面截图。',
      '- `viewer_evidence/canvas_*.png`：仅画布截图，用于非空像素检查。',
      '- `viewer_evidence/m6_demo_frame_step.mp4`：30 个真实帧按 15 fps 帧步进合成；**非实时录屏**，仅作动态一致性证据。',
      '',
      '> 视觉场景仍为 P2 教学近似；垂直夸张 ×8 仅用于显示，原始数值未修改。'
    ];
    fs.writeFileSync(REPORT_MD, lines.join('\n') + '\n', 'utf8');
    console.log(`\n报告：${REPORT_MD}`);
    if (report.failed) process.exitCode = 1;
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
