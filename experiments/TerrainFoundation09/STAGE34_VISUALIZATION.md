# Stage34 Three.js 动态海岸可视化（Gate 5）

> 任务：`TASK-STAGE34-01`｜日期：2026-12-19｜真实性：P2_EMPIRICAL_PROCESS（表达层不提升过程等级）

## 1. 数据源与同源性

- 可视化**只读消费** `outputs/*.json`（由 `src/simulate.js` 导出，符合 `stage34-coastal-v1` 契约）；可视化代码中无任何物理计算。
- 主视图用 `example_viz_short.json`（1000 m 短岸段，41 单元 × 25 m，真实 SI 尺度，**纵横比可读，无垂直夸张/镜头遮掩**）；FIX-F 新增 `example_viz_wave155.json`、`example_viz_wave205.json`、`example_viz_flux.json`，用于波向翻转与剖面位移烟测。
- 输沙箭头（金色）取自 `transport.Q_bulk`（模型真实输出）；波向箭头（浅蓝）与波纹相位来自当前帧 `theta_wave_deg`，两者对象与颜色均分离。波浪动画仅为视觉表达，**不作为输沙计算证据**。

## 2. 展示要素与交互

| 要求 | 实现 |
|---|---|
| 岸线初始/演进位置 | 顶点色条带按 `shoreline.xs` 逐帧重建（海/滩/陆三色） |
| 沙滩横剖面 | "横剖面视图"叠加 `beach_profile` 折线 + 海平面线，并应用 `shoreline_shift_m`；显示缩放水平 ×2/垂直 ×3 只在 UI/QA 记录，不写回模型 |
| 波浪传播方向 | 浅蓝 `ArrowHelper` 来自 `theta_wave_deg`；波纹相位沿波向推进；面板显示 `theta_wave_deg` 与 `alpha_b_deg` |
| 沿岸输沙方向/强度 | 锥体箭头，方向/长度来自 `Q_bulk` 符号与量值 |
| 侵蚀/沉积区域 | 红/绿方块标记来自 `shoreline.erosion` / `deposition`（模型 dxs） |
| 时间轴 | 帧滑块 + 播放/暂停/上一步/下一步/速度（1×/2×/4×） |
| 质量收支面板 | 显示 `sediment_ledger` 初始/边界/侵蚀/淤积/误差/最终 |
| 相机 | 鼠标拖动旋转、滚轮缩放、右键平移 |
| 真实性与限制 | 顶部 P2/未标定/非工程标签 + 面板 limitations 全文 |

## 3. 浏览器烟测（机器可读）

执行：本地静态服务器 + 真实 Chromium（playwright-cli）。结果记录于 `evidence/viz_qa.json`，详细状态见 `evidence/viz_qa_fix01.json`。**13/13 PASS**。

- 页面加载：`window.__STAGE34_READY__=true`；最终控制台 0 错误、0 警告（初次仅 favicon 404，重载后消失）。
- 数据一致性：面板字段来自当前帧；逐帧账本一致性由 DC1/FA5 覆盖。
- FIX-F 波向：`example_viz_wave155.json` → `theta_wave_deg=155`、波向视图向量 `z=+0.4226`、`Q=+0.1031`；`example_viz_wave205.json` → `theta_wave_deg=205`、`z=-0.4226`、`Q=-0.1031`。波向翻转与 Q 符号翻转相互独立，切换数据集后状态更新。
- FIX-F 剖面：`example_viz_flux.json` 第 5 帧 `profile_shift_m=-0.3161`，`first_display_x=-240.632` 与 `model_xc[0]=-120` 的差异来自已记录的显示缩放 ×2；物理数据未被改写。
- 截图证据：`evidence/viewer_main.png`、`evidence/viewer_profile.png`、`evidence/viewer_profile_fix01.png`。

## 4. 禁止事项核对

- 未用波浪 Shader/滚动纹理伪装岸线侵蚀；波浪波动仅表达波浪，输沙箭头来自模型 Q。
- 未用垂直夸张、镜头透视或隐藏边界掩盖几何错误；短岸段是真实 SI 尺度配置（写在数据 metadata）。
- 视觉层不修改任何物理输出；模型限制全文在页面可见。
