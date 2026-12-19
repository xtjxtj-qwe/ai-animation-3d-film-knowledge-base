# Stage34 Three.js 动态海岸可视化（Gate 5）

> 任务：`TASK-STAGE34-01`｜日期：2026-12-19｜真实性：P2_EMPIRICAL_PROCESS（表达层不提升过程等级）

## 1. 数据源与同源性

- 可视化**只读消费** `outputs/*.json`（由 `src/simulate.js` 导出，符合 `stage34-coastal-v1` 契约）；可视化代码中无任何物理计算。
- 主视图用 `example_viz_short.json`（1000 m 短岸段，41 单元 × 25 m，真实 SI 尺度，**纵横比可读，无垂直夸张/镜头遮掩**）；全岸段与波向变化数据可切换。
- 输沙箭头取自 `transport.Q_bulk`（模型真实输出）；波浪动画仅为视觉表达，**不作为输沙计算证据**。

## 2. 展示要素与交互

| 要求 | 实现 |
|---|---|
| 岸线初始/演进位置 | 顶点色条带按 `shoreline.xs` 逐帧重建（海/滩/陆三色） |
| 沙滩横剖面 | "横剖面视图"开关叠加 `beach_profile` 折线 + 海平面线 |
| 波浪传播方向 | 波浪水面波动（视觉）+ 面板显示 `alpha_b_deg` |
| 沿岸输沙方向/强度 | 锥体箭头，方向/长度来自 `Q_bulk` 符号与量值 |
| 侵蚀/沉积区域 | 红/绿方块标记来自 `shoreline.erosion` / `deposition`（模型 dxs） |
| 时间轴 | 帧滑块 + 播放/暂停/上一步/下一步/速度（1×/2×/4×） |
| 质量收支面板 | 显示 `sediment_ledger` 初始/边界/侵蚀/淤积/误差/最终 |
| 相机 | 鼠标拖动旋转、滚轮缩放、右键平移 |
| 真实性与限制 | 顶部 P2/未标定/非工程标签 + 面板 limitations 全文 |

## 3. 浏览器烟测（机器可读）

执行：本地静态服务器 + 真实 Chromium（agent-browser 0.45.1 / Chrome 159）。结果记录于 `evidence/viz_qa.json`。

- 页面加载：`window.__STAGE34_READY__=true`，`canvas` 存在，`err` 面板为空（无页面错误）。
- 数据一致性：面板 `Hs=1.50 m / T=8.0 s`、`alpha_b=45.0°`、`Q=0.13456 m³/s` 与 `outputs/example_viz_short.json` 第 1 帧字段一致；质量收支 `V_erosion=V_deposition`，`V_error=0.000000`。
- 交互：点击"下一步"帧从 1/20→2/20；切换横剖面视图；数据集切换（波向变化）成功。
- 截图证据：`evidence/viewer_main.png`（主视图，海岸条带/箭头/面板清晰可见）、`evidence/viewer_profile.png`（剖面视图）。

## 4. 禁止事项核对

- 未用波浪 Shader/滚动纹理伪装岸线侵蚀；波浪波动仅表达波浪，输沙箭头来自模型 Q。
- 未用垂直夸张、镜头透视或隐藏边界掩盖几何错误；短岸段是真实 SI 尺度配置（写在数据 metadata）。
- 视觉层不修改任何物理输出；模型限制全文在页面可见。
