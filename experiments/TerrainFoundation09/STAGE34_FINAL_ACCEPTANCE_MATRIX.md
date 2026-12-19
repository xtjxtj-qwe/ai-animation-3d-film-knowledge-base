# Stage34 · ERO-06 最终验收矩阵（FIX-02 后）

> 任务：`TASK-STAGE34-01-FIX-01` / `TASK-STAGE34-01-FIX-02`｜阶段：Stage 34 / ERO-06｜日期：2026-12-19
> 真实性：**P2_EMPIRICAL_PROCESS**（未标定；非工程岸线预测）
> 分支：`learning/terrain-foundation-09`；Stage34 初版基线 `7ff90d1`，FIX-01 基线 `9a3b6927eaa5e4ed4ef54d2ebd476852c452fbd6`，FIX-02 基线 `d8263ccb74f11f11e709160ec8c93a6528365425`
> 状态取值：PASS / PARTIAL / NOT_RUN / NOT_APPLICABLE / OPEN_GAP（NOT_RUN 不计 PASS）

## 证据层级（低层不得替代高层）
L1 代码存在 → L2 静态检查 → L3 自动化测试 → L4 独立数值验证（解析解） → L5 实际软件环境验证（Blender/浏览器） → L6 真实数据验证（本阶段未达）。

| 部分 | 验收项 | 状态 | 证据路径 |
|---|---|---|---|
| 基线 | Git 基线与保护核验 | PASS | STAGE34_BASELINE_AUDIT.md；FIX-01 开始前本地/远程 HEAD=9a3b692；main/Stage26–33 未改 |
| Gate0 | 前置资产调查 | PASS | STAGE34_ASSET_INVENTORY.md |
| Gate1 | 理论/算法/工具/参考/GAP 研究 | PASS | STAGE34_THEORY.md / ALGORITHMS.md / TOOLS.md / REFERENCES.md / GAP.md（ALGORITHMS 已同步 FIX-C/D/H） |
| Gate2 | 模型设计/数据契约/Schema/配置 | PASS | STAGE34_MODEL_DESIGN.md / DATA_CONTRACT.md / schema / configs（契约已同步 FIX-C/D/H + 可执行验证） |
| M1 | 波浪边界条件 | PASS | src/wave/wave.js；V1/V7/V8；FC5–FC8（最短角路径/严格递增） |
| M2 | CERC 沿岸输沙 + 单位/参数检查 | PASS | src/transport/cerc.js；V7/V8/V12 |
| M3 | 一线岸线演化 + 三类边界 | PASS | src/shoreline/one_line.js；V3/V5/V6；FD1–FD6 |
| M4 | 简化海滩剖面（几何表达层） | PASS | src/beach/profile.js；V10；FH1–FH3；is_hydrodynamic=false |
| M5 | 泥沙收支账本 | PASS | src/ledger/ledger.js；FA1–FA8；V5/V6/V9 |
| 导出 | 统一 JSON 导出器 + SHA256 | PASS | src/simulate.js；outputs/*.json；V13；DC1/DC2 |
| V1–V3 | 静止/均匀/梯度基准 | PASS | outputs/test_log.json |
| V4 | 解析解（Pelnard-Considère） | PASS | L2=1.27e-4 < 5e-4；FB2 证明超阈值 FAIL；test_summary.md |
| V5–V6 | 质量守恒（封闭/开放） | PASS | V5 使用非零初值；V_error≈1e-11/-5.7e-14 |
| V7–V10 | 波向/波高/沙源/海平面敏感性 | PASS | test_summary.md |
| V11 | 网格/时间步收敛 | PASS | L1/L2/L∞ 三组均记录；严格单调且末项≤首项35%；FB1/FB2 负向验证 |
| V12 | 非法输入 | PASS | 10 类 REJECTED；FC1–FC4/ FD6 扩展 |
| V13 | 确定性 | PASS | SHA256=12f777b9… 双跑一致 |
| V14 | Stage27 只读 + 跨模块几何映射 | **PARTIAL** | `evidence/v14_geometry_mapping_fix02.json`：恒真断言已删；26 项可失败断言通过；仅 beach/rock_cliff 两类、无一一单元对应 → 保留 PARTIAL；SHA256 与 GEOMETRY_VALIDATED 边界成立 |
| FIX-A | 逐帧账本/三口径/不可变快照 | PASS | FA1–FA8；src/ledger/ledger.js；src/simulate.js |
| FIX-B | V11 真断言/V4 阈值/负向测试 | PASS | FB1/FB2；tests/run_all.mjs |
| FIX-C | 严格递增/有限性/最短角路径 | PASS | FC1–FC8；src/config.js / wave.js / one_line.js |
| FIX-D | closed/flux/open 语义与账本符号 | PASS | FD1–FD6；boundary_method 入导出 |
| FIX-E | Blender 真实消费/逐帧显隐/重开 | PASS | evidence/blender_qa.json（10/10）；blender_verify_fix01.json；cycles_fix01.png |
| FIX-F | Three.js 波向/Q 分离/剖面位移 | PASS | evidence/viz_qa.json（13/13）；viz_qa_fix01.json |
| FIX-G | V14 真实跨模块映射 | PARTIAL | 实际执行 Stage27 接口并完成特征点映射；无一一单元对应，保留 PARTIAL |
| FIX-02-A | 删除 V14 恒真断言 | PASS | tests/v14_mapping.mjs + tests/run_all.mjs；`|| true` 已移除 |
| FIX-02-B | 真实特征点映射与几何基准对照 | PASS | evidence/v14_geometry_mapping_fix02.json（2 类真实 coast_type、26 项断言、偏差 0） |
| FIX-02-C | V14-N1…N6 负向测试 | PASS | outputs/fix02_regression.txt；6/6 被同一验证器拒绝 |
| FIX-02-D | 机器可读 V14 证据 | PASS | evidence/v14_geometry_mapping_fix02.json |
| 边界 A | Stage27 原始几何自身验证 | PASS | validateCoastScene().ok=true；源文件 SHA256 未变 |
| 边界 B | Stage27→Stage34 映射一致性 | PARTIAL | 特征点映射 PASS；一一单元对应不存在；第三类 coast_type 缺失 |
| 边界 C | Stage34 过程模型真实性 | PASS（口径声明） | P2_EMPIRICAL_PROCESS、calibrated=false；不继承 Stage27 GEOMETRY_VALIDATED |
| FIX-H | 剖面坡度/连续性/位移/SL 语义 | PASS | FH1–FH3；STAGE34_ALGORITHMS.md |
| FIX-11 | 可执行输出数据契约验证 | PASS | src/validation/contract.js；DC1–DC3；outputs/contract_validation.json |
| Gate5 | Three.js 动态可视化 + 烟测 | PASS | STAGE34_VISUALIZATION.md；evidence/viz_qa.json（13/13） |
| Gate6 | Blender 导入接口 + 重开 | PASS | STAGE34_BLENDER.md；evidence/blender_qa.json（10/10） |
| Gate6 | Cycles 视觉渲染 | PASS | evidence/cycles_fix01.png（真实渲染，仅视觉） |
| 工具 | 大型求解器实际运行 | NOT_APPLICABLE | 任务书仅文档调研，不安装；GAP-211/199 OPEN |
| 科学 | 真实波浪数据标定/真实岸线对照 | OPEN_GAP | STAGE34_GAP.md；GAP-196/198 OPEN |
| 科学 | Stage27 第三类海岸特征点 | OPEN_GAP | 实际 shoreline 仅 beach/rock_cliff；未伪造第三类；v14_geometry_mapping_fix02.json |
| 科学 | Stage27→Stage34 一一单元对应 | OPEN_GAP | 10 m/470 m 合成岸段 vs 100 m/4000 m 岸段，尺度与范围不匹配 |
| 科学 | 波浪折射/绕射/跨岸/风暴/SLR 真实预测 | OPEN_GAP | STAGE34_THEORY.md §6；GAP-196 |
| 文档 | 全部 Stage34 文档与最终报告 | PASS | 本目录 STAGE34_*.md |
| 索引 | 实验索引/总索引/CHANGELOG/路线图/Agent 说明 | PASS | 见 Git 提交记录（仅追加 Stage34 相关，不改 Stage33 历史） |

## 汇总
FIX-02 后自动化 **50 项 = 49 PASS + 1 PARTIAL（V14）**，FAIL=0、NOT_RUN=0；浏览器烟测 **13/13 PASS**；Blender/Cycles **10/10 PASS**。FIX-01 全部测试保持 PASS，无回退。V14 的 26 项特征点映射断言与 V14-N1…N6 负向测试均真实可失败；整体一致性因缺第三类地貌与一一单元对应如实标为 PARTIAL/OPEN_GAP。真实性保持 `P2_EMPIRICAL_PROCESS`，未标定，非工程预测；Stage27 `GEOMETRY_VALIDATED` 不传递。
