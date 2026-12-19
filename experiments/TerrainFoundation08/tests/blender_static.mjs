// FIX-01 Blender 接口静态检查与纯数据转换测试。
// Blender 未安装时不伪造导入 PASS：实际导入项记录 NOT_RUN。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { TestSuite } from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SCRIPT = path.resolve(ROOT, 'visualization/blender/import_glacier.py');
const VIZ = path.resolve(ROOT, 'outputs/visualization/m6_demo_visualization.json');

export function registerBlenderStatic(suite) {
  suite.run('BLENDER-STATIC', 'FIX-01 Blender 脚本静态检查：逐帧顶点、拓扑、时间元数据、单位', ({ check, metric }) => {
    const src = fs.readFileSync(SCRIPT, 'utf8');
    check('基底前后两排顶点逐帧写入并插关键帧', /for vi, coord in enumerate\(bv\)/.test(src) && /bed_obj\.data\.vertices\[vi\]/.test(src));
    check('冰体四排顶点逐帧写入并插关键帧', /for vi, coord in enumerate\(iv\)/.test(src) && /ice_obj\.data\.vertices\[vi\]/.test(src));
    check('每帧顶点/面数量与拓扑一致性检查', /_assert_topology\(/.test(src) && /polygons/.test(src));
    check('1 Blender unit = 1 m 显式设置', /scale_length\s*=\s*1\.0/.test(src));
    check('物理/动画时间分离与 acceleration_ratio 保留', /acceleration_ratio/.test(src) && /physical_time_s/.test(src) && /animation_time_s/.test(src));
    check('逐帧元数据存储（非仅末帧场景属性）', /stage33_frame_\{:04d\}/.test(src) && /stage33_frame_metadata/.test(src));
    check('FPS 与动画时长显式映射', /BLENDER_FPS/.test(src) && /fps_base/.test(src) && /frame_duration_s/.test(src));
    check('概念沉积账本不解释为真实地形', /不代表真实沉积地形/.test(src));
    metric('script_bytes', fs.statSync(SCRIPT).size);
  });

  suite.run('BLENDER-DATA-CHECK', 'FIX-01 Blender 纯 Python 数据校验（无需 bpy）', ({ check, metric }) => {
    const compile = spawnSync('python', ['-m', 'py_compile', SCRIPT], { encoding: 'utf8' });
    check('Python 脚本可编译', compile.status === 0, { status: compile.status, stderr: compile.stderr });

    const valid = spawnSync('python', [SCRIPT, '--validate', VIZ], { encoding: 'utf8' });
    let parsed = null;
    try { parsed = JSON.parse(valid.stdout); } catch { /* 记录为失败 */ }
    check('合法数据通过 Python 数据校验', valid.status === 0 && parsed && parsed.ok === true,
      { status: valid.status, stdout: valid.stdout.slice(0, 500), stderr: valid.stderr });
    check('几何通道长度为 n / n+1 且帧数保留', parsed && parsed.frames >= 20 && parsed.grid_n >= 3);

    const bad = structuredClone(JSON.parse(fs.readFileSync(VIZ, 'utf8')));
    bad.frames[3].is_final = true;
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage33-blender-'));
    const badPath = path.join(tmpDir, 'bad.json');
    fs.writeFileSync(badPath, JSON.stringify(bad), 'utf8');
    const invalid = spawnSync('python', [SCRIPT, '--validate', badPath], { encoding: 'utf8' });
    let badParsed = null;
    try { badParsed = JSON.parse(invalid.stdout); } catch { /* 记录为失败 */ }
    check('多末帧标记被 Python 校验拒绝', badParsed && badParsed.ok === false, { errors: badParsed && badParsed.errors });
    metric('frames', parsed && parsed.frames);
  });

  const blender = spawnSync('blender', ['--version'], { encoding: 'utf8' });
  if (blender.error || blender.status !== 0) {
    suite.skip('BLENDER-IMPORT', 'Blender 实际导入（生成 .blend 与关键帧）',
      'Blender 未安装/不可执行；按任务要求如实标记 NOT_RUN，不宣称导入通过');
  } else {
    suite.run('BLENDER-IMPORT', 'Blender 实际导入（生成 .blend 与关键帧）', ({ check, metric }) => {
      const out = path.resolve(ROOT, 'outputs/visualization/viewer_evidence/stage33_import.blend');
      fs.mkdirSync(path.dirname(out), { recursive: true });
      const run = spawnSync('blender', ['-b', '--python', SCRIPT, '--', VIZ, out], { encoding: 'utf8', timeout: 300000 });
      check('Blender 后台导入成功', run.status === 0 && fs.existsSync(out), { status: run.status, stderr: run.stderr.slice(0, 1000) });
      metric('blend', out);
    });
  }
}

export function main() {
  const suite = new TestSuite({
    stage: 'Stage33 M6 FIX-01 Blender', truth_label: 'P2_TEACHING_APPROXIMATION',
    status: 'STATIC_CHECK_ONLY_IF_BLENDER_MISSING'
  });
  registerBlenderStatic(suite);
  const result = suite.summary();
  const logPath = path.resolve(ROOT, 'outputs/blender_static_log.json');
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  fs.writeFileSync(logPath, JSON.stringify(result, null, 2), 'utf8');
  console.log(JSON.stringify(result.byStatus));
  for (const rec of result.records) {
    console.log(`${rec.id}\t${rec.status}\t${rec.checks.length} checks${rec.skip_reason ? ' :: ' + rec.skip_reason : ''}`);
    for (const c of rec.checks.filter(x => !x.pass)) console.log('  FAIL:', c.desc, JSON.stringify(c.detail));
    if (rec.error) console.log('  ERROR:', rec.error.slice(0, 500));
  }
  console.log('日志:', logPath);
  process.exitCode = result.byStatus.FAIL ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
