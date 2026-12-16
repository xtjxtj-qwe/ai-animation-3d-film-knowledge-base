// Stage 25 动态验证样片捕获：真实浏览器逐帧序列（非静态截图蒙太奇）
// 1) ANIM 动画时间轴 15 s（10 fps）：物体协同运动 + 单构件运动 + 相机轨道 + 分层显现；
// 2) CONB 梁桥施工阶段 14 s（6 fps）：纵梁吊装/落位/横向连接/桥面系施工；
// 3) ASM 装配序列 0→1（30 帧）：构件由分离态逐步装配到位。
// 每帧记录 meshPositions/movedMeshes 作为“真实物体运动”的逐帧证据，并检查同 t 两次求值一致（可复现）。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { startSession, EXP_DIR, sleep } from './browser_harness.mjs';

const binDir = 'C:/Users/lms89/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.1-full_build/bin';
const ffmpeg = fs.existsSync(path.join(binDir, 'ffmpeg.exe')) ? path.join(binDir, 'ffmpeg.exe') : 'ffmpeg';
const ffprobe = fs.existsSync(path.join(binDir, 'ffprobe.exe')) ? path.join(binDir, 'ffprobe.exe') : 'ffprobe';
const framesRoot = path.join(EXP_DIR, 'renders', 'stage25', 'frames');
const videoRoot = path.join(EXP_DIR, 'renders', 'stage25');
const logs = [];
const log = s => { logs.push(s); console.log(s); };
const report = { stage: 25, generated_at: new Date().toISOString(), schema: 'stage25-dynamic-video-report-v1', videos: [], ok: false };

function encode(pattern, fps, outFile) {
  const args = ['-y', '-framerate', String(fps), '-i', pattern, '-vf', 'scale=1280:720,format=yuv420p', '-r', '30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', outFile];
  const run = spawnSync(ffmpeg, args, { encoding: 'utf8' });
  if (run.status !== 0) throw new Error('ffmpeg failed: ' + (run.stderr || '').slice(-800));
  const probe = spawnSync(ffprobe, ['-v', 'error', '-show_entries', 'format=duration,size:stream=codec_name,width,height,r_frame_rate,nb_frames', '-of', 'json', outFile], { encoding: 'utf8' });
  const info = probe.status === 0 ? JSON.parse(probe.stdout) : {};
  const buf = fs.readFileSync(outFile);
  const stream = (info.streams || [])[0] || {};
  return { bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex'), duration_seconds: Number(info.format?.duration || 0), width: stream.width || null, height: stream.height || null, r_frame_rate: stream.r_frame_rate || null, nb_frames: stream.nb_frames || null, codec: stream.codec_name || null };
}

const session = await startSession({ viewport: [1280, 720] });
try {
  const url = session.sceneUrl('experiments/BridgeFoundation01/src/scenes/stage25.html');
  await session.navigate(url);
  await session.evaluate(`new Promise((res, rej) => { const t0 = Date.now(); (function poll(){ if (window.BRIDGE25 && window.BRIDGE25.ready === true && window.__ready === true) return res(true); if (window.__initError) return rej(new Error(window.__initError)); if (Date.now() - t0 > 90000) return rej(new Error('ready timeout')); setTimeout(poll, 250); })(); })`);
  log('ready');

  /* ---------- 1) ANIM 展示动画 ---------- */
  {
    const dir = path.join(framesRoot, 'ANIM'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const fps = 10, dur = 15, n = Math.round(fps * dur) + 1;
    await session.evaluate(`(() => { window.BRIDGE25.setScene('ANIM'); window.BRIDGE25.setTimelineSource('animation'); window.BRIDGE25.setView('overview'); })()`);
    let movedFrames = 0, maxMoved = 0, distinctPositions = new Set();
    for (let i = 0; i < n; i++) {
      const t = i / fps;
      const r = await session.evaluate(`(() => { window.BRIDGE25.setTime(${t}); const p = window.BRIDGE25.probe(); const pos = window.BRIDGE25.meshPositions(); return { moved: p.movedMeshes, girder: pos['ANIM-GIRDER-S1-02'] || null, barrier: pos['ANIM-BARRIER-L-S1'] || null }; })()`);
      if (r.moved > 0) movedFrames++;
      if (r.moved > maxMoved) maxMoved = r.moved;
      if (r.girder) distinctPositions.add(r.girder.map(v => v.toFixed(4)).join(','));
      await session.shot(path.join(dir, `f_${String(i).padStart(4, '0')}.png`));
    }
    const determinism = await session.evaluate(`(() => { const a = window.BRIDGE25.setTime(6.5); const p1 = window.BRIDGE25.meshPositions(); window.BRIDGE25.setTime(3.0); window.BRIDGE25.setTime(6.5); const p2 = window.BRIDGE25.meshPositions(); let diff = 0; for (const k of Object.keys(p1)) { if (JSON.stringify(p1[k]) !== JSON.stringify(p2[k])) diff++; } return { diff, moved: a.mode }; })()`);
    const outFile = path.join(videoRoot, 'stage25_anim_showcase.mp4');
    const meta = encode(path.join(dir, 'f_%04d.png'), fps, outFile);
    const entry = { id: 'ANIM_showcase', scene: 'ANIM', timeline: 'animation', fps_capture: fps, duration_s: dur, frames: n, output: 'renders/stage25/stage25_anim_showcase.mp4', frames_with_object_motion: movedFrames, max_moved_meshes: maxMoved, distinct_single_girder_positions: distinctPositions.size, determinism_same_t_diff_nodes: determinism.diff, ...meta };
    entry.ok = entry.bytes > 0 && entry.duration_seconds >= 14 && movedFrames > n * 0.2 && distinctPositions.size > 5 && determinism.diff === 0;
    report.videos.push(entry);
    log('ANIM_showcase', JSON.stringify({ frames: n, movedFrames, maxMoved, distinct: distinctPositions.size, det: determinism.diff, dur: entry.duration_seconds, ok: entry.ok }));
  }

  /* ---------- 2) CONB 梁桥施工阶段 ---------- */
  {
    const dir = path.join(framesRoot, 'CONB'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const fps = 6, dur = 14, n = Math.round(fps * dur) + 1;
    await session.evaluate(`(() => { window.BRIDGE25.setScene('CONB'); window.BRIDGE25.setTimelineSource('construction'); window.BRIDGE25.setView('overview'); })()`);
    let movedFrames = 0, maxMoved = 0; const distinct = new Set();
    for (let i = 0; i < n; i++) {
      const t = i / fps;
      const r = await session.evaluate(`(() => { window.BRIDGE25.setTime(${t}); const p = window.BRIDGE25.probe(); const pos = window.BRIDGE25.meshPositions(); return { moved: p.movedMeshes, girder: pos['CONB-GIRDER-S1-01'] || null }; })()`);
      if (r.moved > 0) movedFrames++;
      if (r.moved > maxMoved) maxMoved = r.moved;
      if (r.girder) distinct.add(r.girder.map(v => v.toFixed(4)).join(','));
      await session.shot(path.join(dir, `f_${String(i).padStart(4, '0')}.png`));
    }
    const outFile = path.join(videoRoot, 'stage25_construction_beam_demo.mp4');
    const meta = encode(path.join(dir, 'f_%04d.png'), fps, outFile);
    const entry = { id: 'CONB_construction', scene: 'CONB', timeline: 'construction', fps_capture: fps, duration_s: dur, frames: n, output: 'renders/stage25/stage25_construction_beam_demo.mp4', frames_with_object_motion: movedFrames, max_moved_meshes: maxMoved, distinct_girder_positions: distinct.size, ...meta };
    entry.ok = entry.bytes > 0 && entry.duration_seconds >= 13 && movedFrames > 10 && distinct.size >= 6;
    report.videos.push(entry);
    log('CONB_construction', JSON.stringify({ frames: n, movedFrames, maxMoved, distinct: distinct.size, dur: entry.duration_seconds, ok: entry.ok }));
  }

  /* ---------- 3) ASM 装配序列 ---------- */
  {
    const dir = path.join(framesRoot, 'ASM'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const n = 30;
    await session.evaluate(`(() => { window.BRIDGE25.setScene('ASM'); window.BRIDGE25.setView('overview'); })()`);
    let movedStart = 0, movedMid = 0, movedEnd = 0;
    for (let i = 0; i < n; i++) {
      const p = i / (n - 1);
      const r = await session.evaluate(`(() => { window.BRIDGE25.setAssemblyState({ direction: 'assemble', progress: ${p}, mode: 'sequence' }); const pr = window.BRIDGE25.probe(); return { moved: pr.movedMeshes }; })()`);
      if (i === 0) movedStart = r.moved; if (i === n - 1) movedEnd = r.moved; if (i > 0 && i < n - 1) movedMid = Math.max(movedMid, r.moved);
      await session.shot(path.join(dir, `f_${String(i).padStart(4, '0')}.png`));
    }
    const outFile = path.join(videoRoot, 'stage25_assembly_demo.mp4');
    const meta = encode(path.join(dir, 'f_%04d.png'), 5, outFile);
    const entry = { id: 'ASM_assembly', scene: 'ASM', demo: 'assembly_sequence', fps_capture: 5, duration_s: (n - 1) / 5, frames: n, output: 'renders/stage25/stage25_assembly_demo.mp4', moved_start: movedStart, moved_mid_max: movedMid, moved_end: movedEnd, ...meta };
    entry.ok = entry.bytes > 0 && movedStart > 0 && movedMid > 0 && movedEnd === 0;
    report.videos.push(entry);
    log('ASM_assembly', JSON.stringify({ movedStart, movedMid, movedEnd, dur: entry.duration_seconds, ok: entry.ok }));
  }
  report.page_errors = session.pageErrors.slice();
  report.ok = report.videos.every(v => v.ok) && session.pageErrors.length === 0;
} catch (err) {
  report.error = String(err && err.stack || err);
  log('FATAL ' + report.error);
} finally {
  await session.close();
}
report.finished_at = new Date().toISOString();
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage25_video_report.json'), JSON.stringify(report, null, 2) + '\n');
log(`STAGE25_DYNAMIC_VIDEO videos=${report.videos.length} ok=${report.ok}`);
fs.writeFileSync(path.join(EXP_DIR, 'logs', 'stage25_video.log'), logs.join('\n') + '\n');
process.exit(report.ok ? 0 : 1);