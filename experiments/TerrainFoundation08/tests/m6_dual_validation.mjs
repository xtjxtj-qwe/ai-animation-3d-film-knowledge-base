// FIX-02 双端一致性测试：同一份 JSON 同时交给 JS validatePayloadDetailed 与 Blender Python validate_payload。
// 合法数据两端均通过；非法数据两端均拒绝，且错误类别可对应。
// 不伪造物理结果：样本从真实 m6_demo_visualization.json 复制后定点修改。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validatePayloadDetailed, interpolateFrame } from '../visualization/exporters/export_visualization.mjs';
import { TestSuite } from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SCRIPT = path.resolve(ROOT, 'visualization/blender/import_glacier.py');
const FIXTURES = path.resolve(__dirname, 'fixtures', 'm6_validation');
const REAL = path.resolve(ROOT, 'outputs/visualization/m6_demo_visualization.json');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'stage33-dual-'));
let caseNo = 0;

function jsonSafe(value) {
  if (typeof value === 'number') {
    if (Number.isNaN(value)) return '__NaN__';
    if (value === Infinity) return '__Infinity__';
    if (value === -Infinity) return '__NegInfinity__';
    return value;
  }
  if (Array.isArray(value)) return value.map(jsonSafe);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, jsonSafe(v)]));
  }
  return value;
}

function pythonValidate(obj) {
  const file = path.join(TMP, `case_${String(++caseNo).padStart(3, '0')}.json`);
  fs.writeFileSync(file, JSON.stringify(jsonSafe(obj)), 'utf8');
  return pythonValidateFile(file);
}

function pythonValidateFile(file) {
  const run = spawnSync('python', [SCRIPT, '--validate', file], { encoding: 'utf8', timeout: 120000 });
  if (run.status !== 0) return { ok: false, categories: ['PYTHON_ENTRY'], errors: [(run.stderr || run.stdout || 'Python 入口失败').slice(0, 400)] };
  try {
    const parsed = JSON.parse(run.stdout);
    return { ok: parsed.ok === true, categories: parsed.categories || [], errors: parsed.errors || [] };
  } catch (e) {
    return { ok: false, categories: ['PYTHON_ENTRY'], errors: ['Python 输出不可解析: ' + run.stdout.slice(0, 200)] };
  }
}

function pythonValidateFileWithIdentity(file, identityFile) {
  const env = { ...process.env, STAGE33_CHANNEL_IDENTITY_PATH: identityFile };
  const run = spawnSync('python', [SCRIPT, '--validate', file], { encoding: 'utf8', timeout: 120000, env });
  if (run.status !== 0) return { ok: false, categories: ['PYTHON_ENTRY'], errors: [(run.stderr || run.stdout || 'Python 入口失败').slice(0, 400)] };
  try {
    const parsed = JSON.parse(run.stdout);
    return { ok: parsed.ok === true, categories: parsed.categories || [], errors: parsed.errors || [] };
  } catch (e) {
    return { ok: false, categories: ['PYTHON_ENTRY'], errors: ['Python 输出不可解析: ' + run.stdout.slice(0, 200)] };
  }
}

function jsValidate(obj) {
  const r = validatePayloadDetailed(obj);
  return { ok: r.ok, categories: r.categories, errors: r.errors };
}

function jsValidateFileWithIdentity(file, identityFile) {
  const exporterUrl = pathToFileURL(path.resolve(ROOT, 'visualization/exporters/export_visualization.mjs')).href;
  const code = [
    "import fs from 'node:fs';",
    `import { validatePayloadDetailed } from ${JSON.stringify(exporterUrl)};`,
    "const p=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));",
    "const r=validatePayloadDetailed(p);",
    "console.log(JSON.stringify({ok:r.ok,categories:r.categories,errors:r.errors}));"
  ].join('\n');
  const env = { ...process.env, STAGE33_CHANNEL_IDENTITY_PATH: identityFile };
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', code, file],
    { encoding: 'utf8', timeout: 120000, env });
  if (run.status !== 0) return { ok: false, categories: ['JS_ENTRY'], errors: [(run.stderr || run.stdout || 'JS 入口失败').slice(0, 400)] };
  try {
    const parsed = JSON.parse(run.stdout);
    return { ok: parsed.ok === true, categories: parsed.categories || [], errors: parsed.errors || [] };
  } catch (e) {
    return { ok: false, categories: ['JS_ENTRY'], errors: ['JS 输出不可解析: ' + run.stdout.slice(0, 200)] };
  }
}

function categoryMatch(js, py, expected) {
  return js.categories.includes(expected) && py.categories.includes(expected);
}

export function registerM6Dual(suite) {
  suite.run('M6-DUAL-FIXTURES', 'FIX-02 共享样本：合法/非法 JSON 双端判断一致', ({ check, metric }) => {
    const specs = [
      ['valid_payload.json', true, null],
      ['invalid_nonfinite.json', false, 'NONFINITE'],
      ['invalid_source_policy.json', false, 'SOURCE_POLICY'],
      ['invalid_channel_identity.json', false, 'CHANNEL_IDENTITY'],
      ['invalid_time_mapping.json', false, 'TIME_MAPPING'],
      ['invalid_interpolation.json', false, 'INTERPOLATION'],
      // FIX-03 新增 13 类共享负向样本（真实载荷复制 + 定点修改）。
      ['channel_name_array.json', false, 'CHANNEL_IDENTITY'],
      ['channel_name_object.json', false, 'CHANNEL_IDENTITY'],
      ['channel_name_boolean.json', false, 'CHANNEL_IDENTITY'],
      ['numeric_string.json', false, 'NONFINITE'],
      ['numeric_boolean.json', false, 'NONFINITE'],
      ['frame_index_boolean.json', false, 'STRUCTURE'],
      ['malformed_last_frame.json', false, 'STRUCTURE'],
      ['missing_physical_time_start.json', false, 'TIME_MAPPING'],
      ['missing_physical_time_end.json', false, 'TIME_MAPPING'],
      ['invalid_animation_duration.json', false, 'TIME_MAPPING'],
      ['invalid_acceleration_ratio.json', false, 'TIME_MAPPING'],
      ['wrong_but_allowed_source_policy.json', false, 'SOURCE_POLICY'],
      ['malformed_channel_sources.json', false, 'SOURCE_POLICY'],
      // FIX-04 新增共享负向样本（真实载荷复制 + 定点修改）。
      ['missing_dt_ice.json', false, 'TIME_MAPPING'],
      ['missing_dt_ero.json', false, 'TIME_MAPPING'],
      ['invalid_dt_ice.json', false, 'TIME_MAPPING'],
      ['invalid_dt_ero.json', false, 'TIME_MAPPING'],
      ['missing_time_interpretation.json', false, 'TIME_MAPPING'],
      ['invalid_vertical_exaggeration.json', false, 'TIME_MAPPING'],
      ['extra_top_level_field.json', false, 'STRUCTURE'],
      ['extra_frame_field.json', false, 'STRUCTURE'],
      ['extra_channel_value_field.json', false, 'STRUCTURE'],
      ['oversized_integer.json', false, 'TIME_MAPPING'],
      ['oversized_integer_nested.json', false, 'NONFINITE'],
      ['layout_contract_mismatch.json', false, 'LAYOUT'],
      // FIX-05 新增 4 类整数字段超大值样本（真实载荷复制 + 定点修改）。
      ['oversized_source_step.json', false, 'TIME_MAPPING'],
      ['oversized_source_step_sequence.json', false, 'TIME_MAPPING'],
      ['oversized_frame_index.json', false, 'STRUCTURE'],
      ['oversized_grid_n.json', false, 'STRUCTURE']
    ];
    let consistent = 0;
    for (const [name, expectOk, expectedCategory] of specs) {
      const file = path.join(FIXTURES, name);
      const obj = JSON.parse(fs.readFileSync(file, 'utf8'));
      const js = jsValidate(obj);
      const py = pythonValidateFile(file);
      const okMatch = js.ok === py.ok && js.ok === expectOk;
      const catOk = expectOk ? true : categoryMatch(js, py, expectedCategory);
      if (okMatch && catOk) consistent++;
      check(`${name}: 双端均${expectOk ? '通过' : '拒绝'}${expectedCategory ? '且类别=' + expectedCategory : ''}`,
        okMatch && catOk,
        { js: { ok: js.ok, categories: js.categories }, py: { ok: py.ok, categories: py.categories } });
    }
    metric('consistent_fixtures', consistent);
    metric('total_fixtures', specs.length);
  });

  suite.run('M6-DUAL-NEGATIVE', 'FIX-02 21 类非法输入双端一致拒绝', ({ check, metric }) => {
    const base = JSON.parse(fs.readFileSync(REAL, 'utf8'));
    const cases = [
      ['q_def 含 NaN', 'NONFINITE', o => { o.frames[0].channels.q_def[2] = NaN; }],
      ['q_slide 含 Infinity', 'NONFINITE', o => { o.frames[0].channels.q_slide[3] = Infinity; }],
      ['SMB 含 NaN', 'NONFINITE', o => { o.frames[0].channels.SMB[0] = NaN; }],
      ['erosion_rate 含 Infinity', 'NONFINITE', o => { o.frames[0].channels.erosion_rate[1] = Infinity; }],
      ['delta_z_b 含 NaN', 'NONFINITE', o => { o.frames[0].channels.delta_z_b[0] = NaN; }],
      ['V_transit 含 NaN', 'NONFINITE', o => { o.frames[0].channels.V_transit = NaN; }],
      ['V_export 含 Infinity', 'NONFINITE', o => { o.frames[0].channels.V_export = Infinity; }],
      ['V_ice 为 NaN', 'NONFINITE', o => { o.frames[0].channels.V_ice = NaN; }],
      ['V_deposit 类别为 NaN', 'NONFINITE', o => { o.frames[0].channels.V_deposit.terminal = NaN; }],
      ['channel_sources 缺少必需通道', 'SOURCE_POLICY', o => { delete o.frames[0].channel_sources.q_def; }],
      ['channel_sources 添加未知通道', 'SOURCE_POLICY', o => { o.frames[0].channel_sources.bogus = 'solver-field'; }],
      ['非法来源标签', 'SOURCE_POLICY', o => { o.frames[0].channel_sources.SMB = 'not-a-policy'; }],
      ['几何通道冒用 contract-zero', 'SOURCE_POLICY', o => { o.frames[0].channel_sources.z_b = 'contract-zero:smb_disabled'; }],
      ['通道名称重复', 'CHANNEL_IDENTITY', o => { o.data_channels[0].name = 's'; }],
      ['通道遗漏', 'CHANNEL_IDENTITY', o => { o.data_channels.pop(); }],
      ['通道单位错误', 'CHANNEL_IDENTITY', o => { o.data_channels[0].units = 'cm'; }],
      ['通道布局错误', 'CHANNEL_IDENTITY', o => { o.data_channels[3].layout = 'cell'; }],
      ['animation_time_s 错误', 'TIME_MAPPING', o => { o.frames[3].animation_time_s *= 2; }],
      ['source_step 倒退', 'TIME_MAPPING', o => { o.frames[2].source_step = o.frames[1].source_step - 1; }],
      ['插值帧来源不完整', 'INTERPOLATION', o => { o.frames[2].interpolated = true; }],
      ['非插值帧误标 display-only', 'INTERPOLATION', o => { o.frames[2].channel_sources.q_def = 'interpolated:display-only'; }]
    ];
    let rejected = 0;
    for (const [name, expectedCategory, mutate] of cases) {
      const obj = structuredClone(base);
      mutate(obj);
      const js = jsValidate(obj);
      const py = pythonValidate(obj);
      const ok = !js.ok && !py.ok && categoryMatch(js, py, expectedCategory);
      if (ok) rejected++;
      check(name, ok, { js: js.categories, py: py.categories });
    }
    metric('rejected_both_ends', rejected);
    metric('total_cases', cases.length);
  });

  suite.run('M6-DUAL-POSITIVE', 'FIX-02 合法样例：13 通道/模块关闭零值/插值显示帧双端通过', ({ check, metric }) => {
    const base = JSON.parse(fs.readFileSync(REAL, 'utf8'));

    const zero = structuredClone(base);
    zero.parameter_set.modules.smb = false;
    for (const f of zero.frames) {
      f.channels.SMB = f.channels.SMB.map(() => 0);
      f.channel_sources.SMB = 'contract-zero:smb_disabled';
    }
    const zjs = jsValidate(zero), zpy = pythonValidate(zero);
    check('模块关闭时按契约输出零值双端通过', zjs.ok && zpy.ok,
      { js: zjs.errors.slice(0, 3), py: zpy.errors.slice(0, 3) });

    const interp = structuredClone(base);
    // 取相邻隔一帧的两帧，保证插值显示帧的 source_step 落在严格递增序列中。
    const f0 = interp.frames[0], f1 = interp.frames[2];
    const mid = interpolateFrame(f0, f1, 0.5);
    mid.frame_index = 1;
    mid.source_step = f0.source_step + 1;
    mid.is_final = false;
    f1.frame_index = 2;
    f1.is_final = true;
    interp.frames = [f0, mid, f1];
    interp.physical_time.t_end_s = f1.physical_time_s;
    interp.animation_time.frame_count = 3;
    interp.animation_time.total_duration_s = 3 * interp.animation_time.frame_duration_s;
    const ijs = jsValidate(interp), ipy = pythonValidate(interp);
    check('插值显示帧标记完整时双端通过（结构测试副本，非物理证据）', ijs.ok && ipy.ok,
      { js: ijs.errors.slice(0, 3), py: ipy.errors.slice(0, 3) });

    const original = jsValidate(base);
    check('真实 60 帧原始载荷双端合规', original.ok && pythonValidateFile(REAL).ok);
    metric('temp_dir', TMP);
  });

  suite.run('M6-DUAL-FIX03-ROBUSTNESS', 'FIX-03 畸形结构/类型边界：Python 不崩溃且双端一致拒绝', ({ check, metric }) => {
    const base = JSON.parse(fs.readFileSync(REAL, 'utf8'));
    function small() {
      const o = structuredClone(base);
      o.frames = o.frames.slice(0, 3);
      const last = o.frames[o.frames.length - 1];
      last.is_final = true;
      o.physical_time.t_end_s = last.physical_time_s;
      o.animation_time.frame_count = 3;
      o.animation_time.total_duration_s = 3 * o.animation_time.frame_duration_s;
      return o;
    }
    const cases = [
      ['frame=null', 'STRUCTURE', o => { o.frames[0] = null; }],
      ['frame=number', 'STRUCTURE', o => { o.frames[0] = 7; }],
      ['frame=string', 'STRUCTURE', o => { o.frames[0] = 'bad'; }],
      ['frame=array', 'STRUCTURE', o => { o.frames[0] = []; }],
      ['channels=array', 'STRUCTURE', o => { o.frames[1].channels = []; }],
      ['channel_sources=array', 'SOURCE_POLICY', o => { o.frames[1].channel_sources = []; }],
      ['last_frame=string', 'STRUCTURE', o => { o.frames[2] = 'bad'; }],
      ['earlier_final_with_malformed_last', 'STRUCTURE', o => { o.frames[1].is_final = true; o.frames[2] = null; }],
      ['grid missing', 'STRUCTURE', o => { delete o.grid_definition; }],
      ['grid=array', 'STRUCTURE', o => { o.grid_definition = []; }],
      ['grid=string', 'STRUCTURE', o => { o.grid_definition = 'bad'; }],
      ['parameter_set=string', 'STRUCTURE', o => { o.parameter_set = 'bad'; }],
      ['modules=string', 'STRUCTURE', o => { o.parameter_set.modules = 'bad'; }],
      ['time_scale=string', 'STRUCTURE', o => { o.time_scale = 'bad'; }],
      ['acceleration_ratio=string', 'TIME_MAPPING', o => { o.time_scale.acceleration_ratio = 'fast'; }],
      ['channel element null', 'CHANNEL_IDENTITY', o => { o.data_channels[0] = null; }],
      ['channel element number', 'CHANNEL_IDENTITY', o => { o.data_channels[0] = 3; }],
      ['channel element bool', 'CHANNEL_IDENTITY', o => { o.data_channels[0] = true; }],
      ['channel element array', 'CHANNEL_IDENTITY', o => { o.data_channels[0] = []; }],
      ['channel name empty', 'CHANNEL_IDENTITY', o => { o.data_channels[0].name = ''; }],
      ['channel name unknown', 'CHANNEL_IDENTITY', o => { o.data_channels[0].name = 'bogus'; }],
      ['channel name duplicate', 'CHANNEL_IDENTITY', o => { o.data_channels[0].name = 's'; }],
      ['frame_index=True', 'STRUCTURE', o => { o.frames[1].frame_index = true; }],
      ['source_step=False', 'TIME_MAPPING', o => { o.frames[1].source_step = false; }],
      ['bool in H array', 'NONFINITE', o => { o.frames[0].channels.H[1] = true; }],
      ['bool in q_def array', 'NONFINITE', o => { o.frames[0].channels.q_def[1] = true; }],
      ['V_ice=True', 'NONFINITE', o => { o.frames[0].channels.V_ice = true; }],
      ['V_deposit=False', 'NONFINITE', o => { o.frames[0].channels.V_deposit.ground = false; }],
      ['acceleration_ratio=True', 'TIME_MAPPING', o => { o.time_scale.acceleration_ratio = true; }],
      ['is_final=string', 'STRUCTURE', o => { o.frames[2].is_final = 'true'; }],
      ['interpolated=number', 'STRUCTURE', o => { o.frames[1].interpolated = 1; }],
      ['V_deposit partial zero contract', 'ZERO_CONTRACT', o => {
        o.parameter_set.modules.sediment = false;
        for (const f of o.frames) {
          f.channel_sources.V_deposit = 'contract-zero:sediment_disabled';
          f.channels.V_deposit.ground = 0;
          f.channels.V_deposit.lateral = 1;
          f.channels.V_deposit.terminal = 0;
          f.channels.V_deposit.outwash = 0;
        }
      }]
    ];
    let rejectedBoth = 0;
    let structuredPython = 0;
    for (const [name, expectedCategory, mutate] of cases) {
      const obj = small();
      mutate(obj);
      const js = jsValidate(obj);
      const py = pythonValidate(obj);
      const structured = !py.categories.includes('PYTHON_ENTRY');
      const ok = !js.ok && !py.ok && structured && categoryMatch(js, py, expectedCategory);
      if (ok) rejectedBoth++;
      if (structured) structuredPython++;
      check(name, ok, { js: js.categories, py: py.categories });
    }
    metric('rejected_both_ends', rejectedBoth);
    metric('python_structured', structuredPython);
    metric('total_cases', cases.length);
  });

  suite.run('M6-PY-INPUT-ERROR', 'FIX-03 文件/JSON 解码错误返回清晰输入错误，不冒充校验通过', ({ check, metric }) => {
    const missing = pythonValidateFile(path.join(TMP, 'does_not_exist.json'));
    check('不存在文件返回结构化输入错误', !missing.ok && missing.categories.includes('INPUT_ERROR')
      && missing.errors.some(e => e.includes('文件读取')), { categories: missing.categories, errors: missing.errors });

    const malformed = path.join(TMP, 'malformed.json');
    fs.writeFileSync(malformed, '{not json', 'utf8');
    const decode = pythonValidateFile(malformed);
    check('JSON 解码失败返回结构化输入错误', !decode.ok && decode.categories.includes('INPUT_ERROR')
      && decode.errors.some(e => e.includes('JSON 解码失败')), { categories: decode.categories, errors: decode.errors });
    metric('input_error_cases', 2);
  });

  suite.run('M6-DUAL-FIX04-NUMERIC', 'FIX-04 数值边界：真实载荷整数/浮点/bool/非有限/超大整数双端一致', ({ check, metric }) => {
    const base = JSON.parse(fs.readFileSync(REAL, 'utf8'));
    function small() {
      const o = structuredClone(base);
      o.frames = o.frames.slice(0, 3);
      const last = o.frames[o.frames.length - 1];
      last.is_final = true;
      o.physical_time.t_end_s = last.physical_time_s;
      o.animation_time.frame_count = 3;
      o.animation_time.total_duration_s = 3 * o.animation_time.frame_duration_s;
      return o;
    }
    const cases = [
      ['普通整数通过', true, null, o => { o.physical_time.dt_ero_s = 100; }],
      ['普通浮点数通过', true, null, o => { o.physical_time.dt_ero_s = 100.5; }],
      ['bool 拒绝', false, 'TIME_MAPPING', o => { o.physical_time.dt_ero_s = true; }],
      ['NaN 拒绝', false, 'TIME_MAPPING', o => { o.physical_time.dt_ero_s = NaN; }],
      ['正 Infinity 拒绝', false, 'TIME_MAPPING', o => { o.physical_time.dt_ero_s = Infinity; }],
      ['负 Infinity 拒绝', false, 'TIME_MAPPING', o => { o.physical_time.dt_ero_s = -Infinity; }],
      ['字符串数值拒绝', false, 'TIME_MAPPING', o => { o.physical_time.dt_ero_s = '1.5'; }]
    ];
    let consistent = 0;
    for (const [name, expectOk, category, mutate] of cases) {
      const obj = small();
      mutate(obj);
      const js = jsValidate(obj), py = pythonValidate(obj);
      const ok = expectOk
        ? js.ok && py.ok
        : !js.ok && !py.ok && categoryMatch(js, py, category) && !py.categories.includes('PYTHON_ENTRY');
      if (ok) consistent++;
      check(name, ok, { js: js.categories, py: py.categories });
    }
    const oversizedScalar = path.join(FIXTURES, 'oversized_integer.json');
    const oversizedNested = path.join(FIXTURES, 'oversized_integer_nested.json');
    for (const [name, file, category] of [
      ['超大整数拒绝且不崩溃', oversizedScalar, 'TIME_MAPPING'],
      ['数组内超大整数拒绝且不崩溃', oversizedNested, 'NONFINITE']
    ]) {
      const js = jsValidate(JSON.parse(fs.readFileSync(file, 'utf8')));
      const py = pythonValidateFile(file);
      const ok = !js.ok && !py.ok && categoryMatch(js, py, category) && !py.categories.includes('PYTHON_ENTRY');
      if (ok) consistent++;
      check(name, ok, { js: js.categories, py: py.categories });
    }
    metric('consistent_cases', consistent);
    metric('total_cases', cases.length + 2);
  });

  suite.run('M6-DUAL-FIX04-LAYOUT-SOURCE', 'FIX-04 布局来源与结构边界：身份文件驱动、双端一致', ({ check, metric }) => {
    const base = JSON.parse(fs.readFileSync(REAL, 'utf8'));
    function small() {
      const o = structuredClone(base);
      o.frames = o.frames.slice(0, 3);
      const last = o.frames[o.frames.length - 1];
      last.is_final = true;
      o.physical_time.t_end_s = last.physical_time_s;
      o.animation_time.frame_count = 3;
      o.animation_time.total_duration_s = 3 * o.animation_time.frame_duration_s;
      return o;
    }
    const identityPath = path.resolve(ROOT, 'visualization/schema/CHANNEL_IDENTITY.json');
    const identity = JSON.parse(fs.readFileSync(identityPath, 'utf8'));
    const changed = structuredClone(identity);
    changed.channels.find(c => c.name === 'q_def').layout = 'cell';
    const changedIdentityFile = path.join(TMP, 'identity_qdef_cell.json');
    fs.writeFileSync(changedIdentityFile, JSON.stringify(changed, null, 2) + '\n', 'utf8');

    const variant = small();
    variant.data_channels.find(c => c.name === 'q_def').layout = 'cell';
    for (const f of variant.frames) f.channels.q_def = f.channels.q_def.slice(0, variant.grid_definition.n);
    const variantFile = path.join(TMP, 'identity_layout_variant.json');
    fs.writeFileSync(variantFile, JSON.stringify(variant, null, 2) + '\n', 'utf8');

    const jsChanged = jsValidateFileWithIdentity(variantFile, changedIdentityFile);
    const pyChanged = pythonValidateFileWithIdentity(variantFile, changedIdentityFile);
    check('身份文件布局改为 cell 后双端按新布局接受', jsChanged.ok && pyChanged.ok,
      { js: jsChanged.errors.slice(0, 3), py: pyChanged.errors.slice(0, 3) });

    const jsDefault = jsValidate(variant);
    const pyDefault = pythonValidate(variant);
    check('默认身份文件下错误布局双端拒绝', !jsDefault.ok && !pyDefault.ok
      && categoryMatch(jsDefault, pyDefault, 'LAYOUT'),
      { js: jsDefault.categories, py: pyDefault.categories });

    const structuralCases = [
      ['V_deposit 缺少类别', 'LAYOUT', o => { delete o.frames[1].channels.V_deposit.ground; }],
      ['V_deposit 额外类别', 'LAYOUT', o => { o.frames[1].channels.V_deposit.bogus = 0; }],
      ['V_deposit 类型错误', 'LAYOUT', o => { o.frames[1].channels.V_deposit = []; }],
      ['H 长度错误', 'LAYOUT', o => { o.frames[1].channels.H.pop(); }],
      ['z_ELA 类型错误', 'NONFINITE', o => { o.frames[1].channels.z_ELA = [1]; }]
    ];
    let rejected = 0;
    for (const [name, category, mutate] of structuralCases) {
      const obj = small();
      mutate(obj);
      const js = jsValidate(obj), py = pythonValidate(obj);
      const ok = !js.ok && !py.ok && categoryMatch(js, py, category)
        && !py.categories.includes('PYTHON_ENTRY');
      if (ok) rejected++;
      check(name, ok, { js: js.categories, py: py.categories });
    }
    metric('layout_source_consistent', 2);
    metric('structural_rejected', rejected);
    metric('total_cases', structuralCases.length + 2);
  });

  suite.run('M6-DUAL-FIX05-INTEGER', 'FIX-05 整数字段边界：Python/JS 有限 Number 语义一致，无 PYTHON_ENTRY', ({ check, metric }) => {
    const base = JSON.parse(fs.readFileSync(REAL, 'utf8'));
    function small() {
      const o = structuredClone(base);
      o.frames = o.frames.slice(0, 3);
      const last = o.frames[o.frames.length - 1];
      last.is_final = true;
      o.physical_time.t_end_s = last.physical_time_s;
      o.animation_time.frame_count = 3;
      o.animation_time.total_duration_s = 3 * o.animation_time.frame_duration_s;
      return o;
    }
    const cases = [
      ['普通整数通过（frame_count）', true, null, o => { o.animation_time.frame_count = 3; }],
      ['普通浮点数在 number 字段通过（dt_ero_s）', true, null, o => { o.physical_time.dt_ero_s = 100.5; }],
      ['bool 在整数字段拒绝（frame_index）', false, 'STRUCTURE', o => { o.frames[1].frame_index = true; }],
      ['bool 在 number 字段拒绝（dt_ice_s）', false, 'TIME_MAPPING', o => { o.physical_time.dt_ice_s = true; }],
      ['NaN 拒绝', false, 'TIME_MAPPING', o => { o.physical_time.dt_ice_s = NaN; }],
      ['正 Infinity 拒绝', false, 'TIME_MAPPING', o => { o.physical_time.dt_ice_s = Infinity; }],
      ['负 Infinity 拒绝', false, 'TIME_MAPPING', o => { o.physical_time.dt_ice_s = -Infinity; }],
      ['字符串数值拒绝', false, 'TIME_MAPPING', o => { o.physical_time.dt_ice_s = '1.5'; }],
      ['负数整数拒绝（grid.n）', false, 'STRUCTURE', o => { o.grid_definition.n = -3; }],
      ['低于下限整数拒绝（grid.n=2）', false, 'STRUCTURE', o => { o.grid_definition.n = 2; }]
    ];
    let consistent = 0;
    for (const [name, expectOk, category, mutate] of cases) {
      const obj = small();
      mutate(obj);
      const js = jsValidate(obj), py = pythonValidate(obj);
      const structured = !py.categories.includes('PYTHON_ENTRY');
      const ok = expectOk
        ? (js.ok && py.ok && structured)
        : (!js.ok && !py.ok && structured && categoryMatch(js, py, category));
      if (ok) consistent++;
      check(name, ok, { js: js.categories, py: py.categories });
    }
    const fileCases = [
      ['超大整数在 number 字段拒绝且不崩溃', 'oversized_integer.json', 'TIME_MAPPING'],
      ['超大整数在 source_step 拒绝且不崩溃', 'oversized_source_step.json', 'TIME_MAPPING'],
      ['递增超大整数序列在 source_step 拒绝且不崩溃', 'oversized_source_step_sequence.json', 'TIME_MAPPING'],
      ['超大整数在 frame_index 拒绝且不崩溃', 'oversized_frame_index.json', 'STRUCTURE'],
      ['超大整数在 grid.n 拒绝且不崩溃', 'oversized_grid_n.json', 'STRUCTURE']
    ];
    for (const [name, file, category] of fileCases) {
      const f = path.join(FIXTURES, file);
      const js = jsValidate(JSON.parse(fs.readFileSync(f, 'utf8')));
      const py = pythonValidateFile(f);
      const structured = !py.categories.includes('PYTHON_ENTRY');
      const ok = !js.ok && !py.ok && structured && categoryMatch(js, py, category);
      if (ok) consistent++;
      check(name, ok, { js: js.categories, py: py.categories });
    }
    metric('consistent_cases', consistent);
    metric('total_cases', cases.length + fileCases.length);
  });
}

// 单独运行：node tests/m6_dual_validation.mjs
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const suite = new TestSuite({
    stage: 'Stage33 M6 FIX-02 dual validation', truth_label: 'P2_TEACHING_APPROXIMATION',
    status: 'DUAL_END_CONSISTENCY_ONLY'
  });
  registerM6Dual(suite);
  const result = suite.summary();
  const logPath = path.resolve(ROOT, 'outputs/m6_dual_validation_log.json');
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  fs.writeFileSync(logPath, JSON.stringify(result, null, 2), 'utf8');
  console.log(JSON.stringify(result.byStatus));
  for (const rec of result.records) {
    console.log(`${rec.id}\t${rec.status}\t${rec.checks.length} checks`);
    for (const c of rec.checks.filter(x => !x.pass)) console.log('  FAIL:', c.desc, JSON.stringify(c.detail));
    if (rec.error) console.log('  ERROR:', rec.error);
  }
  console.log('日志:', logPath);
  process.exitCode = result.byStatus.FAIL ? 1 : 0;
}
