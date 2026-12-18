// 表面质量平衡 SMB（m ice-eq s^-1）：正=积累，负=消融。
// 高程线性：smb = beta*(surface - z_ELA)；beta>0 时高处积累、低处消融。
// 另支持 constant_m_s（用于符号测试）。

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

// FIX-05: 显式源项对 H 的对角导数。
// ela_linear: smb = beta*(bed + H - ELA)，bed 在子步内固定 ⇒ d(smb)/dH = beta。
// constant: 与 H 无关 ⇒ 0；模块关闭 ⇒ 0。
export function smbSourceDerivative(c) {
  if (!c || !c.modules || !c.modules.smb) return 0;
  if (c.smb.type === 'ela_linear') return c.smb.beta_s_inv;
  if (c.smb.type === 'constant') return 0;
  throw new Error(`未知 SMB 类型: ${c.smb.type}`);
}

// 显式源项的单调性步长上限：|beta|*dt < 1 避免源项单步反号/振荡。
// R_max 行和已包含 |beta|，且 safety<1，通常更严；此上限为补充保护。
export function smbSourceDtLimit(c) {
  const beta = Math.abs(smbSourceDerivative(c));
  return beta > 0 ? 1 / beta : Infinity;
}
