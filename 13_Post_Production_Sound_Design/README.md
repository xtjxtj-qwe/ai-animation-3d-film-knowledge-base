# 13 · Post Production & Sound Design 后期制作与声音设计

- 前缀：`PP`
- 范围：剪辑节奏、调色、合成、声音设计、拟音、音乐同步、对白编辑、混音、空间音频、声画连续性。
- 首读：`../00_Overview/INDEX.md`；状态规则见 `../00_Overview/STATUS_SYSTEM.md`。
- 证据边界：本领域条目均为 `REVIEWED / E1`，来源为官方文档核验，**未做项目验证**。

## 条目清单

| ID | 标题 | 状态 | 工具适用 |
|----|------|------|----------|
| PP-001 | 剪辑节奏与声画连续性 | REVIEWED / E1 | Blender VSE；Remotion；ffmpeg |
| PP-002 | 镜头匹配调色与分层合成 | REVIEWED / E1 | Blender Compositor；Three.js 后处理 |
| PP-003 | 声音设计、拟音与混音层级 | REVIEWED / E1 | Web Audio API；Remotion；Blender VSE |

## 工具分工

| 工具 | 适合 | 不适合 |
|------|------|--------|
| Blender | VSE 剪辑、节点合成、轻量调色 | 专业母版级调色与多轨混音 |
| Remotion | 程序化剪辑、帧级音画同步、可复现合成 | 复杂手绘合成与光学技巧 |
| Web Audio API | 浏览器端精确调度、空间音频 | 离线母带处理 |
| ffmpeg | 转码、封装、批量校验 | 创作性调色与声音设计 |

## 研究缺口

- 电影级调色链路（未验证）。
- 多语言对白编辑（未验证）。
- 响度标准与交付平台适配（未验证）。
