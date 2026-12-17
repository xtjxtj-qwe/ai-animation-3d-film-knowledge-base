# TASK-SCULTA-02 许可证与风险登记（LICENSE_AND_RISK）

- 更新日期：2026-12-18
- 适用版本：`sculta-3d@0.4.7`（GitHub tag `v0.4.7`，commit `72f85d57e766fcaab7cf7d23e638c77cd653566a`）；Blender 4.5.10 LTS；three.js r160。
- 声明：以下为工程合规与风险记录，**不构成法律意见**；对外分发或商业集成前必须由法务复核。

## 1. 许可证事实（第一阶段核验，本阶段复核包元数据）

| 项目 | 观察结果 | 证据 |
|---|---|---|
| npm 包元数据 | `"license": "GPL-3.0-or-later"`，版本 0.4.7 | 本地 `tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/package.json`（2026-12-18 复核） |
| GitHub 仓库 | 标识 GPL-3.0；`Cargo.toml` 为 `GPL-3.0-or-later` | 第一阶段 `LICENSE_AND_RISK.md` 核验；tag v0.4.7 |
| 许可证正文 | GNU GPL v3（29 June 2007）正文 | 包内 `LICENSE` |
| 官网表述 | “upstream project is distributed under GPL-3.0” | 第一阶段来源记录 |

**结论**：源项目与 npm 包为 **GPL-3.0-or-later**（SPDX）；商业使用允许，但分发副本/修改版/WASM 打包需履行 GPL 义务（提供对应源码、保留声明、标明修改），模型输出的许可证地位不自行假设；内部隔离研究风险低，对外产品集成前必须法务确认。

## 2. 本阶段实际使用方式

- 未安装全局 Sculta；未修改任何 Agent 的 MCP 配置或默认配置。
- 只读复用第一阶段隔离环境 `tools/ScultaFoundation01/.sculta-env`（不写入、不复制到本阶段目录）；本阶段模型/脚本/证据全部位于 `tools/ScultaFoundation02/`。
- 未打包/分发 Sculta WASM；仅本地 CLI 进程调用。
- Skill Draft 仅保存在本阶段 `skills/` 作为研究资产，未安装。

## 3. 风险登记（覆盖任务第八节要求，并补充本阶段实测风险）

| 风险 ID | 风险 | 本阶段证据 / 观察 | 影响 | 缓解措施 | 关联 GAP |
|---|---|---|---|---|---|
| SCULTA-RISK-01 | 项目较新，版本变化快 | 0.4.7 为 2026-12 新版本；第一阶段观察到三周内 0.4.6→0.4.7，release notes 含行为变更 | 脚本漂移、旧结果不可复现 | 精确锁定 `sculta-3d@0.4.7`、记录 Node/OS/Blender/three 版本；升级必须重跑全部检查 | SCULTA-GAP-024/027 等；阶段一 GAP-020/021 |
| SCULTA-RISK-02 | 官网/npm/GitHub 版本信息可能不一致 | 第一阶段：v0.4.7 三方一致但 GitHub main 已领先 tag 一个文档提交；官网滚动更新 | 误用未发布能力或过期数字 | 以 tag + npm 精确版本 + 实际 CLI 输出为准；文档记录核验日期；不使用 latest | 阶段一 GAP-003/004 |
| SCULTA-RISK-03 | 布尔运算与拓扑边界问题 | 本轮法兰 6 孔、轴承座多布尔、轴合并均在 strict 下通过；阶段一 L 支架 bevel 折叠反例仍存在 | 近共面/紧邻边/复杂多布尔可能失败或需返工 | 始终 `--strict`；工具体重叠/加高避免共面；批量孔用 `at=[...]`；检查 exit code、boolean_approximate、lint；保留失败证据 | SCULTA-GAP-034；阶段一 GAP-009 |
| SCULTA-RISK-04 | Sculta 与 Blender 几何语义差异 | 本轮：Sculta 多部件节点原点烘焙世界坐标(0,0,0)，Blender 保留对象原点(0.012/0.058 m)；GLB 顶点按法线拆分导致导入后边界边 >0，焊接 1e-6 m 为 0；Y-up 转换 | 误判不水密、装配 pivot 错位、坐标/朝向错误 | 下游检查前焊接（1e-6 m）；世界坐标 mm→m 与 Z-up→Y-up 规范；多部件下游重设 pivot；不要只看节点位置判断几何位置 | SCULTA-GAP-031；阶段一 GAP-006/019 |
| SCULTA-RISK-05 | GLB 导出后的对象、材质、坐标和尺度问题 | 本轮：`units("mm")` → GLB 米（100 mm→0.1）；`--scene` 多部件输出 3 节点；材质颜色 Sculta `#8cadd9` vs Blender `#c4d7ed`（参数相同）；Blender flange GLB 三次字节哈希不同但几何一致 | 单位错 1000×、多部件丢件/命名污染、材质显示偏差、字节缓存失效 | 始终 `units("mm")`；多部件 `--scene` + 辅助体 `_` 前缀；材质颜色视觉校准；校验用几何/尺寸而非字节哈希；下游显式 pivot | SCULTA-GAP-030/031/034 |
| SCULTA-RISK-06 | STEP 等格式的实际几何质量 | 本轮 3 个 Sculta STEP 非空（flange 1,468,267 B、gearshaft 482,150 B、bearing_housing 39,259 B），但未用 CAD 内核回读 | 对外 CAD 交付可能打开失败/曲面退化 | 对外交付 STEP 前用 OCCT/FreeCAD 回读比对实体数/尺寸/体积；变形网格对象不假设为解析曲面 | SCULTA-GAP-028 |
| SCULTA-RISK-07 | GPL-3.0 许可证影响 | 包元数据 `GPL-3.0-or-later`；见 §1 | 商业分发/打包合规风险 | 仅内部隔离研究；对外分发前法务审查；优先独立进程调用、保留许可证清单，不默认打包 WASM | 阶段一 GAP-016 |
| SCULTA-RISK-08 | MCP 文件访问权限 | 阶段一实测未给 `--root` 时 MCP 文件访问不受限、`--root` 后越界被拒；本阶段未修改 MCP 配置、未做真实 MCP 集成 | 未受信内容诱导读写仓库外文件 | 任何后续 MCP 配置必须显式 `--root` 限定工作目录；只读最小权限；不将未受信内容喂给无 root 的 MCP | 阶段一 GAP-012 |
| SCULTA-RISK-09 | Token 节省宣传与实际 Agent 工作流的差异 | 第一阶段记录官方宣称 3.49× fewer completion tokens；本轮 0/36 Agent 运行，无真实 usage，节省率 `UNAVAILABLE`；仅参考引擎墙钟 Sculta 约 0.14～0.21× Blender | 高估收益、错误替换 Blender 流程 | 不引用宣传数字为结论；待独立会话+真实 usage 完成 36 次实验；区分冷启动与预装 Skill；完整流程统计 | SCULTA-GAP-023/024/025/026 |
| SCULTA-RISK-10 | 复杂曲面和电影级模型能力不足 | 能力矩阵与阶段一证据：Sculta 无骨骼/绑定/动画/灯光/摄影机对象，仅 CPU 预览 PNG/SVG，复杂自由曲面非强项；本轮未测复杂曲面 | 不能承担角色雕刻、绑定动画、电影级材质与渲染 | 分工明确：Sculta 做参数化硬表面几何，Blender 做场景/材质/绑定/动画/渲染；混合流程按 `ENGINE_COMPARISON.md` §4 交接 | SCULTA-GAP-033；阶段一 GAP-007 |
| SCULTA-RISK-11 | 本阶段 36 次 Agent 实验未执行导致结论不完整 | 单 MainAgent 会话、无独立会话编排与真实 usage；`experiment_manifest.json` 36 BLOCKED | 无法给出 Token 节省率、Agent 成功率与修复轮次，影响是否正式纳入工具链决策 | 只将参考验证标为引擎级；在报告中明确阻塞；不宣布正式纳入工具链；在具备会话/usage 的平台按协议重跑 | SCULTA-GAP-023/024/025/026 |
| SCULTA-RISK-12 | 多部件装配缺少严格穿插体积/内部缺陷独立验证 | 齿轮轴设计接触通过位置/尺寸/独立拓扑检查，未做跨对象布尔交集体积；轴承座仅两引擎体积互校（差 0.003 mm³），无独立解析参考 | 复杂装配过盈/穿插或布尔内部残留漏检 | 下游增加跨对象布尔交集/最小间隙检查；轴承座增加独立解析体积或内部空腔检测 | SCULTA-GAP-032/035 |
| SCULTA-RISK-13 | 仅 GLTFLoader 解析，未做 WebGL 渲染验证 | `threejs_import.json` 全部 `webgl_render_tested=false`；无灯光/相机/动画数据 | 误把解析成功当渲染兼容 | 报告/知识文档明确区分解析与渲染；下一阶段浏览器截图/像素验证 | SCULTA-GAP-029 |
| SCULTA-RISK-14 | 参考实现多次针对失败点修正过脚本，参考模型不证明 Agent 冷启动一次成型 | Blender 齿轮布尔改齿廓网格、齿廓重复顶点加偏移、挡圈改为 X 轴；验证脚本修复孔扫描/半径计算；这些是研究者调试过程，不是 Agent 统计 | 可能高估 Agent 成功率/低估 Token | 参考运行仅证明“存在可运行实现”，不是 Agent 实验结果；36 次 Agent 实验从统一任务书/空会话开始并保留失败样本 | SCULTA-GAP-025 |

## 4. 本阶段处理结论

1. 许可证事实与阶段一保持一致；本轮仅只读复用本地隔离 CLI 与 three.js r160，未全局安装、未打包分发、未改 Agent MCP 配置。
2. 所有 Token 结论受 SCULTA-GAP-023/024 阻塞；未编造节省率。
3. 对外生产接入、商业分发或 STEP 工程交付前，先按上表与 `GAP.md` 处理对应 OPEN 项。