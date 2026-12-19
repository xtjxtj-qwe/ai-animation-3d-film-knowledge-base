# Stage 25 FIX-01 有效性独立复核（F-01～F-10）

- 任务：`TASK-STAGE25-INDEPENDENT-REVIEW-02`（WP-03，并交叉覆盖 WP-02）
- 被审核 SHA：`c6724800350ec4b1cc909396a5e24240e6b4f1e6`（分支 `audit/stage25-review-fix-01`）
- 审核分支：`audit/stage25-independent-review-02`
- 审核日期：2026-12-20（Asia/Shanghai）
- 审核者：主审核 Agent（Doubao MainAgent，独立第二轮复核）
- 工具版本：Node `v22.23.2`、Git `2.56.0.windows.3`、Blender `4.5.10 LTS`、Chrome `159.0.8154.108`、FFmpeg `9.1-full_build-www.gyan.dev`
- 独立复算命令（审核 worktree 下）：
  - `$env:TEST_WT='E:\stage25-review02-test-wt'; node experiments/Stage25IndependentReview02/scripts/review02_recompute.mjs` → exit `0`
  - 结果：`evidence/recompute_results.json`；stderr/stdout 日志：`evidence/logs/review02_browser_probe.out.log` 等；核心复算摘要见下。
- 审核者声明：本报告不复制 `FIX-01` 报告数字，所有数值均由本审核脚本从实际文件/模型/源码重新计算；无法复现的环境项显式标记并说明。

## 1. 逐项复核结果总表

| 项 | FIX-01 声称 | 独立复算/复现结果 | 判定 | 证据 |
|---|---|---|---|---|
| F-01 Stage 24 状态文档修复 | 总索引/README/报告改正 | 全库扫描仅否定句/历史说明/测试黑名单；Stage 24 统一 `REVIEW_STATUS_UNVERIFIED`、未归档；硬门槛通过（详见 Git/保护报告 §4） | **PASS** | `evidence/stage24_status_scan.txt`、`STAGE25_GIT_AND_PROTECTION_AUDIT.md` |
| F-02 README/入口状态更新 | 当前阶段入口已更新，旧表述移入历史/移除 | 实读 `README.md` L1/L4/L5/L58/L132：Stage25 开发完成、独立审核 `INDEPENDENT_REVIEW_FAILED`、修复阶段 `audit/stage25-review-fix-01`、尚未通过复审/未归档；Stage24 `REVIEW_STATUS_UNVERIFIED` | **PASS** | `README.md`、`evidence/stage24_status_scan.txt` |
| F-03 逐帧数量/体积 | 266 PNG、35,988,260 bytes | 独立统计：ANIM 151 张 / 21,070,863 B + CONB 85 张 / 10,448,610 B + ASM 30 张 / 4,468,787 B = **266 张 / 35,988,260 B** | **PASS** | `recompute_results.json` → `F03` |
| F-04 构件规模口径 | ENVV wide 320；9 标准场景最大 301；CMP wide 239；1594 网格+2 Empty | 独立 `Model.build` 全 9 场景 standard/wide：ENVV standard **301（标准最大）**、ENVV wide **320（最大）**；CMP standard 221 / wide **239**；9 标准场景合计 **1594**；Blender 只读核对 mesh=1594、Empty=2、对象总=1596 | **PASS** | `recompute_results.json` → `F04`/`model_sizes`；`evidence/blender_asset_probe.json` |
| F-05 实际环境依赖说明 | Node 内置模块 + 相对源码；Chrome/Blender/ffmpeg；无 node_modules | 干净 test worktree 中 `experiments/BridgeFoundation01/node_modules` 与 `experiments/ArchitectureFoundation05/node_modules` 均为 false；测试脚本仅用 Node 内置模块+相对源码；Chrome/Blender/ffmpeg 实际可用并已执行；Node v22.23.2 | **PASS** | `recompute_results.json` → `F05`；8 份测试日志 |
| F-06 测试断言补强 | 6 项源码/测试补强或明确披露 | 逐项源码审阅 + 独立负向变异/复核 7 组全部按预期触发 FAIL/拒绝；详见 `STAGE25_CODE_AND_TEST_AUDIT.md` | **PASS** | `recompute_results.json` → `F06_independent_negative`、`F06_pass=true` |
| F-07 截图复现性 | 原始审核 9/11 一致、2 张差异；3 MP4 一致；FIX-01 复跑 10/11、1 张差异 | 本轮重捕获 11 张：**8 张字节一致、3 张哈希不同**（`CMP_animation_t6.5.png`、`ENVU_standard_overview.png`、`ENVV_standard_overview.png`）；3 段 MP4 哈希 **全部一致**。三次比例不同，证明像素级非确定性；原报告 9/11 属特定运行观测，不虚假，但不得当固定承诺 | **PASS（观测差异已披露）** | `recompute_results.json` → `F07` |
| F-08 dump 字节口径 | Git blob/LF 4,880,395 B；CRLF 工作树 5,085,064 B；语义一致 | Git blob（LF）**4,880,395 B** SHA256 `46671bca…`；审核 worktree（CRLF）**5,085,064 B** SHA256 `3c0f504f…`；测试 worktree 重导出 4,880,395 B、`generated_at` 不同，排除该字段逐字段语义相等 `equal_excluding_generated_at=true` | **PASS** | `recompute_results.json` → `F08`、`model_dump_crosscheck.json` |
| F-09 CMP 零位移环境构件 | 12 个零拆解向量节点；主体 209 运动 | 独立计算 CMP 221 构件/221 装配节点；零向量节点 **12** 个：8 棵树 `CMP-TREE-L/R-01..04` + 4 栋建筑 `CMP-BUILDING-01..04`；非零向量 **209**；assembly 状态 p=0 `separated` 12/221 offset 209、p=0.5 `assembling` 122/221 offset 99、p=1 `assembled` 221/221 offset 0；浏览器实测 p0 实际网格位移 209、p1 为 0、环境节点 p0 未位移 | **PASS** | `recompute_results.json` → `F09`；`evidence/browser_probe.json` |
| F-10 E05 横坡字段 | 日志横坡 left=0.02 / right=0.02，无 undefined | 独立执行 ENVP 检查：E05 `PASS`，detail 含 `横坡 left=0.02 / right=0.02`；`contains_undefined=false`；源码使用 `rd.cross_slope` 且负向变异置 0 能 FAIL | **PASS** | `recompute_results.json` → `F10`、`F06_independent_negative.E05_neg` |

## 2. 关键数字独立复算细节

### F-03 逐帧统计
- 来自测试 worktree 重新捕获的帧目录（ANIM 151、CONB 85、ASM 30），逐文件计数与字节求和，`pass=true`。
- 与 `FIX-01` 声称的 266 张 / 35,988,260 bytes 完全一致；这是临时捕获序列统计，**不是已提交资产数量**（帧目录被 `.gitignore` 忽略）。
- 捕获脚本同时重新编码 3 段 MP4；重生成视频的 SHA256 与提交版本完全一致（见 `STAGE25_VIDEO_AND_VISUAL_AUDIT.md`）。

### F-04 规模与口径
- 9 个标准场景独立构建尺寸：DECK 123、ASM 147、CONB 62、CONC 58、ENVP 219、ENVV 301、ENVU 248、ANIM 215、CMP 221 → 合计 **1594**。
- wide 变体：DECK 125、ASM 149、CONB 62、CONC 58、ENVP 237、ENVV **320**、ENVU 266、ANIM 233、CMP **239** → 合计 1689。
- 标准最大 = ENVV standard **301**；wide 最大 = ENVV wide **320**；CMP standard 221 / wide 239。
- Blender 统计口径独立核对：9 个 collection 中对象数分别为 123/148/62/58/219/301/248/215/222（其中 ASM/CMP 各含 1 个 Empty 根节点 `ASM_ROOT_ASM`、`ASM_ROOT_CMP`），合计 1596 对象 = **1594 网格构件 + 2 Empty**；dump 构件 1594 个 ID 与 Blender 网格对象名零缺失零多余。
- `FIX-01` 虽未逐场景列完整表，但声称的关键口径全部经独立复算成立。

### F-05 环境说明
- 实际运行环境：Node `v22.23.2`；Chrome `159.0.8154.108`（headless new + SwiftShader/software WebGL）；Blender `4.5.10 LTS`；FFmpeg/ffprobe `9.1-full_build-www.gyan.dev`；Git `2.56.0.windows.3`。
- 干净 test worktree 无 `node_modules` 且未执行 `npm install`，8 项测试均直接通过，证明源码不依赖 npm 包或缺失的 `ArchitectureFoundation05/node_modules` 路径。
- 外部工具不可用会构成归档阻塞的项：本次 Chrome/Blender/ffmpeg 均可用并已实际执行，无 `NOT_RUN` 核心测试。

### F-07 截图与视频复现性（唯一观测差异）
- 独立复算逐文件比较已提交 `renders/stage25/views/*.png` 与重捕获输出：
  - 字节一致 **8/11**；哈希不同 **3 张**：
    - `CMP_animation_t6.5.png`：committed 138,459 B `9677baeb…` → rerun 138,474 B `1d2320e7…`
    - `ENVU_standard_overview.png`：committed 180,290 B `057ea72f…` → rerun 180,239 B `63ee9030…`
    - `ENVV_standard_overview.png`：committed 174,049 B `e534894e…` → rerun 173,993 B `3cb48f5e…`
  - 其余 8 张（`ANIM_animation_t6.5.png`、`ANIM_standard_overview.png`、`ASM_standard_overview.png`、`CMP_standard_overview.png` 等）哈希完全一致，完整清单见 `recompute_results.json` → `F07.views`。
- 三次观测对比：第一轮独立审核 **9/11**；`FIX-01` 复跑 **10/11**（仅 `CMP_animation_t6.5.png` 差异）；本轮 **8/11**。差异文件组合每次不同，说明是浏览器/GPU/SwiftShader 像素级非确定性，而不是固定某张资产损坏。
- 3 段 MP4 重新编码后 SHA256 与已提交完全一致（`videos_all_identical=true`），视频编码前像素差异未改变视频文件；原始截图未被覆盖。
- 结论：`FIX-01` 对 `F-07` 的“已披露非确定性、截图仅视觉辅助、原始截图保留”的处理成立；其“9/11、2 张”是特定运行结果，本轮如实记录 8/11，不将其改写成固定值，也不改前轮报告。

### F-08 dump 字节与语义
- 提交 blob 原始字节（LF）：4,880,395 bytes，SHA256 `46671bcab20bf30eccc5354aa9e0d2d540de0e65edcf787147264c05ff42dec0`。
- 审核 worktree 工作文件（CRLF）：5,085,064 bytes，SHA256 `3c0f504f3c84d5c77aa1d01e69f0bcb36d2366e6ea76745f98925feb10e20f62`；换行差异导致体积差 204,669 bytes。
- 测试 worktree 重导出：4,880,395 bytes（LF），SHA256 `78f9f88b…`（因 `generated_at` 时间戳不同）；committed `generated_at=2026-12-16T15:40:45.443Z`，rerun `2026-12-19T18:57:13.585Z`；排除 `generated_at` 后逐字段语义比较相等（`equal_excluding_generated_at=true`）。
- 语义一致结论不能替代构件正确性验证；构件/场景正确性另由 WP-05/06 验证。

### F-09 CMP 环境节点零位移解释
- 12 个零位移节点全部属于环境占位（8 `tree_placeholder` + 4 `building_block`），不是桥梁结构/桥面/吊装辅助构件；主体 209 个构件具有非零拆解向量。
- 浏览器独立探针（`evidence/browser_probe.json`）实测：p=0 时有 209 个网格相对 base 位移，抽样 `CMP-TREE-L-01`、`CMP-TREE-R-01`、`CMP-BUILDING-01` 位移均 false（不动）；p=0.5 位移 99；p=1 全部归位为 0。与 F-09 解释一致。

### F-10 E05 横坡字段
- 实际 detail：`左引道 x∈[-20000,0] 纵坡 7.50%，右引道 x∈[24000,44000] 纵坡 -7.50%；桥端中心高程=0（桥面基准，误差 ≤ 0.5 mm）；路幅 13500 mm = 桥面行车道宽；横坡 left=0.02 / right=0.02；引道-桥台接口关系 2 条`。
- status=PASS；`contains_left_002=true`；`contains_undefined=false`。
- 独立负向：把 ENVP 左右引道 `cross_slope` 置 0 后 E05 判 `FAIL`（`cross_slope;cross_slope`），证明不是恒真日志。

## 3. 未复核/未能独立复现项

| 项目 | 状态 | 原因与影响 |
|---|---|---|
| 浏览器截图逐字节 11/11 重现 | **NOT_VERIFIED / 非确定性** | 同一机器三次不同比例（9/11、10/11、8/11）；归因 SwiftShader/GPU 像素非确定性；已如实记录并确认不影响几何/运动学结论；属已披露限制 |
| Blender 重建 `.blend` 字节级重现 | **NOT_VERIFIED（哈希不同、字节数相同）** | Blender 4.5.10 保存序列化非确定性；提交资产未变；几何只读复核通过；见资产报告 §3 |
| 独立重跑视频捕获的视觉逐像素对比 | 已执行 mp4 哈希比对 + 抽帧视觉检查（PASS） | 视频文件重生成哈希完全一致；抽帧视觉确认内容；无需逐像素人工对比 |
| 工程/物理计算验证 | **NOT_APPLICABLE（不在 Stage 25 声明范围）** | 按任务书与 GAP-174～181，Stage25 仅教学结构与运动学，禁止声称 `PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED` |

## 4. 结论

`FIX-01` 对 `F-01`～`F-10` 的处理 **全部有效**，未发现与实际源码/数据不一致的虚假陈述；唯一需要保留的观测说明是 `F-07` 的截图像素非确定性比例会随运行变化（本轮 8/11，而非报告中的 9/11 或 10/11），其根因、范围与证据边界已在原报告和本审核中披露，不构成归档阻塞。