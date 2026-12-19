// Stage 25 正式归档定点检查：F-ARCH 文档/源码一致性、三段视频完整性、GAP 与 Stage24/Stage35 保护只读检查。
// 不修改课程模型/视频/截图/GAP；只读文件与 git show，基线固定为第二轮独立审核 HEAD e062df6。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARCHIVE_DIR = path.resolve(__dirname, '..');
const REPO = path.resolve(ARCHIVE_DIR, '..', '..');
const EXP = path.join(REPO, 'experiments', 'BridgeFoundation01');
const OUT = process.env.OUT_FILE || path.join(ARCHIVE_DIR, 'evidence', 'archive_precheck.json');
const BASE = 'e062df6bbb65f604b4815eb2c83dd9c250714d43';
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const fileSha = p => sha(fs.readFileSync(p));
const git = args => execFileSync('git', ['-C', REPO, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const read = rel => fs.readFileSync(path.join(REPO, rel), 'utf8');
const results = [];
const check = (id, goal, pass, detail) => { results.push({ id, goal, passed: !!pass, detail }); if (!pass) console.log('FAIL', id, JSON.stringify(detail).slice(0, 400)); };

/* 1. F-ARCH-02 相机行为：源码与文档一致（只检查文案，不改行为） */
{
  const scene = read('experiments/BridgeFoundation01/src/scenes/stage25_scene.js');
  const m = scene.match(/function applyCameraOverride\(\) \{([\s\S]*?)\n  \}/);
  const body = m ? m[1] : '';
  const hasGuard = body.includes("mode === 'timeline' && cameraMotionEnabled && cameraOverride && cameraOverride.defined");
  const hasNoResetBranch = !/else\s*\{/.test(body) && !/resetCamera|baseCameraPos|fitCamera\(/.test(body);
  const brdg13 = read('experiments/BridgeFoundation01/knowledge/stage25/BRDG-13_桥梁结构展示动画.md');
  const lesson13 = read('experiments/BridgeFoundation01/lessons/BRDG-13_桥梁结构展示动画.md');
  const docOk = brdg13.includes('不会自动复位') && brdg13.includes('setView') && !brdg13.includes('关闭镜头运动后使用用户轨道视角') && !brdg13.includes('使用用户轨道视角）');
  const lessonOk = lesson13.includes('不会自动复位') && lesson13.includes('setView');
  check('CAMERA-SRC-DOC-CONSISTENCY', 'BRDG-13 相机关闭行为说明与 stage25_scene.js applyCameraOverride 实际行为一致（不自动复位，需 setView/视图按钮或切换场景）',
    hasGuard && hasNoResetBranch && docOk && lessonOk,
    { hasGuard, hasNoResetBranch, docNoStaleUserOrbitWording: docOk, lessonClarified: lessonOk, sourceExcerpt: body.trim().replace(/\s+/g, ' ') });
}

/* 2. F-ARCH-03 C06 文案系数与源码一致，无其他 ×1.7 文档残留 */
{
  const checks = read('experiments/BridgeFoundation01/src/validation/stage25_checks.js');
  const c06Line = checks.split(/\r?\n/).find(l => l.includes('平滑系数 + 5 mm')) || '';
  const has15 = c06Line.includes('×1.5 平滑系数 + 5 mm') && !c06Line.includes('×1.7');
  const logic15 = /peakPerCp = Math\.max\(v1, v2, v3\) \* 1\.5/.test(checks) && /else peakPerCp = vlen\(vsub\(tgt, ini\)\) \* 1\.5;/.test(checks);
  const searchPaths = ['experiments/BridgeFoundation01/src', 'experiments/BridgeFoundation01/knowledge', 'experiments/BridgeFoundation01/lessons', 'experiments/BridgeFoundation01/tests', 'experiments/BridgeFoundation01/README.md', 'experiments/BridgeFoundation01/STAGE25_REPORT.md', 'experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md'];
  let grepOut = '';
  let grepFail = false;
  try { grepOut = git(['grep', '-n', '-F', '×1.7', '--', ...searchPaths]); } catch (e) { grepFail = e.status === 1; grepOut = String(e.stdout || ''); }
  const no17 = (grepFail || grepOut.trim() === '');
  check('C06-MULTIPLIER-DOC-CODE', 'C06 文案系数改为源码实际 ×1.5，校验逻辑未变，且 Stage25 文档/测试无 ×1.7 残留',
    has15 && logic15 && no17, { c06Line: c06Line.trim(), logic15, stale17Hits: grepOut.trim() });
}

/* 3. 三段 MP4 完整性（文件哈希与关键流参数） */
{
  const expected = {
    'stage25_anim_showcase.mp4': { bytes: 995037, sha256: '1950e1192b4bbb3207d3ca0dc32b2bb6c78f48e54710d884f56edf309aefa01c', frames: '453', duration: '15.100000' },
    'stage25_construction_beam_demo.mp4': { bytes: 283322, sha256: '932cec8fe7788f3c3e99f7f474c1976ed40add09779edae1694202b0b0cacf0b', frames: '425', duration: '14.166667' },
    'stage25_assembly_demo.mp4': { bytes: 151597, sha256: '7fbb2da949919f6c3c0bf9b8ca090d8b37847c0ab860f382e75a8f42b241f722', frames: '180', duration: '6.000000' },
  };
  const details = {};
  let ok = true;
  const ffprobe = 'C:\\Users\\lms89\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.1-full_build\\bin\\ffprobe.exe';
  for (const [name, exp] of Object.entries(expected)) {
    const p = path.join(EXP, 'renders', 'stage25', name);
    const bytes = fs.statSync(p).size;
    const h = fileSha(p);
    let streamOk = null; let probeInfo = null;
    if (fs.existsSync(ffprobe)) {
      const r = spawnSync(ffprobe, ['-v', 'error', '-show_entries', 'format=duration,size:stream=codec_name,width,height,r_frame_rate,nb_frames,pix_fmt', '-of', 'json', p], { encoding: 'utf8' });
      if (r.status === 0) {
        const j = JSON.parse(r.stdout);
        const s = j.streams[0];
        probeInfo = { codec: s.codec_name, width: s.width, height: s.height, fps: s.r_frame_rate, frames: s.nb_frames, duration: j.format.duration };
        streamOk = s.codec_name === 'h264' && s.width === 1280 && s.height === 720 && s.r_frame_rate === '30/1' && s.nb_frames === exp.frames && j.format.duration === exp.duration && s.pix_fmt === 'yuv420p';
      } else streamOk = false;
    }
    const itemOk = bytes === exp.bytes && h === exp.sha256 && (streamOk === null || streamOk === true);
    if (!itemOk) ok = false;
    details[name] = { bytes, bytesMatch: bytes === exp.bytes, sha256: h, shaMatch: h === exp.sha256, ffprobeAvailable: fs.existsSync(ffprobe), streamOk, probeInfo };
  }
  check('VIDEO-INTEGRITY', '三段 Stage25 MP4 字节数/SHA256/视频流参数完整且未被覆盖', ok, details);
}

/* 4. GAP 保护 + Stage24 状态 + 两轮审核报告原样保留 */
{
  const gapNow = fs.readFileSync(path.join(REPO, '00_Overview/GAPS.md'));
  const gapBase = execFileSync('git', ['-C', REPO, 'show', `${BASE}:00_Overview/GAPS.md`]);
  const stage24GapsNow = fs.readFileSync(path.join(EXP, 'STAGE24_GAPS.md'));
  const stage24GapsBase = execFileSync('git', ['-C', REPO, 'show', `${BASE}:experiments/BridgeFoundation01/STAGE24_GAPS.md`]);
  const stage25GapsNow = fs.readFileSync(path.join(EXP, 'STAGE25_GAPS.md'));
  const stage25GapsBase = execFileSync('git', ['-C', REPO, 'show', `${BASE}:experiments/BridgeFoundation01/STAGE25_GAPS.md`]);
  const lines = gapNow.toString('utf8').split(/\r?\n/);
  const gapRows = lines.filter(l => /^\|\s*GAP-\d+\s*\|/.test(l));
  const ids = gapRows.map(l => Number((l.match(/GAP-(\d+)/) || [])[1]));
  const gapStats = { rows: gapRows.length, unique: new Set(ids).size, open: gapRows.filter(l => /\|\s*OPEN\s*\|/.test(l)).length, closed: gapRows.filter(l => /\|\s*CLOSED\s*\|/.test(l)).length };
  const gap174_181 = []; for (let n = 174; n <= 181; n++) gap174_181.push({ id: `GAP-${n}`, open: gapRows.filter(l => new RegExp('^\\|\\s*GAP-' + n + '\\s*\\|').test(l) && /\|\s*OPEN\s*\|/.test(l)).length === 1 });
  const normalize = buf => buf.toString('utf8').replace(/\r\n/g, '\n');
  const gapNowText = normalize(gapNow); const gapBaseText = normalize(gapBase);
  const gapUnchanged = gapNowText === gapBaseText && normalize(stage24GapsNow) === normalize(stage24GapsBase) && normalize(stage25GapsNow) === normalize(stage25GapsBase);
  const gapOk = gapUnchanged && gapStats.rows === 181 && gapStats.unique === 181 && gapStats.closed === 7 && gap174_181.every(x => x.open);
  const totalIndex = read('experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md');
  const bridgeReadme = read('experiments/BridgeFoundation01/README.md');
  const stage24Ok = totalIndex.includes('REVIEW_STATUS_UNVERIFIED') && totalIndex.includes('等待正式独立审核') && !/^\| BRDG-0[5-8] .*独立审核通过/m.test(totalIndex) && !/Stage 24[^\n]*独立审核通过/.test(totalIndex) && bridgeReadme.includes('REVIEW_STATUS_UNVERIFIED');
  const review1 = 'experiments/Stage25IndependentReview/STAGE25_INDEPENDENT_REVIEW_REPORT.md';
  const review2 = 'experiments/Stage25IndependentReview02/STAGE25_INDEPENDENT_REVIEW_02_REPORT.md';
  const revUnchanged = git(['diff', '--name-only', `${BASE}..HEAD`, '--', 'experiments/Stage25IndependentReview', 'experiments/Stage25ReviewFix01']).trim() === '' && git(['diff', '--name-only', `${BASE}..HEAD`, '--', 'experiments/Stage25IndependentReview02']).trim() === '';
  check('GAP-PROTECTION', 'GAPS.md / STAGE24_GAPS.md / STAGE25_GAPS.md 与审核基线逐字节一致；181 条 174 OPEN / 7 CLOSED；GAP-174～181 全 OPEN',
    gapOk, { gapUnchanged, gapStats, gap174_181, sha256: sha(gapNow), baseSha256: sha(gapBase) });
  check('STAGE24-STATUS-PROTECTED', 'Stage24 保持 REVIEW_STATUS_UNVERIFIED，无独立审核通过正向声明',
    stage24Ok, { totalIndexUnverified: totalIndex.includes('REVIEW_STATUS_UNVERIFIED'), totalIndexWait: totalIndex.includes('等待正式独立审核'), readmeUnverified: bridgeReadme.includes('REVIEW_STATUS_UNVERIFIED') });
  check('REVIEW-REPORTS-PRESERVED', '两轮独立审核报告与 FIX-01 目录原样保留，未修改',
    revUnchanged, { review1Exists: fs.existsSync(path.join(REPO, review1)), review2Exists: fs.existsSync(path.join(REPO, review2)), diffFromBase: git(['diff', '--name-only', `${BASE}..HEAD`, '--', 'experiments/Stage25IndependentReview', 'experiments/Stage25ReviewFix01', 'experiments/Stage25IndependentReview02']).trim() });
}

const summary = { task: 'TASK-STAGE25-OFFICIAL-ARCHIVE-01', generated_at: new Date().toISOString(), baseline: BASE, total: results.length, passed: results.filter(r => r.passed).length, failed: results.filter(r => !r.passed).length, ok: results.every(r => r.passed), results };
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(summary, null, 2) + '\n');
console.log(`ARCHIVE_PRECHECK total=${summary.total} pass=${summary.passed} fail=${summary.failed} ok=${summary.ok}`);
for (const r of results) console.log(`${r.passed ? 'PASS' : 'FAIL'} ${r.id}: ${r.goal}`);
process.exit(summary.ok ? 0 : 1);