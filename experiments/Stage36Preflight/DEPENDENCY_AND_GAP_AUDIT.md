# Stage36 依赖与 GAP 审计（DEPENDENCY_AND_GAP_AUDIT）

- 任务：`TASK-STAGE36-PREFLIGHT-AND-ASSET-LOCK-01`（WP-06）
- 数据来源：`origin/audit/post-stage35-roadmap-fix-02` @ `4f9c2f2a7c90e2bc3b22035a7d96f89070966357` 的 `00_Overview/GAPS.md`（原始 blob SHA-256 `dbed72192afa3863f0d9c5d52b19c4146c4e292abe8f2d70e23e891fc739ff6e`，与 `archive/stage35-ero-07` 的同一文件字节相同；脚本逐行解析 Markdown 表格，不按全文关键词计数）。
- 机器可读证据：`evidence/gap_audit.json`
- 结论先行：**GAP 状态未被本任务修改**；当前共 **224** 条，**CLOSED 7 / OPEN 217**；Stage24/25/35 相关 GAP 全部保持 OPEN。不存在单独编号的“必须关闭才能启动”的 GAP，但**授权/许可/运行时缺失**仍是 Stage36 启动门槛的前置未决项（G3/G4 `PARTIALLY_MET`，见主报告）。

## 1. 当前 GAP 总账（只读复核）

| 指标 | 实测值 |
|---|---:|
| GAP 表格总行数 | **224** |
| CLOSED | **7** |
| OPEN | **217** |
| CLOSED ID 清单 | GAP-001、GAP-002、GAP-003、GAP-004、GAP-005、GAP-017、GAP-063 |
| 重复 ID | 0 |
| 非法状态/非法行 | 0 |
| Stage35 归档版本一致性 | 与 `origin/archive/stage35-ero-07:00_Overview/GAPS.md` 逐字节相同（`identical_to_stage35_archive_gaps=true`） |
| Stage36 GAP-225～231 | 仅为路线审计建议编号；**本轮未登记、未修改 GAPS.md** |

## 2. Stage24 / Stage25 相关 GAP（GAP-166～181：18 条，全部 OPEN）

| GAP ID | 状态 | 主题 | 对 Stage36 的含义（不得越界） |
|---|---|---|---|
| GAP-166 | **OPEN** | 斜拉索/主缆为教学几何，未做索力、找形、成桥状态、稳定、抗风与疲劳验证 | Stage36 只做视觉表现，不得声称索力/找形/受力验证；仅作定性示意 |
| GAP-167 | **OPEN** | 悬索桥主缆悬链线为教学近似，边跨分段线性，未做真实线形/吊索力/鞍座/锚固设计 | 若视觉引用悬索桥需明确教学近似标签；不进入 Stage36 工程结论 |
| GAP-168 | **OPEN** | 桥墩/桥台/支座/基础仅几何与关系示意，未做地基承载力、沉降、桩基承载力与支座力学验证 | 不得把下部结构几何检查当成力学/地基验证 |
| GAP-169 | **OPEN** | 构件库为盒体/定向段近似，未建真实截面细部、锚固区局部、索夹/支座内部与节点设计 | Stage36 构件细节只能按教学近似呈现；不得宣称真实节点/截面设计 |
| GAP-170 | **OPEN** | Blender/Three.js 为单机表达验证，未做跨 GPU 像素一致性、BIM（IFC）交换与大规模性能基线 | Stage36 不承诺跨 GPU 一致/IFC/性能基准；仅单机教学验收 |
| GAP-171 | **OPEN** | 短验证视频为截图蒙太奇，未制作施工阶段/结构展示动画与 Remotion 长片 | Stage25 后续已做逐帧短样片，但长片/Remotion 缺口仍未由 Stage24 关闭；Stage36 拟推进但不得自行关闭 |
| GAP-172 | **OPEN** | 跨课程综合验证覆盖有限，未建全桥群综合场景、施工阶段与真实工程规范审查 | Stage36 不建全桥群/规范审查；只读复用 CMP 单一案例 |
| GAP-173 | **OPEN** | SVG 图纸为构件投影/参数示意，非施工图，无尺寸标注/材料表/图签/规范审查 | 不得把 Stage24 SVG 当施工图/规范审查依据 |
| GAP-174 | **OPEN** | 施工演示为程序化运动学，不含真实施工工艺/物理仿真；连续梁悬臂浇筑与悬索桥施工未实现，索力调整仅概念 | Stage36 若做施工/构件状态动画，必须标注“程序化运动学、非真实施工/物理”，不得暗示施工安全/进度/机械选型 |
| GAP-175 | **OPEN** | 桥面系与附属设施仅几何示意，未做排水水力、照明照度、标线视认、护栏防撞等级与构造细节验算 | Stage36 的灯光/照明为视觉教学，不是照度/防撞/排水验算 |
| GAP-176 | **OPEN** | 桥面系仅梁桥（两跨/三跨）参数化，斜拉桥/悬索桥/拱桥/刚构桥无独立桥面系模型 | Stage36 主案例限 Stage25 CMP 梁桥+平原河流；不扩展桥面系模型 |
| GAP-177 | **OPEN** | 环境为教学近似地形/道路/河流，无真实 DEM/GIS/水文与道路平竖曲线/超高/视距/排水验算 | Stage36 环境为教学视觉背景，不得称真实地形/水文/道路设计；也不得与 Stage35 真实 DEM/侵蚀求解混同 |
| GAP-178 | **OPEN** | 装配系统局部坐标轴对齐无旋转、无多级子装配、无碰撞/拆解路径检查 | Stage36 同源契约需如实继承装配限制；不得宣称完整装配干涉/拆解路径验证 |
| GAP-179 | **OPEN** | 展示动画仅 Three.js 逐帧捕获短样片；Remotion 未接入、Blender 动画未验证、wide 轨道未扩展、无字幕/配音/后期 | 这是 Stage36 候选课程主要推进方向；Stage36 的 Remotion/Blender 动画成果应新建并验证，但**不关闭历史 GAP**，仅可记录“部分推进”与新增发现 |
| GAP-180 | **OPEN** | 综合场景仅“梁桥 + 平原河流”单一组合，未覆盖多桥型/多环境同场综合 | Stage36 案例沿用 Stage25 CMP 221 构件；不承诺多桥型/多环境；不得把单一场景说成全桥群验证 |
| GAP-181 | **OPEN** | 通用模块尚无机械/建筑/城市跨领域真实调用验证；全体系无工程计算与规范审查 | Stage36 仅桥梁域表现；不得宣称跨领域调用验证或工程规范审查 |

## 3. Stage35 相关 GAP（GAP-215～224：10 条，全部 OPEN）

| GAP ID | 状态 | 主题 | 对 Stage36 的含义 |
|---|---|---|---|
| GAP-215 | **OPEN** | 表现层不含物理求解，跨过程耦合仅表达层编排 | Stage36 同为表现/渲染/成片阶段，不得把视觉合成称为多物理耦合 |
| GAP-216 | **OPEN** | Stage30 R0 研究阶段无求解输出，无法提供动态地形或数值通道 | 与 Stage36 无直接接口；不引用为桥梁数据源 |
| GAP-217 | **OPEN** | Stage29 静态单帧与 Stage31 单步 before/after 无连续时间序列 | 与 Stage36 无直接接口；强调不得补帧伪造时间序列（Stage36 同样适用） |
| GAP-218 | **OPEN** | Stage32 主案例为合成教学沙丘、参数未标定；CA 对照为 P0/P1 | Stage36 不复用 Stage35 地形场景作为主案例；仅参考管线模式 |
| GAP-219 | **OPEN** | Stage33 上游动画时间元数据矛盾且账本为 conceptual | 提醒 Stage36 时间轴/帧率/采样元数据必须自洽并记录 |
| GAP-220 | **OPEN** | Stage34 V14 仍 PARTIAL（第三类地貌缺失、无一一单元对应） | 与 Stage36 无直接接口；不得借 Stage35 表达层提升 V14 |
| GAP-221 | **OPEN** | Cycles 仅视觉渲染 2 帧，未做全序列/动画渲染 | Stage36 拟进行 Cycles 静帧+短序列，但当前仅预检 smoke、无 Stage36 测试；不关闭 GAP-221 |
| GAP-222 | **OPEN** | Remotion 动画为 2D 数据驱动技术展示，未录制实时三维视角（含 CH9 300 帧离线 Three.js，不是实时录制） | Stage36 拟做桥梁 Remotion 成片；现阶段 Remotion 运行时不可用/未测试；不关闭 GAP-222 |
| GAP-223 | **OPEN** | 跨引擎全量逐帧对照仅覆盖 Stage32，其余阶段为契约+冒烟 | Stage36 设计了三向一致性矩阵（TV-08），但尚未运行；不引用 Stage35 结果充当 Stage36 证据 |
| GAP-224 | **OPEN** | 真实数据标定、外部科学审阅与工程/预测用途验证未完成 | Stage36 同样无工程/预测用途验证；不得声称 PHYSICS/ENGINEERING_VALIDATED |

## 4. 依赖关系与前置条件分析

### 4.1 阶段依赖（事实状态）

- **Stage24**（`archive/stage24-bridge-foundation-01` @ `7d619ea...`）：已独立审核并正式归档，结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS` / `ARCHIVE_COMPLETED_WITH_DISCLOSED_LIMITATIONS`，F-01～F-05 保持披露；Stage36 只读引用 BRDG-05～08 的模型/构件/下部结构成果。
- **Stage25**（`archive/stage25-bridge-foundation-01` @ `0deb0e13...`）：两轮独立审核后正式归档（`ARCHIVED_WITH_DISCLOSED_LIMITATIONS`）；Stage36 综合案例直接只读引用其 CMP 221 构件及九场景/源码/测试文档。
- **Stage35**（`archive/stage35-ero-07` @ `0047d590...`）：已正式归档（`ACCEPTED_WITH_DISCLOSED_LIMITATIONS` / `ARCHIVED`），仅地貌侵蚀表达层；Stage36 只读借鉴其契约/Blender-Cycles/Three.js/Remotion 管线模式，不复用地貌成果/画面/结论。
- **Stage36**：**尚未启动**；本任务分支 `audit/stage36-preflight-asset-lock-01` 只是审计分支，不是开发分支。
- **Stage37 及以后**：不得启动。

详细状态和冲突记录见 `STAGE36_PREFLIGHT_REPORT.md` 与 `evidence/status_conflicts.json`；归档保护见 `ARCHIVE_PROTECTION_REPORT.md`。

### 4.2 是否存在必须先解决的 GAP？

- **不存在单独编号的 GAP 作为阻断项**：当前 GAP 中没有“关闭后才能启动 Stage36”的条目；Stage24/25/35 的 OPEN GAP 是**边界披露**，要求 Stage36 只读引用并继承限制，不要求也不允许为启动而关闭。
- **但存在非-GAP 的前置未决依赖**（必须如实列为门槛未完全满足的原因）：
  1. **Remotion/React 运行时可执行性与许可**：当前环境不可用；版本与许可未锁定（`REM-LIC-001` PENDING）→ 影响 G3/G4。
  2. **音频/配乐/配音素材**：归档中 0 个音频资产；可选声音素材需原创或另行合法授权，不许默认无版权风险 → 影响 G3（若声音为选学，可不阻塞核心，但不能把未授权音频带入成片）。
  3. **Stage36 新资产（同源契约、Blender 场景、材质/灯光/相机、Three.js 查看器、Remotion 工程、验证套件）**：按规则当前未创建，台账标 `PENDING`；需启动授权后按 `ASSET_SOURCE_LEDGER.md` 派生/自制并登记。
  4. **Node 版本双轨**（PATH v22.23.2 vs Program Files v26.11.1）未锁定；需在 Stage36 启动前选定并记录。
  5. **导出格式（Blender→Three.js）与实际跨引擎链路未测试**：矩阵已定义，但无 Stage36 资产运行结果 → G4/G5 需在启动后按 TV-01～TV-12 验证。

### 4.3 严禁的 GAP 操作（本任务遵守情况）

- 未关闭、未合并、未重编号、未删除任何历史 GAP；
- 未以 Stage36 准备工作为由修改 `00_Overview/GAPS.md` 或任何历史归档；
- 未登记建议的 GAP-225～231；未创建 Stage36 开发分支或 `experiments/BridgeProduction01/`。

**WP-06 结论**：GAP 账目核对一致（224 / 217 OPEN / 7 CLOSED），Stage36 相关 GAP 均 OPEN 且未改；历史资产保护通过（见 `ARCHIVE_PROTECTION_REPORT.md`）。但 GAP 总量不变并不等于启动门槛全部满足：Remotion 许可/运行时、音频策略、新资产 PENDING 与链路未测仍使 G3/G4 只能判 `PARTIALLY_MET`。