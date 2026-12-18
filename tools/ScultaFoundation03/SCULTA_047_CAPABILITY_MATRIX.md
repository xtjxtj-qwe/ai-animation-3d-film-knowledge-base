# Sculta 0.4.7 几何能力矩阵

- 研究对象：`sculta-3d@0.4.7`（本地 `tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/`）
- 研究日期：2026-12-18
- 任务：TASK-SCULTA-03-FOUNDATION-01（仅研究，不建模、不耗 Token）
- 状态定义：`SUPPORTED`（有 0.4.7 源码/API/实测证据确认）/ `PARTIAL`（部分能力或需组合）/ `UNSUPPORTED`（有明确证据不支持）/ `UNVERIFIED`（证据不足）
- 证据等级：`SRC`=0.4.7 包内源码/类型定义/GBNF；`DOC`=0.4.7 官方参考文档；`LIVE`=本地 0.4.7 CLI 只读命令实测；`FOUND`=Foundation01/02 已有实测记录

## 0. 证据原则与顶层结论

1. 本矩阵只认定 `sculta-3d@0.4.7` 包内一手证据（SRC/DOC/LIVE）与 Foundation01/02 已保存的实测记录（FOUND）。
2. 官网宣传页/滚动文档不作为功能已实现的依据；其他版本（如 main HEAD）资料只作补充。
3. **Sculta 0.4.7 是纯 Rust 多面体（polyhedral）内核**：所有实体最终是水密三角/多边网格，STEP 导出对带标记的图元/布尔用解析 B-Rep 曲面回退，但内部不是 NURBS 实体 CAD 内核（DOC: language-and-formats §FORMATS、SCULTA-GAP-007）。
4. 单一法兰案例与 36 项冒烟只证明“这些语法片段在本机可生成水密几何”，不得推导复杂几何能力成熟（FOUND: CAPABILITY_MATRIX §3，FOUND: CONCLUSIONS §2）。

---

## 4.1 基础几何能力

| 能力 | 状态 | API / 语法 | 证据 | 版本 | 限制 / 后续验证 |
|---|---|---|---|---|---|
| 立方体/长方体 | SUPPORTED | `box(sx,sy,sz,at=,z0=)` | DOC language-and-formats §primitives；FOUND 36 冒烟 `box` | 0.4.7 | 原点居中，除非 at/z0 |
| 球体 | SUPPORTED | `sphere(r,segs=32,rings=)`；`icosphere(r,subdiv=1)` | DOC primitives（subdiv 0–5）；FOUND 冒烟 `sphere/icosphere` | 0.4.7 | 多边形 UV 球/二十面体球，非解析球面 |
| 圆柱/圆锥 | SUPPORTED | `cyl(r,h,segs=32,axis=z,at=,z0=)`；`cone(r0,r1,h,segs=32)` | DOC primitives；FOUND 冒烟 `cyl/cone` | 0.4.7 | segs 决定离散精度；cyl 6 段=六边形 |
| 圆环 | SUPPORTED | `torus(R,r,segs=32,rings=)` | DOC primitives；FOUND 冒烟 `torus` | 0.4.7 | segs 3–96，rings 3–48 |
| 管/空心圆柱 | SUPPORTED | `pipe(ro,ri,h)`；`arc_tube(...)`；`tube(path,r)` | DOC primitives；FOUND 冒烟 `pipe/arc_tube/tube` | 0.4.7 | pipe segs 3–128 |
| 点/线/边/面对象 | PARTIAL | 无独立“点/线/面”实体对象；折线/截面仅作为 `tube/sweep/extrude2d` 的输入列表 | SRC GBNF `list-lit`；DOC curves；FOUND CAPABILITY_MATRIX 复杂曲面仅部分 | 0.4.7 | 不能像 CAD 草图那样独立编辑点线面；UNVERIFIED 是否有独立面查询 API |
| 基础尺寸参数 | SUPPORTED | 全部图元位置参数 | DOC primitives；FOUND 冒烟 | 0.4.7 | — |
| 坐标系/单位 | SUPPORTED | 右手 Z-up；`units("m\|cm\|mm\|um\|in\|ft")`；CLI `--unit`；GLB 导出转 Y-up | DOC language-and-formats §Coordinate/§Units；LIVE help 确认 `--unit`；FOUND 单位换算实测 | 0.4.7 | 默认 1 单位=1 米；GLB 以米存储 |
| 平移/旋转/缩放 | SUPPORTED | `move(x,y,z)`、`rot(rx,ry,rz)`、`scale(sx,sy,sz)`、`align(...)`、`align_z0(z)`、`on(base,gap)` | DOC operators §Transforms | 0.4.7 | `on()` 仅 Z 向绝对放置，不居中 X/Y |
| 多实体创建与组合 | SUPPORTED | 赋值命名 part；`at=[...]` 批量放置；`group(path)`、`--scene` | DOC §scene、§operators；FOUND GAP-018 多部件导出语义 | 0.4.7 | 不加 `--scene` 只导出最后修改件；辅助体用 `_` 前缀 |

## 4.2 曲线与曲面能力

| 能力 | 状态 | API / 语法 | 证据 | 版本 | 限制 / 后续验证 |
|---|---|---|---|---|---|
| 直线 | SUPPORTED | `tube([(x,y,z),...],r)` 折线管道 | DOC primitives/tube | 0.4.7 | 以管实体体现，非独立线段 |
| 圆弧 | SUPPORTED | `arc_tube(center,rx,rz,start,end,r)`；`revolve(profile,segs)` | DOC primitives；FOUND 冒烟 `arc_tube/revolve` | 0.4.7 | XZ 椭圆弧 |
| 圆/椭圆 | SUPPORTED | `cyl`/`pipe`/`revolve`；椭圆弧 `arc_tube(rx,rz)` | DOC primitives/curves | 0.4.7 | 圆以实体/路径体现 |
| 样条曲线 | SUPPORTED | `nurbs(points,degree=3,segs=32,weights=)` | DOC curves topic（LIVE `spec --topic curves` 确认）；SRC GBNF | 0.4.7 | 返回 3D 路径列表，供 tube/sweep/deform 使用 |
| Bézier 曲线 | SUPPORTED | `bezier(points,segs=24)` | DOC curves topic（LIVE 确认）；FOUND 冒烟 bezier 路径 | 0.4.7 | 同上，作路径非实体 |
| 平面曲面 | SUPPORTED | `extrude2d(outer,z0,z1,holes=)` | DOC primitives/curves | 0.4.7 | 2D 多边形+孔，水密挤出 |
| 非平面自由曲面 | PARTIAL | `loft([...])`、`sweep(profile2d,path3d,...)`、`deform("curve"/"lattice")` | DOC primitives/topics；LIVE spec deform/curves；FOUND 冒烟通过 | 0.4.7 | 多面体近似，无 NURBS 实体曲面（SCULTA-GAP-007）；高曲率质量 UNVERIFIED |
| 曲线偏移 | UNVERIFIED | 未见 offset 曲线 API | SRC GBNF pipe-op 全集；DOC 无对应条目 | 0.4.7 | 未发现对应 API 不足以证明功能绝对不存在；不得假设支持，需后续实测 |
| 曲线连接 | PARTIAL | 多条路径列表拼接（`[..] + [..]`）；列表作为 union 输入 | DOC expression maths/GBNF list-concat | 0.4.7 | 仅列表级组合，非曲线桥接 API |
| 曲线闭合 | PARTIAL | `sweep(..., closed=true)`；`revolve` 开口轮廓自动闭到 r=0 | DOC primitives/sweep/revolve | 0.4.7 | 特定算子支持，非通用曲线闭合 |
| 曲面生成 | PARTIAL | `loft`、`subsurf`、`remesh` 生成网格曲面 | DOC primitives/topics；FOUND 冒烟 | 0.4.7 | 多面体网格，非解析曲面 |
| 曲面裁剪 | PARTIAL | `bisect(normal,offset,clear_inner)` 平面切割 | LIVE `spec --topic remesh`；DOC remesh topic | 0.4.7 | 仅平面切割，非任意曲面裁剪 |
| 曲面与实体互转 | PARTIAL | `shell/solidify` 面转壳；`extrude2d` 面转实体；`remesh` 修网格 | DOC topics；FOUND 冒烟 | 0.4.7 | 无通用“面↔实体”转换 API |

## 4.3 实体建模与几何操作

| 能力 | 状态 | API / 语法 | 证据 | 版本 | 限制 / 后续验证 |
|---|---|---|---|---|---|
| 拉伸 Extrude | SUPPORTED | 图元 `extrude2d(...)`；拓扑算子 `part \| extrude(faces,d)` | DOC primitives/operators；FOUND 冒烟 `extrude(top)` | 0.4.7 | 面选择器 top/bottom/sides/all 等 |
| 旋转成形 Revolve | SUPPORTED | `revolve([(r,z),...],segs=32)` | DOC primitives；FOUND 冒烟 | 0.4.7 | segs 3–128；开口轮廓闭到 r=0 |
| 扫掠 Sweep | SUPPORTED | `sweep(profile2d,path3d,scale_end,twist,closed)` | DOC primitives/curves topic；FOUND 冒烟 `sweep` | 0.4.7 | 平行传输导轨扫掠；复杂路径鲁棒性 UNVERIFIED（SCULTA-GAP-009）|
| 放样 Loft | SUPPORTED | `loft([(z,[(x,y),...]),...], segs=24, exact=)` | DOC primitives；FOUND 冒烟 | 0.4.7 | 不同顶点数按周长重采样，可能丢角点 |
| 布尔并集 Union | SUPPORTED | `add(b,at=)` / `union`；`[mesh,...]` 列表即 union | DOC operators；GBNF pipe-op；FOUND 冒烟 `add` | 0.4.7 | 批量 at 上限 512 刀具；`SCULTA_BOOLEAN_APPROXIMATE` 警告 |
| 布尔差集 Difference | SUPPORTED | `cut(b,at=)` / `sub` / `diff` | DOC operators；FOUND 冒烟 `cut` | 0.4.7 | 空结果 strict 拒绝 exit 3；边界鲁棒性见 GAP-009 |
| 布尔交集 Intersection | SUPPORTED | `intersect(b)` | DOC operators；FOUND 冒烟 | 0.4.7 | 同上 |
| 倒角 Chamfer | SUPPORTED | `bevel(edges,w,segs=1)` + 语义选择器 | DOC operators §semantic selectors；FOUND 冒烟 `bevel(all/vertical/top_rim)` | 0.4.7 | 用语义选择器，不猜整数边索引；L 支架 `bevel(vertical)` 曾折叠（FOUND CONCLUSIONS §1）|
| 圆角 Fillet | PARTIAL | `bevel(edges,w,segs>1)` 多段近似圆角（以 bevel 实现，无独立 fillet 关键字） | DOC bevel segs；SKILL Recipe | 0.4.7 | 无独立 `fillet` 关键字；圆角由多段倒角近似，曲率精度 UNVERIFIED |
| 壳体 Shell | SUPPORTED | `shell(t,open_top=true)`；`solidify(t,offset,open_top)` | DOC operators/deform topic；FOUND 冒烟 | 0.4.7 | 文档建议先 bevel 后 shell |
| 薄壁建模 | SUPPORTED | `shell`/`solidify` + `THIN_WALL` lint | DOC lint codes；FOUND 冒烟 | 0.4.7 | 壁厚阈值由 lint profile 判定 |
| 孔与孔阵列 | SUPPORTED | `cut(cyl(...), at=[...])`；`extrude2d(holes=)`；`clearance()` | DOC operators/expression at；FOUND 法兰实测（FOUND QUALITY_RESULTS）| 0.4.7 | 阵列批量上限 512 |
| 线性阵列 | SUPPORTED | `array(n,step)` / `pattern_linear(n,step)` | DOC operators；FOUND 冒烟 | 0.4.7 | — |
| 圆周阵列 | SUPPORTED | `radial(n,r,axis)` / `pattern_radial(n,r,axis)` | DOC operators；FOUND 冒烟 | 0.4.7 | — |
| 镜像 | SUPPORTED | `mirror(x\|y\|z)` | DOC operators；FOUND 冒烟 | 0.4.7 | — |
| 实体分割 | PARTIAL | `bisect(normal,offset,clear_inner)` | LIVE spec remesh topic | 0.4.7 | 仅平面分割 |
| 实体合并 | SUPPORTED | `add`/`union`、列表 union、`--scene` 组合 | DOC operators/scene | 0.4.7 | 场景导出需 `--scene` |

> 倒角/圆角/扫掠/放样/壳体的 0.4.7 证据：倒角、扫掠、放样、壳体均有 DOC+SRC+FOUND 实测证据（SUPPORTED）；**独立 fillet 关键字无证据，圆角以多段 bevel 近似（PARTIAL）**。

## 4.4 参数化与约束能力

| 能力 | 状态 | API / 语法 | 证据 | 版本 | 限制 / 后续验证 |
|---|---|---|---|---|---|
| 参数定义 | SUPPORTED | 标量变量、`def name(p1,p2=default)=expr` 宏 | DOC dialect/GBNF def-stmt；FOUND CAPABILITY_MATRIX 参数化 | 0.4.7 | 脚本级，非 CAD 特征树 |
| 参数引用 | SUPPORTED | 表达式中引用变量；`at=[...]` 推导式 | DOC expression maths；SRC GBNF | 0.4.7 | — |
| 参数修改 | SUPPORTED | 会话内重赋值 + `tx` checkpoint/rollback | DOC §Variables/undo；apis.md tx 工具 | 0.4.7 | 标量跨 eval 持久化，`_` 前缀网格变量局部 |
| 尺寸联动 | SUPPORTED | 表达式/列表推导驱动尺寸 | DOC expression maths；FOUND 40×40×10 带孔板实测 | 0.4.7 | 通过重算脚本实现，自动联动 |
| 表达式计算 | SUPPORTED | `+ - * / // % sqrt sin cos … rand` 全套 | DOC expression maths；SRC GBNF | 0.4.7 | `sin/cos/atan2/pow` native 与 WASM 末位可能不同 |
| 几何约束 | UNSUPPORTED | 无约束求解器 API | SRC GBNF pipe-op 全集；DOC 无约束条目 | 0.4.7 | 无“约束”语法；仅有 `align/on` 等确定性放置 |
| 草图约束 | UNSUPPORTED | 无草图/尺寸约束对象 | 同上 | 0.4.7 | 无草图工作台 |
| 约束求解 | UNSUPPORTED | 无求解器 | 同上 | 0.4.7 | — |
| 特征依赖树 | UNSUPPORTED | 会话级管线/快照，无参数化特征树 | DOC §undo/rollback；apis.md tx | 0.4.7 | 修改上游需重跑脚本 |
| 上游参数修改后重生成 | SUPPORTED | 改脚本参数 → 重新 eval | FOUND 稳定性实测（FOUND CONCLUSIONS §1 三次参考一致）| 0.4.7 | 需重跑，非增量更新 |
| 重复生成一致性 | SUPPORTED | 确定性 `rand(i,seed)`；固定脚本重复结果一致 | DOC rand（无状态）；FOUND 三次参考一致 | 0.4.7 | `sin/cos/pow` 跨平台末位差异需知悉 |

> **关键区分**：Sculta 0.4.7 是**参数化脚本建模（脚本内变量+表达式+宏+列表推导）**，**不是完整参数化 CAD 特征树/约束求解系统**。上述几何约束/草图约束/约束求解/特征依赖均为 UNSUPPORTED。

## 4.5 拓扑与模型质量检查

| 能力 | 状态 | API / 证据 | 归属 | 版本 | 限制 / 后续验证 |
|---|---|---|---|---|---|
| 顶点/边/面查询 | SUPPORTED | `ScultaInvariants`：verts/edges/faces/tris | Sculta 原生（SRC lib/index.d.ts；DOC invariants）| 0.4.7 | 通过 observation/inspect 读取 |
| 壳/实体/连通组件 | SUPPORTED | `components`、`genus`、`euler` | Sculta 原生（DOC invariants；FOUND 冒烟）| 0.4.7 | 一部件内组件计数 |
| 边界边检查 | SUPPORTED | `boundary_edges`（B=0） | Sculta 原生（DOC invariants）| 0.4.7 | strict 要求 0 |
| 非流形边检查 | SUPPORTED | `non_manifold_edges`（NM=0） | Sculta 原生 | 0.4.7 | strict 要求 0 |
| 水密性检查 | SUPPORTED | `watertight`（WT=ok） | Sculta 原生 | 0.4.7 | strict 要求 true |
| 退化面检查 | SUPPORTED | `degenerate_faces`（面积<1e-12） | Sculta 原生 | 0.4.7 | strict 纳入 ok |
| 法线方向 | SUPPORTED | `consistent_winding`、`smooth/flat`、tangents | Sculta 原生 | 0.4.7 | 半边方向一致性 |
| 体积/面积计算 | SUPPORTED | `volume`、`signed_volume`、`surface_area`、紧凑度 | Sculta 原生 | 0.4.7 | 正体积要求 |
| 几何精度/容差 | SUPPORTED | 退化阈值 1e-12、紧凑度 1e-9、导入预算 | Sculta 原生（DOC invariants/import budgets）| 0.4.7 | 固定阈值，未暴露自定义容差 API |
| 模型修复 | PARTIAL | `remesh(voxel)` 愈合脏网格；strict 自动回滚；`--no-strict` 放行 | Sculta 原生（DOC remesh/strict）| 0.4.7 | 有限修复，非通用 CAD healing |
| 几何错误诊断 | SUPPORTED | lint 14 码（INVALID_SOLID 等）；`--critique` | Sculta 原生（DOC lint codes）| 0.4.7 | 阈值随 profile 变化 |

> 明确区分：watertight/NM/B/退化/体积/genus 等是 **Sculta 原生**不变量；Blender 的重导入焊接后拓扑检查是**外部工具**结论（FOUND CAPABILITY_MATRIX §1）。

> **外部工具检查（非 Sculta 能力，不计入能力状态）**：

| 外部检查项 | 工具 | 证据 | 工具版本 | 说明 |
|---|---|---|---|---|
| 外部 GLB 导入与拓扑复检 | Blender bmesh / three.js GLTFLoader | FOUND GAP-002/006 | Blender 4.5.10 / three.js 0.160 | 归属 Blender/three.js 的外部检查能力，不得写成 Sculta 原生；WASM CLI **无** `inspect <mesh>`（native-only）|

## 4.6 装配与多零件能力

| 能力 | 状态 | API / 证据 | 版本 | 限制 / 后续验证 |
|---|---|---|---|---|
| 多实体组织 | SUPPORTED | 命名 part、`--scene` 导出 | 0.4.7 | 不加 `--scene` 只导出最后修改件 |
| 零件分组 | SUPPORTED | `group("path")` / `group(path,[parts],pivot=)` | DOC scene topic（LIVE 确认）| 0.4.7 | 嵌套 glTF 父节点 |
| 零件命名 | SUPPORTED | 赋值即命名；`del(name)` 删除 | DOC §Variables | 0.4.7 | `_` 前缀局部不导出 |
| 层级结构 | SUPPORTED | group 路径层级、`load_scene(frames=true)` | DOC group origins | 0.4.7 | `frames=true` 有约束（见下）|
| 零件位置变换 | SUPPORTED | `move/rot/scale/pivot/group pivot` | DOC operators/group origins | 0.4.7 | — |
| 多零件组合导出 | SUPPORTED | `--scene`、`scene:true`、`exportSceneBytes` | DOC scene topic/apis.md | 0.4.7 | GLB 多节点；`.blend` 桥接 |
| 实例化 | SUPPORTED | `inst(proto, at=[...], ...)` 共享 Arc<PolyMesh> | LIVE `spec --topic scene`；DOC scene | 0.4.7 | 实例命名需唯一 |
| 零件之间关联 | PARTIAL | `on(base,gap)`、`clearance(a,b)`、接触图 | DOC operators/lint codes | 0.4.7 | 无参数化“关联约束” |
| 装配约束 | UNSUPPORTED | 无装配约束求解 API | SRC GBNF pipe-op 全集；DOC scene | 0.4.7 | `group pivot` 仅导出平移，非运动约束 |
| 装配运动关系 | UNSUPPORTED | 无关节/运动关系；动画被 GLB 丢弃 | DOC round-trip（skeletons/animations dropped）| 0.4.7 | 运动在 Blender/下游做 |
| 装配结构导出 | SUPPORTED | `--scene` 多节点 GLB/OBJ/3MF/STEP/STL | DOC formats；FOUND 齿轮轴 3 部件实测 | 0.4.7 | 节点原点烘焙世界坐标，Blender 需重设 pivot（FOUND CONCLUSIONS）|

> Sculta 只能**组织多个独立几何对象并导出层级**，**不支持真正的装配约束或运动关系**。`frames=true` 不支持匿名父级/名字含斜杠/缩放镜像剪切组/GPU 实例输入（DOC group origins）。

## 4.7 导入与导出能力

| 格式 | 导入 | 导出 | API / 命令 | 证据 | 版本 | 保留/限制 |
|---|---|---|---|---|---|---|
| GLB / glTF 2.0 | Yes | Yes | `load()` / `--out .glb` / `--scene` | DOC formats + round-trip；FOUND 6/6 GLB 实测 | 0.4.7 | Y-up↔Z-up；PBR 因子；UV；多节点；骨骼/动画/相机/灯光被丢弃 |
| STEP AP214 | No（核心）| Yes | `--out .step`；core 导入需 opt-in `sculta-cad` crate | DOC formats；FOUND 导出实测但**未 CAD 回读** | 0.4.7 | 标记图元用解析 B-Rep 曲面，未标记回退平面刻面；GAP-005 |
| STL | Yes | Yes（二进制） | `load()` / `--out .stl` | DOC formats；FOUND 导出实测 | 0.4.7 | 原始模型单位；三角网格 |
| OBJ | Yes | Yes | `load()` / `--out .obj` | DOC formats | 0.4.7 | 仅 v/f 几何，无单位字段 |
| 3MF | No | Yes | `--out .3mf` | DOC formats；FOUND 导出实测 | 0.4.7 | `unit="millimeter"` 等；适合切片器 |
| PNG | No | Yes | `--render` / `render` | DOC formats/cli；FOUND 4 视图实测 | 0.4.7 | 纯 Rust 软件光栅；quad/单视角 |
| SVG | No | Yes | `--draw` / `draw` | DOC formats/cli | 0.4.7 | 3 视图工程蓝图 |
| `.blend` | No | Yes（桥接） | BLENDER_BIN 桥接 | DOC formats；FOUND 1 cube 桥接实测 | 0.4.7 | 仅导出，Sculta 不读 `.blend`；GAP-011 |
| FBX | No | No | — | DOC formats | 0.4.7 | 明确不支持，需经 GLB/DCC 转换 |

导入预算：32 MB 文件、200,000 面、4,096 实例、16,384 节点访问（DOC import budgets）。GLB round-trip 保留位置/三角面/PBR 因子/UV/顶点色；丢弃法线/切线（重算）、法线贴图、骨骼/蒙皮/形变/动画/相机/灯光（DOC round-trip 表）。

## 4.8 CLI、WASM 与 MCP 能力

| 项 | 状态 | 证据 | 版本 | 限制 |
|---|---|---|---|---|
| CLI 子命令 eval/lint/render/draw/spec/version/help | SUPPORTED | LIVE `--help`；DOC cli 表 | 0.4.7 | Native 与 WASM 均提供 |
| CLI `inspect <mesh>` | PARTIAL | DOC cli 表；FOUND SCULTA-GAP-002（WASM 退出码 2） | 0.4.7 | 仅 Native 提供；npm/WASM CLI 缺此子命令，代理：MCP inspect 会话态/Blender |
| 脚本执行方式 | SUPPORTED | `eval [file\|-]`；stdin/文件 | DOC cli | 0.4.7 | 两种方言 pipe/compact |
| 检查命令 | SUPPORTED | `lint`、`--critique`、`session.inspect()` | DOC cli/apis.md | 0.4.7 | WASM 无独立 mesh inspect |
| 错误输出与退出码 | SUPPORTED | exit 0/1/2/3 | LIVE help EXIT CODES；DOC cli | 0.4.7 | 3=strict 不变量失败 |
| WASM 支持范围 | SUPPORTED | 图元/布尔/导出/lint/MCP 与 native 一致 | DOC parity matrix | 0.4.7 | WASM 无 `inspect`；`sin/cos/pow` 末位差异 |
| Native-only 功能 | PARTIAL | `inspect <mesh>`；native 显式相机 `--camera frame.json`；`sculta-cad` STEP 导入 | DOC cli/parity/formats | 0.4.7 | 本环境无 Rust，native 未本地验证（GAP-001）|
| MCP 工具列表 | SUPPORTED | `eval`/`inspect`/`tx`/`export` 四工具 | DOC apis.md；FOUND 实测 | 0.4.7 | token 预算文档不一致（GAP-004）|
| MCP 输入输出结构 | SUPPORTED | newline-delimited JSON-RPC 2.0，协议 2024-11-05 | DOC apis.md；FOUND 实测 | 0.4.7 | 未知参数/错误类型先拒绝 |
| MCP 权限与执行限制 | SUPPORTED | `--root DIR`/`SCULTA_MCP_ROOT` 目录限制，符号链接解析 | DOC apis.md；FOUND GAP-012 越界拒绝 | 0.4.7 | 无 root 默认无限制；生产须固定白名单 |

> **环境说明（非 Sculta 能力，不计入能力状态）**：FOUND EXEC-04 —— CodeBuddy Agent 工具权限层拒绝调用 Sculta CLI（用户本机 PowerShell 手动执行成功，exit 0）。这属于 Agent 运行环境 / 工具权限限制，不是 Sculta 引擎能力缺失；不得作为能力状态，也不得据此判定 Sculta 不支持 CLI。

## 4.9 材质、灯光、动画与渲染

| 能力 | 状态 | API / 证据 | 版本 | 限制 / 下游职责 |
|---|---|---|---|---|
| 材质定义 | SUPPORTED | `mat(name,color,metallic,roughness,alpha,emissive,transmission,ior,...)` | DOC operators §Materials；FOUND 材质导出 three.js 读回 | 0.4.7 | PBR 因子，非完整节点着色器 |
| 颜色 | SUPPORTED | `color(r,g,b[,a])`；sRGB→线性转换 | DOC operators | 0.4.7 | GLB 导出转线性 RGB |
| 贴图 | PARTIAL | `unwrap()` 生成 UV；GLB round-trip 保 baseColor/emissive 图像；无贴图绘制/烘焙编辑 | DOC round-trip；FOUND GAP-006 贴图未测 | 0.4.7 | 法线/金属粗糙度/遮蔽贴图被丢弃；贴图绘制在 Blender |
| 灯光 | UNSUPPORTED | 无灯光对象 | DOC CAPABILITY_MATRIX §1（FOUND）；DOC round-trip（lights dropped）| 0.4.7 | Blender 负责 |
| 摄像机 | UNSUPPORTED | 无场景相机对象；只有 PNG 预览固定视角；native 另有 `--camera frame.json` 仅渲染视角 | FOUND CAPABILITY_MATRIX；DOC cli render | 0.4.7 | 无场景相机对象；`--camera` 不是动画相机 |
| 动画 | UNSUPPORTED | 无关键帧/轨道；GLB animations=0 | DOC round-trip；FOUND 实测 | 0.4.7 | Blender/下游负责 |
| 关键帧 | UNSUPPORTED | 无 | SRC GBNF/DOC | 0.4.7 | — |
| 骨骼 | UNSUPPORTED | 规格无 armature/bone/weights/skinning | DOC round-trip；FOUND CAPABILITY_MATRIX | 0.4.7 | BoneDry（另一个项目）非 Sculta |
| 渲染 | PARTIAL | CPU 软件光栅 4 视图 PNG + SVG 蓝图 | DOC cli/render；FOUND 4 视图实测 | 0.4.7 | 非电影级 PBR/光追/景深/运动模糊 |
| 视频输出 | UNSUPPORTED | 无视频导出 API | SRC package.json bin/exports；DOC 无条目 | 0.4.7 | Remotion/Blender 负责 |

> **职责边界**：Sculta 提供“参数化几何 + 严格拓扑预检 + 轻量预览/蓝图 + GLB 交付”；Blender 负责复杂曲面/雕刻/材质贴图/灯光/相机/绑定/动画/渲染；Three.js 负责 Web 读取与交互；Remotion 负责视频化。GLB 导出能力 ≠ 动画/视频制作能力。

---

## 状态汇总计数（本矩阵逐项）

- 基础几何 10 项、曲线曲面 13 项、实体建模 17 项、参数化 11 项、拓扑质量 11 项（另：外部工具检查 1 项，单列，不计入 Sculta 能力状态）、装配 11 项、导入导出 9 行、CLI/WASM/MCP 10 项（另：环境说明 1 项，单列，不计入能力状态）、材质动画渲染 10 项。
- 状态列严格使用四态：`SUPPORTED` / `PARTIAL` / `UNSUPPORTED` / `UNVERIFIED`；状态解释（如“以 bevel 实现”“仅 Native”）写在限制列，不写入状态列。
- `UNSUPPORTED` 明确项：几何约束/草图约束/约束求解/特征依赖树（参数化）、装配约束/装配运动关系（装配）、FBX（格式）、灯光/摄像机场景对象/动画/关键帧/骨骼/视频输出（渲染动画）。
- `UNVERIFIED` 明确项：曲线偏移（0.4.7 未发现 offset API，但未发现 API 不足以证明功能绝对不存在，故既非 PARTIAL 亦非 UNSUPPORTED）、独立非平面曲面质量、独立 fillet 精度、原生二进制行为（本环境无 Rust）。
- 冲突记录：MCP token 预算（README 900 / connect 721 / agent-setup <800）与 WASM 体积（官方 ~0.8MB / 实测 raw 1.70MB）为文档口径差异，分别记录，不掩盖（FOUND GAP-003/004）。

> 本矩阵为能力研究结论，不替代实际复杂模型建模验收；下一阶段测试计划见 `NEXT_GEOMETRY_TEST_PLAN.md`。
