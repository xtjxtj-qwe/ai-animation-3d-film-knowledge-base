// 表面质量平衡 SMB（m ice-eq s^-1）：正=积累，负=消融。
// 高程线性：smb = beta*(surface - z_ELA)；契约 beta >= 0（0=无高程反馈），
// beta>0 时高处积累、低处消融。beta<0 由 config 校验拒绝。
// 另支持 constant_m_s（用于符号测试），与 H 无关。

export function computeSMB(surface, smbCfg) {
  const n = surface.length;
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    if (smbCfg.type === 'constant') out[i] = smbCfg.constant_m_s;
    else if (smbCfg.type === 'ela_linear') out[i] = smbCfg.beta_s_inv * (surface[i] - smbCfg.ela_elevation_m);
    else throw new Error(`未知 SMB 类型: ${smbCfg.type}`);
    if (!Number.isFinite(out[i])) throw new Error('SMB 非有限值');
  }
  return out;
}

export function smbSign(smb) {
  const acc = smb.filter(v => v > 0).length;
  const abl = smb.filter(v => v < 0).length;
  return { accumCells: acc, ablateCells: abl, max: Math.max(...smb), min: Math.min(...smb) };
}

// FIX-06: 显式源项对 H 的对角导数。
// ela_linear: smb = beta*(bed + H - ELA)，bed 在子步内固定 ⇒ d(smb)/dH = beta。
// constant: 与 H 无关 ⇒ 0；模块关闭 ⇒ 0。
// beta 契约：有限非负；负 beta / 非有限 beta 直接抛错（配置层也会拒绝）。
export function smbSourceDerivative(c) {
  if (!c || !c.modules || !c.modules.smb) return 0;
  if (c.smb.type === 'constant') return 0;
  if (c.smb.type === 'ela_linear') {
    const beta = c.smb.beta_s_inv;
    if (!Number.isFinite(beta) || beta < 0) throw new Error(`smb.beta_s_inv 必须有限且 >=0，实际=${beta}`);
    return beta;
  }
  throw new Error(`未知 SMB 类型: ${c.smb.type}`);
}

// FIX-06: 显式源项的保守时间分辨率上限 source_dt_cap = 1/beta（beta=0 ⇒ Infinity）。
// 数学口径：源项单独作用时扰动放大因子 g = 1 + beta*dt；beta>0 时 g>1 为正反馈增长，
// 不是衰减/反号振荡模态。本上限仅把 g 限制在 <=2，作为时间分辨率控制，
// 不证明耦合系统稳定，也不替代通量 Jacobian 的经验性步长策略。
export function smbSourceDtLimit(c) {
  const beta = smbSourceDerivative(c);
  return beta > 0 ? 1 / beta : Infinity;
}

// 语义别名：文档中的 source_dt_cap 与函数返回一致。
export const smbSourceStepCap = smbSourceDtLimit;
