# MechanicalAnimationTimeline01 · Stage 10

确定性机械动画帧计算、组件目录与自动 QA。**不含任何第三方依赖安装**。

## 目录

| 路径 | 内容 |
|---|---|
| `reusable/frame_interface.py` | `evaluate_frame(frame_index, fps, animation_config)` |
| `schema/frame_schema.json` | 帧状态 JSON Schema（draft-07） |
| `validation/MECHANISM_SELECTION.md` | 机构选择理由（外日内瓦槽轮，100 PASS 证据） |
| `validation/test_frame_interface.py` | 17 项帧接口测试 |
| `catalog/` | 组件 schema + 14 个元数据示例 + 检索/组合工具 |
| `qa/run_qa.py` | 自动 QA 入口，输出 JSON + Markdown |
| `REMOTION_VS_HYPERFRAMES.md` | 路线对比与五个决策问题 |

## 最小示例

```bash
python experiments/MechanicalAnimationTimeline01/reusable/frame_interface.py
python experiments/MechanicalAnimationTimeline01/validation/test_frame_interface.py
python experiments/MechanicalAnimationTimeline01/scripts/test_catalog.py
python experiments/MechanicalAnimationTimeline01/qa/run_qa.py
```

```python
import sys
sys.path.insert(0, "experiments/MechanicalAnimationTimeline01/reusable")
from frame_interface import evaluate_frame

state = evaluate_frame(96, 24)
print(state["mechanism"]["phase"])                # dwell
print(state["mechanism"]["parts"]["geneva_wheel"]["rotation_rad"])
print(state["mechanism"]["state_hash"])           # 同帧恒定
```

## 接口约束

- 输入：`frame_index`（非负整数）、`fps`（>0）、`animation_config`（可覆盖机构/帧率/总帧数/转速/摄像机）。
- 输出：`time_s`、机械输入状态、所有部件的 `position_m` / `rotation_rad`、运动参数、`phase`、独立 `camera`、`evidence_level`、`state_hash`。
- 禁止：上一帧状态、累计 delta、墙钟、随机数、播放速度依赖。
- 机械运动复用 `experiments/MechanicalGenevaDrive01/reusable/geneva_motion.py`；本目录不复制运动学公式。
- `camera` 与 `mechanism` 分离；开关摄像机不改变机械字段。

## 测试与证据

- 帧接口 17/17 PASS：144 顺序、20 随机、10 重复、静止件、dwell 静止、方向、跳变、摄像机独立性。
- 组件目录 10/10 PASS：schema、12 类覆盖、4 组检索、依赖闭合组合、UNVERIFIED 警告。
- 自动 QA：见 `qa/qa_report.json`（运行 `run_qa.py` 后生成）。

## 已知限制 / 失败案例

1. **官方 HyperFrames 未安装**：用户明确拒绝第三方依赖。`lint/check/snapshot/render` 未运行，QA 中记 SKIPPED，不得写 PASS。
2. **运动学边界**：理想外啮合，无接触/冲击/间隙/摩擦/惯性/动力学；工程可行性未验证。
3. **呈现层 APPROXIMATION**：DOM 坐标与尺寸为视觉近似，不是 CAD 包络。
4. **组件 `audio.click_track` UNVERIFIED**：未接实际音频，禁止声称音画同步已验证。
5. **自动 QA 不替代人工观看**：必须查看 `HyperFramesSeekableAnimation01/renders/contact_sheet.png`。
