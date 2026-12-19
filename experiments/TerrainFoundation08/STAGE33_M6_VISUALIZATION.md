# Stage33 · M6 冰川动态可视化（真实数据驱动）

> 状态：**原型完成 / FIX-01 定点修复完成 / 浏览器烟测回归通过 / 等待独立审核**。真实性等级保持 **P2_TEACHING_APPROXIMATION**；不是正式宣传片，不是 `PHYSICS_VALIDATED`，不升级 Stage33 物理真实性等级，不启动 Stage34，不归档 Stage33。

## 1. 目标与边界

M6 只回答一个问题：**能否把 M1–M5 的真实求解器结果转换为可播放、可追溯、可被 Blender 继续消费的三维动态数据接口？**

允许：

- 60 帧真实 `solver.history` 快照，全部来自 `configs/example_m6_demo.json`。
- 物理时间与动画时间分离；垂直夸张只作显示。
- 侵蚀柱/沉积柱按本帧最大值归一化以便观察，但原始数值保留在 JSON 与 `userData`。

禁止：

- 不手写冰厚、不随机运动、不用 U 形谷贴图替代模拟。
- 不把冰面下降当基岩侵蚀；SMB、erosion_rate、delta_z_b 是独立通道。
- 不把概念沉积账本说成真实沉积动力学。
- 不把帧步进 MP4 说成实时录屏或正式成片。

## 2. 数据与复现

| 项 | 值 |
|---|---|
| 求解器配置 | `configs/example_m6_demo.json`（n=61，dx=100 m，t_end=12000 s，dt=200 s，M1–M5 全开） |
| 生成脚本 | `scripts/run_m6_demo.mjs` |
| 真实模拟输出 | `outputs/visualization/m6_demo_simulation.json` |
| 可视化载荷 | `outputs/visualization/m6_demo_visualization.json`（约 1.1 MB，60 帧） |
| schema | `stage33-visualization-v1`，见 `visualization/schema/VISUALIZATION_SCHEMA.json`；由 `schema_validator.mjs`（`stage33-jsonschema-lite-v1`）按 schema 解释执行验证 |
| 物理时间 | t=200 s → 12000 s |
| 动画时间 | 60 帧 × 0.2 s = 12 s；加速比 2400:1 |
| 中心冰厚 | 116.294 m → 81.719 m |
| 末期账本残差 | 冰 `-2.328e-10 m³`，碎屑 `-1.066e-14 m³` |
| 可视化载荷 SHA-256 | `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`（FIX-01 后两次生成一致；FIX-02 未改变物理场与载荷 SHA） |
| 确定性 | M1/full 双跑 `deterministic=true`；M6 载荷两次生成 SHA 一致 |

复现：

```bash
cd experiments/TerrainFoundation08
node scripts/run_m6_demo.mjs
node tests/run_all.mjs
node tests/m6_visualization.mjs
node tests/blender_static.mjs
node tests/m6_viewer_smoke.mjs
```

## 3. 浏览器场景

- 入口：`visualization/viewer/index.html`
- 脚本：`visualization/viewer/app.js`
- 依赖：本地 `visualization/viewer/vendor/three.module.js`（Three.js r160.1，来自仓库已有依赖，不联网）
- 必须通过本地 HTTP 打开，不能用 `file://`：

```bash
cd experiments/TerrainFoundation08
python -m http.server 8123
# 浏览器打开 http://127.0.0.1:8123/visualization/viewer/index.html
```

交互：

- 播放 / 暂停 / 时间轴拖动 / 0.25–4× 倍速。
- 垂直夸张 1–20×，默认 ×8；HUD 始终显示当前倍率。
- 通道开关：冰体、冰流箭头、SMB/ELA、侵蚀、沉积账本。
- 左键旋转、滚轮缩放、右键平移、重置视角。
- 当前帧原始数值面板：dt_ice、dt_ero、峰值冰厚、V_ice、V_transit、V_deposit、V_export。
- 自动化接口：`window.__viz.ready`、`setFrame(i)`、`getFrame()`、`getSceneInfo()`、`getError()`。

场景坐标约定：x=真实网格坐标；y=高程×显示夸张；z=展示宽度。相机按数据真实空间范围自动取景，避免冰体因米制尺度与默认相机尺度不匹配而离开画面。

## 4. Blender 接口

- 脚本：`visualization/blender/import_glacier.py`
- 读取同一 `stage33-visualization-v1` JSON，校验 schema 与 `truth_label`。
- 生成 `stage33_bedrock`、`stage33_ice` 网格，按帧插入顶点 keyframe。
- 保留 `acceleration_ratio`、物理时间、动画时间、概念沉积账本字段。

```bash
blender -b --python visualization/blender/import_glacier.py -- \
  outputs/visualization/m6_demo_visualization.json outputs/visualization/m6_demo.blend
```

当前环境 **Blender 未安装/未运行**；本轮交付的是可复用数据导入接口，不提供 Blender 渲染截图或跨引擎像素对照。

## 5. 验证证据

### 5.1 数据层（已通过）

`tests/m6_visualization.mjs`：9 组检查全 PASS（FIX-05 后口径，与 `outputs/m6_test_log.json` 一致）。

| 组 | 检查数 | 内容 |
|---|---:|---|
| M6-SCHEMA | 9 | 13 通道、单位、cell/face 布局、真实性标签、唯一身份源一致性 |
| M6-EXPORT | 12 | 真实求解器一致性、冰面/基底分离、侵蚀/消融分离、账本 |
| M6-INTERP | 5 | 插值边界与 `interpolated` 标记 |
| M6-REJECT | 1 | 5 类非法数据拒绝 |
| M6-BLENDER-DATA | 5 | Blender 导入所需文件/帧数/几何通道 |
| M6-SCHEMA-VALIDATOR | 5 | FIX-01 Schema 真正解释执行与负向拒绝 |
| M6-EXPORT-STRICT | 3 | FIX-01 缺失数据拒绝与合法零值契约 |
| M6-TIME-STRICT | 2 | FIX-01 时间序列与标记严格校验 |
| M6-FIX03-STRICT | 4 | FIX-03 逐通道来源策略与六项时间元数据 |

> 历史说明：原 5 组 / 29 项为 FIX-01 前口径；FIX-01/FIX-02/FIX-03 已增至 9 组。FIX-04/FIX-05 的新增边界测试位于 `tests/m6_dual_validation.mjs`（8 组），不在本专项入口内。

### 5.2 浏览器层（已通过）

`tests/m6_viewer_smoke.mjs`：**20/20 PASS**。真实启动 Chrome，加载本地 HTTP 服务与 Three.js 场景，逐项核对：

- 60 帧加载、P2 标签、零控制台错误。
- `setFrame(29)` 返回 JSON 与源文件逐字段一致；HUD 数值来自当前帧。
- 播放推进、暂停稳定、时间轴定位、倍速、垂直夸张。
- 通道关闭/恢复与场景对象计数一致；重建无运行时错误。
- 相机旋转、滚轮缩放、重置视角。
- 第 1/30/60 帧画布非空像素比例约 12%。
- 帧步进 MP4 生成成功（201026 B，30 帧，15 fps）。

完整报告：`outputs/visualization/viewer_evidence/m6_viewer_smoke.json` 与 `.md`。

### 5.3 证据文件

- `outputs/visualization/viewer_evidence/frame_000.png`
- `outputs/visualization/viewer_evidence/frame_029.png`
- `outputs/visualization/viewer_evidence/frame_059.png`
- `outputs/visualization/viewer_evidence/canvas_*.png`
- `outputs/visualization/viewer_evidence/m6_demo_frame_step.mp4`（**帧步进合成，非实时屏幕录制**）
- `outputs/visualization/viewer_evidence/mp4_frames/`（30 张源帧）

## 6. 全量回归口径

`node tests/run_all.mjs` 最新结果（FIX-05 后；`TASK-STAGE33-04` 本轮于 `2026-12-19T08:24:41.015Z` 复跑确认）：**64 项 = 61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN**。历史口径：FIX-02 后为 58 项 = 55 PASS / 3 NOT_RUN，FIX-03 后 61 项，FIX-04 后 63 项，FIX-05 后 64 项。

- `V12-BUELER-1D`：PASS，32 项检查，见 `STAGE33_V12_BUELER_VALIDATION.md`。
- `V12-CISM`：NOT_RUN，见 `STAGE33_V12_CISM_RESEARCH.md`。
- 原始占位 `V12`（Bueler/Glimmer 对照）：保持 NOT_RUN；**不得**因 Bueler 子项 PASS 而把原始 V12 整体改写为 PASS。
- M6 八组数据测试、Blender 两组静态/数据测试与 FIX-02 三组双端测试已并入全量回归；`BLENDER-IMPORT` 因 Blender 未安装为 NOT_RUN。

### 6.1 FIX-01 状态

- Schema 枚举/必需字段修正，并由本地锁定版验证器真正解释执行；负向 Schema 用例会被拒绝。
- 导出器不再静默补零；模块开启时缺字段/错长度/非有限值拒绝；模块关闭时仅按显式契约输出零值并写 `channel_sources`。
- 每帧新增 `source_step`、`channel_sources`、`grid.initial_bed_elevation_m`；载荷 SHA 随之更新。
- Blender 脚本修复基底前后排与冰体四排逐帧更新、拓扑检查、逐帧元数据和显式 FPS 映射；实际 Blender 导入 NOT_RUN。
- 修复报告：`STAGE33_FIX01_REPORT.md`。

### 6.2 FIX-02 状态

- 通道身份以 `visualization/schema/CHANNEL_IDENTITY.json` 为唯一事实源；Schema/导出器/Blender Python 不再持有互相矛盾的通道定义。
- JS 与 Python 双端独立执行同一严格校验；6 类共享 fixture、21 类非法输入与 3 组正向输入判断一致。
- Blender 本体仍未安装，实际导入 `NOT_RUN`；静态检查不能写成 Blender 导入通过。
- 修复报告：`STAGE33_FIX02_REPORT.md`。

## 7. 剩余工作 / 不作为

- 未做真实冰川数据标定与同化。
- Blender 本体未安装：实际导入 NOT_RUN，未做实渲染或跨引擎像素对照；已完成的是脚本静态检查与纯 Python 数据校验。
- 未做真实影视镜头、灯光、材质、成片 QC。
- 未关闭任何历史 GAP；未标记 `PHYSICS_VALIDATED`。
- 审核后仍需独立复核：Bueler 冰缘钉扎误差是否可接受、M6 显示归一化是否被误读为物理量。

## 8. 关联

`STAGE33_VISUALIZATION_DATA_CONTRACT.md`（M6 字段口径）｜`STAGE33_DATA_CONTRACT.md`（求解器数据契约）｜`STAGE33_V12_BUELER_VALIDATION.md`｜`STAGE33_V12_CISM_RESEARCH.md`｜`STAGE33_FIX01_REPORT.md`｜`STAGE33_TEST_REPORT.md`｜`STAGE33_GAP.md`
