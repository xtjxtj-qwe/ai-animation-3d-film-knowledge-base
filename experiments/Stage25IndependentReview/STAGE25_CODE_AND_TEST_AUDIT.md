# Stage 25 代码与自动化测试审核

> 审核对象：`learning/bridge-foundation-03` @ `03b745f1b84bd53221c5451332bc27abe4ed5219`
> 复跑工作树：`E:\stage25-test-wt`（detached @ `03b745f1b84bd53221c5451332bc27abe4ed5219`，干净检出，无 `node_modules`）
> 审核环境：Windows / PowerShell 7.6.4；Node `v22.23.2`；npm `10.9.8`；Blender `4.5.10 LTS`（`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`）；Chrome 无头（CDP）；ffmpeg 可用
> 代码/测试总结论：**PASS**。7 类测试全部在独立工作树实际执行并 `exit 0`；未发现伪造 PASS、空测试、跳过核心测试或未执行记为通过的情况。存在若干低严重度断言/覆盖缺口与报告口径问题（非阻塞，见 §5）。

## 1. 实际执行的命令（均于 `E:\stage25-test-wt\experiments\BridgeFoundation01`）

| # | 命令 | 退出码 | 原始输出归档 |
|---|---|---|---|
| 1 | `node tests/stage25_run_model_checks.mjs` | 0 | `evidence/raw_logs/run_model_checks.stdout.txt`；`evidence/fresh_validation/stage25_model_structure_checks.json` |
| 2 | `node tests/stage25_extra_tests.mjs` | 0 | `evidence/raw_logs/extra_tests.stdout.txt`；`evidence/fresh_validation/stage25_extra_tests.json` |
| 3 | `node tests/stage25_export_model_dump.mjs` | 0 | `evidence/raw_logs/export_model_dump.stdout.txt`；`evidence/gate2_dump_canonical_hash.txt`、`evidence/gate2_committed_vs_fresh_dump_diff.txt` |
| 4 | `blender.exe --background --python tests\stage25_blender_check.py`（并由同一 Blender 直接打开已提交 `.blend` 做只读检查） | 0 | `evidence/raw_logs/blender_check.stdout.txt`；`evidence/fresh_validation/stage25_blender_geometry_report.json`；`evidence/blend_open_summary.json` |
| 5 | `node tests/stage25_browser_qa.mjs` | 0 | `evidence/raw_logs/browser_qa.stdout.txt`；`evidence/fresh_validation/stage25_browser_qa_report.json` |
| 6 | `node tests/stage25_capture_animations.mjs` | 0 | `evidence/raw_logs/capture_animations.stdout.txt`；`evidence/fresh_validation/stage25_video_report.json` |
| 7 | `node tests/stage25_check_documents.mjs` | 0 | `evidence/raw_logs/check_documents.stdout.txt`；`evidence/fresh_validation/stage25_document_check_report.json` |
| 8 | 基线/哈希/依赖/GAP 对比脚本（Node 读取 Git blob：`git show 7af74da:...`、`git show 03b745f:...`、`git diff --name-status`、`git show --stat`、`git rev-list --parents`） | 0 | `evidence/baseline/gate0_remote_refs.txt`、`evidence/baseline/stage25_commit_chain.txt`、`evidence/baseline/gate5_gap_comparison.json`、`evidence/gate2_artifact_hash_comparison.txt`、`evidence/gate3_fresh_vs_committed_report_diff.txt`、`evidence/gate4_dependency_scan.txt`、`evidence/asset_manifest.tsv` |

补充说明：

- 被审核 worktree `E:\stage25-review-wt` 中不存在 `node_modules`；复跑工作树 `E:\stage25-test-wt` 亦不存在 `node_modules`。7 个测试脚本仅使用 Node 内置模块（`fs`/`path`/`crypto`/`child_process` 等）、本地相对路径模块、Chrome 与 Blender，因此可在干净检出中全部执行成功（与 `STAGE25_REPORT.md` L35 所称 `node_modules` 指向 `ArchitectureFoundation05` 不符，见 F-05）。
- 未修改被审核 worktree 中的任何跟踪文件；`E:\stage25-test-wt` 中测试重新生成的 `logs/`、`validation/`、`renders/stage25/frames/` 等为复跑产物，未提交，不属于交付。

## 2. 静态检查范围

所有 Stage 25 源文件均纳入代码审阅（逐文件读取并交叉对照参数/模型/检查/测试）：

- `config/stage25_params.js`（18,966 B）：唯一参数源 `B25`（场景标准、车道/护栏/人行道/铺装/结构层/纵梁/支座/墩台/跨度/施工/动画/环境/综合参数，及 `bounds` 边界）。
- `src/core/stage25/`：`model25.js`、`component_library25.js`、`bridge_deck.js`、`bridge_assembly.js`、`bridge_construction.js`、`bridge_environment.js`、`bridge_showcase.js`、`bridge_comprehensive.js`。
- `src/core/stage25/generic/`：`assembly_system.js`、`construction_sequence.js`、`kinematics.js`、`road_generator.js`、`scene_composer.js`、`terrain.js`、`water_river.js`。
- `src/validation/stage25_checks.js`：60 个检查定义（U01～U12、D01～D08、A01～A09、C01～C08、T01～T09、E01～E08、M01～M06）。
- `src/scenes/stage25.html`、`src/scenes/stage25.js`。
- `tests/stage25_{run_model_checks,extra_tests,export_model_dump,blender_check.py,browser_qa,capture_animations,check_documents}.*`。
- `README.md`（根）、`00_Overview/GAPS.md` 变更段、`experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md`、`STAGE25_REPORT.md`、`STAGE25_GAPS.md`、`README.md`。

核心设计核对要点（均与实测一致）：

1. **单一参数源与确定性**：`validateParams` 拒绝非法覆盖并钳制/报错；同参数同变体重建得到相同 `hash`/`hash_full`；`B25.bounds` 定义车道数、跨度、桥面宽、墩高、水深、地形高差、纵坡等边界。
2. **检查框架**：每个场景的 run 产出 `{detail, ok, checks:[...]}`；`stage25_run_model_checks` 对 9 场景 × standard/wide 共 18 次构建运行 60 个 applicable 检查；`applicable=false` 记为 `NOT_APPLICABLE` 而非 PASS。
3. **关键检查实现**：D 系列核验宽度/结构层/横隔板/伸缩缝/分区/附属设施/关系/下部关系；A 系列核验 ID/hash/层级无环/坐标自洽/连接/关键节点对位/状态/顺序互逆；C 系列核验元数据/阶段时间/构件归属/轨迹类型/时间序/连续性/逐阶段位移/覆盖；T 系列核验轨道结构/物体-镜头通道分离/单构件位移/协同组/循环构件/约束/事件/运行时通道/时间钳制；E 系列核验地形/河床/驳岸/跨径与净空/引道衔接/地形贴合/周边/环境关系；M 系列核验组合无冲突/覆盖率/施工-动画共存/重建确定性/跨模块复用/等级声明。
4. **标签真实性**：`meta.truthfulness` 与参数元数据只声明 `STRUCTURE_VALIDATED`/`KINEMATICS_VALIDATED`；`checks` 不存在 `physics_validated`/`engineering_validated` 为真的路径；`validateParams` 与构建器会拒绝/清除越级声明（`TRUTH-*` 12 项通过）。
5. **未发现**：`skip`/`only`/空断言测试、硬编码 PASS、将 `NOT_RUN` 写成 PASS、仅检查文件存在而不检查内容的核心测试。测试与交付源码一致（审核分支与测试工作树均为 `03b745f` 同一 SHA）。

## 3. 实际测试结果（以独立复跑输出为准）

### 3.1 模型结构检查 `stage25_run_model_checks.mjs` — **PASS**

- 18 次运行（9 场景 × standard/wide）：`total=1080`、`applicable=444`、`PASS=444`、`FAIL=0`、`NOT_APPLICABLE=636`、`allOk=true`，exit 0。
- 各场景 applicable（standard / wide 相同）：DECK 20、ASM 21、CONB 20、CONC 20、ENVP 20、ENVV 20、ENVU 20、ANIM 29、CMP 52；合计 444。
- standard 场景摘要（与提交 `validation/stage25_model_structure_checks.json` 逐项 check id/status 一致；仅 `generated_at` 时间戳不同）：DECK 123 构件 `18774164`（wide 125 `990aa4c0`）；ASM 147 `b8939fcd`（149 `f0d2bcec`）；CONB 62 `5192b810`（62 `da483877`）；CONC 58 `602a6e43`（58 `3a6c3d96`）；ENVP 219 `a2c21364`（237 `180c4c37`）；ENVV 301 `7efd2cbf`（320 `e009f81c`）；ENVU 248 `f8223d27`（266 `3a30db12`）；ANIM 215 `339bc016`（233 `528feb13`）；CMP 221 `1b3e315f`（239 `22cb8283`）。
- 抽查关键 detail 原文（`evidence/fresh_validation/stage25_model_structure_checks.json`）：
  - `A06`：梁体-支座 16 处（梁底=支座顶，偏差 ≤0.5 mm）；桥面板-纵梁 40 处；支座-盖梁/台帽 12 处对位满足。
  - `C06`：CONB 最大单步位移 2149.1 mm（`CONB-GIRDER-S2-02`）；CONC 4773.4 mm（`CONC-SEG-10`）；CMP 1437.7 mm（`CMP-GIRDER-S1-04`），均不超过解析上限。
  - `T03`：ANIM `ANIM-GIRDER-S1-02` t=0/15 s 偏移 0，t≈6.5 s 最大合位移 3863 mm（Y 3600 + Z 1400，`sqrt(3600²+1400²)=3862.6`）；CMP `CMP-GIRDER-S1-02` t=0/8 s 偏移 0，t≈3.1 s 最大 1400 mm。
  - `T04`：ANIM 4 组协同（`deck_accessory_layer` 4 件 Δ=3200；`pavement_layer_group` 8 件 Δ=2600；`waterproof_layer_group` 8 件 Δ=1900；`girder_group_lift` 3 件 Δ=2400），组内位移差 ≤0.5 mm。
  - `T06`：`ANIM-CONSTRAINT-HOIST`（leader `ANIM-GIRDER-S1-02`，follower `ANIM-HOIST-01`，窗口 [4,12.5] s）窗口内偏移差 ≤0.5 mm、窗口后不激活、起点跳变 0.000 mm；`CMP-CONSTRAINT-HOIST` 窗口 [2,7] s 同理。
  - `E05`：ENVP/ENVU 引道纵坡 ±7.50%、桥端中心高程 0（±0.5 mm）、路幅 13500 mm = 桥面净铺装宽、接口关系 2 条；`rd.cross_slope=0.02`（但 detail 文本误取 `left.cross_section.cross_slope` 显示 `undefined`，见 F-10）。
  - `C07`：CONB 各阶段存在中间位的构件数 `5/7/12/8/18/12`；CONC `10/14/9/24/–/1`（S5 空阶段 0）；CMP `4/4`。

### 3.2 扩展测试 `stage25_extra_tests.mjs` — **PASS**

- 5 组共 81 项：`boundary` 29、`hash_determinism` 19、`cross_scene_reuse` 15、`api_contract` 6、`truth_labels` 12；`ok=81/81`，exit 0。
- 覆盖：非法参数覆盖被 `validateParams` 拒绝（负向）；合法覆盖改变 hash 且构件数一致；同参数重建 hash/顺序/摘要完全一致；跨场景 ID 命名空间复用不冲突；`applyAssemblyState`/时间轴等 API 契约；`physics_validated`/`engineering_validated` 越级标签拒绝或写入失败。

### 3.3 模型导出 `stage25_export_model_dump.mjs` — **PASS**

- exit 0；9 场景、1594 构件、导出 4,880,395 bytes。
- 与提交 `exports/stage25_model_dump.json` 比较：`equal_excluding_generated_at=true`；重新导出 blob 长度 4,880,395 bytes，canonical SHA256 `46671bcab20bf30eccc5354aa9e0d2d540de0e65edcf787147264c05ff42dec0`；worktree 因 `core.autocrlf` 检出为 5,085,064 bytes（SHA256 `3c0f504f...f62`），语义除 `generated_at` 外完全一致（见 `evidence/gate2_committed_vs_fresh_dump_diff.txt`、`evidence/gate2_dump_canonical_hash.txt`）。

### 3.4 Blender 几何检查 `stage25_blender_check.py` — **PASS**

- exit 0；重建 `assets/BRIDGE01_stage25_library.blend` 后用 Blender 检查：9 collection、1594 网格对象、12,752 verts、9,564 faces、geometry_failures=0、29 项检查全 PASS；各 collection 构件数与模型一致（DECK 123、ASM 148=147+1 empty、CONB 62、CONC 58、ENVP 219、ENVV 301、ENVU 248、ANIM 215、CMP 222=221+1 empty；合计 1594 mesh + 2 根 Empty）。
- 注意：新生成 blend 大小 12,645,437 B，但 SHA256 `f707d91e2a819cd507265bdb904ea5dc557356fd773c0d31e61308f22c682f9f` 与提交件 `1bfb62a4729b431c94e021102bfd6bfbb204a1bf70749777ecab05f1b1a5d51d` 不同，原因是 `.blend` 内部时间戳/元数据非确定，几何与集合结构一致（已在只读打开提交件中独立核验，见资产审核报告）。
- Blender 动画导出/渲染、Remotion、Cycles：Stage 25 源码与测试**未实现、未声称**这些能力；在本次 Stage 25 验收中记 **`NOT_APPLICABLE`**（不是 PASS）。

### 3.5 浏览器运行 QA `stage25_browser_qa.mjs` — **PASS**

- exit 0；46/46 PASS；9 场景（DECK、ASM、CONB、CONC、ENVP、ENVV、ENVU、ANIM、CMP）全部加载，`page_errors=0`、`fatal=0`。
- 每场景覆盖：`probe()` 构件/关系/图层数量与模型一致；渲染器与 canvas 就绪；`setTime`/构件显隐/场景切换/尺寸自适应；有装配的场景验证 `setAssemblyState(0/0.5/1)` 与 `disassemble(0.25)` 真实 mesh 位移；有施工/动画的场景验证对象运动与镜头运动分离、播放/暂停/继续/重播。
- 与提交 `validation/stage25_browser_qa_report.json` 对比：46 项 `id/scene/passed` 与 `actual` 完全一致；仅 `started_at/finished_at` 时间戳不同。
- 备注：`evidence/fresh_validation/stage25_browser_qa_report.json` 中 `CMP` 的 `assembly_demo` 实测 `a0={state_label:'separated', assembled_count:12, total:221, offsets_applied:209}`；`a5={assembling,122,221,99}`；`a1={assembled,221,221,0}`；`moved0=209/moved5=99/moved1=0`。12 个零位移节点为 8 棵树 + 4 栋建筑（环境静态占位）。见 F-09。

### 3.6 动画/视频捕获 `stage25_capture_animations.mjs` — **PASS**

- exit 0；3 段 MP4 全部 `ok=true`：
  - `renders/stage25/stage25_anim_showcase.mp4`：151 帧，111 帧有物体位移，单构件 31 个位姿，15.1 s；995,037 B；SHA256 `1950e1192b4bbb3207d3ca0dc32b2bb6c78f48e54710d884f56edf309aefa01c`。
  - `renders/stage25/stage25_construction_beam_demo.mp4`：85 帧，84 帧有位移，14.17 s；283,322 B；SHA256 `932cec8fe7788f3c3e99f7f474c1976ed40add09779edae1694202b0b0cacf0b`。
  - `renders/stage25/stage25_assembly_demo.mp4`：30 帧（p=0 时 147 件离位 → p=1 归位），6 s；151,597 B；SHA256 `7fbb2da949919f6c3c0bf9b8ca090d8b37847c0ab860f382e75a8f42b241f722`。
- 3 段视频重新捕获后的字节大小与 SHA256 与提交报告/提交文件**完全一致**；视频由 Three.js 场景真实逐帧渲染捕获（非静态截图拼接），各帧运动由 `probe().movedMeshes`/mesh 位置真实统计。

### 3.7 文档/索引检查 `stage25_check_documents.mjs` — **PASS**

- exit 0；45/45 PASS（`failed=0`）。
- 与提交 `validation/stage25_document_check_report.json` 对比：45 项 verdict 完全一致；仅 `detail` 中文件字节数在 Windows CRLF 检出与 Git LF blob 间不同（如 BRDG-09 15,879 vs 16,028 bytes），属换行符检出差异，非内容缺失。

### 3.8 测试状态汇总

| 测试/能力 | 状态 | 说明 |
|---|---|---|
| `stage25_run_model_checks.mjs`（模型结构 60 项×18） | **PASS** | 实际执行，444/444 applicable PASS |
| `stage25_extra_tests.mjs`（扩展 81 项） | **PASS** | 实际执行，81/81 |
| `stage25_export_model_dump.mjs`（导出 9 场景） | **PASS** | 实际执行，语义与提交一致 |
| `stage25_blender_check.py`（Blender 几何/集合重建检查） | **PASS** | 实际执行，29/29，geometry_failures=0 |
| `stage25_browser_qa.mjs`（Three.js 浏览器运行 QA） | **PASS** | 实际执行，46/46，0 页面异常 |
| `stage25_capture_animations.mjs`（3 段动态样片） | **PASS** | 实际执行，3/3，哈希与提交一致 |
| `stage25_check_documents.mjs`（文档/索引一致性） | **PASS** | 实际执行，45/45 |
| Blender 动画导出 / Blender 渲染 | **NOT_APPLICABLE** | Stage 25 未实现、未声称；GAP-179 已登记 |
| Remotion 视频合成 | **NOT_APPLICABLE** | Stage 25 未实现、未声称；样片由浏览器逐帧捕获+编码 |
| Cycles 成片渲染 | **NOT_APPLICABLE** | Stage 25 未实现、未声称；报告未宣称 Cycles 能力 |
| 独立审核复核（本审核本身） | **PASS（仅 GATE 3）** | 审核结论受 GATE 5 影响为整体 FAIL，见主报告 |

未发现任何 `NOT_RUN` 的核心测试；未发现失败后继续记为通过的情况。

## 4. 测试覆盖与有效性检查

- **真实执行**：所有测试都从 `E:\stage25-test-wt` 的 `03b745f` 源码重新运行，不是读取 `validation/` 旧报告；实际输出与旧报告逐项比较见 `evidence/gate3_fresh_vs_committed_report_diff.txt`。
- **负向测试**：`boundary` 29 项包含非法参数覆盖/边界拒绝，`validateParams` 实际返回 `ok=false` 且 errors 非空；`TRUTH-*` 12 项验证越级标签被拒绝/不可写入；`stage25_extra_tests` 的 BND/OVR 组合覆盖参数边界。
- **变体测试**：模型检查与浏览器 QA 覆盖 standard/wide（模型 18 次；浏览器 9 场景以 standard 为主，模型层 wide 已由 444 项 applicable 覆盖）。
- **哈希/确定性**：`hash_determinism` 19 项验证重复构建与重复 evaluate 的固定性；视频重新捕获哈希逐字节一致；Blender/dump/截图的时间戳与换行差异已单独记录并解释。
- **文件哈希**：73 个 Stage 25 交付文件在 `evidence/asset_manifest.tsv` 记录 Git blob 与 worktree 字节数/ SHA256；视频哈希独立核对一致。

## 5. 代码/测试问题（均为非阻塞，F-06、F-10）

| 编号 | 严重度 | 位置 | 事实 | 影响/建议 |
|---|---|---|---|---|
| F-06a | 低 | `src/validation/stage25_checks.js` `C06`（约 L542） | 阶段端点断言 `s.components[0]` 仅取每阶段首个构件检查 start/end 轨迹；连续采样检查覆盖全部构件 | 首个构件不能代表阶段全部构件端点；建议改为遍历全部参与构件。未产生假 PASS（C07 另采样全部构件存在中间位，C06 对全部构件步长有采样上限） |
| F-06b | 低 | `src/validation/stage25_checks.js` `T06`（约 L716） | 约束窗口连续性只校验窗口起点 `win[0]` 前后的边界跳变，未校验窗口终点 `win[1]` | 终点边界可能漏检；建议增加终点前后对比。实际模型 leader 在 12.5 s 回到 0，轨迹连续 |
| F-06c | 低 | `tests/stage25_browser_qa.mjs` `timeline_motion`（约 L86） | `expected` 文本写“末态与初态不同（末态多数构件回落至静止位）”，实际谓词仅检查 `tl.movedMid > 0` | 对末态无强断言；实际值 ANIM/CONB/CONC/CMP 的 `movedEnd` 均为 0（符合预期），CMP 施工 `moved0=8/movedMid=5/movedEnd=0`、动画 `moved0=0/movedMid=10/movedEnd=0`。建议补 `movedEnd===0` 等断言 |
| F-06d | 低 | `tests/stage25_extra_tests.mjs` `OVR-*` L41、`API-ASM-STATE` L124 | `OVR-*` 的 `actual.ok` 硬编码 `true`，谓词未读取 `validateParams` 实际返回值；`API-ASM-STATE` 谓词为 `assembled_count >= 0`，弱于 expected 的 `0<assembled_count<total` | `OVR` 仍实际验证了 hash 变化与构件数一致，且 `TRUTH`/`boundary` 另有覆盖；建议 `OVR` 传入真实 `r.ok`，`API` 改为区间断言。实测 ASM `applyAssemblyState(ASM,0.5)` 返回 `assembled_count=73/147`（0<73<147），逻辑本身满足 |
| F-06e | 低 | `src/validation/stage25_checks.js` `A03`（约 L362） | `local = world - parent.world` 由世界坐标派生，A03 校验的是派生字段与父节点/容差自洽，不是独立几何测量；`A04` 端点/接触与 `A06` 梁-支座/板-梁/支座-盖梁对位提供几何验证 | 不构成假 PASS；建议保留并注明 A03 性质 |
| F-10 | 低（仅日志文本） | `src/validation/stage25_checks.js` `E05`（约 L851～869） | 判定条件使用 `rd.cross_slope > 0`（实测 0.02）正确；但 detail 使用 `left.cross_section.cross_slope`，该字段不存在，输出“横坡 undefined” | 仅显示瑕疵，不影响 PASS 判定；建议 detail 改为 `rd.cross_slope` |
| F-03/F-04/F-05/F-08 | 低（报告口径） | `STAGE25_REPORT.md` L170、L126、L35、L82/L112 | 见主报告问题清单 | 建议随文档修正一并订正 |

**未发现假 PASS、跳过测试、空测试、未执行记为通过或测试结果与交付不一致的问题。** GATE 3 技术审核结论：**PASS（无阻塞问题）。**