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
