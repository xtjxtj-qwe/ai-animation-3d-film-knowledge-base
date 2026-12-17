# Stage31 renders 目录说明（REVIEW-FIX-05 / FIX-06 更新）

## 可查看的三维验证结果

- `stage31_terrain_3d.html`：可**直接在浏览器打开**的坡面三维验证页（同源数据），含：
  - 原始坡面与松弛后坡面（固定相机视角对照）；
  - FS 安全系数色带（科学派生色，不改原始字段）；
  - 源区 S / 路径 P / 堆积 D 分层标记；
  - 两条剖面（before/after 折线对照）；
  - 参数与质量账本、8 项一致性检查。
- 唯一数据来源：`../data/stage31_visualization_payload.json`（`sourceDataHash_sha256` 与 payload 内网格哈希一致）。

## 生成方式（可复现）

```bash
cd experiments/TerrainFoundation06
node scripts/render_stage31_svg.mjs
```

- 引擎：**Three.js r160**，复用仓库内既有 `artifacts/TC-001/node_modules/three/build/three.module.js`（未安装新包）。
- 使用 Three.js `PerspectiveCamera` + `Vector3.project()` 做真实三维几何投影、相机空间深度排序与面片着色，输出 SVG 嵌入 HTML。
- Node `v22.23.4`；运行日志：`../logs/stage31_render.log`（含引擎版本、数据来源、8/8 一致性检查）。
- 一致性检查 P-01～P-06、V-* 全 PASS；40 面片/视图。
- FIX-06 实跑核验：脚本退出码 0；`three_revision=160`；8/8 CHECK PASS；HTML 内嵌完整 `sourceDataHash_sha256`，与 `../data/stage31_visualization_payload.json` 和 `../logs/stage31_render.log` 一致（`412465db…`）。

## 真实性边界（不得误读）

- 这是 **Three.js 几何投影**，**不是 WebGL / GPU 光栅渲染，也不是 Blender 渲染**。
  - 本机 `blender` 不可用；无浏览器 CLI / headless WebGL；未安装任何第三方包。
  - 因此该项标记为：**三维几何投影验证已完成；Blender/WebGL 实际引擎光栅渲染未完成（环境阻碍，非伪造）**。
- 色带与标记是**派生显示层**，`scientific_data_modified_by_display=false`；颜色/剖面不得作为质量守恒证据，账本与 JSON 才是。
- 证据分层：数值测试 86/86（`node tests/run_all.mjs`）证明公式/账本/负向输入；本页仅证明 Three.js 几何投影与同源数据一致；WebGL/Blender 光栅渲染和物理验证均未完成，四类证据不得互替。
- `../validation/stage31_cross_engine_report.json` 保留修正前静态检查记录（`blender_executed=false`、`threejs_executed=false`），未篡改历史证据；本次 HTML 投影为新证据，单独记录。
- `../scripts/verify_blender.py`：后续 Blender 可用时的只读校验脚本（本阶段未运行）。

## 修正前状态（保留）

修正前本目录无渲染截图/视频；当时仅有同源 JSON 与静态字段检查。本次按 REVIEW-FIX-05 补充可查看三维投影页，与静态检查并列，均不宣称物理验证。
