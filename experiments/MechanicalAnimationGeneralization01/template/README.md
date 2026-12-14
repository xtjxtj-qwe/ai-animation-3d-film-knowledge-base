# 机械动画通用模板（Stage 12）

一套模块同时服务日内瓦槽轮与曲柄滑块两个三维场景。**没有**按机构复制整套工程：
两个机构共用同一个页面 `scene/index.html`、同一个帧驱动、同一个坐标适配器、同一个
对象注册表、同一个摄像机控制器、同一个 QA 入口。机构之间只替换「几何 + manifest」。

## 文件职责

| 文件 | 位置 | 作用 | 是否随机构变化 |
|---|---|---|---|
| `universal_frame_driver.js` | `../src/`（**单一实现**） | 绝对帧赋值、失败前置校验、快照/哈希 | 否 |
| `coordinate_adapter.js` | `template/` | 单位换算、机构平面基（basis）、轴角/Euler→四元数 | 否 |
| `scene_object_registry.js` | `template/` | 角色（REQUIRED_DYNAMIC / REQUIRED_STATIC / OPTIONAL / CAMERA）与逐帧完整性校验 | 否 |
| `camera_controller.js` | `template/` | 视角预设 + 由绝对帧号生成确定性轨道相机 | 否 |
| `timeline_controller.js` | `template/` | 帧号钳制/循环、时间↔帧、可复现随机帧抽样 | 否 |
| `mechanism_registry.js` | `template/` | 机构描述符注册表（不含几何、不含运动学） | 否 |
| `mechanism_scene_factory.js` | `template/` | renderer/scene/灯光/相机/注册表/驱动装配 | 否 |
| `hud_renderer.js` | `template/` | 按 manifest 声明的 `hud.readouts` 渲染读数（**无机构分支**） | 否 |
| `qa_runner.js` | `template/` | 通用确定性 QA + 调用机构自带检查 | 否 |
| `scene_manifest.js` | `../scene/`（**生成文件**） | 机构 id/标签/模块路径/数据文件名清单，页面据此动态装载 | 生成 |
| `mechanisms/<id>/geometry.js` | 机构目录 | 该机构的 Three.js 几何与零件装配 | **是** |
| `mechanisms/<id>/manifest.js` | 机构目录 | 角色表、basis、视角、HUD 读数声明、数据文件名、机构专有检查 | **是** |

页面与官方包装页都**不含机构名**：`scene/index.html` 只读 `scene_manifest.js` 并动态装载
该机构的 `geometry.js` + `manifest.js` + 数据文件；HUD 要显示哪些读数由 manifest 的
`hud.readouts` 决定（`{label, source, digits, unit}`，source 语法见 `hud_renderer.js` 头注释）。
`scripts/measure_reuse.py` 会扫描共享文件（去注释后）是否出现机构 id，出现即报错。

`template/universal_frame_driver.js` 不是第二份实现：它只是 Node 侧 re-export
（`module.exports = require('../src/universal_frame_driver.js')`），浏览器页面直接加载
`../src/universal_frame_driver.js`。这样避免"两份驱动器"。

## 数据契约（`mechanical_animation_frame_v2`）

```json
{
  "frame_index": 48, "time_s": 2.0,
  "mechanism": {
    "mechanism_id": "slider_crank_inline",
    "parts": {
      "drive_crank": {
        "role": "moving",
        "position_m": [0, 0, 0],
        "rotation_axis": [0, -1, 0],
        "angle_rad": 4.18879
      }
    }
  },
  "camera": { "enabled": true, "position_m": [...], "look_at_m": [...], "fov_deg": 42 }
}
```

- `position_m` 是**机构坐标系**下的位置，单位米；`rotation_axis` 是机构坐标系下的单位轴。
- 坐标适配器负责 机构坐标系 → Three.js：`basis` 声明机构 +X/+Y/+Z 在 Three 中的像。
- 兼容旧格式：`rotation_rad: [x,y,z]`（Euler）仍被接受，与 Stage 11 等价（有测试）。

## 新增一个机构（五步）

1. 选一个**已验证**的运动学模块（纯函数/可对任意角度求值）。
2. 写 `scripts/export_<id>_frames.py`：调用该模块，输出上面的 v2 帧数据到
   `scene/<id>_data.js`（`window.<ID>_DATA`）与 `validation/data/<id>_frames.json`。
3. 写 `template/mechanisms/<id>/geometry.js`：`build(data) -> {root, objects, geometry_report}`，
   每个运动零件必须是独立 `Object3D`，并以**自身局部原点**为旋转中心。
4. 写 `template/mechanisms/<id>/manifest.js`：`roles`、`basis`、`views`、`data_file`、
   `hud`（`title/subtitle/legend/readouts`）、`checks`。
5. 跑 `node scripts/build_scene_manifest.mjs` 重新生成 `scene/scene_manifest.js`，然后
   `index.html?mechanism=<id>` 即可运行；`?mode=test` 直接跑通用 QA。
   **不需要**改页面、驱动、适配器、工厂、QA、摄像机或时间轴。

**不需要**改驱动、坐标适配器、工厂、QA、摄像机或时间轴。

## 依赖

- `three.min.js`：复用仓库内已 vendor 的 Stage 11 副本
  （`experiments/Mechanical3DRenderingHyperFrames01/src/three.min.js`），不重复入库。
  移植到别处时把它一起复制到页面同级目录即可。
- 唯一"构建步骤"是 `scripts/build_scene_manifest.mjs`：它真正执行每个 `manifest.js`
  （假注册表捕获注册结果）生成清单，id/标签/数据文件名不会与运行时不一致；无 bundler、
  无网络请求。

## 已知限制

- 几何是程序化教学级模型，不是 CAD 模型；不做接触/公差/强度验证。
- 运动数据来自已验证运动学模块；本模板不负责动力学与真实摩擦。
- 浏览器截图渲染（每帧一次 `--screenshot`）不是连续仿真，得不到亚帧信息。
