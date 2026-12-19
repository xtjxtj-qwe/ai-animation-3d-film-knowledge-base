# Stage33 测试执行摘要（自动生成）

- 环境: Node v22.23.4 / win32 / x64
- 时间: 2026-12-19T08:24:41.015Z
- 总计: 64 项
- PASS: 61
- NOT_RUN: 3

| 编号 | 名称 | 状态 | 检查数 | 失败数 |
|---|---|---|---|---|
| V1 | Glen 流律量纲与极限检查 | PASS | 6 | 0 |
| V2a | 平坦基底+常量 H0 静止基准：H 不变 | PASS | 4 | 0 |
| V2b | 对称穹顶冰体演化：允许流动、保持对称、账本一致 | PASS | 4 | 0 |
| V3-1D | 1D 冰通量沿冰面下坡（有符号） | PASS | 6 | 0 |
| V4 | 冰体积守恒解析账本 | PASS | 2 | 0 |
| V6 | 无冰区与边界通量检查 | PASS | 3 | 0 |
| V7 | 强消融下 H>=0 且夹零事件被记录 | PASS | 4 | 0 |
| V8 | V8 动态收敛：统一初值三组网格/时间步细化 | PASS | 7 | 0 |
| ANALYTIC-STEADY | 静止平坦冰面解析解对照（独立于 V12） | PASS | 1 | 0 |
| V12 | 文献算例/独立参考模型对照（Bueler 2005 等温 SIA 相似解 / Glimmer-CISM 独立模型） | NOT_RUN | 0 | 0 |
| V5 | 积累/消融符号检查（ELA 上下） | PASS | 3 | 0 |
| M2-LEDGER | SMB 驱动积累/消融并分项记账 | PASS | 5 | 0 |
| M3-SLIDE | 底部滑动：标量/向量分离、方向、退化、负向 | PASS | 12 | 0 |
| V9 | 侵蚀量纲与非负检查 | PASS | 5 | 0 |
| M4-DISTINCT | 表面消融≠基岩侵蚀；侵蚀独立改变基底 | PASS | 6 | 0 |
| V10 | 冰碛沉积来源与体积账本检查 | PASS | 4 | 0 |
| V11 | 非法参数与非法边界负向测试 | PASS | 13 | 0 |
| A-TIMESTEP | 非整除终止时间：精确 t_end 与部分步账本 | PASS | 5 | 0 |
| A-STABILITY | 动态稳定性：含滑动上限、子步、不可行组合拒绝 | PASS | 9 | 0 |
| B-STRIDE | 侵蚀 stride=1/2/4：每步入账、基底用累计量、碎屑一致 | PASS | 21 | 0 |
| E-SNAPSHOT | 时间序列账本：快照一致、最终帧=总账、禁止复制 | PASS | 13 | 0 |
| FIX03-GLEN | 稳定性：仅 Glen 变形通量（不同 n） | PASS | 24 | 0 |
| FIX03-SLIDE | 稳定性：仅滑动通量 A=0（不同 p_s、q_s） | PASS | 24 | 0 |
| FIX03-COUPLED | 稳定性：Glen + 滑动叠加（行和保守性） | PASS | 6 | 0 |
| FIX03-STRESS | 稳定性：高坡度、高冰厚、不同网格间距 | PASS | 16 | 0 |
| FIX03-NEARZERO | 稳定性：接近零坡度（n=1/3、p_s=1） | PASS | 10 | 0 |
| FIX03-REJECT | 稳定性：不支持指数与子步上限明确拒绝 | PASS | 9 | 0 |
| FIX04-STRUCT | 完整 Jacobian 结构：Glen 三点 / 滑动五点 i±2 / i±3 为零 | PASS | 7 | 0 |
| FIX04-ROWSUM | 独立完整行和与生产行和一致（Glen/滑动/叠加） | PASS | 6 | 0 |
| FIX04-DXSTRUCT | 不同网格间距下依赖结构稳定（i±2） | PASS | 3 | 0 |
| FIX04-BOUNDARY | 边界处理：closed/flux/open 与 solver 同口径且结构正确 | PASS | 4 | 0 |
| FIX04-EDGE | 冰缘无冰 / 近零坡度 / 有效压力近下限：Jacobian 有限性 | PASS | 3 | 0 |
| FIX04-REJECT | 非法指数/边界/子步上限明确拒绝（不放宽） | PASS | 8 | 0 |
| FIX04-SCAN | 时间步扫描：Glen/滑动/叠加 × 0.25~2.0×上限 + 小步长参考解 | PASS | 36 | 0 |
| FIX04-SCAN-REJECT | 负向对照：超大固定步长失稳 vs 生产自适应子步避免 | PASS | 3 | 0 |
| FIX05-BOUNDARY | 边界函数直接断言：closed/flux/open、左右边界、非法配置、内部面不变 | PASS | 15 | 0 |
| FIX05-SMB-DEPENDENCY | SMB 依赖旧冰面高度，beta 为显式对角导数 | PASS | 7 | 0 |
| FIX05-SMB-SWEEP | 低/中/高 SMB 梯度：非负有限、账本闭合、时间步敏感 | PASS | 24 | 0 |
| FIX05-SMB-CONFIG | SMB 配置字段校验：beta 有限非负、类型/ELA 合法 | PASS | 5 | 0 |
| FIX06-SMB-CONTRACT | SMB beta 符号契约与显式源项导数/行和口径 | PASS | 16 | 0 |
| FIX06-SMB-CAP-REDUNDANCY | 默认 safety 下源项上限冗余；高 safety 下源项上限生效 | PASS | 9 | 0 |
| FIX06-SMB-GRADIENT | 三个正 beta 梯度：正反馈增长、账本闭合、粗细步长误差 | PASS | 18 | 0 |
| V12-BUELER-1D | Bueler 2005 一维等温 SIA 相似解：单位/初值/误差/冰缘/账本/三网格 | PASS | 32 | 0 |
| V12-CISM | CISM/Glimmer 独立参考模型对照（未安装、未运行） | NOT_RUN | 0 | 0 |
| M6-SCHEMA | M6 数据契约：13 通道、单位/布局/真实性标签、schema_version | PASS | 9 | 0 |
| M6-EXPORT | M6 导出：真实求解器数据一致性、冰面/基底分离、侵蚀/消融分离、账本 | PASS | 12 | 0 |
| M6-INTERP | M6 时间轴插值边界与显示标记 | PASS | 5 | 0 |
| M6-REJECT | M6 无效数据拒绝 | PASS | 1 | 0 |
| M6-BLENDER-DATA | M6 Blender 导入数据完整性：文件存在/帧数/几何通道 | PASS | 5 | 0 |
| M6-SCHEMA-VALIDATOR | FIX-01 JSON Schema 真正验证：schema 驱动正向/负向 | PASS | 5 | 0 |
| M6-EXPORT-STRICT | FIX-01 缺失数据拒绝与合法零值契约 | PASS | 3 | 0 |
| M6-TIME-STRICT | FIX-01 时间序列与标记严格校验 | PASS | 2 | 0 |
| M6-FIX03-STRICT | FIX-03 Gate B/C：逐通道来源策略与六项时间元数据严格校验 | PASS | 4 | 0 |
| BLENDER-STATIC | FIX-01 Blender 脚本静态检查：逐帧顶点、拓扑、时间元数据、单位 | PASS | 8 | 0 |
| BLENDER-DATA-CHECK | FIX-01 Blender 纯 Python 数据校验（无需 bpy） | PASS | 4 | 0 |
| BLENDER-IMPORT | Blender 实际导入（生成 .blend 与关键帧） | NOT_RUN | 0 | 0 |
| M6-DUAL-FIXTURES | FIX-02 共享样本：合法/非法 JSON 双端判断一致 | PASS | 35 | 0 |
| M6-DUAL-NEGATIVE | FIX-02 21 类非法输入双端一致拒绝 | PASS | 21 | 0 |
| M6-DUAL-POSITIVE | FIX-02 合法样例：13 通道/模块关闭零值/插值显示帧双端通过 | PASS | 3 | 0 |
| M6-DUAL-FIX03-ROBUSTNESS | FIX-03 畸形结构/类型边界：Python 不崩溃且双端一致拒绝 | PASS | 32 | 0 |
| M6-PY-INPUT-ERROR | FIX-03 文件/JSON 解码错误返回清晰输入错误，不冒充校验通过 | PASS | 2 | 0 |
| M6-DUAL-FIX04-NUMERIC | FIX-04 数值边界：真实载荷整数/浮点/bool/非有限/超大整数双端一致 | PASS | 9 | 0 |
| M6-DUAL-FIX04-LAYOUT-SOURCE | FIX-04 布局来源与结构边界：身份文件驱动、双端一致 | PASS | 7 | 0 |
| M6-DUAL-FIX05-INTEGER | FIX-05 整数字段边界：Python/JS 有限 Number 语义一致，无 PYTHON_ENTRY | PASS | 15 | 0 |
