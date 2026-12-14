# 三维机械动画生产模板（Stage 11）

目标：新增一个机构时只做 5 件事，不重建整套工程。

## 5 步接入

1. **选运动模块**：已有的 `evaluate_frame(frame_index, fps, config)` 实现（如 stage-10 `frame_interface.py`），输出必须符合 `frame_schema.json`（`mechanism.parts.<id>.{role,position_m,rotation_rad}`）。
2. **提供几何**：在 `src/<mechanism>_geometry.js` 用 Three.js 程序化建模；旋转中心放在对象局部原点；导出对象注册表。
3. **建立映射**：把帧状态里的 `part id` 映射到 `Object3D.id`，写入 `scene/object_registry.json`。所有被驱动对象挂在未旋转的 `mechanismRoot` 下。
4. **配置镜头**：在 `src/scene_builder.js` 的 `VIEWS` 增加视角；摄像机由 `applyCameraState()` 独立控制。
5. **执行测试与渲染**：跑坐标适配器测试 → 浏览器确定性与 matrixWorld 测试 → QA → 逐帧渲染 → 合成。

## 目录职责

```
template/
  project_config.example.json   # 项目级配置（机构、fps、帧数、镜头、视觉）
  object_registry.example.json  # part id -> Object3D 映射，含装配/动画父级说明
  frame_state_contract.md       # 帧状态字段契约（必须满足才能接入）
  QA_CHECKLIST.md               # 每次新增机构必须执行的检查
```

## 复用现有模块（不要复制）

| 能力 | 复用文件 |
|---|---|
| 坐标/单位/TRS 转换 | `../src/coordinate_adapter.js` |
| 绝对帧驱动 + 快照 + 哈希 | `../src/frame_driver.js` |
| 场景/相机/灯光初始化 | `../src/scene_builder.js` |
| 帧状态导出 | `../scripts/generate_scene_data.py`（改机构只需改 import 与 spec） |
| 浏览器驱动与逐帧渲染 | `../validation/run_3d_validation.py` |
| 自动 QA | `../qa/run_qa.py` |

## 硬性规则

- 机械运动只来自 `evaluate_frame()`；禁止在 JS 里写第二套运动学。
- 禁止 delta time 累计推进机械；渲染循环只负责 `renderer.render()`。
- 禁止把销作为曲柄的旋转子对象；销位置用帧状态里的绝对笛卡尔坐标。
- 静止件变换每帧覆盖为绝对固定值，不依赖"没人动过它"。
- 摄像机与机械状态分开读写；测试必须证明开关摄像机不改变机械哈希。
- 没有 144 帧顺序 + 20 帧随机 + 10 帧重复 + 10 次独立进程测试，不得声称确定性。

## 已知边界

- 本模板解决"确定性帧驱动 + 真实三维几何 + 独立摄像机"，不解决动力学、接触力、装配公差。
- 官方 HyperFrames 集成状态见 `../knowledge/HYPERFRAMES_RUNTIME_VALIDATION.md`；未验证时不得把自研驱动称为官方方案。
