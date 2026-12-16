# BRDG-10 桥梁构件连接与空间装配（课程导读）

> Stage 25 · 桥梁基础第三阶段 ｜ 完整知识文档：`knowledge/stage25/BRDG-10_桥梁构件连接与空间装配.md` ｜ 场景：`ASM`（并在 `CMP` 复用）｜ 真实性等级 STRUCTURE_VALIDATED。

## 本课学什么

1. **统一装配关系表达体系**：节点（`node_id / parent_id / world_position_mm / local_position_mm / local_frame / world_frame / explode_vector_mm / order_rank`）、连接（`connection_type`：`parent_child 138 / surface_contact 53 / bearing_seat 16`）、约束、装配顺序（147）、拆解顺序（147，严格逆序）、装配状态。
2. **父子层级与坐标**：有根树、无环、关键支承链 `桩基→承台→墩柱→盖梁/台帽→支座→纵梁→横隔板/桥面板→铺装/防水/附属`；`world = parent.world + local`（轴对齐简化）；`A02–A04` 验证。
3. **关键连接与对位**：梁体—支座、支座—盖梁/台帽、桥面板—纵梁（`critical_joints` 3 处），装配态接触偏差 ≤ 0.5 mm（`A06`）。
4. **双向演示与状态可复现**：`setAssemblyState({mode:'assembled'|'exploded'|'sequence', direction:'assemble'|'disassemble', progress})`；`disassemble(p) = assemble(1-p)` 严格互逆（`A07/A09`）。
5. **通用化**：`generic/assembly_system.js`（`GEN-ASM-01`）不依赖桥梁语义，可复用于机械/建筑。

## 关键文件与证据

- 模型：`src/core/stage25/bridge_assembly.js`（`BRDG-M10`）+ `src/core/stage25/generic/assembly_system.js`
- 检查：A01–A09 → `validation/stage25_model_structure_checks.json`（全 PASS）
- 扩展：`REGR-ASSEMBLY-ASM/CMP`、`API-ASM-STATE`、`REUSE-DECK-*` → `validation/stage25_extra_tests.json`
- 浏览器：`validation/stage25_browser_qa_report.json`（assembly_demo：p=0 时 147 离位、p=1 时全部归位）
- 动态样片：`renders/stage25/stage25_assembly_demo.mp4` → `validation/stage25_video_report.json`
- Blender：`validation/stage25_blender_geometry_report.json`（`ASM_ROOT_ASM` 装配父子层级 + 顺序检查）
- 场景规模：147 构件 / 123 语义关系 / 207 装配连接；哈希 standard `b8939fcd` / wide `f0d2bcec`

## 常见误区

- 只把模型摆在一起、没有连接关系/约束/顺序数据（`A01–A05` 会失败）。
- 父子成环、父节点后装配、拆解顺序非装配逆序。
- 把 `bearing_seat` 接触关系误当作真实支座力学。

## 未解决（详见知识文档 §15）

真实节点设计（螺栓/连接板/焊缝）缺失（GAP-169）；无旋转局部坐标系、无多级子装配与碰撞检查（GAP-178）；悬索桥吊杆—主缆未入装配系统。