# Stage 28 约定（TerrainFoundation03）

## 1. 阶段身份与状态

- 阶段：Stage 28 / TERRAIN-FOUNDATION-03；分支：`learning/terrain-foundation-03`；基线 `4de651edad276a6929c2a1520d9ae227efaaef53`。
- 当前状态：**研究/课程设计完成（第一阶段），未编写核心代码，未正式归档，等待独立审核**。
- 本阶段文件是研究/课程设计文档；不得将 `STAGE28_*.md` 当作已实现模拟代码、已验证资产或正式归档成果。
- 后续技术阶段编号 Stage 29～35 为建议，需独立审核/新任务书确认；不在 Stage 28 自动启动。

## 2. 真实性标注约定

- **R0_RESEARCH**：文献/工具/算法/课程设计研究；无实现、无新增验证（Stage 28 当前状态）。
- **GEOMETRY_VALIDATED**：既有 Stage 26/27 几何/网格/材质/演示验证等级；Stage 28 不改变、不提升。
- 未来实验另加过程标签，不能与几何等级混淆：
  - **P0_ARTISTIC_APPROX**：颜色/法线/噪声/贴图/纯镜头表达，不是过程模拟；
  - **P1_KINEMATIC_MASS_TRANSFER**：明确规则/质量会计但非标定物理过程（例如教学休止角/预计算滑移）；
  - **P2_EMPIRICAL_PROCESS**：经验/半经验过程模型（SPL、Exner/输沙、坡面休止角松弛/重力再分配（图形学 Thermal Relaxation，非地貌学热侵蚀）、风沙经验式、一线岸线等），注明标定/尺度/边界；
  - **P3_PROCESS_BASED_RESEARCH**：耦合物理近似/研究级模型，需基准对比与专家审核；本项目当前未达到。
- **禁止事项**：只改颜色/贴图不算侵蚀；粒子贴图不算泥沙输运；凹坑/裂纹贴图不算滑坡；漂亮河道不算水文；垂直夸张/镜头透视不得掩盖水平尺度错误；不得标记 `PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED`。

## 3. 范围与保护约定

- 不修改 `main`；不修改/覆盖 Stage 23～27 归档目录（`ArchitectureFoundation01～07`、`BridgeFoundation01`、`TerrainFoundation01`、`TerrainFoundation02` 等）；不新建仓库/分支（本阶段分支已按任务指定创建）。
- 不实现核心侵蚀引擎、不做展示性 Demo；不把植被、道路、隧道、建筑、桥梁工程耦合混入本阶段；只记录未来通用模块接口方向。
- 历史 GAP 全部保持 OPEN；新增 GAP-191～200 全部 OPEN；不关闭/合并/重编号任何 GAP。
- 用户未跟踪 `.miora` 文件不提交；不删除历史证据/报告。

## 4. 文档与命名约定

- 核心交付固定为：`STAGE28_RESEARCH.md`、`STAGE28_TOOLS.md`、`STAGE28_ALGORITHMS.md`、`STAGE28_REFERENCES.md`、`STAGE28_CURRICULUM.md`、`STAGE28_ROADMAP.md`、`GAPS/STAGE28_GAP.md`。
- 标题/字段应可机器检查：六模块名、工具名、七种算法名、课程单元 ERO-01～07 的 10 项要素、GAP-191～200。
- 工具调研必须包含官方/GitHub 链接、许可证、维护/版本、算法路线、真实 DEM、动态、导出、Blender/Three.js/Remotion 集成、学习库价值与建议；许可证未核实者明确标注。
- 课程单元必须包含：学习目标、基础理论、核心算法、成熟工具及参考项目、实践内容、Blender 实现方向、Three.js 实现方向、真实性要求、自动化测试方向、常见错误与 GAP。

## 5. 证据与检查约定

- 自动化检查仅做文档/索引/字段/GAP/范围/保护一致性，不冒充技术测试；
- 检查结果写 `validation/stage28_docs_check.json`，日志可写 `logs/stage28_docs_check.log`（`*.log` 可能被 `.gitignore` 忽略，不纳入提交）；
- 证据索引 `evidence/EVIDENCE_INDEX.md` 记录官方/GitHub URL 核验日期（2026-12-17）、文档、检查命令与结果；
- 独立审核前不正式归档；提交推送后由交付报告记录实际提交 SHA/分支 HEAD，不要求提交在自身文件中记录自己的 SHA；不追加无意义 SHA 回填提交。

## 6. 未来衔接约定

- Stage 26/27 资产只读；真实 DEM 非等距 dx/dy（190.332348 m / 276.35 m）必须继续保留在数据契约中；
- 机械/桥梁基础通用模块（GEN-TER/GEN-ROAD/GEN-WAT/GEN-CMP 等）只做接口关联，不修改其命名空间/行为，不越界开展工程模块；
- 每个后续技术阶段先定数据契约/质量账本/参数来源/真实性边界，再做表达；Blender 离线渲染与 Three.js 实时/QA 消费同一份数据；Remotion/HyperFrames 只做时间轴与合成。