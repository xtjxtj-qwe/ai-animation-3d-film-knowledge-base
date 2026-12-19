# Stage35 FIX-01 交付报告（FIX-B/C 收尾与正式成片接入）

> 任务：`TASK-STAGE35-ERO-07-FIX-01-CONTINUE`。在原 FIX-01 工作基础上继续；不覆盖原始 Stage35 成果。
> 归档说明（2026-12-20，`TASK-STAGE35-ARCHIVE-01`）：本报告随 Stage35 正式归档一并进入 `archive/stage35-ero-07`；仅修正 HEAD 关系说明，技术结论与证据不变。

## 1. Git 基线与 HEAD 关系（避免自引用歧义）

| 角色 | 值 | 说明 |
|---|---|---|
| 原始 Stage35 分支 HEAD（原始验证基线） | `3662f14f965c71dbf03ab6c8f93a76bf3545c94d` | 分支 `learning/terrain-foundation-10` 的 HEAD；FIX-01 分支从该提交创建，原始分支未修改 |
| 修订分支 | `learning/terrain-foundation-10-fix-01` | 所有 FIX 改动仅在此分支 |
| 主要技术证据提交 | `7a790a7fbefac21e69b12974d786ee2d70935cdd` | FIX-A～FIX-D 本轮全部代码修订、测试证据、报告与 45 s 正式成片的主提交 |
| WP-07 复跑与 HEAD 回填提交 | `823f6ea4fc8601b8695ebb65ad91b6d413efc4f5` | 提交后复跑 WP-07 38/38 PASS（E6 工作区清洁通过）；将 `outputs/wp07/verification_report.json` 的 `git.head` 回填为 `7a790a7`，并刷新部分自刷新报告的时间戳、回填本报告证据提交与视频哈希 |
| 交付报告元数据修订提交（FIX-01 最终开发 HEAD） | `74f77af2eca7b81d2d181afb4d8d58d8c0731647` | 仅修改本报告 1 行：移除硬编码的最终分支 HEAD 以避免自引用；**未修改 `verification_report.json` 或其他任何文件** |
| FIX-01 最终开发分支 HEAD | `74f77af2eca7b81d2d181afb4d8d58d8c0731647` | 即上述交付报告元数据修订提交；推送后与 `origin/learning/terrain-foundation-10-fix-01` 一致 |
| 归档分支创建基线 | `74f77af2eca7b81d2d181afb4d8d58d8c0731647` | `archive/stage35-ero-07` 从 FIX-01 最终开发 HEAD 创建 |

`outputs/wp07/verification_report.json` 内的 `git.head` 为 `7a790a7fbefac21e69b12974d786ee2d70935cdd`，这是**执行验证时的代码快照（主要技术证据提交）**，不是最终开发分支 HEAD；`git.fix01` 记录修订分支与原始基线。`74f77af` 只修改本交付报告，没有修改 `verification_report.json`；`verification_report.json` 的 `git.head` 回填发生在 `823f6ea`。

## 2. 保护范围核验

- `main`：`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未变）。
- Stage34 归档基线 `archive/stage34-ero-06`：`e7b162db3f4c109bdf2e70613b036bd52eaf1685`（未变）。
- Stage33/Stage26–32 归档分支与 Stage28 原始课程文档：未修改。
- 改动范围：`experiments/TerrainFoundation10/` 内；未清理项目文件；FIX-01 阶段未归档 Stage35；未启动 Stage36。

## 3. FIX-A～D 状态

| 项 | 状态 | 关键证据 |
|---|---|---|
| FIX-A 数据契约 | 完成 | WP-01 20/20；CT-N12 重哈希后因 `channel_values_numeric` 失败；6 payload 回归 PASS |
| FIX-B 跨引擎逐元素 | 完成 | Three.js 运行时 15/15 + Blender 重开 104/104 + 三向 127/127；五通道误差与位置篡改负向测试见 `STAGE35_FIX01_FIX_B_ELEMENTWISE.md` |
| FIX-C 三维镜头 | 完成 | 300 帧真实 WebGL2 渲染、300/300 有效、相机轨迹与快照映射见 `STAGE35_FIX01_FIX_C_CAMERA.md` |
| FIX-D 报告与证据 | 完成 | 本报告 + 测试报告/矩阵/GAP/README/视觉审查同步；最终哈希已回填 |

## 4. Gate A～E

| Gate | 状态 | 说明 |
|---|---|---|
| A 数据验证 | PASS | null/非有限检查按 layout 生效；CT-N12 正确失败类别 |
| B 跨引擎一致性 | PASS | 7 帧逐元素、三向可对照、位置篡改检出失败、最大误差有实际数据 |
| C 三维镜头 | PASS | 真实三维场景、相机连续运动、真实快照、无虚构物理帧、已接入 Remotion CH9 |
| D 正式成片 | PASS | 正式版 1920×1080 / 30 fps / 1350 帧 / 45 s，h264 High；随机访问 8/8；CH9 开始/中间/结束目视检查通过 |
| E 保护与文档 | PASS | main/归档未改；GAP 未关闭；文档哈希同步；WP07 提交后复跑 E 8/8 |

## 5. 正式视频与证据路径

| 产物 | 路径 | 状态 |
|---|---|---|
| 45 s 正式版 | `outputs/wp06/stage35_lesson_full_45s.mp4` | 6,189,090 B，1920×1080 / 30 fps / 1350 帧 / 45 s，h264 High；SHA256 `cb90f6b6ec67d67170eb60cd7b9f4e77bea06cebbd36798ad30e88e3a5e05191` |
| 45 s 代理版 | `outputs/wp06/stage35_lesson_proxy_45s.mp4` | 1,176,854 B，960×540 / 30 fps / 1350 帧 / 45 s；SHA256 `0eba542ff39f5ac472b47cd4302e280bff84968d703f192cd844ae544d6c3206` |
| 三维源序列 | `outputs/wp06/cinematic_frames/shot_0000.png` … `shot_0299.png` | 300 帧，逐帧有效 |
| 三维编码视频 | `visualization/remotion/public/stage35_cinematic_3d.mp4` | h264 / 960×540 / 300 帧 / 10 s；SHA256 `8cea4534c5716195aa85cba9d3eac120b43d20e69d61f7032c7647777f7d5f73` |
| 逐帧有效性 | `outputs/wp06/cinematic_validation.json` | 300/300 valid，verdict=PASS |
| 相机轨迹 | `outputs/wp06/cinematic_frames/camera_manifest.json` | 5 段 / 5 相机关键帧 |
| WP06 渲染报告 | `outputs/wp06/wp06_render_report.json` | proxy/full 均 RENDERED；11 张抽帧（含 CH9 开始/中间/结束）；随机访问 8/8 一致；cinematic_3d PASS |
| WP07 验证报告 | `outputs/wp07/verification_report.json` | 提交后复跑 **38/38 PASS**（A 10/10、B 8/8、C 5/5、D 7/7、E 8/8）；`git.head` = `7a790a7`（验证执行时快照） |

## 6. GAP 状态

- GAP-221（Cycles 全序列）：保持 OPEN。
- GAP-222（三维视角）：FIX-01 已交付 10 s 真实三维镜头，但仍无 ProRes/透明通道/多语言字幕、非实时录制 → 保持 OPEN。
- GAP-223（跨引擎覆盖范围）：Stage32 扩至 127/127，其他阶段仍冒烟 → 保持 OPEN。
- 历史 GAP 全部保持 OPEN，未关闭/合并/重编号。

## 7. 未完成事项与停止条件

- FIX-01 全部 FIX-A～D 与 Gate A～E（38/38）技术项已完成并推送至 `learning/terrain-foundation-10-fix-01`（最终 HEAD `74f77af2eca7b81d2d181afb4d8d58d8c0731647`）。
- FIX-01 阶段本身不归档 Stage35、不启动 Stage36；Stage35 的正式归档由后续 `TASK-STAGE35-ARCHIVE-01` 在归档分支 `archive/stage35-ero-07` 上完成（见 `STAGE35_ARCHIVE_REPORT.md`、`STAGE35_ARCHIVE_MANIFEST.md`）。FIX-01 完成不代表全部 GAP 已关闭或达到物理验证等级。