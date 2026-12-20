# 依赖锁定安装方案（DEPENDENCY_LOCK_PLAN）

- 原任务：`TASK-STAGE36-REMOTION-LICENSE-VERIFICATION-AND-DEPENDENCY-PLAN-01`（WP-02）
- 修正任务：`TASK-STAGE36-LICENSE-DEPENDENCY-PLAN-FIX-01`（WP-02 许可版本适用同步）
- 日期：2026-12-20（Asia/Shanghai）
- 锁定基线：`audit/stage36-final-readiness-fix-01` @ `6202bdde5fa4a4036501f319d770f21e861f931f`
- 依据：`experiments/Stage36PipelineValidation/src/remotion/package.json`（精确版本锁定）、`package-lock.json`（lockfileVersion 3，316 包）、`experiments/Stage36FinalReadiness/DEPENDENCY_INSTALL_AUDIT.md`、npm registry 元数据。
- 性质：**安装方案，未执行安装**。本任务未运行 `npm install` / `npm ci` / `npm update` / `pip install`，未修改 `package.json` 或锁文件，未使用 `latest`。
- 许可版本口径：本表许可证列中的 Remotion 条款仅指 **4.0.550 原始 LICENSE.md**；5.0 新规与当前定价产品见 `REMOTION_LICENSE_REVIEW.md` §0 / §3 / §4，**不得混用**。

---

## 1. 版本锁定总表

| # | 组件/包 | 锁定版本 | 许可证 | 用途 | 来源 |
|---:|---|---|---|---|---|
| 1 | Node.js | 22.23.2 | MIT（运行时） | JS 运行时 | `package.json.engines.node` |
| 2 | npm | 10.9.8 | MIT | 包管理 | `package.json.engines.npm` |
| 3 | Blender | 4.5.10 LTS | GPL-2.0-or-later | 建模/Cycles 渲染 | 课程设计锁定基线 |
| 4 | Three.js (`three`) | 0.160.0 | MIT | 场景/GLB 查看 | lock 直接依赖 |
| 5 | Remotion (`remotion`) | 4.0.550 | 专有 Remotion License（`SEE LICENSE IN LICENSE.md`，4.0.550 原始条款） | 核心运行时 | lock 直接依赖 |
| 6 | `@remotion/cli` | 4.0.550 | 专有 Remotion License（4.0.550） | compositions / render 命令 | lock 直接依赖 |
| 7 | `@remotion/renderer` | 4.0.550 | 专有 Remotion License（4.0.550） | Node 渲染 / compositor | lock 直接依赖 |
| 8 | `@remotion/three` | 4.0.550 | MIT（元数据，依赖核心运行时；按 Remotion License 保守处理） | ThreeCanvas / R3F 集成 | lock 直接依赖 |
| 9 | React (`react`) | 18.3.1 | MIT | Composition 运行时 | lock 直接依赖 |
| 10 | ReactDOM (`react-dom`) | 18.3.1 | MIT | Remotion peer/runtime | lock 直接依赖 |
| 11 | TypeScript (`typescript`) | 5.6.3 | Apache-2.0 | 类型检查（dev） | lock devDependencies |
| 12 | FFmpeg | 9.1 | LGPL/GPL（构建相关） | 音视频编码 | 系统工具；Remotion 内部另带 compositor |
| 13 | `@react-three/fiber` | 8.18.0 | MIT | R3F 渲染桥 | lock 直接依赖 |
| 14 | `@types/react` | 18.3.12 | MIT | typings（dev） | lock devDependencies |
| 15 | `@types/react-dom` | 18.3.1 | MIT | typings（dev） | lock devDependencies |
| 16 | `@types/three` | 0.160.0 | MIT | typings（dev） | lock devDependencies |

**无版本升级、无 `latest`、无 `^` / `~` 浮动范围。** 所有 npm 包版本与 `package.json` / `package-lock.json` 逐字一致。

---

## 2. 依赖关系

- `remotion` 为核心；`@remotion/cli`、`@remotion/renderer`、`@remotion/three` 均依赖 `remotion@4.0.550`。
- `@remotion/renderer` 带 7 个平台 compositor 可选依赖（win32-x64-msvc 等），安装时按平台解析。
- `@remotion/three` 依赖 `remotion@4.0.550`，peer 依赖 `@react-three/fiber>=8`、`react>=16.8`、`react-dom>=16.8`、`three>=0.137`。
- `react` / `react-dom` 是 `remotion` 与 `@remotion/cli` 的 peer 依赖。
- TypeScript 与 `@types/*` 仅用于 `tsc --noEmit`，不进入运行时。
- Blender 不通过 npm 安装；GLB 经文件系统传递给 Three.js。FFmpeg 为系统工具，Remotion 渲染链路独立使用其 compositor。

---

## 3. 安装命令（获批后执行，本轮未执行）

### 3.1 安装位置
目标目录：`experiments/Stage36PipelineValidation/src/remotion/`（沿用既有锁定项目）。
所有缓存与临时文件必须重定向到 G 盘项目根内：`<worktree>/.tasktmp/npm-cache`、`<worktree>/.tasktmp/temp`。

### 3.2 命令序列

```bash
WT="G:/mywork/AI/Project/AI代码动画与3D影视制作知识库/.worktrees/<获批任务worktree>"
cd "$WT/experiments/Stage36PipelineValidation/src/remotion"

# G 盘内缓存/临时目录（不得使用 C 盘默认 cache）
mkdir -p "$WT/.tasktmp/npm-cache" "$WT/.tasktmp/temp"
export npm_config_cache="$WT/.tasktmp/npm-cache"
export TMP="$WT/.tasktmp/temp"
export TEMP="$WT/.tasktmp/temp"

# 严格按锁文件安装，不升级、不改锁文件
npm ci --ignore-scripts=false
```

说明：
- `npm ci` 使用现有 lockfile，不修改 `package.json` 与 `package-lock.json`。
- 若用户批准镜像源，需显式 `--registry=https://registry.npmmirror.com`；若批准官方源，需先另立重锁任务（会改锁文件，本任务不做）。
- `engines` 的 Node 22.23.2 / npm 10.9.8 与实测 22.23.4 / 10.9.9 存在 patch 漂移；`npm ci` 可能给出 `EBADENGINE` 警告，是否接受须用户确认。

### 3.3 是否需要重新下载此前清理的缓存/运行环境
- 本轮 `node_modules` 在工作树与历史项目中均为 `absent`（见 WP-03）。
- npm cache 默认位于 `C:\Users\lms89\AppData\Local\npm-cache`（G 盘外），本任务未读取也未清理。
- 正式安装时需**重新下载全部 316 个包**（约 302 MB `node_modules` + cache）；不得假定缓存可复用。

---

## 4. 预计磁盘占用

| 项 | 体积 | 说明 |
|---|---:|---|
| `node_modules`（历史实测） | **302 MB** | 主要估算基线 |
| npm cache（重定向到 G 盘） | 估算 100–200 MB | 视命中情况；必须落在项目内 `.tasktmp` |
| 临时帧/渲染中间文件 | 视镜头量 | 纳入每波次预算，不入库 |
| 项目根当前占用 | 2.5 G | 本轮实测 |
| G 盘可用 | 21 G | 本轮实测 ≥10 G 最低值 |
| 预算对照 | 3.2 G 预警 / 3.5 G 峰值硬上限 / 1.2 G 长期保留硬上限 | 302 MB 安装后仍在预警线内 |

直接依赖解包体积（registry 元数据，不含传递依赖）：`remotion` 2,232,860 B；`@remotion/cli` 623,236 B；`@remotion/renderer` 3,176,223 B；`@remotion/three` 57,428 B；`react` 318,101 B；`react-dom` 4,513,549 B；`three` 31,554,931 B；`@react-three/fiber` 423,267 B；`typescript` 22,437,312 B；`@types/three` 1,052,729 B。总安装体积以历史实测 302 MB 为准。

---

## 5. 安装后验证命令（获批后执行）

```bash
cd "$WT/experiments/Stage36PipelineValidation/src/remotion"
node node_modules/typescript/bin/tsc --noEmit
node node_modules/@remotion/cli/remotion-cli.js versions
node node_modules/@remotion/cli/remotion-cli.js compositions src/index.ts
```

验证标准：`tsc --noEmit` 无类型错误；`versions` 打印 Remotion 4.0.550；`compositions` 能列出 `PipelineValidation`。任何失败按 §6 回滚，不得写 `PASS`。

---

## 6. 失败回滚方法

1. 删除未入库的 `node_modules/`（`<worktree>/experiments/Stage36PipelineValidation/src/remotion/node_modules`）。
2. 删除 `<worktree>/.tasktmp/npm-cache` 与 `<worktree>/.tasktmp/temp`。
3. 确认 `package.json` 与 `package-lock.json` 未被修改（如被修改，用 `git checkout -- <file>` 恢复；本任务未修改）。
4. 不得删除任何正式成果、历史课程、审核证据或归档分支。
5. 回滚后重新核对 `git status`，确认无越界写入。

---

## 7. 风险与待批准项

| # | 项 | 状态 |
|---:|---|---|
| R-1 | 镜像源（锁文件 316/316 `resolved` 指向 `registry.npmmirror.com`）vs 当前官方 registry | `USER_CONFIRMATION_REQUIRED` |
| R-2 | npm cache 默认在 C 盘；安装前必须重定向到 G 盘 | `USER_CONFIRMATION_REQUIRED` |
| R-3 | Node/npm/Python patch 漂移 | `USER_CONFIRMATION_REQUIRED` |
| R-4 | Remotion 许可主体资格未确认 | `USER_CONFIRMATION_REQUIRED` |
| R-5 | 缓存已清理，需重新下载全部包 | 已知事实，纳入预算 |
| R-6 | 4.0.550 原始条款与当前 FAQ/定价产品（Creators/Automators/4-person 门槛）的版本适用问题 | `USER_CONFIRMATION_REQUIRED`（见 `REMOTION_LICENSE_REVIEW.md` §8 U-10） |

---

## 8. 限制

- 本方案不安装依赖、不联网下载 tarball（仅读取 registry 元数据）。
- 本方案不修改 `package.json` / `package-lock.json`。
- 本方案不构成法律意见；Remotion 许可资格见 `REMOTION_LICENSE_REVIEW.md`。
- 实际安装需用户明确批准，见 `INSTALLATION_APPROVAL_CHECKLIST.md`。
