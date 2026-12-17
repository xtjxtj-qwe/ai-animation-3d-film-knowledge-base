# Sculta vs Blender Python 能力矩阵

- 核验日期：2026-12-17
- Sculta：`sculta-3d@0.4.7`（npm / WASM CLI + MCP），Windows 10 x64
- Blender：4.5.10 LTS（headless `-b --factory-startup`）
- 证据等级说明：
  - **实测**：本阶段在本机实际执行并记录结果（见 `evidence/raw/`、`validation/`）。
  - **探针**：通过 Blender Python 检查 API/操作符存在并做最小操作，但未做完整生产级测试。
  - **仅文档**：依据 v0.4.7 tag 官方源码文档或 spec，本阶段未逐项本地实测。
- 状态取值仅使用：`原生支持`、`需要额外工具`、`仅有部分支持`、`不支持`、`尚未验证`。

## 1. 总矩阵

| 能力 | Sculta | Sculta 证据等级 | Blender Python | Blender 证据等级 | 说明（实测/边界） |
|---|---|---|---|---|---|
| 基础几何体 | 原生支持 | 实测 | 原生支持 | 探针 | Sculta 实测 16 种图元水密：box/cyl/cone/sphere/icosphere/torus/pipe/revolve/extrude2d/loft/thread/text3d/arc_tube/tube/sweep/gear；Blender 图元操作符存在并完成 cube 建模 |
| 参数化尺寸 | 原生支持 | 实测 | 原生支持 | 探针 | Sculta：标量、`def` 宏、列表推导、`units("mm")`；实测 40×40×10 带 5 孔板、法兰套筒尺寸与包围盒正确。Blender：Python 表达式/修改器参数化 |
| 布尔运算 | 原生支持 | 实测 | 原生支持 | 实测（最小） | Sculta：`cut` / `add` / `intersect` 实测水密；空结果被 strict 拒绝（exit 3）；边界鲁棒性见 SCULTA-GAP-009。Blender：Boolean Difference + Bevel 实测 0 边界边/0 非流形边 |
| 倒角与圆角 | 原生支持 | 实测 | 原生支持 | 实测（最小） | Sculta：`bevel(all/vertical/top_rim, w, segs)` 实测；法兰套筒顶缘倒角导出。Blender：Bevel 修改器实测 |
| 壳体与薄壁 | 原生支持 | 实测 | 原生支持 | 探针 | Sculta：`shell(t, open_top)` 与 `solidify(t)` 均实测水密；文档强调先 `bevel` 后 `shell`。Blender：Solidify 修改器 API 存在 |
| 螺纹 | 原生支持 | 实测 | 仅有部分支持 | 探针 | Sculta：`thread(r0, r1, pitch, turns)` 实测 V=1820/F=1794、WT=ok。Blender：有 Screw 修改器（API 存在），无专用“螺纹原语”，需自写参数化脚本 |
| 阵列与重复结构 | 原生支持 | 实测 | 原生支持 | 探针 | Sculta：`array` / `pattern_linear`、`radial` / `pattern_radial`、`mirror` 均实测水密。Blender：Array/Mirror 修改器 API 存在 |
| 复杂曲面 | 仅有部分支持 | 实测（子集）+ 仅文档 | 原生支持 | 探针（仅文档为主） | Sculta：`loft`、`sweep`、`bezier`/`nurbs` 路径、`subsurf`、`remesh`、`deform("twist")` 实测通过；但内核为多面体，无 NURBS 实体曲面/雕刻笔刷证据。Blender：NURBS/Bezier 曲线、Subsurf、Sculpt 工具链原生 |
| 拓扑检查 | 原生支持 | 实测 | 原生支持 | 实测（最小） | Sculta：watertight / NM / boundary / winding / degenerate / NaN / volume / genus / `section` / `clearance` / `lint`；36/36 冒烟 WT=ok，5 孔板 genus=5、section 6 loops。Blender：bmesh 可检查；**GLB 原始导入顶点因法线拆分，必须先按距离合并再判断水密**（实测未合并 boundary >0，合并后 0） |
| 材质与贴图 | 仅有部分支持 | 实测（材质参数）+ 仅文档 | 原生支持 | 探针 | Sculta：`mat`（color/metallic/roughness/alpha/emissive/transmission 等）实测导出到 GLB（steel 材质颜色/金属度/粗糙度在 three.js 读回）；`unwrap` / `tangents` / `vcolor` 文档存在、`unwrap` 实测通过；未见图像纹理映射/贴图编辑能力。Blender：Principled BSDF 节点实测存在；完整纹理节点未逐项测试 |
| 骨骼与绑定 | 不支持 | 仅文档（规格无此域） | 原生支持 | 探针 | Sculta 规格无 armature/bone/weights/skinning；跨引擎提到的 BoneDry 是另一个项目，不属于 Sculta。Blender：Armature 对象与 ARMATURE 修改器 API 存在，绑定质量未测 |
| 动画 | 不支持 | 仅文档（规格无此域） | 原生支持 | 实测（最小） | Sculta 规格无关键帧/动画轨道；GLB 导出与 three.js 读取均显示 animations=0。Blender：实测插入关键帧生成 Action，3 条 F-Curve |
| 灯光与摄影机 | 不支持 | 仅文档（规格无此域） | 原生支持 | 探针 | Sculta 无灯光对象、无场景相机对象；只有固定预览视角（quad/front/back/.../iso），native 另有 `--camera frame.json` 但仅渲染视角。Blender：实测创建 Camera 与 Area Light 对象 |
| 渲染 | 仅有部分支持 | 实测 | 原生支持 | 探针 | Sculta：CPU 软渲 4 视图 PNG（512×512 实测并目视核对）+ SVG 三视图蓝图；非电影级 PBR/光线追踪/景深/运动模糊。Blender：EEVEE 引擎与 `render.render` 存在（factory-startup 下枚举仅见 `BLENDER_EEVEE_NEXT`），本任务未做正式渲染对比 |
| GLB/STEP 等导出 | 原生支持 | 实测 | 仅有部分支持 | 探针 | Sculta：GLB / STL / STEP / OBJ / 3MF / PNG / SVG 实测非空且可解析；`.blend` 经 `BLENDER_BIN` bridge 实测导出并可被 Blender 重开（1 cube, 2×2×2）。Blender：glTF / STL / OBJ 导出操作符存在；**STEP 非原生导出**，需额外插件/CAD 工具 |
| Agent 自动化 | 原生支持 | 实测 | 需要额外工具 | 实测（最小） | Sculta：CLI + MCP stdio JSON-RPC 4 工具实测；`--root` 目录限制实测有效。Blender：可用 `blender -b --python` 无头运行，但无内置 MCP，需要外部 Agent/进程编排、脚本管理 |

## 2. 关键能力边界解读

### 2.1 Sculta 已验证的优势区间

- **参数化硬表面零件**：方块、圆柱、孔、倒角、壳体、螺纹、齿轮、轴承孔/座类几何可以用很短的声明式脚本生成，并自带水密/非流形/边界/genus/体积等不变量。
- **严格的几何门禁**：`--strict` 失败退出码 3 且不写输出；对空结果等错误自动回滚，适合 Agent 自动修复循环。
- **轻量下游交付**：GLB 可直接被 Blender 4.5.10 与 three.js r160 解析；STEP 文件头为 AP214；STL 为二进制三角网格；3MF 带 `unit="millimeter"`。
- **Agent 接入面简洁**：CLI 与 MCP 能力一致（除 npm CLI 缺 `inspect <mesh>`），MCP 4 个工具即可完成 eval → inspect → tx → export。

### 2.2 Sculta 明确不能替代 Blender 的部分

- **角色/雕刻/有机造型**：无雕刻笔刷、无骨骼蒙皮、无动画、无角色工作流。
- **电影级材质与渲染**：只有参数化 PBR 材质因子与 CPU 预览渲染/线框蓝图，不是完整着色网络、灯光、相机、渲染 farm。
- **高级 CAD 语义**：虽导出 AP214 STEP，但本地没有用独立 CAD 内核验证其几何质量；复杂曲面（NURBS 实体）能力有限。
- **多对象装配的成熟度**：本阶段仅验证单部件 GLB 与一个 `.blend` bridge 样本；`--scene`、group/pivot/inst、材质合并仍需专项验证（SCULTA-GAP-018）。

### 2.3 推荐分工（结论）

| 阶段 | 主工具 | Sculta 的定位 |
|---|---|---|
| 参数化标准件 / 机械、建筑、桥梁构件初模 | Sculta（快速几何草模 + 水密检查） | 几何生成器 |
| 装配细化、复杂曲面、材质贴图、灯光、相机、渲染、绑定、动画 | Blender 4.5.10 LTS（Python 脚本 / 手工编辑） | 不承担 |
| Web / 动效下游 | three.js（读取 GLB） | 导出 GLB 源之一 |
| Agent 长期工作流 | Blender Python 为底盘，Sculta 作为可选前置几何工具 | 必须保留 Blender 回退路径 |

**结论：Sculta 不能因为能生成几何体就被认定为 Blender 的全面替代品。** 本阶段建议将其定位为“参数化硬表面几何生成与严格拓扑预检”的可选工具，角色雕刻、骨骼、动画、电影级材质和渲染继续由 Blender 承担。

## 3. 36 项能力冒烟摘要

来源：`validation/capability_smoke.json`（CLI `sculta 0.4.7`，全部 `--strict --json`，退出码 0）。

- 图元 16 项：`box`, `cyl`, `cone`, `sphere`, `icosphere`, `torus`, `pipe`, `revolve`, `extrude2d(holes)`, `loft`, `thread`, `text3d`, `arc_tube`, `tube`, `sweep`, `gear` — 全部 `watertight=true`、`non_manifold_edges=0`。
- 操作 18 项：`cut`, `add`, `intersect`, `bevel(all)`, `bevel(vertical)`, `shell`, `array`, `radial`, `mirror`, `subsurf`, `extrude(top)`, `inset(top)`, `solidify`, `deform("twist")`, `remesh`, `decimate`, `unwrap`, `flat()` — 全部 `watertight=true`。
- 查询 2 项：`section(part, z)` 返回 loops/area；`clearance(a, b)` 返回最小距离；均正常求值。
- 合计：**36 / 36 PASS**（`logs/capability_smoke.log`）。

> 注意：上述仅证明“这些语法片段在本机 0.4.7 上能生成水密几何”，不等于工程精度、强度、可制造性或影视级质量验证。