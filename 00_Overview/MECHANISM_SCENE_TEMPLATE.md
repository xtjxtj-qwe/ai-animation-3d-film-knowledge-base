# 机械动画场景模板（Stage 12）

> 证据等级：**VERIFIED（两机构同模板实跑 + 自动 QA）**
> 位置：`experiments/MechanicalAnimationGeneralization01/template/`
> 场景页：`experiments/MechanicalAnimationGeneralization01/scene/index.html`（**一个页面服务全部机构**）

## 1. 结构

```
src/universal_frame_driver.js          绝对帧赋值 + 完整性校验（单一实现）
template/
  coordinate_adapter.js                单位 / 机构平面基 / 轴角↔四元数
  scene_object_registry.js             角色注册 + 逐帧校验
  camera_controller.js                 视角预设 + 绝对帧号轨道相机
  timeline_controller.js               帧号钳制、时间↔帧、可复现随机帧
  mechanism_registry.js                机构描述符注册表（无几何、无运动学）
  mechanism_scene_factory.js           renderer/scene/灯光/相机/注册表/驱动装配
  hud_renderer.js                      按 manifest 声明的 readouts 渲染读数（无机构分支）
  qa_runner.js                         通用确定性 QA + 调用机构自查
  README.md                            移植说明
  mechanisms/<id>/geometry.js          该机构的 Three.js 几何（机构专有）
  mechanisms/<id>/manifest.js          角色表 / basis / 视角 / data_file / HUD 读数 / 机构专有检查
scene/index.html                       唯一场景页，按生成清单装载机构（不含机构名）
scene/scene_manifest.js                **生成**的机构清单（id / 标签 / 模块路径 / 数据文件）
scripts/build_scene_manifest.mjs       生成 scene_manifest.js（执行各 manifest 捕获注册结果）
scripts/export_<id>_frames.py          调用已验证运动学模块导出 v2 帧数据
scripts/measure_reuse.py               复用度量 + 共享代码机构字面量扫描
```

`template/universal_frame_driver.js` 只是 Node 侧 re-export，**不是第二份实现**：
`module.exports = require('../src/universal_frame_driver.js')`，浏览器直接加载 `../src/...`。

## 2. 坐标平面基（这是最容易出错的地方）

不同阶段的机构模块用不同的机构平面。模板不假设"轴就是 Three 的轴"，
而是让每个机构 manifest 声明自己的基：

| 机构 | 机构平面 / 旋转轴 | basis | 映射 |
|---|---|---|---|
| 日内瓦槽轮（Stage 6/10） | XY 平面 / 绕 +Z | `mech_xy_axis_z` | `three = (x, y, z)` |
| 曲柄滑块（Stage 5） | XZ 平面 / 绕 −Y | `mech_xz_axis_neg_y` | `three = (x, −z, y)` |

`basis` 是三个基向量的像。适配器断言 `det = +1`（真旋转），镜像（det = −1）会被
`isProperRotation()` 拒绝——这是"曲柄反向转"这类错误的根因防护。
测试 `basis_reflection_rejected` 用一个交换基（det = −1）证明能被挡住。

## 3. 复用度量（可核对的计算方式）

口径由脚本固化，可复算：`python experiments/MechanicalAnimationGeneralization01/scripts/measure_reuse.py`
（输出 `validation/reuse_metrics.json`）。它同时扫描共享文件**去掉注释后**是否出现机构 id，
出现即视为"共享代码里藏了机构分支"。

两机构共用文件（同一路径、同一文件被两个场景加载）：

| 文件 | 行数 |
|---|---|
| `coordinate_adapter.js` | 250 |
| `scene_object_registry.js` | 210 |
| `qa_runner.js` | 195 |
| `scene/index.html`（唯一页面，清单驱动） | 178 |
| `universal_frame_driver.js` | 170 |
| `mechanism_scene_factory.js` | 100 |
| `hud_renderer.js` | 98 |
| `timeline_controller.js` | 69 |
| `mechanism_registry.js` | 54 |
| `camera_controller.js` | 50 |
| `universal_frame_driver.js`（Node re-export 指针） | 9 |
| **共享合计** | **1383** |

机构专有：

| 机构 | geometry | manifest | 小计 | 含导出脚本 |
|---|---|---|---|---|
| 日内瓦槽轮 | 182 | 125 | 307 | 432（+125） |
| 曲柄滑块 | 153 | 126 | 279 | 477（+198） |

按"场景运行时代码"计：

- 日内瓦：`1383 / (1383 + 307) = 81.8%` 共享
- 曲柄滑块：`1383 / (1383 + 279) = 83.2%` 共享

按"含数据导出层"计：

- 日内瓦：`1383 / (1383 + 432) = 76.2%`
- 曲柄滑块：`1383 / (1383 + 477) = 74.4%`

口径说明：只统计本模板相关源码的物理行数（`wc -l`），**不含**第三方 `three.min.js`
（655 KB，仓库内仅一份，两场景共用同一文件，未复制）、不含测试与文档、不含导出的帧数据 JSON、
不含生成的 `scene_manifest.js`（无逻辑的元数据）。"共享"的定义是**同一路径的同一文件被两个
场景加载**，不是内容相似的两份拷贝；`template/universal_frame_driver.js` 是 9 行 re-export
指针，脚本单独列出并断言其不含实现。

> 为什么第二机构的口径更高（83.2% > 81.8%）：日内瓦的 manifest 多了 6 条机构专有检查
> （分度/停歇语义），曲柄滑块的专有检查更短。两者专有代码都只落在 geometry + manifest 上，
> 共享层零改动。

## 4. 新增机构的五步

1. 选一个已验证、可对任意角度求值的运动学模块（纯函数优先）。
2. 写 `scripts/export_<id>_frames.py`：只做"调用 + 重排成 v2 帧数据"，不重写公式。
3. 写 `geometry.js`：`build(data) -> { root, objects, geometry_report }`；
   每个运动件的局部原点必须放在它自己的旋转中心上。
4. 写 `manifest.js`：`roles`、`basis`、`views`、`data_file`、`hud`（含 `readouts`）、`checks`。
5. `node scripts/build_scene_manifest.mjs` 重新生成 `scene/scene_manifest.js`，
   访问 `?mechanism=<id>`；`?mode=test` 直接跑通用 QA。

不需要改：场景页、驱动器、坐标适配器、注册表、工厂、时间轴、摄像机、HUD、QA 入口。
"显示哪些读数"由 manifest 的 `hud.readouts` 声明，页面只做通用解析与格式化。

## 5. 已验证的运行方式

```bash
# 单帧（任意帧号，绝对定位）
chrome --headless=new --window-size=1280,720 --dump-dom \
  "file:///.../scene/index.html?mechanism=slider_crank_inline&frame=48"

# 通用 QA（返回机器可读 JSON）
chrome --headless=new --dump-dom ".../scene/index.html?mode=test&mechanism=geneva_external_4slot"

# 逐帧渲染 + 合成
python experiments/MechanicalAnimationGeneralization01/scripts/render_samples.py
```

## 6. 边界

- 程序化教学级几何，非 CAD；不做接触/公差/强度校核。
- 运动学来自各阶段已验证模块；模板本身不做动力学。
- 唯一构建步骤是生成 `scene_manifest.js`；无 bundler、无网络请求；`three.min.js` 来自仓库内已 vendor 的副本。
- 清单是**生成物**：手改会在下次生成时被覆盖，且 `runtime.errors` 会因 id/数据文件不一致而暴露。
