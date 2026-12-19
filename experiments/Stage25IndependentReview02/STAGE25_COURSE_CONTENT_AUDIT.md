# Stage 25 课程内容与文档一致性审核

- 任务：`TASK-STAGE25-INDEPENDENT-REVIEW-02`（WP-05 课程部分 + WP-03 文档复核）
- 被审核 SHA：`c6724800350ec4b1cc909396a5e24240e6b4f1e6`（分支 `audit/stage25-review-fix-01`）
- 审核分支：`audit/stage25-independent-review-02`
- 审核日期：2026-12-20（Asia/Shanghai）
- 审核者：主审核 Agent（Doubao MainAgent，独立第二轮复核）
- 工具版本：Node `v22.23.2`、Git `2.56.0.windows.3`、PowerShell `7.6.4`
- 实际执行命令与退出码：`node tests/stage25_check_documents.mjs` → exit `0`（`STAGE25_DOCUMENT_CHECK total=45 pass=45 fail=0 ok=true`，日志 `evidence/logs/stage25_check_documents.mjs.out.log`，结果 `evidence/validation_rerun/stage25_document_check_report.json`）
- 证据：`evidence/logs/stage25_check_documents.mjs.out.log`、`evidence/validation_rerun/stage25_document_check_report.json`、`evidence/model_dump_crosscheck.json`、本审核直接阅读的课程原文（路径见下）
- 未执行：未做教学效果/人工学习成效实验（超出技术审核范围）；未重新编写课程文档（保护边界）。

## 1. 课程体系完整性

Stage 25 包含 6 门课程（BRDG-09～14），每门有知识文档 + 课程导读 + 对应模型/场景/参数/验证证据：

| 课程 | 知识文档（`knowledge/stage25/`） | 导读（`lessons/`） | 规模（行/字节） | 对应场景/模块 | 复核 |
|---|---|---|---:|---|---|
| BRDG-09 桥面系与附属设施 | `BRDG-09_桥面系与附属设施.md` | `BRDG-09_桥面系与附属设施.md` | 150 行 / 16,028 B | DECK；`bridge_deck.js` | 全文阅读 |
| BRDG-10 桥梁构件连接与空间装配 | `BRDG-10_桥梁构件连接与空间装配.md` | `BRDG-10_桥梁构件连接与空间装配.md` | 132 行 / 14,378 B | ASM（CMP 复用）；`bridge_assembly.js` | 阅读 §1～§7 及章节结构 |
| BRDG-11 桥梁施工阶段 | `BRDG-11_桥梁施工阶段.md` | `BRDG-11_桥梁施工阶段.md` | 144 行 / 14,870 B | CONB / CONC；`bridge_construction.js` | 全文阅读 |
| BRDG-12 桥梁与道路河流山地组合 | `BRDG-12_桥梁与道路河流山地组合.md` | `BRDG-12_桥梁与道路河流山地组合.md` | 126 行 / 15,354 B | ENVP / ENVV / ENVU；`bridge_environment.js` | 阅读 §1～§7 及章节结构 |
| BRDG-13 桥梁结构展示动画 | `BRDG-13_桥梁结构展示动画.md` | `BRDG-13_桥梁结构展示动画.md` | 145 行 / 16,740 B | ANIM（CMP 复用）；`bridge_showcase.js` | 阅读 §1～§7 及章节结构 |
| BRDG-14 桥梁域综合验证 | `BRDG-14_桥梁域综合验证.md` | `BRDG-14_桥梁域综合验证.md` | 137 行 / 15,798 B | CMP；`bridge_comprehensive.js` | 全文阅读 |
| 课程索引 | `knowledge/stage25/README.md` | — | 52 行 / 5,153 B | 六课总览、复现命令、真实性边界 | 全文阅读 |

- 6 份知识文档均具备 15 个教学章节：学习目标、基础概念、结构组成、常见类型、三维建模方法、参数化设计方法、空间关系、动画或交互方法、Blender 实现方法、Three.js 实现方法、常见错误、验证方法、可复用模块、与其他课程的关联、尚未解决的问题（BRDG-10/12/13 等文档章节编号核对一致）。
- 6 份课程导读均含“本课学什么 / 关键文件与证据 / 常见误区 / 未解决（详见知识文档 §15）”，并指向对应知识文档与模型/验证资产。
- `STAGE25_REPORT.md`、`BRDG_01_14_TOTAL_INDEX.md`、`GENERIC_MODULES_INDEX.md`、`STAGE25_GAPS.md` 与 `00_Overview/GAPS.md` 的课程/场景/GAP 对应关系完整；文档一致性自动检查 45/45 PASS。

## 2. 教学内容实质与正确性（抽样核对）

### BRDG-09 桥面系与附属设施
- 概念层次清晰：铺装/防水/桥面板/纵梁/横隔板/伸缩缝/附属设施/宽度分解闭合；给出竖向层序 `z_layout_mm`（铺装 0～-100、防水 -100～-120、桥面板 -120～-380、纵梁 -380～-1380 mm）与横向分带，和 dump/检查项 D02/D03 对齐。
- 结构数量（standard 123 构件、16 图层、8+8+18+8+8+3+4+4+4+18+12+10+4+4+8+2=123）与独立复算/Blender 一致。
- 常见错误与限制写实：五类桥型对比仅为教学对比；参数化桥面系仅梁桥/三跨变体；未做水力、照度、防撞等级、标线视认性、钢筋构造验算；明确教学假设与 GAP-175/176/169。

### BRDG-10 桥梁构件连接与空间装配
- 给出节点字段、父子层级、局部/世界坐标关系（`world = parent.world + local` 且说明轴对齐无旋转简化）、连接类型统计、约束容差 0.5 mm、装配状态机（assembled/exploded/sequence assemble/disassemble，A09 互逆）、装配/拆解顺序父先子后与逆序。
- 明确 A03 仅为派生字段一致性（与修复后源码标题一致），真实几何对位由 A04/A06 承担；无把 JSON/派生字段当独立几何测量。
- 限制明确：支座/螺栓/焊缝仅几何/逻辑层，无刚度/预紧/强度；`local_frame` 无旋转、单层装配树、无碰撞检测（GAP-178）。

### BRDG-11 桥梁施工阶段
- 明确区分静态阶段模型/程序化施工演示/真实施工过程模拟三类表达，显式标记 `demonstration_kind=procedural_construction_demonstration`、`not_real_simulation=true`，反复声明“程序化施工演示 ≠ 真实施工仿真”。
- CONB 6 阶段（0–2s 基础 5、2–4s 墩台 7、4–5.5s 支座 12、5.5–10s 纵梁吊装 8、10–11.5s 横隔板 18、11.5–14s 桥面/护栏 12；合计 62）与 CONC 6 阶段（10+14+9+24+0+1=58；S5 索力调整空构件为有意概念阶段）与实际 dump 尺寸/阶段数一致；轨迹类型 linear/lift_travel_lower、前置条件、component_windows 说明清晰。
- 边界充分：连续梁悬臂浇筑/挂篮/湿接缝/体系转换与悬索桥施工未实现（GAP-174）；时间/轨迹为教学假设；无碰撞/净空/机械臂耦合检查。

### BRDG-12 桥梁与道路河流山地组合
- 三环境场景（ENVP 平原河流 219、ENVV 山谷跨越 301、ENVU 城市道路 248）组成与独立复算一致；说明地形 patch 实体、河床/河岸/水面、道路横断面/纵坡/横坡、桥路/桥河/桥地空间衔接检查（E05/E06 等）。
- 直接声明地形/河流/道路为教学近似，不是真实 DEM/GIS/水文/道路平竖曲线设计（GAP-177）；ENVV 17 段线性山谷剖面与三跨桥尺寸写明。

### BRDG-13 桥梁结构展示动画
- 清楚定义时间轴/轨道/关键帧/插值/约束跟随/事件/播放控制；ANIM 15s/30fps/26 轨道（25 物体+1 镜头）与 9 事件、约束 [4,12.5]s 与独立复算一致；明确镜头与物体轨道分离可单独开关。
- 诚实分工：Three.js 已实际用于逐帧捕获教学样片；Blender 只做静态资产/几何验证（未做 Blender 动画）；Remotion 未引入（GAP-179）；未做同屏桥型对比动画。
- **文档—实现细节差异（非阻塞）**：§7 写“关闭镜头运动后使用用户轨道视角”，独立探针发现关闭后相机停留在最后 override 位姿，需点击视图/`setView` 或切换场景才复位默认视角（详见 `STAGE25_ASSET_AND_SCENE_AUDIT.md` §4.4、总报告第 5 节）。不影响镜头轨道真实影响三维视图、时间轴物体运动与测试结论；归档后建议修正表述或增强 UI 复位。

### BRDG-14 桥梁域综合验证
- CMP 221 构件/125 关系/3 组合模块（结构+桥面 147、环境 73、吊装辅助 1）与独立复算/Blender 一致；说明四套系统（assembly 221 节点、construction 2 阶段 7s、animation 8s/30fps/11 轨道、environment）。
- 验证方法按模型/装配/动画/场景/资产/综合/文档多维度列出证据路径；明确只声称 `STRUCTURE_VALIDATED` + `KINEMATICS_VALIDATED`，禁止 `PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED`。
- 综合场景局限写实：只有“两跨梁桥 + 平原河流”一种组合（GAP-180），跨领域真实调用未验证（GAP-181），无精确碰撞（GAP-178），综合场景动画仅覆盖 standard 轨道成员（GAP-179）。

## 3. 教学近似与真实性边界措辞检查

- 六门知识文档头部均标注真实性等级：DECK/ASM/ENV/CMP 为 `STRUCTURE_VALIDATED`；CONB/CONC/ANIM 注明运动学上限 `KINEMATICS_VALIDATED`；全篇反复出现“教学假设”“非规范值”“不得标记 PHYSICS_VALIDATED / ENGINEERING_VALIDATED”“程序化施工演示 ≠ 真实施工仿真”等边界声明。
- `STAGE25_REPORT.md`、`BRDG_01_14_TOTAL_INDEX.md`、课程 README 与六课保持一致，没有把“JSON 结构合法”、“跨引擎同参/输出相近”、“动画播放/视频成功”包装为物理或工程验证。
- 文档中所有“尚未解决的问题”逐项对应 GAP-174～181（及历史 GAP-169 等），未发现用“全部验证通过”之类的绝对化工程结论替代边界说明。
- `truth_labels` 12 项测试与文档检查覆盖禁用等级字样，未见模型元数据或文档违反真实性等级上限。

## 4. 文档—资产一致性核对

- 课程给出场景规模/hash（DECK 123/125、ASM 147/149、CONB/CONC 62/58、ENVP 219/237、ENVV 301/320、ENVU 248/266、ANIM 215/233、CMP 221/239 及各 hash）与独立 `Model.build`/dump 完全一致（`model_dump_crosscheck.json`）。
- 文档给出的验证数字（444/444、81/81、46/46、45/45、29 项 Blender 检查、1594 对象等）与本轮干净 worktree 复跑日志一致；`F-03` 逐帧说明已明确为临时捕获统计、不是提交资产数量。
- 文档给出的阶段/轨道/装配节点/环境参数（如 ANIM 约束 [4,12.5]s、CMP 221 装配节点等）已被独立探针/脚本抽查复现。

## 5. 非阻塞文档观察

1. `experiments/BridgeFoundation01/knowledge/stage25/README.md` L3 仍写“分支 `learning/bridge-foundation-03`…状态：**开发完成 / 待独立审核**”。该文件为 Stage 25 开发期课程索引页头，未被 `FIX-01` 纳入修改范围；它不涉及 Stage 24 状态、也不宣称已归档，但与本轮修复后“独立审核修复/复审待完成”口径略有不完全同步，建议归档收口时统一更新。
2. `BRDG-13` §7“关闭镜头运动后使用用户轨道视角”与实现（关闭后不立即复位相机）存在轻微表述差异，已在资产/总报告披露。
3. `STAGE25_REPORT.md` / 课程文档中的历史数字（如“280 文件 / 37.3 MB”）已按 `FIX-01` 更正为 266/35,988,260；本轮复算确认更正后口径正确。

## 6. 结论

Stage 25 六门课程结构完整、内容实质与代码/资产/测试一致，教学近似与工程边界声明充分、诚实；未发现伪造验证等级或技术造假。存在两处非阻塞文档细节（课程索引页头旧状态、镜头关闭复位表述）需在归档后收口时注意，不影响课程内容完整性与归档资格。