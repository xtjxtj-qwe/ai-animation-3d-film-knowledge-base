# 安装审批清单（INSTALLATION_APPROVAL_CHECKLIST）

- 原任务：`TASK-STAGE36-REMOTION-LICENSE-VERIFICATION-AND-DEPENDENCY-PLAN-01`（WP-04）
- 修正任务：`TASK-STAGE36-LICENSE-DEPENDENCY-PLAN-FIX-01`（WP-04 许可版本适用同步）
- 日期：2026-12-20（Asia/Shanghai）
- 性质：**审批材料，未签署、未批准**。本轮未安装任何依赖。
- 安装授权状态：`USER_CONFIRMATION_REQUIRED`（不得因本清单完成而变为已批准）
- 许可版本口径：Remotion 条款仅指 **4.0.550 原始 LICENSE.md**；5.0 新规与当前定价产品不作为 4.0 条款，见 `REMOTION_LICENSE_REVIEW.md` §0。

---

## 1. 安装分级

| 级别 | 内容 | 说明 |
|---|---|---|
| 必须安装 | 12 个 npm 直接依赖（8 dependencies + 4 devDependencies） | Wave 1 前 Remotion/Three.js 运行时验证所需；用现有 lockfile `npm ci` |
| 可选安装 | 无额外 npm 包 | 未发现课程设计之外的必要依赖；不默认加入任何可选包 |
| 暂不安装 | Node 22.23.2 / npm 10.9.8 / Python 3.13.16 精确版本对齐；平台 compositor 单独安装；5.x 升级 | 版本对齐需用户决策；compositor 由 `npm ci` 按平台自动解析；5.x 不在锁定范围 |

> 不得将可选依赖默认加入安装；不得升级版本；不得使用 `latest`。

---

## 2. 必须安装——逐项审批

| # | 安装什么 | 为什么需要 | 装到哪里 | 预计占用 | 商业许可 | 改锁文件 | 影响历史课程 | 回滚 |
|---:|---|---|---|---|---|---|---|---|
| 1 | `remotion@4.0.550` | 核心运行时；生成/渲染视频 | `<worktree>/experiments/Stage36PipelineValidation/src/remotion/node_modules` | 2,232,860 B（+ 传递依赖） | 专有 Remotion License；主体资格待确认 | 否 | 否（未入库，不改源码） | 删 `node_modules` |
| 2 | `@remotion/cli@4.0.550` | `compositions` / `render` 命令 | 同上 | 623,236 B | 同上 | 否 | 否 | 同上 |
| 3 | `@remotion/renderer@4.0.550` | Node 渲染 / compositor | 同上 | 3,176,223 B | 同上 | 否 | 否 | 同上 |
| 4 | `@remotion/three@4.0.550` | ThreeCanvas / R3F 集成 | 同上 | 57,428 B | 元数据 MIT；依赖核心运行时，按 Remotion License 保守处理 | 否 | 否 | 同上 |
| 5 | `react@18.3.1` | Composition 运行时 / peer | 同上 | 318,101 B | MIT | 否 | 否 | 同上 |
| 6 | `react-dom@18.3.1` | Remotion peer/runtime | 同上 | 4,513,549 B | MIT | 否 | 否 | 同上 |
| 7 | `three@0.160.0` | Three.js 场景 / GLB 查看 | 同上 | 31,554,931 B | MIT | 否 | 否 | 同上 |
| 8 | `@react-three/fiber@8.18.0` | R3F 渲染桥 | 同上 | 423,267 B | MIT | 否 | 否 | 同上 |
| 9 | `typescript@5.6.3` | 类型检查 | 同上（dev） | 22,437,312 B | Apache-2.0 | 否 | 否 | 同上 |
| 10 | `@types/react@18.3.12` | typings | 同上（dev） | 小型 | MIT | 否 | 否 | 同上 |
| 11 | `@types/react-dom@18.3.1` | typings | 同上（dev） | 小型 | MIT | 否 | 否 | 同上 |
| 12 | `@types/three@0.160.0` | typings | 同上（dev） | 1,052,729 B | MIT | 否 | 否 | 同上 |

合计：`node_modules` 历史实测 **302 MB**（含全部传递依赖）；npm cache 重定向到 G 盘 `.tasktmp/npm-cache`，估算 100–200 MB。

---

## 3. 暂不安装——逐项说明

| # | 项 | 原因 | 决策要求 |
|---:|---|---|---|
| D-1 | Node 22.23.2 精确版本 | 实测 22.23.4，patch 漂移；替换运行时影响面大 | `USER_CONFIRMATION_REQUIRED`：接受漂移或另立任务对齐 |
| D-2 | npm 10.9.8 精确版本 | 实测 10.9.9，patch 漂移 | `USER_CONFIRMATION_REQUIRED` |
| D-3 | Python 3.13.16 精确版本 | 实测 3.13.14，patch 漂移 | `USER_CONFIRMATION_REQUIRED` |
| D-4 | 平台 compositor 单独安装 | 由 `@remotion/renderer` 可选依赖按平台自动解析，无需单独操作 | 信息项 |
| D-5 | Remotion 5.x | 锁定 4.0.550；5.0 条款变化 | 禁止升级 |
| D-6 | 任何课程设计外的新依赖 | 未发现必要；不默认加入 | 禁止 |

---

## 4. 安装前置条件（全部未满足，不得安装）

| # | 条件 | 状态 |
|---:|---|---|
| P-1 | 用户明确批准安装（`npm ci`） | `USER_CONFIRMATION_REQUIRED` |
| P-2 | 选择下载源：镜像 `registry.npmmirror.com` / 官方 registry（后者需另立重锁任务） | `USER_CONFIRMATION_REQUIRED` |
| P-3 | 确认接受 Node/npm/Python patch 漂移 | `USER_CONFIRMATION_REQUIRED` |
| P-4 | 确认 npm cache 与 TMP/TEMP 全部重定向到 G 盘项目内 `.tasktmp` | `USER_CONFIRMATION_REQUIRED` |
| P-5 | 确认 Remotion 主体资格与适用许可（C3）；含 4.0.550 与当前 FAQ/定价产品的版本适用问题 | `USER_CONFIRMATION_REQUIRED` |
| P-6 | 确认 G 盘可用空间 ≥10 G（实测 21 G） | `MET` |
| P-7 | 确认本项目工作方式（Agent 编写代码 + 本地 CLI 程序化渲染）是否构成官方定义的 automation，是否需额外许可 | `USER_CONFIRMATION_REQUIRED` |

---

## 5. 安装影响声明

- **是否修改锁文件**：否。`npm ci` 严格按现有 `package-lock.json`（lockfileVersion 3）安装；本任务与获批安装均不改 `package.json` / `package-lock.json`。
- **是否影响历史课程**：否。`node_modules` 未入库；历史课程、原始资产、审核证据、归档分支均不触碰。
- **是否涉及商业许可**：是。Remotion 核心包为专有 Remotion License（4.0.550 原始条款），`@remotion/three` 元数据 MIT 但依赖核心；主体资格与是否需购 Company/Creators/Automators/Enterprise 许可由用户确认。Creators/Automators 为**当前定价产品**，非 4.0.550 原始许可证条款；版本适用问题见 `REMOTION_LICENSE_REVIEW.md` §8 U-10。
- **是否重新下载缓存**：是。`node_modules` 在工作树与历史项目均 absent，默认 npm cache 在 C 盘且本轮未使用；获批后需重新下载全部 316 包。

---

## 6. 回滚

1. 删除 `<worktree>/experiments/Stage36PipelineValidation/src/remotion/node_modules`。
2. 删除 `<worktree>/.tasktmp/npm-cache` 与 `<worktree>/.tasktmp/temp`。
3. 用 `git status` 与 `git diff` 确认 `package.json` / `package-lock.json` 无变更；若有，用 `git checkout -- <file>` 恢复。
4. 不删除任何正式成果、历史课程、审核证据或归档分支。

---

## 7. 审批签署（未填写）

```text
本人批准/拒绝安装（circle one）：批准 / 拒绝
批准范围：仅上述 12 个必须安装依赖，使用现有 lockfile
下载源：镜像 registry.npmmirror.com / 官方 registry（需另立重锁任务）
是否接受 patch 漂移（Node 22.23.4 / npm 10.9.9 / Python 3.13.14）：接受 / 不接受
是否确认 G 盘缓存与临时目录约束：确认
Remotion 主体资格与许可：已确认 / 待确认（待确认则不得生产使用）
签署人：
日期：
```

**未签署即未批准。** 本清单不构成授权，不启动 Stage36 Wave 1。
