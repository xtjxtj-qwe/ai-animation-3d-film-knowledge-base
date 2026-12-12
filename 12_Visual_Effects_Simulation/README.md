# 12 · Visual Effects & Simulation 视觉特效与物理模拟

- 前缀：`VFX`
- 范围：粒子、烟火、流体、布料、刚体、破坏、程序化效果、Geometry Nodes、Shader、实时模拟。
- 首读：`../00_Overview/INDEX.md`；状态规则见 `../00_Overview/STATUS_SYSTEM.md`。
- 证据边界：本领域条目均为 `REVIEWED / E1`，来源为官方文档核验与逻辑自检，**未做项目验证**。

## 条目清单

| ID | 标题 | 状态 | 工具适用 |
|----|------|------|----------|
| VFX-001 | 有向粒子效果与生命周期控制 | REVIEWED / E1 | Blender 粒子；Three.js Points |
| VFX-002 | 刚体与破坏效果的确定性缓存 | REVIEWED / E1 | Blender Rigid Body；Three.js 物理库（有限） |
| VFX-003 | 程序化 Shader 与 Geometry Nodes 效果 | REVIEWED / E1 | Blender Geometry Nodes；Three.js ShaderMaterial |

## 工具分工

| 工具 | 适合 | 不适合 |
|------|------|--------|
| Blender | 烘焙型流体/布料/刚体、节点化程序效果 | 浏览器实时大规模模拟 |
| Three.js | 实时 GPU 粒子、Shader 效果、可控轻量模拟 | 高精度流体与布料求解 |
| Remotion | 确定性时间线、特效帧同步与合成 | 物理求解本身 |

## 研究缺口

- 跨设备确定性粒子（未验证）。
- 实时流体/布料质量与性能边界（未验证）。
- 破坏碎片的艺术化控制（未验证）。
