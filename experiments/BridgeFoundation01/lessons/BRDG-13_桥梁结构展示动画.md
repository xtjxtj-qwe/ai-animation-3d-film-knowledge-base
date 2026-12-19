# BRDG-13 桥梁结构展示动画（课程导读）

> Stage 25 · 桥梁基础第三阶段 ｜ 完整知识文档：`knowledge/stage25/BRDG-13_桥梁结构展示动画.md` ｜ 场景：`ANIM`（时间轴也被 `CMP` 复用）｜ 运动学上限 KINEMATICS_VALIDATED ｜ 禁止静态截图蒙太奇冒充动画。

## 本课学什么

1. **时间轴数据结构**（`generic/kinematics.js`，`GEN-KIN-01`）：轨道 `kind=object|camera` 分离；关键帧 `offset_mm` / 相机 `position_mm,target_mm`；插值 `linear / easeInOutCubic / easeInOutSmooth`；事件 `phase / stage_switch / explode / camera_motion`；约束 `fixed_offset`（窗口内随动、窗口外按自身轨道、边界连续）；播放控制 `play / pause / resume / replay / seek / step`，`cameraMotion / objectMotion` 可分别开关。
2. **`ANIM` 场景**（15 s / 30 fps / 215 构件 / 26 轨道：25 物体 + 1 镜头）：
   - 单构件运动：`ANIM-GIRDER-S1-02` 提升 1400 mm；
   - 多构件协同：4 片护栏同步抬升（`deck_accessory_layer`）、3 片纵梁同步提升 1800 mm（`girder_group_lift`）、8 块铺装（`pavement_layer_group`）、8 块防水（`waterproof_layer_group`）分层显现后回装；
   - 约束跟随：`ANIM-HOIST-01` 在 [4, 12.5] s 内随 2 号纵梁刚性随动；
   - 镜头轨道独立可关（关闭后停止相机 override 更新，相机**不会自动复位**，停留在最后一次 override 位姿，需点击视图按钮（`setView`）或切换场景才恢复默认视角）；9 个事件。
3. **验证样片**：`renders/stage25/stage25_anim_showcase.mp4`（15 s、16:9、1280×720、30 fps H.264）；10 fps 捕获 151 帧逐帧真实渲染，其中 111 帧存在位移构件，单构件出现 31 个不同位姿，同 t 重复求值 0 差异。
4. **工具分工研究**：Three.js（实时交互 + 逐帧捕获，本阶段样片实际使用）；Blender（离线高保真渲染与资产，本阶段未做动画导出）；Remotion（影片级时间轴/字幕/剪辑，本阶段未引入依赖，仅以 timeline 数据格式预留接口）。

## 关键文件与证据

- 模型：`src/core/stage25/bridge_showcase.js`（`BRDG-M13`）+ `src/core/stage25/generic/kinematics.js`
- 检查：T01–T09 → `validation/stage25_model_structure_checks.json`（ANIM 29 项适用全 PASS）
- 浏览器：`validation/stage25_browser_qa_report.json`（motion_channels：物体关闭→0 位移、镜头关闭→camera_override_defined=false、play/advance/pause/resume/replay 正确）
- 视频：`validation/stage25_video_report.json`（`ANIM_showcase ok=true`）
- 截图：`renders/stage25/views/ANIM_standard_overview.png`、`ANIM_animation_t6.5.png`
- 哈希：standard `339bc016` / wide `528feb13`

## 常见误区

- 镜头推拉/静态截图拼接冒充构件运动（`T03` 与逐帧视频统计会拒绝）。
- 约束窗口边界跳变、协同组混入不同位移构件（`T04/T06`）。
- 拆解后不回装（`T05`）；事件重复触发或时间越界（`T07/T09`）。
- `wide` 变体轨道成员未扩展，不得用 wide 样片声称覆盖全部新增构件。

## 未解决（详见知识文档 §15）

Remotion 未接入、Blender 动画未验证、wide 轨道未扩展、局部节点特写与分屏对比未时间轴化（GAP-179）；无物理/工程验证。