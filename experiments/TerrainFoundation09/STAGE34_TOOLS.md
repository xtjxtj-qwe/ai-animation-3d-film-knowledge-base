# Stage34 工具调研（Gate 1）

> 任务：`TASK-STAGE34-01`｜日期：2026-12-19｜调研方式：官方文档/GitHub/PyPI 在线核验（2026-12-19），**未安装任何大型求解器**。
> 结论先行：核心模型用 **Node.js 零外部依赖**实现；下表工具全部**仅作文献/参考**，不作为本阶段强制运行依赖。是否实际运行见每行"实跑"列。

## 1. Badlands（ Basin and Landscape Dynamics）

| 项 | 事实（来源：官方 GitHub/ReadTheDocs，2026-12-19 核验） |
|---|---|
| 官方 | https://github.com/badlands-model/badlands · https://badlands.readthedocs.io/ |
| 语言/版本 | Python；最新可见 release **v2.3.1**（2026-04/05 提交） |
| 许可证 | **LGPL-3.0-or-later**（README 原文："GNU Lesser General Public License … version 3 … or any later version"） |
| 能力 | 长期地表演化：山坡扩散、河流下切（SPL/Transport Capacity）、泥沙输运沉积、**wave-induced longshore drift（波浪诱发沿岸漂移）**、礁/碳酸盐台地、海底重力流、构造与海平面变化 |
| 输入/输出 | YAML 输入；HDF5/VTK 输出（官方示例/文档口径，本阶段未实跑核对格式细节） |
| 适用范围 | 长期（10³–10⁶ 年）盆地—海洋地表演化；本阶段只作"海岸长期演化 + 海平面"概念参考 |
| 实跑 | **否（仅文档调研）** —— 不安装 Python 大型求解器 |

## 2. Landlab

| 项 | 事实（来源：官方 GitHub/文档，2026-12-19 核验） |
|---|---|
| 官方 | https://github.com/landlab/landlab · https://landlab.csdms.io/ |
| 语言/版本 | Python；最新可见版本 **2.12.0**（2026-12-03 版本提升提交）；仓库活跃维护（2026-12 多次提交） |
| 许可证 | **MIT**（README 原文："*landlab* is licensed under the MIT License."） |
| 能力 | 模块化地表动力学：规则/不规则网格引擎 + 过程组件库（水流累积、侵蚀等）+ I/O/可视化工具；面向地貌/水文/冰川/地层 |
| 海岸相关性 | 官方首页**未列出**明确的 coastal/shoreline/wave/sea-level 专用组件名；只确认通用 FlowAccumulator 等水流组件。本阶段将其定位为"通用地表过程组件参考"，**不声称存在验证过的海岸组件** |
| 输入/输出 | 网格/字段 API；NetCDF/VTK 等（未实跑核对） |
| 实跑 | **否（仅文档调研）** |

## 3. AeoLiS（海滩—沙丘风沙衔接）

| 项 | 事实（来源：官方 ReadTheDocs/PyPI JSON，2026-12-19 核验） |
|---|---|
| 官方 | https://aeolis.readthedocs.io/ · https://github.com/openearth/aeolis-python |
| 语言/版本 | Python（≥3.9）；PyPI 最新稳定 **3.0.1**（2025-07-11）；仓库可见 `3.1.0rc1`（2026-04）；活跃维护（Deltares/ERDC/TU Delft） |
| 许可证 | **GPL-3.0**（PyPI JSON `license` = "GNU GENERAL PUBLIC LICENSE Version 3, 29 June 2007"） |
| 能力 | 基于过程的风成泥沙输运，专为**供给受限**环境（海岸）设计：土壤湿度、泥沙分选/ armour、床坡、空气湿度、粗糙元；含多组分侵蚀沉积、Boussinesq 地下水、BMI；输入文件 `aeolis.txt`/`x.grd`/`y.grd`/`z.grd`/`wind.txt`/`wave.txt`/`tide.txt` 等 |
| 与 Stage34 关系 | 作为 **Stage32 风沙与 Stage34 海滩沙源交换**的概念衔接参考（供给受限、饱和长度）；本阶段不实现耦合求解 |
| 实跑 | **否（仅文档调研）** |

## 4. Blender（4.5.10 LTS）

| 项 | 事实 |
|---|---|
| 本地环境 | `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`，`--version` = **Blender 4.5.10 LTS**（2026-05-19 build），已安装 |
| 用途 | 岸线序列/剖面/网格导入、材质分层、关键帧、可选 Cycles 测试（Gate 6） |
| 数据契约 | SI 单位、真实水平尺度、显示缩放单独字段；与 Three.js 同源数据 |
| 实跑 | Gate 6 实际导入验证（如运行则记录命令/日志；否则标 NOT_RUN） |

## 5. Three.js

| 项 | 事实 |
|---|---|
| 版本来源 | 复用 Stage33 已 vendored 的 `three.module.js`（1.33 MB，MIT），本地加载，不用网络 CDN |
| 用途 | 岸线/剖面/波向/输沙方向/收支面板动态展示 + 浏览器烟测（Gate 5） |
| 实跑 | Gate 5 浏览器烟测（记录页面错误/截图/一致性）；核心物理不依赖 Three.js |

## 6. 工具采用结论

- 核心模型：**Node.js（v22.23.4）零外部依赖**，保证确定性、可独立测试、无大型依赖。
- Badlands/Landlab/AeoLiS：**仅文档调研**，记录版本/许可/能力/边界；不安装、不复制代码、不宣称已验证。
- Blender/Three.js：用于表达层（Gate 5/6），消费同源数据；视觉不提升过程真实性。
- 未因工具调研安装任何大型求解器或引入不必要依赖（符合任务书"不安装大型求解器作为强制条件"）。
