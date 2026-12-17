# 许可证与风险分析（LICENSE_AND_RISK）

- 核验日期：2026-12-17
- 适用版本：`sculta-3d@0.4.7` / GitHub tag `v0.4.7`（commit `72f85d57e766fcaab7cf7d23e638c77cd653566a`）
- 声明：以下为工程合规风险记录，**不构成法律意见**；对外分发或商业产品集成前必须由法务复核。

## 1. 许可证事实核验

| 项目 | 观察结果 | 证据 |
|---|---|---|
| GitHub 仓库许可证 | 仓库页面标识 `GPL-3.0 license`，README 写明 GPL-3.0 | GitHub 仓库页、README |
| 包元数据 | npm `sculta-3d@0.4.7` 的 `license` 字段为 `GPL-3.0-or-later` | 本地 `node_modules/sculta-3d/package.json` |
| 许可证正文 | 包内 `LICENSE` 为 GNU General Public License Version 3, 29 June 2007 正文（35,149 B） | 本地 `node_modules/sculta-3d/LICENSE` 前 3 行 |
| 工作区元数据 | `Cargo.toml` 中 `license = "GPL-3.0-or-later"` | GitHub tag v0.4.7 `Cargo.toml` |
| 官方页面表述 | 官网 FAQ 称 “The upstream project is distributed under GPL-3.0” | https://sculta3d.com/ |

**核验结论**：仓库、npm 元数据与 Cargo 清单一致指向 **GPL-3.0-or-later**（SPDX 表达）；网站文字用 GPL-3.0 简称，未发现冲突。注意 `GPL-3.0-or-later` 允许接收方选择 GPL-3.0 或任何更高版本。

## 2. GPL-3.0-or-later 对常见使用场景的约束（工程理解）

| 场景 | 可能义务 | 风险级别（本知识库判断） |
|---|---|---|
| 仅在本机 / 内部流程运行 CLI 生成模型，不对外分发软件 | 内部使用通常无“向外传播”触发；仍需保留版权与许可证声明（若分发副本） | 低 |
| 修改 Sculta 源码并对外分发修改版 | 需以 GPL-3.0-or-later 提供修改后的完整对应源码（Corresponding Source），保留许可证与版权声明，标明修改 | 中—高（需建立源码合规流程） |
| 把 `sculta-3d` npm 包或 WASM 模块打包进自研应用并对外分发 | WASM 模块属于程序副本/衍生作品的风险高；可能需要按 GPL 提供对应源码或以兼容方式分离 | 高（分发前必须法务确认） |
| 通过独立进程 / MCP 子进程调用 Sculta，与自研代码仅通过命令行/JSON-RPC 交互 | 通常更接近“聚合/独立程序”边界，但 GPL 是否传导到容器镜像、发行包与服务仍取决于具体分发方式，不能自行下结论 | 中（需法务按实际架构判断） |
| 通过网络提供建模服务（未分发软件） | GPL v3 本身不是 AGPL；但若服务同时分发 WASM 前端或容器镜像，可能触发分发条款 | 中 |
| Sculta 生成的模型文件（GLB/STEP/STL 等） | GPL 通常不自动把程序输出认定为衍生作品，但“程序输出是否受 GPL 约束”在业界存在个案争议；本知识库不将其视为已确认的“输出无限制” | 中（对外交付商业模型前需确认） |
| 使用官方名称/Logo/商标 | GPL 不授予商标许可；不得暗示官方背书 | 低—中 |

**工程结论**：

1. 当前阶段（内部研究、隔离本地目录、不进入生产 Agent、不改其他 Agent MCP 配置）合规风险低。
2. **禁止**在未完成法务审查前把 `sculta-3d` 或 Sculta WASM 直接打包进对外产品、SaaS 镜像或客户交付软件。
3. 如后续仅把 Sculta 作为“内部工具链的可选建模器”，优先采用独立本地进程 + 明确版本锁定 + 许可证清单登记。
4. 生成模型的交付条款（尤其商业项目）应单独确认，不把“GPL 不影响输出”当作既定事实。

## 3. 风险登记

| 风险 ID | 风险 | 依据 / 本阶段观察 | 影响 | 缓解措施 | 关联 GAP |
|---|---|---|---|---|---|
| SCULTA-RISK-01 | 项目较新，版本变化快 | npm 包创建于 2026-12-07，三周内从 0.4.6 到 0.4.7；release notes 含大量修复与行为变更（严格退出码、MCP AX、布尔/倒角修复等） | 脚本语法/行为漂移、旧脚本失效、测试基线失真 | 固定精确版本 `0.4.7`；每次升级重新跑本目录验证脚本；不写入 `latest` 约束 | SCULTA-GAP-020/021 |
| SCULTA-RISK-02 | 官网、npm、GitHub 版本信息可能不一致 | 本阶段 v0.4.7 三方一致，但 GitHub `main`（`bdf8553`）已领先 tag 一个文档提交；官网文档滚动更新；README/WASM 体积、MCP token 数口径有差异 | 误用未发布能力或引用过期数字 | 以 GitHub tag + npm 精确版本 + 本地 `--version`/实测输出为准；文档记录核验日期 | SCULTA-GAP-003/004/020 |
| SCULTA-RISK-03 | 布尔运算与拓扑边界问题 | 简单 cut/add/intersect 均 WT=ok；官方提供 strict 模式、`SCULTA_BOOLEAN_APPROXIMATE` 与自动回退；仅有空切割负向测试 | 近共面/薄壁/复杂多孔可能失败或回退，导致返工或错误几何 | 始终 `--strict`；布尔工具体加高/加宽避免共面；批量孔用 `at=[...]`；检查 `boolean_approximate` 与 exit code 3；保留回滚 | SCULTA-GAP-009 |
| SCULTA-RISK-04 | Sculta 与 Blender 几何语义差异 | 实测：Sculta 内部 Z-up，GLB 转 Y-up（`[x,z,-y]`）；glTF 因法线/UV 拆分顶点，Blender 原始导入 bmesh 报大量 boundary edge，`remove_doubles` 后为 0；auto-smooth 默认 35° | 误判“模型不水密”；轴向/法线/平滑差异导致视觉或下游检查误报 | 下游拓扑检查先按距离合并顶点；明确 Z-up/Y-up 转换；在 Blender 中按预期重算/保留法线；固定导出设置 | SCULTA-GAP-006/019 |
| SCULTA-RISK-05 | GLB 导出后的对象、材质、坐标和尺度问题 | 实测 `units("mm")` 后 GLB 以米导出（40 mm → 0.04）；`--scene` 缺失时仅导出最后修改部件；未加 `_` 的中间体污染 `scene.parts`；顶点坐标在 GLB 中为 Y-up | 下游单位错 1000 倍、装配丢件、对象命名错误 | 统一 `units("mm")` 并在交接文档写明 GLB=m；多部件始终 `--scene`/`scene:true`；辅助网格统一 `_` 前缀；导出后跑 `verify_exports` + Blender/three.js 检查 | SCULTA-GAP-018/019 |
| SCULTA-RISK-06 | STEP 等格式的实际几何质量未知 | 只验证 STEP 文本实体计数；文档称解析 B-Rep 并对变形/导入网格自动退化为平面片 | 下游 CAD 打开失败、曲面精度不足或退化 | 对外交付 STEP 前用 OCCT/FreeCAD 回读并比对尺寸/体积；变形网格对象不要假设 STEP 为解析曲面 | SCULTA-GAP-005 |
| SCULTA-RISK-07 | GPL-3.0 许可证影响 | 见上文本分析 | 商业分发/打包合规风险 | 仅内部隔离使用；法务审查后再决定生产集成方式；不默认打包 WASM | SCULTA-GAP-016 |
| SCULTA-RISK-08 | MCP 文件访问权限 | 官方：未给 `--root` 时 MCP 文件访问不受限；实测给 `--root` 后越界 export/load 被拒 | 若 Agent 被恶意内容诱导，可能读写仓库外文件 | 生产配置必须显式 `--root` 限定到专属工作目录；只读最小权限；不把未受信内容直接喂给无 root 的 MCP | SCULTA-GAP-012 |
| SCULTA-RISK-09 | Token 节省宣传与实际 Agent 工作流差异 | 官方 README 宣称 3.49× fewer completion tokens（最高 15.5×）基于其内部 benchmark；本阶段无实测 | 高估收益、错误替换 Blender 流程 | 只把 TOKEN_BENCHMARK_PLAN 作为待验证协议；按完整流程统计输入/输出/总 Token 与修复轮数；不引用宣传数字作为结论 | SCULTA-GAP-008 |
| SCULTA-RISK-10 | 复杂曲面和电影级模型能力不足 | Sculta 无骨骼/动画/灯光/摄影机对象；渲染仅 CPU 预览；无雕刻工具链证据 | 不能承担角色、绑定、动画、电影级材质渲染 | 明确分工：Sculta 生成参数化硬表面几何，Blender 承担装配细化/材质/绑定/动画/渲染；不把 Sculta 当 Blender 替代品 | SCULTA-GAP-007 |
| SCULTA-RISK-11 | 供应链与工具安装风险 | 单维护者、npm 包新；官方安装脚本使用远程脚本执行（本阶段未运行）；本机 C 盘仅约 2 GB 空闲 | 供应链投毒/版本撤回、磁盘空间不足 | 固定 `sculta-3d@0.4.7` 并记录 integrity；不全局安装；本地 `.sculta-env` 被 gitignore；大产物放 G 盘/受控目录 | SCULTA-GAP-021 |
| SCULTA-RISK-12 | npm/WASM 与 native 功能不完全等价 | 实测 npm CLI 缺 `inspect` 子命令；文档 parity 表标注 native-only 能力（`inspect`、explicit camera 等） | 按文档写好的命令在 npm 路径报错 | Skill 与脚本区分 WASM/native 命令；验证脚本只用 WASM 支持子集；需要 native 功能时单独安装并标注 | SCULTA-GAP-001/002 |

## 4. 本阶段对风险的处理结论

1. 只做本地隔离安装（`tools/ScultaFoundation01/.sculta-env`，已被 `.gitignore` 忽略），未全局安装，未修改任何 Agent 的 MCP 配置。
2. 所有 Sculta 命令均使用精确版本 `sculta-3d@0.4.7` 与 `--strict` 模式；MCP 探测始终加 `--root tools/ScultaFoundation01/mcp_workspace`。
3. 任何对外交付/生产接入/商业使用前，先解决 SCULTA-GAP-005/008/012/016/022 的对应项。