# Stage 25 Independent Review 02（第二轮独立审核交付）

- 任务编号：`TASK-STAGE25-INDEPENDENT-REVIEW-02`
- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 被审核分支 / 精确 SHA：`audit/stage25-review-fix-01` @ `c6724800350ec4b1cc909396a5e24240e6b4f1e6`
- 审核分支：`audit/stage25-independent-review-02`（从被审核 SHA 创建；不修改被审核分支）
- 被审核对象：Stage 25（BRDG-09～14）修复后成果及 `FIX-01` 修复有效性
- 审核日期：2026-12-20（Asia/Shanghai）
- 审核者：主审核 Agent（Doubao MainAgent，独立第二轮复核）
- 审核环境：Windows 本机；PowerShell 7.6.4；Git `2.56.0.windows.3`；Node `v22.23.2`；Chrome `159.0.8154.108`；Blender `4.5.10 LTS`；FFmpeg/ffprobe `9.1-full_build-www.gyan.dev`
- 审核提交 SHA：不在报告正文预写（避免自引用）；见最终交付消息 / `git rev-parse HEAD`

## 1. 最终结论

**`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`**

Stage 25 核心课程、模型、资产、视频与修复后测试通过独立复核，Stage 24 状态错误已消除；未发现阻塞归档的未披露技术缺陷，具备正式归档资格，但必须携带本目录已披露的非阻塞限制与 GAP 边界，且不得由 Agent 自行归档。

## 2. 报告与证据索引

| 文件 | 内容 |
|------|------|
| `STAGE25_INDEPENDENT_REVIEW_02_REPORT.md` | 总报告：基线、WP-01～WP-09 结论汇总、真实性等级与限制 |
| `STAGE25_GIT_AND_PROTECTION_AUDIT.md` | WP-01 Git 基线与历史保护、WP-08 GAP 保护专项 |
| `STAGE25_FIX01_EFFECTIVENESS_AUDIT.md` | WP-03 `F-01`～`F-10` 独立复核（含 `F-07` 本轮观测差异） |
| `STAGE25_CODE_AND_TEST_AUDIT.md` | WP-04 `F-06` 测试补强源码级审核与独立负向变异、WP-06 原始测试复跑 |
| `STAGE25_ASSET_AND_SCENE_AUDIT.md` | WP-05 资产/场景/Blender/Three.js/相机运动/装配拆解/时间轴实物审核 |
| `STAGE25_COURSE_CONTENT_AUDIT.md` | WP-05 六门课程文档结构与教学内容审核 |
| `STAGE25_VIDEO_AND_VISUAL_AUDIT.md` | WP-07 三段 MP4 实际解码、关键帧抽帧与视觉证据审核 |
| `STAGE25_ARCHIVE_READINESS.md` | WP-09 归档资格逐项判断与最终结论 |
| `STAGE25_EVIDENCE_LEDGER.md` | 结论—证据—命令—退出码—文件哈希台账 |
| `scripts/` | 独立复算、独立浏览器探针、独立相机探针、Blender 只读探针、GAP/保护审计、dump 交叉核对脚本 |
| `evidence/` | 复算 JSON、原始测试日志、复跑 validation、视频抽帧、浏览器截图、GAP/Git 审计 JSON 与证据树 |

## 3. 复核结论速览

- **Git 基线**：远程各受保护分支 SHA 与任务书完全一致；修复分支严格从 `37ba646` 派生，5 个线性单父提交，无强制推送/重写迹象；`37ba646..c672480` 共 30 个变更文件，全部属于允许的文档/测试/修复证据范围，无未披露文件。
- **Stage24 状态**：候选树中 Stage 24 保持 `REVIEW_STATUS_UNVERIFIED`、等待正式独立审核、未正式归档；未发现残留的无证据“独立审核通过”声明；状态核实报告明确“不是补做审核、不是归档”。
- **FIX-01**：`F-01`～`F-10` 全部经独立复核有效；唯一观测差异为 `F-07`：本轮复跑 11 张截图中 8 张字节一致、3 张哈希不同（前轮 9/11、FIX-01 10/11），进一步证明浏览器/GPU 像素级非确定性；3 段 MP4 哈希完全一致。原报告“9/11”为特定运行观测，不属于虚假陈述，但不得把固定比例当作承诺。
- **核心测试**：在干净 detached worktree 复跑 8 项测试全部退出码 0；模型 444/444、extra 81/81、fix01 29/29、browser 46/46、文档 45/45、Blender 29 项检查/0 几何失败、dump 9 场景/1594 构件、视频 3 段 `ok=true`。
- **资产真实性**：Blender 只读探针确认 9 collection / 1594 网格对象 + 2 Empty 根节点（总对象 1596），与 dump 构件 ID 零缺失零多余、1594 个包围盒最大误差 0.001831 mm；Three.js 独立探针确认 ENVV wide 320 网格、CMP 装配 p=0/0.5/1 真实位移 209/99/0、拆解 0.25 真实位移 56、ANIM 时间轴初/中/末态 0/22/0 并回位、镜头开关改变三维视图（SSIM 0.7471 / PSNR 18.56 dB）。
- **视频**：三段 MP4 均为 1280×720 / 30 fps / H.264 / yuv420p；实际解码并抽帧 21 张，视觉确认真实三维场景、镜头推进、装配推进与构件回装，不是二维覆盖层；视觉风格为教学示意级低多边形盒体，非高保真成片。
- **真实性等级**：整体 `STRUCTURE_VALIDATED`；程序化施工/动画上限 `KINEMATICS_VALIDATED`；`VISUAL_VALIDATED` 仅限“展示/捕获真实可用”的展示层范围；**不构成** `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
- **GAP 保护**：`00_Overview/GAPS.md` 未被修改（`03b745f`、`37ba646`、`c672480` 三处文本逐字节一致）；共 181 条，历史 1～173 条中仅原有 7 条 CLOSED（GAP-001～005、017、063）保持原状态，其余 166 条 OPEN；GAP-174～181 全部 OPEN；无新增/删除/重编号。

## 4. 已披露的非阻塞限制（须随归档保留）

1. **GAP-174～181 全部 OPEN**：施工为程序化运动学演示（非真实施工仿真）；桥面系附属、地形/道路/河流均为教学近似，无规范/工程验算；桥面系仅梁桥参数化；动画仅 Three.js 逐帧捕获，未接 Remotion/Blender 动画渲染。
2. **截图像素非确定性**：浏览器/GPU 像素级输出不可逐字节复现（本轮 8/11 一致）；截图只作视觉辅助证据，不作为唯一几何证据；原始截图保留不覆盖。
3. **Blender 重建 `blend` 哈希非确定性**：干净 worktree 重建资产字节数相同（12,645,437 bytes），但 SHA256 与提交资产不同（`d974f544…` vs `1bfb62a4…`），属 Blender 序列化差异；提交资产未被修改。
4. **镜头开关的复位行为与文档表述细节**：关闭“镜头运动”后相机停留在最后一次 override 位姿，需点击视图/`setView` 或切换场景才恢复默认视角；`BRDG-13` §7“关闭镜头运动后使用用户轨道视角”表述略强于实现。另 `knowledge/stage25/README.md` 文首仍保留“开发完成 / 待独立审核”旧状态措辞（不影响 Stage 24 状态，也不构成归档声明）。
5. **Stage 24 状态核实报告为跨分支引用**：`experiments/Stage24StatusVerification/STAGE24_STATUS_VERIFICATION_REPORT.md` 位于分支 `audit/stage24-status-verification-01` @ `91135816…`（blob `84300d20…`），不在 `c672480` 工作树中；文档同时给出分支与 SHA，可通过 `git show` 追溯。不是虚假审核声明，但归档后若要求单分支自包含，需要后续合并/引用固化。
6. **视频覆盖范围**：三段视频分别对应 ANIM、CONB、ASM，未单独为 CMP/ENV 场景出片；捕获帧率为 ANIM 10 fps、CONB 6 fps、ASM 5 fps（151/85/30 帧），再按 30 fps 编码（453/425/180 解码帧）；画面含左侧 UI 面板，无字幕/配音/渲染材质细化。

## 5. 最终保护声明

本次审核未创建 Stage 25 归档分支，未修改 `main`、Stage 24 原始资产、Stage 25 原始模型/视频/截图、Stage 35 归档或 `00_Overview/GAPS.md`，未启动 Stage 36；仅在被审核 SHA 派生出的审核分支内新增本审核目录。本结论仅表示“具备归档资格”，**不授权自动归档**。