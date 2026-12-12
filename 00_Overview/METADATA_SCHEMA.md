# 统一 Metadata Schema（V1.1）

> 所有知识条目（含案例与失败案例）必须使用本 schema。字段宁缺勿编：不确定时写 `null` 或空数组，不得杜撰。

## 1. 必填字段

| 字段 | 类型 | 说明 | 示例 |
|------|------|------|------|
| id | string | 领域前缀 + 三位序号，全库唯一 | `CA-001` |
| title | string | 中文名，简明 | `角色绑定层级与控制器设计` |
| category | string | 目录名，如 `11_Character_Animation_Rigging` | — |
| status | enum | 见 `STATUS_SYSTEM.md` | `REVIEWED` |
| evidence_level | enum | E0/E1/E2/E3/E4 | `E1` |
| project_validated | boolean | 是否有实际制作验证；仅 E3/E4 可为 true | `false` |
| verification_scope | string 或 string[] | 明确验证了什么、未验证什么 | `来源核验，未做项目验证` |
| applicable_tools | string[] | 适用工具与版本范围 | `["Blender 4.x", "Three.js r160+"]` |
| applicable_scenarios | string[] | 适用场景；不得写成通用定律 | `["程序化物体动画"]` |
| principles | string[] | 核心专业原则，允许例外 | `["先定重量再定帧数"]` |
| exceptions | string[] | 何时可偏离原则及理由 | `["风格化定格动画可刻意匀速"]` |
| implementation_methods | string[] | 可执行制作步骤摘要 | `["输出 beat 表"]` |
| acceptance_criteria | string[] | 验收标准，需可检查 | `["逐帧位移单调"]` |
| common_failures | string[] | 常见失败模式 | `["全程线性插值"]` |
| source | string[] | 来源链接或内部条目；必须可追溯 | `["https://docs.blender.org/..."]` |
| last_reviewed | date | 最后审查日期 `YYYY-MM-DD` | `2026-12-12` |

## 2. 可选字段

| 字段 | 用途 |
|------|------|
| verification | 验证方式与证据路径的文字说明 |
| tech_version | 关联的工具版本基线，见 `TECH_BASELINE.md` |
| related | 关联条目 ID 数组 |
| supersedes | 被本条目替代的旧 ID |
| severity | 失败案例严重级（P0/P1/P2） |
| rule_class | QC 条目专用：HARD_CONSTRAINT / PROFESSIONAL_PRINCIPLE / PROJECT_PARAMETER |

## 3. 字段约束

1. `status` 只能取 `DRAFT | REVIEWED | VERIFIED | LIMITED_PRODUCTION | PRODUCTION | DEPRECATED`。
2. `evidence_level` 只能取 `E0 | E1 | E2 | E3 | E4`。
3. `project_validated: true` 必须同时满足：状态为 `LIMITED_PRODUCTION` 或 `PRODUCTION`，`evidence_level` 为 E3/E4，`verification_scope` 非空。
4. 正文中出现「未成片验证/未实际验证」时，状态不得为 `LIMITED_PRODUCTION` 或 `PRODUCTION`。
5. `DEPRECATED` 必须有 `supersedes`。
6. 来源不得为「个人经验」且无验证证据；个人经验只能写入 `exceptions` 或 Failure Cases，并标注未验证。

## 4. 迁移示例（AP-001）

迁移前（V1.0）：

```yaml
id: AP-001
status: PRODUCTION
project_validated: true
verification: 官方来源交叉核验；参数示例逻辑自检；视觉标准可量化检查。尚未实际成片验证。
```

迁移后（V1.1）：

```yaml
id: AP-001
category: 01_Animation_Principles
status: LIMITED_PRODUCTION
evidence_level: E3
project_validated: true
verification_scope:
  - "已验证：TC-001 单球体下落段 0-24f 的位移单调性、过冲 6%、附属延迟 2 帧。"
  - "未验证：角色表演、复杂运动链、长片连续性与电影级重量感。"
```

原因：TC-001 提供的是有限场景证据，不能支撑完整 `PRODUCTION`。旧文「尚未实际成片验证」与 `project_validated: true` 矛盾，必须修正为有限验证边界。

## 5. 校验

运行：

```bash
node 00_Overview/metadata_validator.mjs
```

脚本检查：字段缺失、无效枚举、`project_validated` 与状态/证据等级冲突、正文与状态冲突、`DEPRECATED` 缺替代 ID、ID 重复、内部引用是否存在。
