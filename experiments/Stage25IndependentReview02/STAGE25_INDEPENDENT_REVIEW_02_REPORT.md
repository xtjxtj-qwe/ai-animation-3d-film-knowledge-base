# Stage 25 修复后第二轮独立审核总报告

- 任务：`TASK-STAGE25-INDEPENDENT-REVIEW-02`
- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 被审核分支：`audit/stage25-review-fix-01`
- 被审核精确 SHA：`c6724800350ec4b1cc909396a5e24240e6b4f1e6`
- 审核分支：`audit/stage25-independent-review-02`
- 审核日期：2026-12-20（Asia/Shanghai）
- 审核者：主审核 Agent（Doubao MainAgent，独立第二轮复核）
- 工具版本：Git `2.56.0.windows.3`、Node `v22.23.2`、Chrome `159.0.8154.108`、Blender `4.5.10 LTS`、FFmpeg/ffprobe `9.1-full_build-www.gyan.dev`、PowerShell `7.6.4`
- 审核提交 SHA：不预写入报告正文（避免自引用）；见交付消息 / `git rev-parse HEAD`

## 1. 结论摘要

**最终结论：`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`。**

Stage 25（BRDG-09～14）的课程、模型、Blender/Three.js 资产、程序化装配/施工/动画、测试与视频经独立重读源码、独立复算、干净 worktree 复跑和实际解码抽帧核验，核心成果完整真实；`FIX-01` 的 `F-01`～`F-10` 修复整体有效；Stage 24 虚假“独立审核通过”已彻底移除并保持 `REVIEW_STATUS_UNVERIFIED`。未发现隐藏的阻塞缺陷或恒真测试造假；存在若干必须随归档披露的非阻塞限制（详见第 5 节及 `STAGE25_ARCHIVE_READINESS.md`），因此判定为 **带披露限制的归档资格通过**。本结论**不授权自动归档**。

## 2. 审核边界与独立性

- 从被审核 SHA `c672480…` 单独创建审核 worktree `E:\stage25-review02-wt`（分支 `audit/stage25-independent-review-02`），所有审核报告、脚本与证据仅写入 `experiments/Stage25IndependentReview02/`。
- 另建独立 detached 测试 worktree `E:\stage25-review02-test-wt`（同 SHA，初始 `node_modules` 不存在），用于复跑原始测试、重新捕获视频帧、生成复跑 validation 与临时证据；不提交该 worktree 的改动。
- 未直接引用上一轮审核结论或 `FIX-01` 报告作为通过依据：全部测试重新执行、关键数字重新复算、关键源码重新逐行阅读、视频重新解码抽帧并视觉查看、Blender 资产只读重开核对、Three.js 浏览器独立探针验证。
- 未修改被审核分支、`main`、Stage 24 原始资产、Stage 25 原始资产/视频、Stage 35 归档与 `GAP` 文件；未创建归档分支、未启动 Stage 36。

## 3. 各工作包复核结果

| 工作包 | 结论 | 关键证据 |
|---|---|---|
| WP-01 Git 基线与历史保护 | PASS | 远程 refs 全部匹配任务书；`37ba646` 是 `c672480` 祖先；5 个单父线性提交；30 个变更文件全部可解释；无合并提交、无保护路径 diff；见 `STAGE25_GIT_AND_PROTECTION_AUDIT.md`、`evidence/gap_and_protection_audit.json` |
| WP-02 Stage24 状态纠正（硬门槛） | PASS | 排除前轮审核/修复目录后，全库无正向“独立审核通过/待正式归档”声明；总索引/README/Stage25 报告统一为 `REVIEW_STATUS_UNVERIFIED` + 未归档；见 `evidence/stage24_status_scan.txt`、`STAGE25_GIT_AND_PROTECTION_AUDIT.md` §4 |
| WP-03 FIX-01 文档统计复核 | PASS（F-07 观测差异如实披露） | 独立脚本复算 F-03 266/35,988,260；F-04 320/301/239；F-05 依赖真实；F-07 本轮 8/11 字节一致、3 张差异，3 MP4 全一致；F-08 blob 4,880,395 vs CRLF 5,085,064；F-09 12 零位移 + 209 运动；F-10 E05 横坡 0.02/0.02；见 `STAGE25_FIX01_EFFECTIVENESS_AUDIT.md`、`evidence/recompute_results.json` |
| WP-04 F-06 测试补强源码审核 | PASS | C06 真遍历全部阶段构件；T06 检查窗口起点与终点；browser timeline 检查初/中/末；OVR 真调用 `validateParams`；ASM 状态检查区间；A03 明确更名披露为派生字段一致性；独立负向变异 7 组均按预期 FAIL/拒绝；见 `STAGE25_CODE_AND_TEST_AUDIT.md` |
| WP-05 Stage25 核心成果复核 | PASS（教学近似级） | 六门课程结构完整；9 标准场景 1594 构件；Blender 1594 网格 + 2 Empty、ID/包围盒一致；ENVV wide 320 真实渲染；CMP 装配 209→99→0 位移、拆解 0.25 位移 56；ANIM 时间轴 0→22→0；镜头开关 SSIM 0.7471；见 `STAGE25_ASSET_AND_SCENE_AUDIT.md`、`STAGE25_COURSE_CONTENT_AUDIT.md` |
| WP-06 原有测试独立复跑 | PASS（8/8 退出码 0） | 模型 18 运行/444 PASS、extra 81/81、fix01 29/29、browser 46/46、Blender 29 检查 0 失败、dump 9 场景/1594、文档 45/45、视频 3 段 `ok=true`；见 `evidence/logs/` 与 `evidence/validation_rerun/` |
| WP-07 视频与视觉证据 | PASS（展示层真实；非高保真成片） | ffprobe 实际流 1280×720/30fps/H.264/yuv420p；453/425/180 帧；21 张解码抽帧视觉查看确认三维镜头运动/施工推进/装配回装；见 `STAGE25_VIDEO_AND_VISUAL_AUDIT.md`、`evidence/video_probe.json` |
| WP-08 GAP 与历史保护 | PASS | 181 条无重复无缺号；174 OPEN / 7 CLOSED（均为历史原有）；GAP-174～181 全 OPEN；候选、初轮审核基底、原始 Stage25 三处文本逐字节一致；见 `evidence/gap_and_protection_audit.json` |
| WP-09 归档资格判断 | `ACCEPTED_WITH_DISCLOSED_LIMITATIONS` | 见 `STAGE25_ARCHIVE_READINESS.md` |

## 4. 真实性等级（严格区分）

| 等级 | 判定 | 依据与边界 |
|---|---|---|
| `STRUCTURE_VALIDATED` | **成立（整体模型）** | 构件 ID/关系引用/分层/参数边界/包围盒与派生装配位置一致；Blender 与 Three.js 同源 dump 对应 |
| `KINEMATICS_VALIDATED` | **成立（上限，仅程序化施工/动画）** | 起终点、时间窗口、固定偏移约束、轨迹连续性、装配/拆解状态与真实网格位移已验证；仅为时间—位姿插值 |
| `VISUAL_VALIDATED` | **有限成立（展示/捕获层）** | 视频解码抽帧与浏览器探针证明确为真实 Three.js 三维场景捕获、镜头与构件真实运动；不代表视觉质量优秀，也不提升物理等级 |
| `PHYSICS_VALIDATED` | **未达到，禁止声称** | 无受力分析、动力学方程、材料/接触/荷载求解；装配/施工均为运动学演示 |
| `ENGINEERING_VALIDATED` | **未达到，禁止声称** | 无规范校核、承载力/稳定/排水/照明/防撞/施工安全验算；所有尺寸/时间为教学假设 |

不得把以下情况当作物理或工程验证：JSON 结构合法、Blender 与 Three.js 使用相同参数、两个引擎输出相近、动画播放正常、视频渲染成功。本审核不以跨引擎“结果相近”推导物理正确性，只确认同源数据契约与几何对应。

## 5. 已披露限制与审核中发现的非阻塞观察

1. **GAP-174～181 全部 OPEN**：程序化施工非真实施工仿真；桥面系附属/地形/道路/河流为教学近似；桥面系仅梁桥参数化；综合场景仅梁桥+平原河流；动画仅 Three.js 逐帧捕获，未接 Remotion/Blender 动画渲染；无工程验算（详见各课程 §15 与 `00_Overview/GAPS.md`）。
2. **`F-07` 截图非确定性**：本轮 11 张中 8 张字节一致，差异 3 张（`CMP_animation_t6.5.png`、`ENVU_standard_overview.png`、`ENVV_standard_overview.png`）；前轮 9/11、`FIX-01` 10/11。三次观测比例不同但结论一致：浏览器像素级输出非确定，截图仅视觉辅助，原始截图保留不覆盖。
3. **Blender 序列化非确定性**：干净 worktree 重建 `BRIDGE01_stage25_library.blend` 字节数同为 12,645,437，但 SHA256 为 `d974f544…`，与提交资产 `1bfb62a4…` 不同；提交资产本身未改动，几何、对象名、包围盒已只读核验一致。
4. **镜头开关复位细节**：独立探针发现关闭镜头运动后相机停留在最后一次 override 位姿，需 `setView`/视图按钮或切换场景才恢复默认视角；`BRDG-13` §7 表述略强于实现。该问题不影响默认视图、镜头 override 真实三维影响、视频与测试结论，但属应向使用者说明的交互细节。
5. **Stage 24 状态核实报告路径为跨分支引用**：`experiments/Stage24StatusVerification/STAGE24_STATUS_VERIFICATION_REPORT.md` 位于 `audit/stage24-status-verification-01` @ `91135816…`（blob `84300d20…`），不在候选树内；文档同时给出分支与 SHA，可追溯。非审核通过声明，不构成硬门槛失败；若要求归档分支自包含，需后续单独处理。
6. **课程索引页头残留旧措辞**：`experiments/BridgeFoundation01/knowledge/stage25/README.md` L3 仍写“状态：开发完成 / 待独立审核”与开发分支名（Stage 25 自身状态，非 Stage 24 声明，也非已归档声明）；不影响 Stage 24 状态保护，但属后续一致性润色项。
7. **视频覆盖与画面质量**：三段视频只覆盖 ANIM、CONB、ASM；低多边形教学示意风格、平面光照、左侧 UI 面板入镜、无字幕/配音/后期；捕获帧率 10/6/5 fps 后以 30 fps 编码；技术通过不自动代表视觉质量优秀。

## 6. 未执行项目及原因

- **未做独立工程/物理计算复核**：Stage 25 明确为教学结构与运动学演示，无工程计算可验；按 GAP-174～181 保留开放，不以测试 PASS 替代工程验证。
- **未在 Blender 内做动画关键帧/渲染验证**：Stage 25 的 Blender 资产为静态几何库；Blender 动画属 GAP-179，未实现。本次仅用 Blender 后台只读打开已提交 `.blend` 核对几何与对象对应。
- **未固定软件渲染器复跑截图一致性实验**：可选项，非归档阻塞；已通过三次独立观测（9/11、10/11、8/11）证实像素非确定性并披露。
- **未运行 Stage 36、未创建 Stage 25 归档分支、未做归档提交**：任务书明确禁止，等待用户与 ChatGPT 决定。

## 7. 交付与停止状态

审核目录新增 10 份报告/索引、`scripts/` 独立审核脚本与 `evidence/` 原始证据；审核分支将提交并推送远程后停止。最终审核提交 SHA、远程核验结果在最终交付消息中报告；因提交动作发生在报告写入之后，报告正文不写入自引用 SHA。