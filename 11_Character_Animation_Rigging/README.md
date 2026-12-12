# 11 · Character Animation & Rigging 角色动画与绑定

- 前缀：`CA`
- 范围：角色绑定层级、身体动力学、表演动画、面部绑定、步态、次级运动、动捕修整。
- 首读：`../00_Overview/INDEX.md`；状态规则见 `../00_Overview/STATUS_SYSTEM.md`。
- 证据边界：本领域条目均为 `REVIEWED / E1`，来源为官方文档与专业原则核验，**未做项目验证**，不得直接作为 PRODUCTION 规范使用。

## 条目清单

| ID | 标题 | 状态 | 工具适用 |
|----|------|------|----------|
| CA-001 | 角色绑定层级与控制层设计 | REVIEWED / E1 | Blender 4.x；Three.js SkinnedMesh |
| CA-002 | 身体动力学、重心与步态 | REVIEWED / E1 | Blender 4.x；Three.js / GSAP（有限） |
| CA-003 | 面部绑定与表演节奏 | REVIEWED / E1 | Blender Shape Keys；Three.js morph targets |

## 工具分工

| 工具 | 适合 | 不适合 |
|------|------|--------|
| Blender | 完整绑定、权重、约束、动作库、面部 shape keys | 实时 Web 交付需导出 glTF 并重新验证 |
| Three.js | SkinnedMesh / morph target 的实时播放与轻量表演 | 从零绑定与复杂蒙皮修整 |
| Remotion | 角色动画的确定性合成与时间线对齐 | 骨骼绑定与物理求解 |

## 研究缺口

- 动捕数据清洗与重定向（未验证）。
- 长片角色表演一致性（未验证）。
- 面部 viseme 与多语言口型（未验证）。

待验证后再升级状态，禁止凭文档阅读升 PRODUCTION。
