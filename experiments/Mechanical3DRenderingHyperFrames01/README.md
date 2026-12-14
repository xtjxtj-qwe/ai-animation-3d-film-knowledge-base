# 第十一阶段 · 真实三维机械动画与 HyperFrames 官方运行时验证

## 快速开始

```bash
# 1. 从 stage-10 帧接口导出 144 帧数据（不改公式）
python scripts/generate_scene_data.py

# 2. 坐标适配器单测
node validation/test_coordinate_adapter.js

# 3. 浏览器内三维确定性测试 + 10 帧独立进程 + 三视角图
python validation/run_3d_validation.py tests
python validation/run_3d_validation.py views

# 4. 逐帧渲染 + 合成（约 6 分钟，144 次 headless Chrome）
python validation/run_3d_validation.py render
ffmpeg -framerate 24 -i renders/frames/frame_%04d.png -c:v libx264 -crf 18 renders/geneva_3d_6s.mp4

# 5. 自动 QA
python qa/run_qa.py
```

## 目录

| 路径 | 内容 |
|---|---|
| `src/` | Three.js 场景、坐标适配器、帧驱动、几何、页面 |
| `scene/` | 对象注册表、stage-10 帧数据 |
| `knowledge/` | 坐标适配研究、HyperFrames 官方运行时验证 |
| `validation/` | 测试脚本与结果、交付报告 |
| `renders/` | 6s MP4、联系表、8 关键帧、3 视角、144 逐帧 |
| `qa/` | 自动 QA + 人工审片记录 |
| `template/` | 可复用模板（5 步接入新机构） |

## 关键事实

- 机械运动只来自 `experiments/MechanicalAnimationTimeline01/reusable/frame_interface.py`；本目录无第二套运动学。
- Three.js 0.160.1 来自本地 `artifacts/TC-001/node_modules/three`，未下载。
- 官方 HyperFrames 验证在独立目录 `../HyperFramesRuntimeValidation01/`；**官方 render 被沙箱阻断**，样片来自自研确定性渲染，详见 `validation/PHASE11_DELIVERY_REPORT.md`。
- 自动 QA 23/23 PASS；浏览器 11/11；独立进程 10/10。

## 边界

教学级程序化几何，非 CAD；运动学可行 ≠ 工程可行；自动 QA 不替代人工观看。
