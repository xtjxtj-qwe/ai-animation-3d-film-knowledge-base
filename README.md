# AI 代码动画与 3D 影视制作知识库（V1.1）

面向 GPT / WorkBuddy / Codex 等 Agent 的专业动画制作知识库。目标是把动画原理、镜头设计、视觉设计、灯光渲染、导演叙事、技术美术、动态图形、角色动画、特效、后期声音与质量审查转化为**可执行、可验证、有边界**的规范。

核心原则：**技术服务于视觉，视觉服务于叙事，最终以成片质量作为评价标准。**

## 入口

| 文件 | 用途 |
|------|------|
| [00_Overview/INDEX.md](00_Overview/INDEX.md) | Agent 首读：30 条条目、13 个领域、阅读路径 |
| [主规范 V1.0](AI%20代码动画与%203D%20影视制作知识库.md) | 用户定义的建设框架（V1.1 仅追加说明） |
| [STATUS_SYSTEM.md](00_Overview/STATUS_SYSTEM.md) | 状态与证据等级；TC-001 的能力边界 |
| [METADATA_SCHEMA.md](00_Overview/METADATA_SCHEMA.md) | 统一条目字段与冲突规则 |
| [AGENT_USAGE.md](00_Overview/AGENT_USAGE.md) | Agent 十步工作流与规则类别处理 |
| [VALIDATION_MATRIX.md](00_Overview/VALIDATION_MATRIX.md) | 11 领域 × LEVEL 1-4 验证矩阵 |
| [QC_THRESHOLDS.json](00_Overview/QC_THRESHOLDS.json) | 21 项检查（7 硬性 / 6 原则 / 8 项目参数） |
| [TECH_BASELINE.md](00_Overview/TECH_BASELINE.md) | 工具版本范围、锚点与复审触发 |
| [ALIASES.md](00_Overview/ALIASES.md) | 中文关键词 → 条目 ID |
| [GAPS.md](00_Overview/GAPS.md) · [CHANGELOG.md](00_Overview/CHANGELOG.md) | 未解决缺口与变更记录 |
| [V1.1_REVIEW_REPORT.md](00_Overview/V1.1_REVIEW_REPORT.md) · [V1.1_VALIDATION_REPORT.md](00_Overview/V1.1_VALIDATION_REPORT.md) | 本轮审查与验证结果 |

## 当前状态

- 30 条知识条目：9 `LIMITED_PRODUCTION` / 2 `VERIFIED` / 19 `REVIEWED`；**当前无 PRODUCTION**。
- 13 个专业领域：原 10 个 + 角色绑定、视觉特效、后期声音。
- TC-001：PASSED，但仅验证最小 Web 技术用例；不能证明完整 3D 影视生产能力。
- GAP-001~005 已关闭；新增 GAP-006~010 记录未验证方向与 LEVEL 3/4 缺口。

## 目录

| 目录 | 内容 |
|------|------|
| `00_Overview` | 索引、状态体系、元数据、Agent 规范、验证矩阵、报告、阈值、别名、版本基线 |
| `01`–`10` | 原有 10 个专业领域 |
| `11`–`13` | 角色动画与绑定、视觉特效与模拟、后期制作与声音设计 |
| `artifacts/TC-001` | 渲染脚本、150 帧 PNG、preview.mp4、量化证据与校验报告 |

## 自动化校验

```bash
node 00_Overview/metadata_validator.mjs   # 字段/状态/冲突校验
node 00_Overview/link_checker.mjs         # 内部链接校验
cd artifacts/TC-001 && node src/validate_qc.mjs  # 21 项量化验收
```

依赖安装（仅在本地重新渲染时需要）：

```bash
cd artifacts/TC-001
npm install
node src/render.mjs        # 渲染帧序列（需本地 HTTP 服务）
```
