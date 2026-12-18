// Stage33 参数配置：统一字段命名、SI 单位、来源/标定/真实性元数据。
// 真实性：P2 教学近似。所有教学默认参数未标定。
// 本模块只做配置归一化与校验，不含物理求解。

export const SCHEMA_VERSION = 'stage33-data-contract-v1';

// 字段别名 -> 统一字段名（任务 2.1）
export const FIELD_ALIASES = Object.freeze({
  erosion_p: 'erosion_p_e',
  p_e: 'erosion_p_e',
  glen_A: 'glen_A',
  A: 'glen_A',
  glen_n: 'glen_n',
  n: 'glen_n',
  sliding_C: 'sliding_C',
  C_s: 'sliding_C',
  sliding_p: 'sliding_p_s',
  sliding_q: 'sliding_q_s',
  rho_ice_kg_m3: 'rho_ice_kg_m3',
  gravity_m_s2: 'gravity_m_s2'
});

// 统一字段的口径说明（写入导出元数据，供代码/测试/导出三方一致）
export const FIELD_DEFS = Object.freeze({
  erosion_p_e: {
    meaning: '基岩侵蚀功率律指数（标量）', unit: '-', source: 'Herman et al. 2015 (S-04) 个例经验示例',
    calibrated: false, scope: '阿尔卑斯快速流冰川个例；非普适', uncertainty: '高', truth: 'P2'
  },
  erosion_K: {
    meaning: '基岩侵蚀系数', unit: '(m s^-1)^(1-erosion_p_e)', source: 'Hallet 1996 (S-03) 综述量级',
    calibrated: false, scope: '跨 3-4 数量级；不可跨尺度套用', uncertainty: '极高', truth: 'P2'
  },
  ux_velocity_m_s: {
    meaning: '底部滑动速度向量 X 分量（有符号）', unit: 'm s^-1', source: '本项目 Weertman 型参数化',
    calibrated: false, scope: '沿冰面下坡；标量 ub_magnitude_m_s 的分量', uncertainty: '高', truth: 'P2'
  },
  uy_velocity_m_s: {
    meaning: '底部滑动速度向量 Y 分量（有符号）', unit: 'm s^-1', source: '本项目 Weertman 型参数化',
    calibrated: false, scope: '沿冰面下坡；1D 模型该分量为 0', uncertainty: '高', truth: 'P2'
  },
  ub_magnitude_m_s: {
    meaning: '底部滑动速度标量大小（非负）', unit: 'm s^-1', source: '本项目 Weertman 型参数化',
    calibrated: false, scope: '>=0；禁止当作向量参与通量计算', uncertainty: '高', truth: 'P2'
  },
  flux_def_x_m2_s: {
    meaning: '内部变形通量 X 分量（有符号）', unit: 'm^2 s^-1', source: 'SIA + Glen',
    calibrated: false, scope: '沿冰面下坡；1D 为唯一有符号通量', uncertainty: '中', truth: 'P2'
  },
  flux_def_y_m2_s: {
    meaning: '内部变形通量 Y 分量（有符号）', unit: 'm^2 s^-1', source: 'SIA + Glen（2D 方向函数）',
    calibrated: false, scope: '1D 模型恒为 0', uncertainty: '中', truth: 'P2'
  },
  flux_slide_x_m2_s: {
    meaning: '底部滑动通量 X 分量（有符号）', unit: 'm^2 s^-1', source: 'q_slide = H * u_b_vector',
    calibrated: false, scope: '向量关系，非标量乘 H 的标量式', uncertainty: '高', truth: 'P2'
  },
  flux_slide_y_m2_s: {
    meaning: '底部滑动通量 Y 分量（有符号）', unit: 'm^2 s^-1', source: 'q_slide = H * u_b_vector',
    calibrated: false, scope: '1D 模型恒为 0', uncertainty: '高', truth: 'P2'
  }
});

export const PARAM_DEFS = Object.freeze({
  rho_ice_kg_m3: { unit: 'kg m^-3', source: '教材常数', calibrated: false, scope: '纯冰，不含碎屑修正', uncertainty: '低(系统假设误差)', truth: 'P2' },
  gravity_m_s2: { unit: 'm s^-2', source: '常数', calibrated: false, scope: '局地重力', uncertainty: '可忽略', truth: 'CONST' },
  glen_A: { unit: 'Pa^-n s^-1', source: 'Glen 1955 / Rutt 2009 (R-14/R-15)', calibrated: false, scope: '必须统一 SI 时间单位 s 与应力单位 Pa；A(T) 未求解', uncertainty: '高', truth: 'P2' },
  glen_n: { unit: '-', source: 'Glen 1955 (实验≈3.2)', calibrated: false, scope: '模型常用 3；FIX-03 支持范围 [1,4]（切线稳定性口径）', uncertainty: '中', truth: 'P2' },
  basal_melt_m_s: { unit: 'm s^-1', source: '教学简化', calibrated: false, scope: '>=0；底部融化，单独记账', uncertainty: '高', truth: 'P2' },
  sliding_C: { unit: '随 sliding_p_s/q_s 定', source: 'Weertman 型经验', calibrated: false, scope: '置 0 关闭滑动并退化到 M1', uncertainty: '高', truth: 'P2' },
  sliding_p_s: { unit: '-', source: 'Weertman 型经验', calibrated: false, scope: '底部剪应力指数；FIX-03 支持 [1,4]；p_s<1 因坡度趋零导数奇异被拒绝', uncertainty: '高', truth: 'P2' },
  sliding_q_s: { unit: '-', source: 'Weertman 型经验', calibrated: false, scope: '有效压力指数；FIX-03 支持 [0,2]', uncertainty: '高', truth: 'P2' },
  effective_pressure_min_Pa: { unit: 'Pa', source: '数值下限', calibrated: false, scope: '防 N<=0 除零；策略 reject/floor', uncertainty: '高', truth: 'P2' },
  basal_water_pressure_Pa: { unit: 'Pa', source: '教学简化', calibrated: false, scope: 'N = rho*g*H - P_w；水文未求解', uncertainty: '高', truth: 'P2' },
  erosion_K: PARAM_DEFS_EROSION_K(),
  erosion_p_e: { unit: '-', source: 'Herman 2015 (S-04) 个例经验示例', calibrated: false, scope: '非普适；拔蚀指数不同 (S-05)', uncertainty: '高', truth: 'P2' },
  debris_fraction: { unit: '-', source: '概念系数', calibrated: false, scope: '侵蚀转碎屑比例，0..1', uncertainty: '极高', truth: 'P2' },
  abrasion_fraction: { unit: '-', source: '概念标签', calibrated: false, scope: '磨蚀/拔蚀概念划分，不作统一物理律', uncertainty: '极高', truth: 'P2' }
});

function PARAM_DEFS_EROSION_K() {
  return { unit: '(m s^-1)^(1-erosion_p_e)', source: 'Hallet 1996 (S-03) 综述量级', calibrated: false, scope: '跨尺度不可套用', uncertainty: '极高', truth: 'P2' };
}

export function defaultConfig() {
  return {
    schema_version: SCHEMA_VERSION,
    dimension: 1,
    grid: { n: 41, x0: -2000, dx: 100, unit_width_m: 1 },
    // ero_stride: 仅控制基底更新频率（侵蚀/碎屑账每个子步都累计），必须为正整数。
    time: { dt_s: 200, t_end_s: 2000, dt_ero_s: null, ero_stride: 1 },
    // A2: 单主步允许的最大自适应子步数；超过则明确报错，不静默继续。
    max_substeps_per_step: 100000,
    boundary: { left: { type: 'closed' }, right: { type: 'closed' } },
    params: {
      rho_ice_kg_m3: 910,
      gravity_m_s2: 9.81,
      glen_A: 1e-23,
      glen_n: 3,
      basal_melt_m_s: 0,
      sliding_C: 0,
      sliding_p_s: 3,
      sliding_q_s: 1,
      effective_pressure_min_Pa: 1000,
      basal_water_pressure_Pa: 0,
      erosion_K: 0,
      erosion_p_e: 2,
      debris_fraction: 1,
      abrasion_fraction: 0.5
    },
    pressure_policy: 'reject', // 'reject' | 'floor'
    stability_safety: 0.2,
    modules: { smb: false, sliding: false, erosion: false, sediment: false },
    smb: { type: 'ela_linear', beta_s_inv: 0, ela_elevation_m: 0, constant_m_s: 0 },
    initial: { bed_type: 'flat', bed_value_m: 0, H_type: 'constant', H_value_m: 100, H_center_m: 0, H_radius_m: 1000, H_max_m: 200, H_array: null },
    sediment: { transit_transfer_fraction: 0.25, export_fraction: 0.05, weights: { ground: 0.5, lateral: 0.2, terminal: 0.2, outwash: 0.1 } },
    display: { time_acceleration_ratio: 1000, vertical_exaggeration: 1 },
    truth_label: 'P2_TEACHING_APPROXIMATION',
    status: 'IMPLEMENTED_NOT_PHYSICS_VALIDATED'
  };
}

// 归一化：别名改写 + 缺失字段补默认（浅合并）。返回 {config, alias_notes}
export function normalizeConfig(input = {}) {
  const base = defaultConfig();
  const notes = [];
  const p = { ...(input.params || {}) };
  for (const [alias, canonical] of Object.entries(FIELD_ALIASES)) {
    if (alias !== canonical && Object.prototype.hasOwnProperty.call(p, alias)) {
      if (Object.prototype.hasOwnProperty.call(p, canonical) && p[canonical] !== p[alias]) {
        throw new Error(`字段冲突: ${alias} 与 ${canonical} 同时存在且值不同`);
      }
      p[canonical] = p[alias];
      delete p[alias];
      notes.push(`${alias} -> ${canonical}`);
    }
  }
  const merged = {
    ...base,
    ...input,
    params: { ...base.params, ...p },
    grid: { ...base.grid, ...(input.grid || {}) },
    time: { ...base.time, ...(input.time || {}) },
    boundary: { ...base.boundary, ...(input.boundary || {}) },
    modules: { ...base.modules, ...(input.modules || {}) },
    smb: { ...base.smb, ...(input.smb || {}) },
    initial: { ...base.initial, ...(input.initial || {}) },
    sediment: { ...base.sediment, ...(input.sediment || {}) },
    display: { ...base.display, ...(input.display || {}) }
  };
  return { config: merged, alias_notes: notes };
}

export function validateConfig(c) {
  const errs = [];
  const p = c.params;
  // glen_A 允许为 0（关闭变形通量，用于 A2 "A=0 + 滑动开启" 稳定性检查）；负值拒绝。
  const needPositive = ['rho_ice_kg_m3', 'gravity_m_s2', 'dt_s'];
  for (const k of needPositive) {
    const v = k === 'dt_s' ? c.time.dt_s : p[k];
    if (!(typeof v === 'number' && Number.isFinite(v) && v > 0)) errs.push(`${k} 必须为有限正数，实际=${v}`);
  }
  if (!(typeof p.glen_A === 'number' && Number.isFinite(p.glen_A) && p.glen_A >= 0)) errs.push(`glen_A 必须为有限非负数（0=关闭变形），实际=${p.glen_A}`);
  // FIX-03 B: 指数范围。p_s<1 时 |g|^(p_s-1) 在 g->0 发散，离散切线无界，明确拒绝。
  if (!(Number.isFinite(p.glen_n) && p.glen_n >= 1 && p.glen_n <= 4)) errs.push(`glen_n 支持范围 [1,4]，实际=${p.glen_n}`);
  if (!(Number.isFinite(p.sliding_p_s) && p.sliding_p_s >= 1 && p.sliding_p_s <= 4)) errs.push(`sliding_p_s 支持范围 [1,4]（<1 时坡度趋零导数奇异），实际=${p.sliding_p_s}`);
  if (!(Number.isFinite(p.sliding_q_s) && p.sliding_q_s >= 0 && p.sliding_q_s <= 2)) errs.push(`sliding_q_s 支持范围 [0,2]，实际=${p.sliding_q_s}`);
  if (!(Number.isFinite(c.stability_safety) && c.stability_safety > 0 && c.stability_safety < 1)) errs.push(`stability_safety 须在 (0,1)，实际=${c.stability_safety}`);
  // B: stride 仅延迟基底更新，必须为正整数；非正数或小数拒绝（避免行为不明的选项）。
  if (!(Number.isInteger(c.time.ero_stride) && c.time.ero_stride >= 1)) errs.push(`ero_stride 必须为正整数，实际=${c.time.ero_stride}`);
  if (!(Number.isInteger(c.max_substeps_per_step) && c.max_substeps_per_step >= 1)) errs.push(`max_substeps_per_step 必须为正整数，实际=${c.max_substeps_per_step}`);
  if (!(c.grid.n >= 3 && Number.isInteger(c.grid.n))) errs.push('grid.n 必须为 >=3 的整数');
  if (!(c.grid.dx > 0)) errs.push('grid.dx 必须 > 0');
  if (!(c.time.t_end_s >= c.time.dt_s)) errs.push('t_end_s 必须 >= dt_s');
  if (c.dimension !== 1) errs.push(`本轮仅实现 1D 求解器（dimension=${c.dimension}）；2D 仅方向函数`);
  if (!(c.time.dt_s <= c.time.t_end_s)) errs.push('dt_s 超过 t_end_s');
  if (!['reject', 'floor'].includes(c.pressure_policy)) errs.push('pressure_policy 仅 reject/floor');
  if (p.sliding_C < 0) errs.push('sliding_C 必须 >= 0');
  if (p.erosion_K < 0) errs.push('erosion_K 必须 >= 0');
  if (p.erosion_p_e < 0) errs.push('erosion_p_e 必须 >= 0');
  if (p.debris_fraction < 0 || p.debris_fraction > 1) errs.push('debris_fraction 必须在 [0,1]');
  const w = c.sediment.weights;
  const wsum = Object.values(w).reduce((a, b) => a + b, 0);
  if (!(wsum > 0 && wsum <= 1.0000001)) errs.push(`沉积权重和须在 (0,1]，实际=${wsum}`);
  if (c.sediment.export_fraction < 0 || c.sediment.export_fraction > 1) errs.push('export_fraction 越界');
  // FIX-06: SMB 梯度契约为 beta ∈ [0, +Inf)；0 合法（无高程反馈），负数/非有限值拒绝。
  // 校验不依赖 modules.smb：配置中出现负 beta 即视为非法契约，避免"文档写 beta>0、代码接受负值"。
  if (!['constant', 'ela_linear'].includes(c.smb.type)) errs.push(`smb.type 仅 constant/ela_linear，实际=${c.smb.type}`);
  // beta 字段本身始终受契约约束；constant 类型不使用它，但配置中不得出现负/非有限 beta。
  if (!Number.isFinite(c.smb.beta_s_inv)) errs.push(`smb.beta_s_inv 必须为有限数，实际=${c.smb.beta_s_inv}`);
  else if (c.smb.beta_s_inv < 0) errs.push(`smb.beta_s_inv 必须 >=0（0=无高程反馈；负 beta 不在本模型契约内），实际=${c.smb.beta_s_inv}`);
  if (c.smb.type === 'ela_linear') {
    if (!Number.isFinite(c.smb.ela_elevation_m)) errs.push(`smb.ela_elevation_m 必须为有限数，实际=${c.smb.ela_elevation_m}`);
  } else if (!Number.isFinite(c.smb.constant_m_s)) {
    errs.push(`smb.constant_m_s 必须为有限数，实际=${c.smb.constant_m_s}`);
  }
  return errs;
}

export function requireValid(c) {
  const errs = validateConfig(c);
  if (errs.length) throw new Error('配置校验失败: ' + errs.join('; '));
  return true;
}

export function paramMetadataTable() {
  return Object.entries(PARAM_DEFS).map(([name, m]) => ({ name, ...m }));
}
