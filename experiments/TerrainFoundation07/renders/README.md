# Stage 32 三维可视化说明

## 文件

- 页面：`stage32_dune_3d.html`（自包含单文件，439484 字节；sha256 `201f3ba6cd6066fdcbc575afe84e8c529e84099aa59d036e3af915fe1173b20e`）。
- 唯一数据源：`../data/stage32_visualization_payload.json`（schema `stage32-aeolian-visualization-v1`，载荷内哈希 `8e9fa5d6d48b3751f3c21612dfc953a8d4f9cad8c98f34f62fb2f50789e5baf4`，文件 sha256 `fbc9cc1a2895915fb33537e1613215b1a5401aadf24aefbb95bab56f27a2117d`）。
- 生成脚本：`../scripts/render_stage32_3d.mjs`；日志 `../logs/stage32_render.log`；跨引擎记录 `../validation/stage32_cross_engine_report.json`。

## 场景与数据

- 20×20 `cell_centered` 网格，`dx=10 m`、`dy=30 m`，范围 190×570 m；基底 20 m，合成高斯沙丘高 3 m、`sigma=2.2` 格；单一西风（来向 270°，输沙向东）。
- `u*=0.45 m/s`，`u*t=0.2303 m/s`，`L_s=10 m`，`ρ_bulk=1600 kg/m³`，`β=0.5`（合成教学闭合），`dt=300 s`，120 步（36000 s）。
- 快照 7 帧（step 0, 20, 40, 60, 80, 100, 120）；最终床面高程 20.000～22.851 m，最大沙层厚度 2.851 m。
- 质心位移 `(Δx, Δy)=(+0.3176, 0.0000) m`；账本：初始 27369.305 m³、最终 27178.485 m³、边界流出 190.820 m³、残差 2.91e−11 m³。

## 页面内容与交互

- 固定透视相机（Three.js `PerspectiveCamera(38)`，方位 `center+(340,−520,430)`，`up=(0,0,1)`）在 Node 侧做真实三维几何投影（`Vector3.project`）；浏览器用 Canvas 2D 矢量绘制投影后的 361 个四边形网格按深度排序。
- 时间滑块、播放/暂停、上一步/下一步；高程着色 / 输沙通量大小着色切换。
- 风向箭头、每帧通量方向/大小箭头、质心位置读数。
- 沿风向（j=10）与垂直风向（i=10）两条 1:1 真实米制剖面（无垂直夸张，`verticalExaggeration=1.0`）。
- 显示参数、质量账本、载荷完整 sha256 哈希与渲染日志摘要。
- 页面显著标注：**非 WebGL 光栅渲染**、**未运行 Blender**、教学尺度 `P2_EMPIRICAL_PROCESS` 限制。

## 证据等级（必须如实告知）

- 已执行：Three.js r160 真实几何投影、10/10 一致性检查（`P-01`～`P-08`、`V-01`～`V-02`）、客户端脚本静态语法检查（`node --check`）。
- 未执行：WebGL/GPU 光栅渲染、无头浏览器像素截图/像素级对照、Blender 运行与截图、Remotion 时间轴验证、跨引擎像素对照。
- `validation/stage32_cross_engine_report.json`：`engine.threejs.executed=true, mode='geometry_projection_in_node_to_canvas2d', webgl_raster_executed=false, revision='160'`；`engine.blender.executed=false`。

## 重新生成

```bash
cd experiments/TerrainFoundation07
node scripts/export_stage32_assets.mjs > logs/stage32_export.log 2>&1
node scripts/render_stage32_3d.mjs > logs/stage32_render_run.log 2>&1
```

每次重新导出都会更新 `generated_at_utc` 与载荷哈希，本页所列哈希随之变化；重生成后需同步更新 `README.md`、`STAGE32_VALIDATION.md`、`STAGE32_REPORT.md`、`evidence/EVIDENCE_INDEX.md` 与本文件中的哈希记录。
