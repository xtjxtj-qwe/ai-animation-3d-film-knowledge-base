# BRDG-11 桥梁施工阶段（课程导读）

> Stage 25 · 桥梁基础第三阶段 ｜ 完整知识文档：`knowledge/stage25/BRDG-11_桥梁施工阶段.md` ｜ 场景：`CONB`（梁桥）、`CONC`（斜拉桥）｜ 运动学上限 KINEMATICS_VALIDATED ｜ **程序化施工演示 ≠ 真实施工仿真**。

## 本课学什么

1. **三类表达区分**：静态施工阶段模型 / 程序化施工演示（本阶段实现）/ 真实施工过程模拟（未实现，不做声称）。
2. **施工阶段数据结构**：`stage_no / stage_id / name / components / initial_positions_mm / target_positions_mm / component_windows / start_s / end_s / preconditions / trajectory / completion_state`；`validateSequence` 校验阶段顺序、前置条件与时间单调。
3. **梁桥施工 `CONB`（14 s，62 构件）**：基础（0–2 s）→ 桥墩/桥台（2–4）→ 支座（4–5.5）→ 纵梁吊装架设（5.5–10，`lift_travel_lower`）→ 横隔板（10–11.5）→ 桥面板+护栏（11.5–14）。
4. **斜拉桥施工 `CONC`（16 s，58 构件）**：基础（0–2）→ 索塔+支座（2–5）→ 主梁节段悬臂拼装（5–10，`lift_travel_lower`）→ 斜拉索安装 24 根（10–13）→ 索力调整（13–14，概念阶段、无位移）→ 合龙段（14–16）。
5. **真实物体运动**：`evaluateAt(model, t)` 返回构件 `position_mm`；浏览器可播放/暂停/继续/回放；逐帧视频 `renders/stage25/stage25_construction_beam_demo.mp4`（85 帧中 84 帧有位移）。

## 关键文件与证据

- 模型：`src/core/stage25/bridge_construction.js`（`BRDG-M11`）+ `src/core/stage25/generic/construction_sequence.js`（`GEN-CON-01`）
- 检查：C01–C08 → `validation/stage25_model_structure_checks.json`；`validateSequence` ok（`stage25_extra_tests.json`）
- 浏览器：`validation/stage25_browser_qa_report.json`（timeline_motion PASS）
- 视频：`validation/stage25_video_report.json`（`CONB_construction ok=true`）
- Blender：`STAGE25_CONB` 62 对象 / `STAGE25_CONC` 58 对象（含 24 根 `stay_cable`）
- 哈希：CONB `5192b810`/`da483877`，CONC `602a6e43`/`3a6c3d96`

## 常见误区

- 把程序化演示称作“真实施工仿真”（必须保留 `demonstration_kind=procedural_construction_demonstration`、`not_real_simulation=true`）。
- 用镜头运动代替构件位移（`C07` 逐阶段采样构件 `position_mm`）。
- 同一构件归属多个阶段（`C03` 唯一归属；索力调整阶段因此无构件）。
- 声称已实现连续梁悬臂浇筑/挂篮/体系转换或悬索桥施工（未实现）。

## 未解决（详见知识文档 §15）

真实施工工艺/临时结构/机械/进度与悬索桥施工未实现（GAP-174）；索力调整仅概念；吊装路径无碰撞检查。