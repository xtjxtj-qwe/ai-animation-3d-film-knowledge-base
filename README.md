# AI 代码动画与 3D 影视制作知识库

面向 GPT / WorkBuddy / Codex 等 Agent 的专业动画制作知识库。目标是把动画原理、镜头设计、视觉设计、灯光渲染、导演叙事、技术美术、动态图形与质量审查转化为可执行规范，并以成片质量作为最终评价标准。

核心原则：**技术服务于视觉，视觉服务于叙事，最终以成片质量作为评价标准。**

## 入口

- [知识库总索引](00_Overview/INDEX.md) — Agent 首读，含 11 条 PRODUCTION 条目、阅读路径、命名规范
- [主规范 V1.0](AI%20代码动画与%203D%20影视制作知识库.md) — 用户定义的建设框架（未修改）
- [中文别名索引](00_Overview/ALIASES.md) — 自然语言 → 条目 ID
- [量化验收阈值](00_Overview/QC_THRESHOLDS.json) — 18 项机器可检查的硬指标
- [工具版本基线](00_Overview/TECH_BASELINE.md) — 锁定范围、验证锚点与升级触发条件
- [缺口与更新日志](00_Overview/GAPS.md) · [CHANGELOG](00_Overview/CHANGELOG.md)

## 当前状态

- 11 条 `PRODUCTION` 条目，10 个专业领域各至少 1 条。
- GAP-001 ~ GAP-005 全部 CLOSED。
- 首个成片验证用例 TC-001：PASSED，150 帧 @24fps，10/10 断言通过，18/18 自动阈值检查通过。
- 成片与证据：`artifacts/TC-001/`

## 目录

| 目录 | 内容 |
|------|------|
| `00_Overview` | 索引、日志、缺口、模板、审阅报告、验证用例、阈值、别名、版本基线 |
| `01`–`10` | 10 个专业领域的知识条目 |
| `artifacts/TC-001` | 渲染脚本、150 帧 PNG、preview.mp4、量化证据与校验报告 |

依赖安装（仅在本地渲染时需要）：

```bash
cd artifacts/TC-001
npm install
node src/render.mjs        # 渲染帧序列（需本地 HTTP 服务）
node src/validate_qc.mjs   # 运行 18 项量化验收
```
