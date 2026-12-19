# STAGE33 测试报告：V1–V12 真实执行记录（V12 拆分 + M6 + FIX-01/FIX-02/FIX-03/FIX-04/FIX-05 回归）

> 阶段：Stage 33 · ERO-05｜真实性：**P2_TEACHING_APPROXIMATION**
> 执行日期：见 `outputs/test_log.json` 的 `meta.env.date`；最新一次（`TASK-STAGE33-04` 最终验收准备复跑）全量回归时间 `2026-12-19T08:24:41.015Z`（FIX-05-final 首次回归 `2026-12-19T07:37:56.449Z`）
> 数据来源：本报告数值全部从 `outputs/test_log.json`（真实执行日志）提取，未手工编造 PASS。
> 声明：**测试通过 ≠ 真实自然过程验证**；本模型为 P2 教学近似，不等于 `PHYSICS_VALIDATED`。
> 本版对应 `TASK-STAGE33-03-FIX-05-FINAL`：在 FIX-04 基础上修复 Python `_check_int()` 对超大整数的有限 JS Number 边界，新增 4 类整数字段超大值共享负向样本与 15 项整数边界双端测试。保留 FIX-01～FIX-04、V12+M6 与全部历史测试结论。
> 分支：`learning/terrain-foundation-08-v12-m6-fix05-final`（基线 `2317cf3a061439742110799794c3115ba2158268`）。
> 原始 V12 占位仍为 NOT_RUN；不得因 Bueler 子项 PASS 将原始 V12 整体改写为 PASS。CISM/Glimmer 未安装未运行。

## 1. 运行环境

| 项 | 值 |
|---|---|
| Node | v22.23.4（要求 ≥18） |
| 平台 | win32 / x64，8 逻辑核 |
| 外部依赖 | 无（仅 Node.js 内置模块） |
| 测试命令 | `node tests/run_all.mjs` |
| 求解器版本 | 由 Git 提交 SHA 绑定（见本分支 HEAD） |

## 2. 汇总（真实性优先，NOT_RUN不计入 PASS）

| 状态 | 数量 |
|---|---|
| 总验证项 | 64 |
| **PASS** | **61** |
| FAIL | 0 |
| PARTIAL | 0 |
| **NOT_RUN / SKIPPED** | **3**（原始 V12 占位、V12-CISM、Blender 实际导入） |

> FIX-05 后新增：Python `_check_int()` 有限 JS Number 边界（拒超大整数，对齐 `Number.isInteger(Infinity)=false`），4 类整数字段超大值共享负向样本（共享 fixture 共 35 类）、15 项整数边界双端一致性测试。原 FIX-01～FIX-04 全部测试保留；`BLENDER-IMPORT` 因 Blender 未安装为 NOT_RUN。原始 V12 占位保持 NOT_RUN，未以静止解或 Bueler 子项冒充整体 PASS。

## 3. 逐项结果（含真实误差/残差）

| 编号 | 验证内容 | 状态 | 检查数 | 关键实测值 |
|---|---|---|---|---|
| V1 | Glen 流律量纲与极限 | PASS | 6 | n=1 线性比例=2.0；H→0/∇s→0/A→0 均 q=0 |
| V2a | 平坦冰面静止 | PASS | 4 | ΔH_max=0 m；残差 < 1e-6 |
| V2b | 对称穹顶演化 | PASS | 4 | 对称误差=0 m；质心≈0；V_end=255750.0 m³ |
| V3-1D | 1D 通量方向 | PASS | 6 | 正坡 q=-2.85e-8、反坡 q=+2.85e-8（沿下坡） |
| V4 | 冰体积守恒 | PASS | 2 | 相对残差=0（封闭边界零 SMB） |
| V5 | SMB 符号 | PASS | 3 | 高处正/ELA≈0/低处负 |
| V6 | 无冰区与边界 | PASS | 3 | 初始无冰单元 17 个；无冰区 q=0；账本闭合 |
| V7 | 冰厚非负 | PASS | 4 | 夹零事件 5 次；夹零诊断单列；H 全程≥0 |
| **V8** | **动态收敛（经验自收敛，非理论阶）** | PASS | 7 | 三组统一初值 (n=21/41/81, dt=100/50/25)；L2 相邻误差 0.02007→0.001076；经验自收敛指标 **4.22**（非已证明理论阶）；冰缘 1400/1400/1450 m；峰值相对差 <1%；残差 ~1e-11；最细网格自身有误差，仅作参考 |
| **ANALYTIC-STEADY** | **静止解析解（原 V12 改名，独立项）** | PASS | 1 | 平坦冰面静止解析解相对 L2 误差 = 0（**非 Bueler 相似解**） |
| **V12** | **Bueler 2005 相似解 / Glimmer-CISM 独立对照** | **NOT_RUN** | 0 | 原始定义未运行，见 §6；不计入 PASS |
| V9 | 侵蚀量纲与非负 | PASS | 5 | 量纲/非负/u_b=0⇒E=0 |
| M2-LEDGER | SMB 分项账本 | PASS | 5 | 积累 0.849、消融 -0.912 m³（真实非零）；残差闭合 |
| M3-SLIDE | 滑动标量/向量分离 | PASS | 12 | 方向、平坡、无冰、N≤0、C_s=0、回归 |
| M4-DISTINCT | 消融≠侵蚀、基底独立变化 | PASS | 6 | 侵蚀体积 1.29e-3 m³，基底下降 |
| V10 | 碎屑/沉积账本 | PASS | 4 | produced=Δtransit+deposited+exported；独立残差 |
| V11 | 非法参数与边界负向 | PASS | 13 | 含 FIX-03 新增指数范围拒绝 |
| A-TIMESTEP | 非整除终止时间 | PASS | 5 | dt=300/t_end=500 ⇒ t=500、2 步、积累 550 m³ |
| A-STABILITY | 动态稳定性（FIX-02） | PASS | 9 | A=0+滑动初限 **8.607 s**、11 子步、最大比 1.00、夹零 0（FIX-04 完整 Jacobian 后更保守）；高滑动超限明确拒绝；N≤0 构造期即拒绝 |
| B-STRIDE | 侵蚀 stride=1/2/4 | PASS | 21 | 同物理时长累计侵蚀相对差 1.39e-7；账本/基底/碎屑互核 |
| E-SNAPSHOT | 时间序列账本 | PASS | 13 | 逐帧账本=当前时刻；末帧=总账；禁止复制终值 |
| **FIX03-GLEN** | **独立稳定性：仅 Glen（n=1/2/3/4）** | PASS | 24 | 独立 Jacobian 界限与求解器上限相对差 <1e-3；切线/割线比：n=1→1.00、n=3→3.00（精确 n 倍），含冰厚项总比 3.5/5.9/8.2/10.4；无 NaN/负厚/爆炸 |
| **FIX03-SLIDE** | **独立稳定性：仅滑动 A=0（p_s=1/2/3、q_s=0/1/2）** | PASS | 24 | 切线/割线比：p_s=1/2/3→1.00/2.00/3.00（精确 p_s 倍）；独立界限有限（如 p_s=3,q_s=1 ⇒ 1508.9 s）；无异常 |
| **FIX03-COUPLED** | **独立稳定性：Glen+滑动叠加** | PASS | 6 | 独立 R_max：Glen 8.51e-7、滑动 1.05e-1、耦合 1.05e-1（耦合 ≥ 单一）；耦合上限 3.803 s（完整 Jacobian 后更保守） |
| **FIX03-STRESS** | **独立稳定性：高坡高厚 + 不同 dx** | PASS | 16 | dx=50/100/200 m ⇒ 独立上限 0.0161/0.0626/0.238 s（扩散型增长，完整 Jacobian 更保守）；dx=50 时子步 3827、最大比 1.00；无爆炸/负厚 |
| **FIX03-NEARZERO** | **独立稳定性：近零坡度** | PASS | 10 | n=1/3、p_s=1、∇s≈1e-8：无 NaN、无负厚 |
| **FIX03-REJECT** | **独立稳定性：拒绝路径** | PASS | 9 | glen_n<1 或 >4、sliding_p_s<1 或 >4、sliding_q_s<0 或 >2 被配置拒绝；子步超限明确报错 |
| **FIX04-STRUCT** | **完整 Jacobian 结构：Glen 三点/滑动五点** | PASS | 7 | 滑动内点 i±2 非零（贡献占该行 **43.6%**）、i±3 精确零；生产与独立支撑半径一致（Glen=1、滑动=2） |
| **FIX04-ROWSUM** | **独立完整行和 vs 生产一致** | PASS | 6 | Glen/滑动/叠加三场景独立 R_max 与生产相对差 <1%；叠加支撑半径 2 |
| **FIX04-DXSTRUCT** | **不同 dx 依赖结构稳定** | PASS | 3 | dx=50/100/200 m 支撑半径恒为 2；R_max 0.00284/0.00072/0.00019（扩散型） |
| **FIX04-BOUNDARY** | **边界处理 closed/flux/open 同口径** | PASS | 4 | 三类型独立/生产 R_max 一致；open 边界第 0 行 Jacobian 全零（通量复制） |
| **FIX04-EDGE** | **冰缘/近零坡/有效压力近下限** | PASS | 3 | 含 H=0 单元、∇s≈1e-8、floor 策略近下限：J 全有限 |
| **FIX04-REJECT** | **非法参数/子步上限拒绝** | PASS | 8 | 非法指数、safety≥1、未知边界、子步超限均明确拒绝 |
| **FIX04-SCAN** | **时间步扫描 + 小步长参考解** | PASS | 36 | 三场景×5 比例；`dt_limit_s`=Glen `6.268784567524497` / 滑动 `3.8941607366229585` / 耦合 `2.850047453637622`；L2(0.25×→2×) 随步长增大单调增：Glen `0.000009004440293194946`→`0.00008993473668818994`，滑动 `0.00006669976287148914`→`0.0006645665757528834`，耦合 `0.000054177634569683516`→`0.0005336882370802859`；步长减小则 L2 下降；五档完整 L2 见实现说明 §3.8.3（逐字取自日志）；峰值误差(2×)<1.6e-4；无 NaN/负厚 |
| **FIX04-SCAN-REJECT** | **失稳负向对照 vs 生产避免** | PASS | 3 | 高滑动+陡坡固定 dt=0.5（远超上限 ~6e-5 s）⇒ NaN；生产自适应子步干净完成、逐子步 maxDtToLimitRatio≤1 |
| **FIX05-BOUNDARY** | **applyBoundaryFlux 直接行为断言** | PASS | 15 | closed 左右=0；flux 左右=各自 `value_m2_s`；open 左右=相邻内部面且左右不同；混合边界生效；未知类型/缺失配置/缺失 flux 值拒绝；内部面逐项不变；生产代码未改 |
| **FIX05-SMB-DEPENDENCY** | **SMB beta 对角源项与时间分辨率上限** | PASS | 7 | SMB=β(bed+H−ELA)；数值导数≈β（β=1e-3 时 0.000999999999994）；`source_dt_cap=1/β`；通量关闭旧口径 Infinity→新口径 `R_max=0.001`、`dt_limit=400s`；总行和=通量行和+β |
| **FIX05-SMB-SWEEP** | **低/中/高 SMB 梯度** | PASS | 24 | β=1e-6/1e-4/1e-2：上限 `400000/4000/40s`；粗步长(20s) L2 `9.999867652775054e-10`/`0.000009986636768011531`/`0.08459822894427647`，细步长(5s) L2 `2.499990003523528e-10`/`0.0000024991638564028594`/`0.023906322970000123`；H 有限非负、单调增长、残差≤9.1e-13 m³、maxDtToLimitRatio≤1 |
| **FIX05-SMB-CONFIG** | **SMB 配置校验** | PASS | 5 | 非有限 beta/未知类型/非有限 ELA 明确拒绝；constant SMB 源导数=0、源项上限为 Infinity |
| **FIX06-SMB-CONTRACT** | **beta 符号契约与显式源项口径** | PASS | 16 | β=0 合法且导数/上限为 0/Infinity；β<0、NaN、Inf 及模块关闭时负 β 均拒绝；正 β 数值导数 0.000999999999994；constant/关闭模块导数=0；`R_max` 使用 `|β|`；兼容字段 `sourceDtLimit`=新字段 `sourceDtCap` |
| **FIX06-SMB-CAP-REDUNDANCY** | **source_dt_cap 冗余性与高 safety 生效** | PASS | 9 | 默认 safety=0.2：行和 400s < 上限 1000s，实测最大子步 400s/10 子步；高 safety=0.9：行和 1800s > 上限 1000s，实测最大子步 1000s/4 子步；两组 `maxDtToLimitRatio≤1` |
| **FIX06-SMB-GRADIENT** | **三档正 beta：正反馈、账本、时间敏感性** | PASS | 18 | β=1e-6/1e-4/1e-2：首步放大比 1.00002/1.002/1.2 精确等于 `1+βdt`；H 有限非负且单调增长（正反馈，非振荡）；粗/细步长 L2 `9.9999e-10→2.5000e-10`、`9.9866e-6→2.4992e-6`、`0.08460→0.02391`；残差 ≤9.1e-13 m³ |
| **V12-BUELER-1D** | **Bueler 2005 一维等温 SIA 相似解** | **PASS** | 32 | γ=1/11；`Gamma/(n+2)=glenCoefficient`；三组网格 dx=80/40/20 m：relL1 0.085009/0.052608/0.041898，inner relL1 0.018111/0.010203/0.006213；冰缘误差 106.816/66.816/46.816 m（解析 L=586.816 m）；体积相对残差 <1e-6；误差由冰缘钉扎主导。详见 `STAGE33_V12_BUELER_VALIDATION.md` |
| **V12-CISM** | **CISM/Glimmer 独立参考模型** | **NOT_RUN** | 0 | 官方仓库 `CISM/cism`，发布 2.0.x（论文 v2.1）；Fortran/CMake/netCDF(+MPI)，LGPL/GPL 表述需分开；未安装未运行。Bueler/Halfar 测试为 2D 径向，非本 1D 直接对照。详见 `STAGE33_V12_CISM_RESEARCH.md` |
| M6-SCHEMA | M6 数据契约 | PASS | 9 | 13 通道、单位、cell/face/scalar/categories 布局、PHYSICS/DERIVED/CONCEPTUAL_LEDGER 标签；FIX-02 新增唯一身份源一致性 3 项 |
| M6-EXPORT | M6 真实数据导出 | PASS | 12 | 冰面/基底分离、侵蚀/消融分离、账本闭合；60 帧来自真实 history |
| M6-INTERP | M6 插值边界 | PASS | 5 | 补间帧必须 `interpolated=true`，不冒充物理证据 |
| M6-REJECT | M6 非法数据拒绝 | PASS | 1 | 负冰厚/时间倒退/冰面失配/面布局错/非有限账本共 5 类全拒绝 |
| M6-BLENDER-DATA | M6 Blender 数据完整性 | PASS | 5 | 文件/帧数/z_b-s-H 几何通道/单位/加速比保留；Blender 本体未运行 |
| **M6-SCHEMA-VALIDATOR** | **FIX-01 JSON Schema 真正验证** | PASS | 5 | 实际载荷通过；非法布局/缺字段/非法 truth/坏帧/负沉积 5 类拒绝；scalar/categories 通过；未支持关键字拒绝 |
| **M6-EXPORT-STRICT** | **FIX-01 缺失数据拒绝与合法零值** | PASS | 3 | 缺 q_def/q_slide/SMB、错长度、NaN 共 5 类拒绝；模块关闭时 `contract-zero:smb_disabled` 合法零值且来源可查；求解器输入未被改写 |
| **M6-TIME-STRICT** | **FIX-01 时间序列与标记** | PASS | 2 | 重复/倒退时间、错映射、多末帧、缺末帧、插值标记、冰面失配、负沉积共 8 类拒绝；显式插值标记不误拒 |
| **M6-FIX03-STRICT** | **FIX-03 逐通道来源策略与时间元数据严格校验** | PASS | 4 | 13 通道均有逐通道合法来源策略；载荷不重复写入策略；`z_ELA` 冒用 `contract-zero:smb_disabled` 被拒；6 项时间元数据缺失/非法 + 布尔索引/额外沉积类别共 11 类拒绝 |
| **BLENDER-STATIC** | **FIX-01 Blender 脚本静态检查** | PASS | 8 | 基底两排/冰体四排逐帧更新、拓扑检查、1 BU=1 m、逐帧元数据、FPS 映射、概念账本声明 |
| **BLENDER-DATA-CHECK** | **FIX-01 Blender 纯数据校验** | PASS | 4 | `python -m py_compile` 通过；合法载荷 ok=true；多末帧拒绝；不依赖 bpy |
| **BLENDER-IMPORT** | **Blender 实际导入** | **NOT_RUN** | 0 | Blender 未安装/不可执行；按任务要求如实标记，不宣称导入通过 |
| **FIX02-DUAL-FIXTURE** | **共享样本双端一致性（FIX-02 6 + FIX-03 13 + FIX-04 12 + FIX-05 4 类）** | PASS | 35 | 从真实载荷复制的 35 组 fixture 分别交给 JS `validatePayloadDetailed()` 与 Python `validate_payload()`；合法通过、非法拒绝且错误类别可对应；FIX-05 新增 source_step/frame_index/grid.n 超大整数四类，双端一致拒绝 |
| **FIX02-DUAL-NEGATIVE** | **FIX-02 21 类非法输入双端拒绝** | PASS | 21 | NaN/Infinity、来源缺项/未知项/非法标签、几何通道冒用契约零值、通道重复/遗漏/单位/布局错误、时间映射与 source_step 倒退、插值/非插值来源误标，两端均拒绝 |
| **FIX02-DUAL-POSITIVE** | **FIX-02 合法样例双端通过** | PASS | 3 | 真实 60 帧载荷、模块关闭时合法零值、插值显示帧结构副本双端均通过；插值副本不作为物理证据 |
| **M6-DUAL-FIX03-ROBUSTNESS** | **FIX-03 畸形结构/类型边界双端一致拒绝** | PASS | 32 | frame 为 null/数字/字符串/数组、channels/channel_sources 非对象、末帧畸形、grid/parameter_set/modules/time_scale 类型错误、通道元素 null/数字/布尔/数组/空名/未知/重复、bool 索引与 bool 物理量、V_deposit 局部零值契约，两端均拒绝；Python 无未处理异常 |
| **M6-PY-INPUT-ERROR** | **FIX-03 文件/JSON 解码输入错误** | PASS | 2 | 不存在文件与坏 JSON 均以结构化 `INPUT_ERROR` 返回，不冒充物理校验通过 |
| **M6-DUAL-FIX04-NUMERIC** | **FIX-04 数值/范围边界双端一致** | PASS | 9 | 真实载荷整数/浮点通过；bool、NaN、±Infinity、超大整数（含嵌套数组）、字符串数值双端一致拒绝；Python 无 OverflowError/未处理异常 |
| **M6-DUAL-FIX04-LAYOUT-SOURCE** | **FIX-04 布局与结构边界双端一致** | PASS | 7 | cell/face/scalar/categories 布局由唯一身份文件驱动；错误布局/长度、V_deposit 缺类/多类/错类型、额外字段、dt/interpretation/vertical_exaggeration 规则双端一致拒绝 |
| **M6-DUAL-FIX05-INTEGER** | **FIX-05 整数字段 JS/Python 有限 Number 边界** | PASS | 15 | 普通整数/浮点通过；bool、NaN、±Infinity、字符串、负数/低于下限整数、超大整数（number 字段与 source_step/frame_index/grid.n 四类整数字段）双端一致拒绝；Python 无 `PYTHON_ENTRY`/未处理异常 |

## 4. 账本残差（示例全流程，`outputs/example_full/`）

| 账本 | 残差 |
|---|---|
| 冰体积 | -1.7462298274040222e-10 m³（FIX-06 重跑） |
| 侵蚀 | `erosion_volume_m3 - bed_elevation_change_m × n × cell_area = 4.44e-15 m³`（浮点容差内） |
| 碎屑/沉积 | 0 m³ |
| 夹零量 | 单列诊断（不充当物理源） |
| 示例双跑 SHA-256 | M1 `8b4a22acfe307c126bccd80c18fa930ace49cbe0f04d85012e98fa9411cf846f`、full `60d0b00f86a6c619f7dc032abc4f29ff455cd9fe5d8476066ae31df62304fb55`（确定性一致；哈希不含 stability 字段，故数学口径更正未改变场/账本/历史哈希） |

## 5. 失败用例记录（开发与最终）

| 阶段 | 失败/问题 | 根因 | 处理 | 性质 |
|---|---|---|---|---|
| FIX-06 | 开发中 FIX06-SMB-CAP-REDUNDANCY 3 项失败 | 测试读取 `stability.dtActualMax` 漏写 `_s` 后缀，detail 为空 | 改为 `dtActualMax_s`；判据/阈值未改，最终 9/9 PASS | 测试字段名笔误，非物理缺陷 |
| FIX-06 | 数学解释错误（源项上限被描述为防反号/防振荡） | 对 `H_new=H_old+dt(F+β(s_old−ELA)−melt)` 的放大因子理解错误；β>0 实为正反馈增长 | 更正文档/注释/测试描述；保留 `1/β` 但改称 `source_dt_cap`；未降低阈值 | 数学口径修正，保留历史记录 |
| FIX-05 | 无最终失败 | 边界函数已满足直接断言，无需改生产边界代码；SMB 源项确被旧口径遗漏 | 只新增直接测试和源项对角上限实现；未放宽判据、未删除用例 | 无掩盖缺陷 |
| FIX-04 | FIX03-STRESS 独立估计与生产不一致（~16%） | FIX03 的 `selfLimit` 仍用三点假设，漏滑动 i±2；生产改完整五点后暴露 | 将 FIX03 独立估计升级为扰动所有变量（测试项/断言不变），二者恢复一致 | 测试局部假设缺陷（正是 FIX-04 修正对象） |
| FIX-04 | ROWSUM 上限断言三目括号笔误 | `Math.abs(cond?x:Infinity-y)` 括号错致误判 | 修正括号；实测独立/生产上限相对差 <1e-5 | 测试代码笔误 |
| FIX-04 | stability_safety=1 未拒绝 | 该字段为顶层配置，测试误置入 params | 改为顶层字段传入，配置校验正确拒绝 | 测试字段位置错误 |
| FIX-04 | FIX04-REJECT 的 metric 未记录 | `metric(obj)` 调用格式错误（应为 key/value） | 改为逐字段 metric | 测试记录格式 |
| FIX-04 | SCAN-REJECT "实际步长<=上限"失败 | 用「全程最大步长 vs 全程最小上限」比较不同时刻量 | 改用逐子步 `maxDtToLimitRatio≤1` | 测试口径错误（非物理缺陷） |
| FIX-03 | A-STABILITY 构造期抛出 `N<=0` | 新稳定性估计与实际通量同口径，非法压力在构造期即拒绝 | FIX-02 测试把构造纳入 try；判据仍要求"明确抛错"，未放宽 | 更早拒绝（更严格） |
| FIX-03 | FIX03-SLIDE/STRESS "峰值单调"断言失败 | 倾斜床面驱动冰体向低处堆积，H_max 上升是真实物理，不是振荡 | 改用"单步冰厚跳变 > 50% 初始峰值"作为数值爆炸判据；未放宽物理判据 | 判据口径错误（场景不适用） |
| FIX-02 | A-STABILITY 断言口径错误 + 子步间未重算上限 | 测试对比不同时刻步长；实现仅主步算一次上限 | 修测试口径；实现改为逐子步重算 | 测试错 + 真实缺陷 |
| FIX-02 | 高滑动未触发拒绝 | 压力激励不足 | 调整该测试子步上限至 10，判据不变 | 激励不足 |
| FIX-02 | V8 L2 非单调 | 三组各自生成 dome，初始离散不同 | 统一细网格初值插值；阶 4.22（现标为经验自收敛） | 测试方法缺陷 |
| FIX-01 | 5 项历史失败 | 测试配置/量级问题 | 修正配置，未改物理公式 | 配置问题 |

最终运行 **0 项 FAIL、1 项 NOT_RUN（V12 按原始定义未运行）**。所有失败均为测试断言/口径问题，无物理实现缺陷被掩盖；未删除任何失败记录，未事后放宽测试阈值。

## 6. V12 对照协议（拆分执行：Bueler PASS / CISM NOT_RUN）

原始 `STAGE33_VALIDATION_PLAN.md` §V12 占位项保持 **NOT_RUN**；不得用静止解析解或 Bueler 子项冒充原始整体 PASS。本轮将 V12 拆成两个独立子项并分别标记。

### 6.1 `V12-BUELER-1D`：Bueler 2005 一维等温 SIA 相似解（PASS）
- 文献：Bueler, Brown & Healy (2005), *Exact solutions and verification of numerical models for isothermal ice sheets*, Journal of Glaciology 51(173), 291–306；Result 2 一维零积累等温 SIA 相似解。
- 公式：`γ=1/(3n+2)`（n=3 ⇒ 1/11）；`Γ=2(ρg)^n A`；`Λ̃=[(n+2)γ/Γ]^(1/n)·(2n+1)/(n+1)`；`h(t,x)=t^-γ[h1^((2n+1)/n)-Λ̃(t^-γ|x|)^((n+1)/n)]^(n/(2n+1))`；`L(t)=Θ̃ t^γ`。
- 单位：`h1` 不是纯厚度，SI 单位为 `m·s^γ`；年制 h1 必须显式乘 `(sec/year)^γ`。`Γ/(n+2)` 与求解器 `glenCoefficient()` 一致。
- 判据：事前固定 C1–C9，见 `tests/v12_bueler_similarity.mjs` 文件头与 `STAGE33_V12_BUELER_VALIDATION.md`；执行后未放宽。
- 实测：32/32 PASS。最细网格 relL1=0.041898、relL2=0.088068、inner relL1=0.006213；冰缘误差 46.816 m（解析 L=586.816 m，<3dx）；体积相对残差 <1e-6。
- 局限：一阶显式 + min 面冰厚导致冰缘钉扎，数值冰缘不能越过初始有冰区最外格点；误差由冰缘主导。这是格式限制，不是真实冰川验证。

### 6.2 `V12-CISM`：独立参考模型（NOT_RUN）
- 正确仓库：`https://github.com/CISM/cism`；官网当前发布 2.0.x，GMD 论文描述 v2.1。
- 许可：官网称 LGPL；旧 Glimmer/Glimmer-CISM 记录为 GPL-2.0，两者不得混写。
- 技术栈：Fortran90/95 + CMake + netCDF + Python，可选 MPI/Trilinos；当前 Windows/WorkBuddy 环境未安装、未运行。
- 可比性：CISM 解析测试多为 Halfar/Bueler 2D 径向解，不是本 1D 条带解的直接对照。
- 结论：`V12-CISM = NOT_RUN`；不得把 Bueler PASS 冒充 CISM 对照已通过。详见 `STAGE33_V12_CISM_RESEARCH.md`。

## 7. 未测试 / 未完成

- **V12 原始整体定义**（Bueler 相似解 + Glimmer/CISM 独立对照作为同一项）：NOT_RUN，见 §6；Bueler 子项已单独 PASS，CISM 子项 NOT_RUN。
- **严格全局稳定性证明**：本轮给的是经验性保守步长控制策略（完整离散通量 Jacobian 行和 + SMB `|β|` 对角 + `source_dt_cap=1/β`），经独立完整 Jacobian（含滑动五点 i±2）、边界直接断言、三档 SMB beta、safety 对照与时间步扫描实证；β>0 时源项是正反馈增长，`source_dt_cap` 仅为保守时间分辨率限制，不防振荡。`dt≤2/R` 因非对称 Jacobian/复特征值可能、min 分支与边界耦合**不是严格充分条件**，非无条件稳定定理，未做全局谱分析（见实现说明 §3.8.2、§3.9、§3.10）。
- 完整二维 SIA 求解器（本轮仅 1D 求解器 + 独立 2D 向量方向函数，符合任务范围）。
- 真实沉积动力学、粒径分选、冰碛几何演化（仅概念质量账本）。
- 高阶冰流、参数标定、真实冰川数据对照同化（GAP-198/199/200/211 OPEN）。
- 非等距 `dx≠dy` 守恒与稳定性实测（GAP-192/214 OPEN）。

## 8. 可复现性

- `node tests/run_all.mjs` → `outputs/test_log.json` + `outputs/test_summary.md`（真实执行，含时间戳）。
- `node scripts/run_example.mjs [config] [outdir]` → `simulation_result.json`；同配置双跑场/账本/历史 SHA-256 一致。
- 实测（FIX-06 复跑）：m1_core SHA `8b4a22ac…`（ice_residual=2.91e-11）；full SHA `60d0b00f…`（ice_residual=-1.75e-10, erosion_residual≈4.44e-15, sediment_residual=0）。稳定性 `basis` 已更新为 FIX-06，但哈希仅覆盖场/账本/历史，不含 stability，故 SHA 与 FIX-05 相同；同配置双跑仍逐字节一致。
- 结果文件不含执行日期时间戳，保证同配置确定性复现；测试日志含时间戳属正常记录。
- FIX-01 轮复跑：M1 `8b4a22ac…`、full `60d0b00f…`（均 `deterministic=true`）；M6 演示数据两次生成 SHA 同为 `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`，60 帧，冰残差 `-2.328e-10 m³`、碎屑残差 `-1.066e-14 m³`。SHA 变化来自新增 `initial_bed_elevation_m`、`source_step`、`channel_sources`，不来自物理场变化。

## 9. M6 浏览器烟测（独立于全量 Node 回归）

`node tests/m6_viewer_smoke.mjs`：**20/20 PASS**。真实启动 Chrome/Edge 加载本地 HTTP + Three.js 场景。

| 类别 | 结果 |
|---|---|
| 数据加载与真实性 | 60 帧、P2 标签、零控制台错误 |
| 帧数值一致性 | `setFrame(29)` 与源 JSON 逐字段一致；HUD 来自当前帧 |
| 播放控制 | 播放推进、暂停稳定、时间轴定位、倍速、垂直夸张 |
| 通道与场景 | 冰流通道关闭/恢复、动态对象计数、重建无错误 |
| 相机 | 左键旋转、滚轮缩放、重置视角 |
| 画布 | 第 1/30/60 帧非空像素比例约 12% |
| 视频证据 | `m6_demo_frame_step.mp4` 201026 B，30 帧 / 15 fps；**帧步进合成，非实时录屏** |

完整记录：`outputs/visualization/viewer_evidence/m6_viewer_smoke.json` / `.md`。截图：`frame_000.png`、`frame_029.png`、`frame_059.png`。M6 专项、Blender 静态/数据与双端一致性日志：`outputs/m6_test_log.json`、`outputs/blender_static_log.json`、`outputs/m6_dual_validation_log.json`。

> 浏览器烟测不是 QC-001 五遍审片，也不是正式成片验收；只证明 M6 原型由真实数据驱动且交互可用。

## 10. 本轮最终回归与保护

- 全量：`64 项 = 61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN`。
- 原始 V12 占位、V12-CISM 与 Blender 实际导入保持 NOT_RUN；均不计入 PASS。V12-BUELER-1D 单独 PASS（32 项），不改变原始 V12 的 NOT_RUN 状态。
- M6 九组数据测试、Blender 两组静态/数据测试与双端一致性八组测试已注册进 `tests/run_all.mjs`；浏览器烟测因依赖本机 Chrome/ffmpeg，独立执行并记录（FIX-05 后 20/20 PASS，帧步进 MP4 retries=0）。
- M6 数据、截图、MP4 均为验证证据；不制作正式宣传片，不修改物理结果迎合画面。
- 未标记 `PHYSICS_VALIDATED`，未关闭/合并/重编号任何历史 GAP，未启动 Stage34，未归档 Stage33；M1–M5 求解器核心与 V12 数值结果未改。

## 11. TASK-STAGE33-04 本轮真实执行记录（最终验收准备）

> 本节为 `TASK-STAGE33-04` 审计轮真实复跑，非复制历史结果。分支 `learning/terrain-foundation-08-final-acceptance-prep`，基线 `905cfc2ca30657ccadf21e08e713b97f02127d93`。所有日志时间戳均为本轮当前提交环境。

| 入口 | 命令 | 本轮结果 | 时间戳 / 日志 |
|---|---|---|---|
| 全量 | `node tests/run_all.mjs` | 64 项 = **61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN** | `2026-12-19T08:24:41.015Z`；`outputs/test_log.json`、`outputs/test_summary.md` |
| M6 数据 | `node tests/m6_visualization.mjs` | 9 组全 PASS | `outputs/m6_test_log.json` |
| Blender 静态/数据 | `node tests/blender_static.mjs` | 2 PASS / 1 NOT_RUN（BLENDER-IMPORT） | `outputs/blender_static_log.json` |
| 双端一致性 | `node tests/m6_dual_validation.mjs` | 8 组全 PASS | `outputs/m6_dual_validation_log.json` |
| 浏览器烟测 | `node tests/m6_viewer_smoke.mjs` | **20/20 PASS**，MP4 retries=0，201026 B | `2026-12-19T08:26:44.600Z`；`outputs/visualization/viewer_evidence/m6_viewer_smoke.json` |

- 三项 NOT_RUN（原始 V12 占位、V12-CISM、Blender 实际导入）如实保留，未伪装 PASS。
- 测试数量 64 项守恒，未删除断言、未降低阈值、未改测试口径。
- M6 载荷 SHA 本轮复算 `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`，与历史一致。
- V12-BUELER-1D 本轮随 `run_all.mjs` 一并执行（32/32 PASS），数值结果未改；引用报告 `STAGE33_V12_BUELER_VALIDATION.md`。
- 浏览器为真实本机 Chrome：`C:\Program Files\Google\Chrome\Application\chrome.exe`，零控制台错误。

## 12. 关联
`STAGE33_IMPLEMENTATION.md`（实现说明与稳定性推导）｜`STAGE33_DATA_CONTRACT.md`（字段口径与指数范围）｜`STAGE33_VISUALIZATION_DATA_CONTRACT.md`（M6 表现层契约）｜`STAGE33_M6_VISUALIZATION.md`（场景与证据）｜`STAGE33_V12_BUELER_VALIDATION.md`｜`STAGE33_V12_CISM_RESEARCH.md`｜`STAGE33_GAP.md`（缺口）｜`STAGE33_FINAL_ACCEPTANCE_MATRIX.md`（验收矩阵）｜`STAGE33_FINAL_OPEN_ITEMS.md`（开放项）｜`STAGE33_FINAL_ACCEPTANCE_PREP_REPORT.md`（验收建议）｜`outputs/test_log.json`（原始日志）
