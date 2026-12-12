---
id: "RC-XXX"
title: "作品名 / 技术示例名 · 研究主题"
category: "09_Reference_Cases"
status: "DRAFT"
evidence_level: "E0"
project_validated: false
verification_scope:
  - "已验证：写明实际打开了哪个页面/看了哪一段视频。"
  - "未验证：写明尚未研究的部分。"
applicable_tools: ["工具与版本"]
applicable_scenarios: ["适用场景"]
principles: ["可转成规则的专业判断"]
exceptions: ["允许偏离的条件"]
implementation_methods: ["可执行的复现步骤"]
acceptance_criteria: ["可检查的验收点"]
common_failures: ["常见误用"]
source:
  - "指向具体作品页或具体官方示例 URL；不要只放集合首页"
last_reviewed: "YYYY-MM-DD"
verification: "来源核验 / 拉片 / 复现测试的实际范围"
research_progress: "DISCOVERED"
study_type: "作品研究 | 技术示例研究"
tech_version: "工具版本或待核验"
related: ["RC-001"]
supersedes: null
---

# RC-XXX · 标题

- **案例类型**：作品研究 / 技术示例研究（二选一，明确写）
- **研究进度**：`DISCOVERED`（见下方进度定义）
- **状态**：`DRAFT / E0`（分析文字不得直接升级状态）

## 来源信息

- 作品/示例名称：
- 作者/团队：
- 具体链接（不要只放集合首页）：
- 访问日期：

## 已实际观察

> 只写确实看过/读过的证据。无证据不写时间码、镜头参数或性能数字。

| 观察项 | 证据 | 关联条目 |
|--------|------|----------|
| 示例：镜头目的 | 具体画面/源码位置 | CINE-001 |

## 待研究线索

> 明确区分「线索」与「结论」。未拉片的一律列在这里。

- 待拉取的片段/待读的源码：
- 尚未核实的参数：

## 研究进度定义（只升不跳级）

| 值 | 含义 | 最低证据 |
|----|------|----------|
| DISCOVERED | 只发现线索，未核验来源 | 链接/名称 |
| SOURCE_VERIFIED | 官方来源或作品页已核验 | 页面文本/仓库说明 |
| CONTENT_REVIEWED | 已观看/通读内容 | 观看记录 + 要点 |
| SHOT_ANALYZED | 已逐镜头拆解 | 镜头表（含时间码/帧号、景别、机位、运动） |
| REPRODUCTION_TESTED | 已做最小复现 | 复现产物与对比记录 |

## 作品研究 vs 技术示例研究

- **作品研究**：对象是成片。必须逐镜头记录叙事意图、景别、焦距、机位、时长、运镜；参数来自实际观察。
- **技术示例研究**：对象是可运行代码/官方示例。必须记录示例 URL、API 名称、版本；不得把示例能力写成作品艺术质量结论。
- 两者不得混写；同一条目需要同时覆盖时，分节写明。

## 可转成 Agent 规则的经验

- 每条规则关联条目 ID，并说明适用边界。

## 版权与素材使用说明

仅做学习观察；不复制受保护资产、音乐、LUT 或未授权模型。

---
## 更新记录
- YYYY-MM-DD：创建，状态与进度如实记录。
