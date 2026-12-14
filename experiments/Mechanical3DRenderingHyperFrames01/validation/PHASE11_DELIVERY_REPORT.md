# 第十一阶段交付报告：真实三维机械动画与 HyperFrames 官方运行时验证

> 功能提交 SHA：`f6a5d948418ab06634e5da53c0dfd41f3f89d97d`

## 基本信息

- 分支：`learning/mechanical-3d-rendering-hyperframes-runtime-01`
- 基础提交：`2943dd77dc682d32741e7463135fdd423761866b`（第十阶段功能提交）
- 定位：真实三维场景学习 + 官方框架最小验证 + 技术样片
- 未修改 main、未覆盖前十阶段文件、未合并；未跟踪 `.miora` 未触碰

## 一、总览结论

| 目标 | 结论 |
|---|---|
| 真实 Three.js 三维槽轮场景 | 完成：底座/输入轴/曲柄/销/输出轴/4 真实槽口槽轮/轴线/支撑，全部为 BufferGeometry |
| 运动数据来源 | 仅 `frame_interface.py`（stage-10），JS 无第二套运动学 |
| 三维确定性 144 帧 | 通过：浏览器 11/11、独立进程 10/10、matrixWorld 回读 |
| 摄像机与机械隔离 | 通过：改摄像机机械哈希不变 |
| 官方 HyperFrames CLI | 部分通过：version/doctor/init/lint/check/snapshot/负面测试 PASS；**render 被环境阻断** |
| 官方 Three.js 组合 | snapshot 级通过（真实三维 + 乱序重复像素一致）；官方 render MP4 未完成 |
| 6s 样片 | 由自研确定性逐帧渲染产出（明确标注非官方 render） |
| 可复用模板 | 完成 |

**阶段结论：部分通过（PARTIAL）**。官方 render 被沙箱 `reg.exe` 黑名单 + Chrome GPU 进程崩溃阻断，按安全策略不可绕过；不声称官方集成完成，也不因此否定已通过的 Three.js 三维验证。

## 二、测试结果

| 项目 | 结果 |
|---|---|
| 坐标适配器单测 | 10/10 PASS |
| 浏览器三维确定性 | 11/11 PASS（144 唯一、20 随机、10 重复、dwell 分圈静止、静止件恒定、matrixWorld 有限、相机隔离） |
| 独立 Chrome 进程 | 10 帧 ×2，10/10 `transform_hash` 一致 |
| 自动 QA | 23/23 PASS / 0 FAIL / 0 SKIPPED |
| 官方 `check official --json` | `ok:true`，lint/runtime/layout 0 error、0 warning |
| 官方负面测试 | 2 error + 1 warning（缺 `__timelines`、缺 `data-duration`），检测有效 |
| 官方乱序重复帧 | `--at 4,1,4`：4s 首末像素完全一致（`bbox=None`），与 1s 不同 |
| 官方 render | FAIL（环境阻断，非 composition 错误） |

## 三、交付物

### 实验目录
- `experiments/Mechanical3DRenderingHyperFrames01/`
  - `src/`：coordinate_adapter.js / geneva_geometry.js / scene_builder.js / frame_driver.js / index.html / three.min.js（本地复用 0.160.1）
  - `scene/object_registry.json`、`scene/geneva_data.js`（144 帧，来自 stage-10）
  - `knowledge/`：COORDINATE_AND_TRANSFORM_ADAPTER.md、HYPERFRAMES_RUNTIME_VALIDATION.md
  - `validation/`：coordinate_adapter_results.json、3d_determinism_results.json、independent_process_results.json、run_3d_validation.py、generate_scene_data.py、webgl_probe.html
  - `renders/`：geneva_3d_6s.mp4、contact_sheet.png、keyframes/8 张、views/3 张、frames/144 张
  - `qa/`：qa_report.json、QA_SUMMARY.md、MANUAL_VISUAL_REVIEW.md、run_qa.py
  - `template/`：README.md、project_config.example.json、object_registry.example.json、frame_state_contract.md、QA_CHECKLIST.md

- `experiments/HyperFramesRuntimeValidation01/`
  - `package.json` + `package-lock.json`（hyperframes@0.10.43 精确版本；node_modules 由 .gitignore 排除）
  - `minimal/`：官方 init 最小项目
  - `official/`：官方 Three.js composition + snapshots + check 报告
  - `negative_missing_timing/`：受控负面样本
  - `validation/OFFICIAL_RUNTIME_RESULTS.json`：全部命令与结果（含失败原因）

### 正式知识文档（00_Overview/）
1. `THREEJS_MECHANICAL_SCENE_ADAPTER.md`
2. `COORDINATE_AND_TRANSFORM_ADAPTER.md`
3. `HYPERFRAMES_RUNTIME_VALIDATION.md`
4. `MECHANICAL_3D_FRAME_DRIVING.md`

## 四、5 个关键问题的回答

1. **运动数据是否真来自已有模块？** 是。`generate_scene_data.py` 直接 import stage-10 `evaluate_frame()`；JS 只做坐标转换与绘制。
2. **是否真三维而非 CSS 2D？** 是。Three.js BufferGeometry + `matrixWorld` 回读；三视角检查有厚度、轴、底板透视。
3. **是否真自动/随机帧驱动？** 是。144 顺序唯一、20 随机与顺序基线一致、10 重复含干扰帧仍一致、10 帧跨独立 Chrome 进程一致。
4. **官方 HyperFrames 是否完成？** 部分。CLI/QA/snapshot/负面测试真实通过，Three.js 组合在 snapshot 级正确；官方 render 被环境阻断，未完成 MP4。
5. **摄像机与机械是否分离？** 是。测试证明改摄像机不改变机械 Transform 哈希；机械帧数据不含摄像机驱动机械的字段。

## 五、诚实边界

- 官方 render 阻断原因：Chrome GPU 进程连续崩溃（exit_code=5）+ 沙箱阻止 `reg.exe`（Program Blacklist，不可批准/绕过）。已尝试 `--no-browser-gpu`，同样失败；按安全策略不再重试。
- 官方 Three.js 验证只做到 snapshot 级；没有官方 render 视频，不能声称"官方渲染完成"。
- 样片 `geneva_3d_6s.mp4` 是自研路径（headless Chrome 逐帧 + FFmpeg），不是官方 HyperFrames 输出。
- 几何为教学级程序化模型：无 CAD 公差、无接触求解、无连续碰撞；dwell 由运动学保证。
- 自动 QA 不替代人工观看；人工审片见 `qa/MANUAL_VISUAL_REVIEW.md`。
- 未安装 Skills、未改全局环境、未下载无关依赖；node_modules 仅存本地并由 .gitignore 排除。

## 六、下一阶段建议

1. 在允许 `reg.exe` 与 GPU 的环境重跑官方 `render`，与自研 144 帧逐像素对比。
2. 把官方 `check` 纳入知识库交付前质量闸门（负面检测能力是自研 QA 缺失的）。
3. 扩展对象注册表到第二个机构（曲柄滑块或棘轮），验证模板真正可复用。
4. 增加真实销-槽接触几何检查（当前仅形状 + 厚度 + 运动学 dwell）。
5. 建立同环境 Remotion / HyperFrames / 自研 的渲染基准（当前 UNVERIFIED）。
