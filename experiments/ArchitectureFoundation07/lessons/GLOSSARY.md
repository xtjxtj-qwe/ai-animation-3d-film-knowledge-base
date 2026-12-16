# ARCH-19 楼盖体系与楼板类型 · 术语表

| 术语 | 英文/缩写 | 本课程含义 | 边界说明 |
|------|-----------|------------|----------|
| 楼盖 | Floor system / floor structure | 由板、梁、墙柱等组成的水平承重体系，传递竖向作用并联系竖向结构 | 只建立几何与关系，不计算内力 |
| 楼板 | Slab | 直接承受楼面作用的板状构件 | 本模型为 AABB 板体 |
| 主梁 | Main beam | 连接柱/墙并承托次梁或板的主要梁 | 截面为教学假设 |
| 次梁 | Secondary beam | 搭接于主梁并承托板的梁 | 传力层级由 support 关系表达 |
| 边梁 | Edge beam | 位于楼盖外缘、承托板边的梁 | 与板边/柱节点简化 |
| 肋梁 | Rib beam | 面板下的密集小梁，单向或双向布置 | 肋顶须贴面板底 |
| 井字梁 | Waffle beam / grid beam | 两个正交方向交叉布置的梁格体系 | 与普通单向次梁区分 |
| 密肋楼盖 | Dense rib floor | 肋距更小、截面较小的肋梁体系 | 本课程 450mm 肋距示例为教学值 |
| 无梁楼盖 | Flat slab / flat plate | 不设常规主次梁，楼板直接支承于柱 | Flat Plate/Flat Slab 只作概念区分 |
| 柱帽 | Column capital | 柱顶扩大部分，改善柱板连接构造 | AABB 简化，不表达斜面/配筋 |
| 柱托板 / 局部加厚板 | Drop panel | 柱周局部加厚板区 | 仅几何与标高检查 |
| 冲切 | Punching shear | 柱周板局部剪切/冲切破坏概念 | 本课程不做承载力验算 |
| 单向板 | One-way slab | 主要沿一个方向传力/弯曲的板概念 | 判别需结合支承边，不只看长宽比 |
| 双向板 | Two-way slab | 两个方向均参与弯曲传力的板 | 四边支承且长短跨比较小时的教学判别 |
| 支承边 | Support edge | 板边由梁/墙承托的边界 | 以关系与边梁几何显式表达 |
| 长短跨比 | Aspect ratio | 板长边/短边之比 | 阈值 3.0 仅教学辅助 |
| 连续板 | Continuous slab | 多跨连续、中间支座存在连续约束的板 | 本阶段仅概念说明，未建连续内力模型 |
| 压型钢板 / 钢承板 | Profiled steel deck | 带肋钢板，作组合楼板底模/组成层次 | 简化为底板+矩形肋 |
| 组合楼板 | Composite floor slab | 钢梁、压型钢板、混凝土叠合层等组合的楼板 | 不做组合承载力/栓钉验算 |
| 栓钉 | Shear stud | 焊于钢梁并伸入混凝土层的连接件 | 只检查几何嵌入与数量 |
| 叠合层 | Topping / composite topping | 压型钢板上或预制底板上的现浇混凝土层 | 厚度为教学假设 |
| 施工阶段 / 使用阶段 | Construction / service stage | 压型钢板承托湿混凝土阶段 vs 硬化后使用阶段 | 仅概念区分，不做验算 |
| 预制空心板 | Hollow-core slab | 带纵向孔洞的预制板 | void 为简化圆柱空洞 |
| 预制叠合板 | Precast composite slab | 预制底板 + 现浇叠合层组成的板 | 不表达桁架筋/粗糙面 |
| 板缝 | Panel joint | 相邻预制板之间的缝 | 宽度与填缝为教学假设 |
| 支承长度 | Bearing length | 板端搁置在支承构件上的搭接长度 | 本模型检查几何搭接 |
| 洞口 | Opening | 楼板上楼梯/管线等开口 | 需在宿主板内并避让梁柱 |
| 空洞 | Void | 空心板内部孔洞 | 与建筑贯穿洞口分开表达 |
| 参数变体 | Variant | standard / wide 两套参数 | 同一检查规则验证 |
| 真实性等级 | Authenticity level | VISUAL_ONLY→…→ENGINEERING_VALIDATED 分级 | 本阶段证据推导为 STRUCTURE_VALIDATED |
| 教学假设 | Teaching assumption | 未取得工程依据、仅用于教学表达的参数 | 逐构件 attrs 标记，登记 GAP |
| GAP | Knowledge gap | 未验证/未完成事项登记 | 历史 GAP 不关闭，新 GAP 149 起 OPEN |
| 唯一参数源 | Single source of truth | `config/floor_system.js` | 禁止多文件硬编码重复尺寸 |
| 确定性哈希 | Deterministic hash | 相同输入稳定生成同哈希 | 支持双变体与回归核对 |