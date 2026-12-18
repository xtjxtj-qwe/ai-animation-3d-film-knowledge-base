# 项目空间清理报告 · Stage33 收尾（FIX-07）

> 真实性：数据均来自本机实际文件系统扫描与真实测试执行，未估算、未编造。
> 工作区：`G:/mywork/AI/Project/AI代码动画与3D影视制作知识库`
> 统计口径：`du -sb`（apparent bytes，逻辑大小）为主；另记 `du -s`（磁盘块 KB）。日期：2026-12-19（本地）。
> 分支：`learning/terrain-foundation-08-fix07`，基线 `3f52dc8c3fb916b7ce7cc8d7dd4317f1fef972ef`。
> 本任务不代表 Stage33 验收通过或归档，不启动 Stage34。

## D1. 清理前

### 1.1 工作区总占用

| 指标 | 数值 |
|---|---|
| 总占用（含 `.git`） | 9,790,832,844 B ≈ 9.79 GB |
| 总占用（排除 `.git`） | 9,085,402,940 B ≈ 9.09 GB |
| 文件总数 | 72,038（排除 `.git`：71,646） |
| 结论 | **接近 10GB 的说法属实** |

### 1.2 一级目录占用（apparent bytes）

| 目录 | 字节 | ≈ | Git 状态 | 判定 |
|---|---|---|---|---|
| `experiments/` | 5,028,437,819 | 5.03 GB | 3296 跟踪文件 + 大量忽略缓存 | 含正式实验成果与临时缓存 |
| `tools/` | 2,046,632,062 | 2.05 GB | **0 跟踪文件，整目录被 `.gitignore` 忽略** | B 类（外部工具运行时，保留） |
| `production/` | 1,905,074,670 | 1.91 GB | 103 跟踪文件 | C 类（正式成片，保护） |
| `.git/` | 705,429,904 | 705 MB | Git 历史 | C 类（禁止清理） |
| `artifacts/` | 103,769,968 | 104 MB | 175 跟踪文件（含 TC-001 基准） | C 类（测试基准，保护） |
| 其余领域目录 | < 1.3 MB 合计 | — | 跟踪文档 | C 类（课程文档，保护） |

### 1.3 二级目录占用（>50MB，apparent）

| 目录 | ≈ |
|---|---|
| `experiments/CinematicAirlock01` | 951M |
| `experiments/ArchitectureFoundation05` | 648M |
| `experiments/MechanicalMotion01` | 607M |
| `experiments/MechanicalSceneTransferValidation01` | 315M |
| `experiments/MechanicalScenePlanningLayout01` | 267M |
| `experiments/MechanicalMultiMechanismPhysics01` | 265M |
| `experiments/MechanicalSceneAutoAssembly01` | 260M |
| `experiments/ArchitectureFoundation06` | 203M |
| `experiments/MechanicalHingePiston01` | 188M |
| `experiments/BridgeFoundation01` | 183M |
| `experiments/MechanicalFourBar01` | 158M |
| `tools/DoubaoWorkFoundation02` | 1.5G |
| `tools/ScultaFoundation02` | 492M |
| `production/TheLastSignal` | 1.8G |
| `artifacts/TC-001` | 109M |

### 1.4 最大文件（Top 10，完整 50 项见扫描输出）

| 字节 | 路径 | 类型/用途判断 |
|---|---|---|
| 257,099,716 | `experiments/ArchitectureFoundation05/node_modules/.cache/webpack/.../0.pack` | webpack 构建缓存，**A 类可再生成** |
| 130,222,270 | `tools/DoubaoWorkFoundation02/.local/.../base-...tar.zst` | 外部工具运行时包，B 类 |
| 86,993,808 | `tools/DoubaoWorkFoundation02/.local/.../node.exe` | 外部工具 Node 运行时，B 类 |
| 73,055,120 | `tools/DoubaoWorkFoundation02/.local/.../doubao.exe` | 外部工具主程序，B 类 |
| 66,259,204 | `tools/DoubaoWorkFoundation02/.local/.../npm-cache/...` | 外部工具 npm 缓存，B 类 |
| 56,725,904 ×2 | `.../lark-cli.exe`（`override_dlcs/` 与 `.prepared_packages/`） | 外部工具 DLC 重复副本 |
| 48,602,112 | `experiments/ArchitectureFoundation05/node_modules/@rspack/.../rspack...node` | 依赖二进制，B 类 |
| 37,154,168 | `tools/.../dreamina-canvas.exe` | 外部工具 DLC，B 类 |
| 36,778,224 ×5 | 各实验 `logs/.chrome-cdp-profile*/.../model.tflite` | Chrome 浏览器模型缓存，**A 类临时** |
| 28,350,878 | `production/TheLastSignal/03_Post/THE_LAST_SIGNAL.mp4` | 正式成片，C 类保护 |

超过 100MB 的文件共 **2 个**（webpack `0.pack` 与工具 `base-*.tar.zst`）。

### 1.5 可再生成缓存总量

| 类别 | 目录数 | 占用 ≈ |
|---|---|---|
| `.chrome-cdp-profile*`（浏览器临时 profile） | 10 | 821 MB |
| `node_modules/.cache`（webpack 构建缓存） | 1（另 1 个在 tools 内属 B 类） | 246 MB |
| `node_modules/` 依赖目录（全局） | 11 | ~1.4 GB（B 类，重建需联网，保留） |

### 1.6 重复文件（>5MB 且 md5 相同）

| 大小 | 副本数 | 位置 | 判定 |
|---|---|---|---|
| 56,725,904 | 2 | `tools/DoubaoWorkFoundation02` lark-cli.exe | B 类，工具 DLC 双份，保留 |
| 36,778,224 | 5 | 5 个实验 chrome profile 内 `model.tflite` | A 类，随 profile 删除后归零 |
| 35,292,656 / 34,743,160 / 34,443,448 / 29,701,840 / 29,098,168 | 各 2 | `tools/.../jimeng-novel` 各平台版（`.cache/tmp` 与 `.state/` 双份） | B 类，保留 |
| 10,091,572 | 2 | `artifacts/TC-001` 与 `tools/ScultaFoundation01` 的 `rhino3dm.wasm` | C/B 边界，保留 |
| 7,493,059 | 2 | `ArchitectureFoundation06/assets/basement_library.blend` 与 `.blend1` | 名称相同但 md5 不同（非重复），C 类保留 |

### 1.7 Git 目录

`.git/` 705 MB，含完整提交历史；`git fsck --connectivity-only` 退出码 0（仅 dangling blob 提示，属正常 GC 前状态）。

## D2. 清理过程

### 2.1 A 类判定依据

仅删除同时满足以下三条的文件/目录：
1. **0 个 Git 跟踪文件**（`git ls-files <path>` 为空）；
2. 被 `.gitignore` 显式排除（如 `experiments/*/logs/.chrome-cdp-profile*/`、`node_modules/`）；
3. 可完全再生成（浏览器运行时 profile / webpack 编译缓存），删除不影响任何源码、文档、测试、正式成片或证据日志。

`experiments/*/logs/*.log`（171 个跟踪证据日志）**未动**；由 `.gitignore` 的 `!...logs/*.log` 规则保护。

### 2.2 实际删除清单（11 项）

完整机器可读清单：`00_Overview/_cleanup_candidates_before.tsv`（候选 12 行，含表头式标题行）、`00_Overview/_cleanup_deleted.tsv`（实际删除 11 行）。

| # | 字节 | 路径 | 类别 |
|---|---|---|---|
| 1 | 20,821,271 | `experiments/ArchitectureFoundation01/logs/.chrome-cdp-profile` | A |
| 2 | 49,681,832 | `experiments/ArchitectureFoundation02/logs/.chrome-cdp-profile` | A |
| 3 | 86,201,928 | `experiments/ArchitectureFoundation03/logs/.chrome-cdp-profile` | A |
| 4 | 33,838,314 | `experiments/ArchitectureFoundation04/logs/.chrome-cdp-profile` | A |
| 5 | 83,400,033 | `experiments/ArchitectureFoundation05/logs/.chrome-cdp-profile` | A |
| 6 | 180,054,263 | `experiments/ArchitectureFoundation06/logs/.chrome-cdp-profile-18` | A |
| 7 | 22,162,091 | `experiments/ArchitectureFoundation07/logs/.chrome-cdp-profile-19` | A |
| 8 | 101,018,120 | `experiments/BridgeFoundation01/logs/.chrome-cdp-profile-23` | A |
| 9 | 243,750,737 | `experiments/MechanicalMultiMechanismPhysics01/logs/.chrome-cdp-profile` | A |
| 10 | 25,326,112 | `experiments/TerrainFoundation04/logs/.chrome-cdp-profile-29` | A |
| 11 | 257,558,921 | `experiments/ArchitectureFoundation05/node_modules/.cache` | A |
| **合计** | **1,103,813,622** | 11 项 | — |

释放空间：**1,103,813,622 B ≈ 1.10 GB**。删除均记录路径与大小；无通配符批量删除，无 `git clean -fdx`、无 `git reset --hard`。

## D3. 保留项目

### 3.1 B 类（检查后保留）

| 对象 | ≈ | 未删除原因 |
|---|---|---|
| `tools/` 全体（Doubao 1.5G + Sculta 492M） | 2.05 GB | 外部 AI 工具运行时/profiles/DLC；0 跟踪文件，但删除会破坏工具环境，且非本项目可判定无用，属"用途不确定不得删除" |
| 各 `node_modules/` 依赖目录 | ~1.4 GB | 删除后回归/示例需联网重装，当前测试依赖部分仍在；重建成本高且非缓存垃圾 |
| `tools/.../.cache`（npm-cache 241M） | 241 MB | 位于外部工具环境内，非本项目明确归属，保留 |
| `tools/.../jimeng-novel` 多平台双份 DLC | ~300 MB | 外部工具 DLC，非本项目产物，保留 |
| 旧版预览视频 / 大型模型缓存（嵌入上述目录） | — | 未确认是否被历史课程引用，保留 |

### 3.2 C 类（禁止清理，范围）

- 正式源码：`experiments/*/src/`、`scripts/`、`tests/`、`configs/`、`package.json`。
- 学习课程文档：`01_～13_` 领域目录、`00_Overview/`、`references/`、`README.md`、主规范 md。
- 理论/研究资料：`STAGE33_*.md` 全部文档。
- 测试代码与基准：`tests/`、`artifacts/TC-001/`（175 跟踪文件）。
- 正式交付视频/图像：`production/TheLastSignal/`、`experiments/*/assets/` 与成片。
- 关键模型/场景：`.blend`、`.blend1`、场景 JSON。
- Git 历史：`.git/` 全体、全部分支与提交。
- 历史审核证据：`experiments/*/logs/*.log`（171 跟踪）、`evidence/`、`outputs/test_log.json`。
- 已归档 Stage 正式成果：Stage26～32 归档目录（本轮未触碰）。

### 3.3 未确认用途文件（保留）

- 工作区根 3 个用户 `.miora` 文件（`修复双扇门铰链与内外开启方向.miora`、`开始第九阶段任务.miora`、`第八阶段任务书.miora`）与 `tools/` 未跟踪目录：历史轮次已标注"无关未跟踪文件"，本轮不判断、不删除、不提交。
- `architectureFoundation06/assets/basement_library.blend1`：与 `.blend` 大小相同但 md5 不同（内容不同版本），属 Blender 备份，保留。

## D4. 清理后

### 4.1 空间对照

| 指标 | 清理前 | 清理后 | 变化 |
|---|---|---|---|
| 总占用（apparent，含 `.git`） | 9,790,832,844 B | 8,687,019,222 B | **-1,103,813,622 B（-11.27%）** |
| `experiments/` | 5,028,437,819 B | 3,924,624,197 B | -1,103,813,622 B |
| `tools/` | 2,046,632,062 B | 2,046,632,062 B | 0 |
| `production/` | 1,905,074,670 B | 1,905,074,670 B | 0 |
| `.git/` | 705,429,904 B | 705,429,904 B | 0 |
| `artifacts/` | 103,769,968 B | 103,769,968 B | 0 |
| 文件总数 | 72,038 | 65,529 | -6,509 |
| 剩余 chrome profile / webpack cache | 10 / 1 | 0 / 0 | 全部清除 |
| 磁盘块口径（清理后 `du -s`） | — | 8,616,781 KB ≈ 8.22 GiB | 供交叉核对 |

释放量与删除清单字节数精确一致（1,103,813,622 B），无其他文件被意外删除。

### 4.2 Git 完整性

| 检查 | 结果 |
|---|---|
| `git status --short --branch` | 仅 `M experiments/TerrainFoundation08/README.md`（本任务修改）+ 既有 4 个未跟踪项 |
| `git fsck --connectivity-only` | 退出码 0（仅 dangling blob，正常） |
| 误删跟踪文件 | `git diff --diff-filter=D HEAD` = 0 项 |
| `main` SHA | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未变） |
| fix04 / fix05 / fix06 SHA | `7fd2609…` / `ad88979…` / `3f52dc8…`（均未变） |

### 4.3 项目结构

Stage33 强制入口 `00_Overview/INDEX.md`、`00_Overview/AGENT_USAGE.md` 存在且可读；`README.md` 目录树已与实际逐项核对（含 fix05/fix06 测试文件、`STAGE33_FIX06_REVIEW_HANDOFF.md`、ledger 子目录）；README 引用的 19 个路径/脚本全部存在（`OK` 19/19）；`src/`、`tests/`、`configs/`、`scripts/`、`outputs/` 完整；课程资料与正式交付文件未动。

### 4.4 测试回归（清理后真实执行）

执行时间（日志 `meta.env.date`）：`2026-12-18T18:07:10.622Z`。

| 指标 | FIX-06 记录 | FIX-07 本次实测 | 对比 |
|---|---|---|---|
| Total | 42 | 42 | 一致 |
| PASS | 41 | 41 | 一致 |
| FAIL | 0 | 0 | 一致 |
| NOT_RUN | 1 | 1 | 一致 |
| NOT_RUN 项 | V12 | V12 | 保持 NOT_RUN，未伪装 PASS |

V1–V12、FIX-02/03/04/05/06 全部专项 PASS（含 FIX04-SCAN 36 项、FIX05-BOUNDARY 15 项、FIX06-SMB-CONTRACT 16 项、FIX06-SMB-GRADIENT 18 项）。示例双跑确定性：`full` SHA `60d0b00f86a6c619…`、`m1` SHA `8b4a22acfe307c12…`，两次逐字节一致；账本残差 ice `-1.75e-10 / 2.91e-11 m³`、sediment `0 m³`。

## D5. 最终结论

1. **项目原本为什么接近 10GB？** 真实来源是 4 块：正式历史成果与实验产物 `experiments/` 5.03 GB、外部 AI 工具运行时 `tools/` 2.05 GB、正式成片 `production/` 1.91 GB、Git 历史 `.git/` 705 MB。最大值来自外部工具包与浏览器/构建缓存，而非本 Stage33（其目录仅 705 KB）。
2. **哪些文件占用最多？** 单个最大为 webpack `0.pack`（257 MB，已删）；其次为豆包 CLI 的 `base-*.tar.zst`（130 MB）、`node.exe`、`doubao.exe`、npm 缓存，以及 Rspack/Sharp 依赖二进制与 5 份重复的 `model.tflite`（36.8 MB×5，已随 profile 删除）。
3. **哪些文件被实际删除？** 11 项：10 个 `.chrome-cdp-profile*` 浏览器临时 profile + 1 个 `node_modules/.cache` webpack 编译缓存。全部 0 跟踪、`.gitignore` 已排除、可再生成；未删任何源码/文档/测试/成片/证据。
4. **实际释放多少？** 1,103,813,622 B ≈ 1.10 GB，占总占用 11.27%；`experiments/` 从 5.03 GB 降至 3.92 GB。
5. **是否存在仍可进一步清理的内容？** 有但本轮不动：`tools/` 2.05 GB 外部工具运行时 + 各 `node_modules/` ~1.4 GB 依赖 + npm 缓存 241 MB。这些属 B 类，删除会破坏工具/回归环境或需联网重建，用途非本项目可判定，按"无法确认用途不得删除"保留。若后续确认某 Stage 已归档且无需重跑，可经独立审批后单独处理。
6. **是否影响项目运行和课程学习？** 无影响。清理后 Git 完整性检查通过、误删跟踪文件 0、Stage33 入口/源码/测试/配置/README 引用全部存在、42 项回归 41 PASS / 1 NOT_RUN 与 FIX-06 一致、两示例确定性哈希一致、账本闭合。未触碰课程文档与正式成片。

## 附：证据文件

- `00_Overview/_cleanup_candidates_before.tsv`：清理前候选（路径/字节/跟踪数）。
- `00_Overview/_cleanup_deleted.tsv`：实际删除清单（字节/路径）。
- `outputs/test_log.json`、`outputs/test_summary.md`：清理后真实回归日志。

## 关于 `00_Overview/INDEX.md` 的改动判断（可核验）

本轮**未修改项目根 `00_Overview/INDEX.md`**，理由：该文件现存 §49–§52 的历史归档陈述明确写"Stage 33 及后续对应阶段仍未启动"，属于历史验收记录；在本轮（Stage33 收尾、未归档）向该索引追加 Stage33 条目会制造"已纳入正式归档索引"的印象，与保护范围第 6/7/8 条（不启动 Stage34、不正式归档 Stage33、不改变已确定结论）冲突。新报告的可发现性已由 Stage33 事实入口 `README.md`（§1 交付表 + §5 目录树 + §6 完成条件）多处引用保证，故判定为"非必要修改"。Git SHA 以本分支最终提交 `git log -1` 为准，报告内不预写未产生的 SHA。
