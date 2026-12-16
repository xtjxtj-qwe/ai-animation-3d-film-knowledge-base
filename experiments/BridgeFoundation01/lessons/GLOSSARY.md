# 桥梁基础术语表（BRDG-01~04）

| 术语 | 英文（教学） | 本阶段定义 | 关联课程/文件 |
|------|--------------|------------|---------------|
| 上部结构 | superstructure | 直接承受桥面并跨越主跨的结构部分：桥面板、主梁、横梁、横隔板、拱圈、拱上立柱/腹拱 | BRDG-01/03/04；`checks.js` group |
| 下部结构 | substructure | 支承上部结构并传至地基的部分：桥墩、桥台、盖梁、承台、基础 | BRDG-01/02/03；`model.js` |
| 支座 | bearing | 上部与下部之间的传力连接件（教学示意为弹性/盆式块体） | BRDG-01/03；`BEARING-*` |
| 附属设施 | accessory | 护栏、人行道、中央分隔带、桥面铺装等非结构构件 | BRDG-01/02；`BRIDGE-*`/`SURFACE-*` |
| 主梁 | girder | 梁桥中跨越并承受桥面荷载的纵向主要构件 | BRDG-03；`girder_web/girder_flange/box_*` |
| 横隔板 | diaphragm | 箱梁内部横向连接腹板/顶底板的板件（教学示意） | BRDG-03；`DIAPHRAGM-BOX-*` |
| 湿接缝 | wet joint | 相邻预制空心板之间的现浇连接缝（本阶段仅几何与连接关系） | BRDG-03；`WET-JOINT-TRANS-*` |
| 空心板 | hollow slab | 内部带纵向孔洞的预制板梁单元；本阶段以独立单元 + void 记录表达 | BRDG-03；`hollow_slab` |
| 主拱圈 | main arch rib | 拱桥的主要承重拱形构件；本阶段以沿拱轴线的离散旋转段表达 | BRDG-04；`ARCH-RIB-*-SEG-*` |
| 拱轴线 | arch axis | 拱圈截面中心线，可由圆弧、抛物线或悬链线生成 | BRDG-04；`arch_axis.js` |
| 矢高 | rise | 拱顶至起拱线的竖向高度 f | BRDG-04；`params.arch_geometry.rise_mm` |
| 矢跨比 | rise-to-span ratio | 矢高 f 与跨径 L 的比值 | BRDG-04；`rise_ratio` |
| 拱脚 | springing | 拱圈与桥台/基础的起拱连接点；本阶段首尾拱段通过 `springing` 支承关系连接桥台 | BRDG-04；`ARCH04` |
| 拱顶 | crown | 拱轴线最高点，位于跨中 x=0、相对标高 f | BRDG-04；`ARCH01` |
| 实腹式拱桥 | solid spandrel arch | 拱圈与桥面之间以填充墙/块体填充的拱桥形式（A 场景） | BRDG-04；`SPANDREL-FILL-*` |
| 空腹式拱桥 | open spandrel arch | 拱圈与桥面之间以立柱、横向联系和腹拱形成镂空的拱桥形式（P 场景） | BRDG-04；`SPANDREL-COLUMN-*` |
| 腹拱 | spandrel arch | 空腹式拱桥中位于主拱圈之上的小型拱 | BRDG-04；`SPANDREL-ARCH-*` |
| 桥台 | abutment | 桥梁两端的支承与挡土衔接结构（教学简化块体） | BRDG-02/03/04 |
| 桥墩 | pier | 多跨桥梁中间支承结构；C 场景含盖梁/墩身/基础 | BRDG-02/03 |
| 盖梁 | pier cap | 桥墩顶部横向承托支座的构件 | BRDG-03；`PIER-CAP-CENTER-01` |
| 桥面标高 | deck level | 本阶段统一为 0 mm 的桥面铺装顶面基准 | 跨领域协议；`meta.deck_level_mm` |
| 梁底标高 | deck soffit level | 结构桥面板底面标高 = 桥面标高 − 铺装层厚 − 板厚 | BRDG-02；`LAYOUT03` |
| 跨径 | span | 相邻支承线/起拱点之间的水平距离（教学简化） | BRDG-02；`spans_mm` |
| 桥长 | total bridge length | 本阶段 = 跨径之和 + 2×桥台厚度 | BRDG-02；`total_bridge_length_mm` |
| 桥宽 | deck width | 桥面横断面总宽（含车道、人行道、分隔带、护栏） | BRDG-02；`deck_width_mm` |
| 引道 | approach road | 桥梁两端与道路衔接的引道占位，本阶段顶标高与桥面一致 | BRDG-02；`APPROACH-ROAD-*` |
| 确定性哈希 | deterministic hash | 基于稳定序列化的 FNV-1a 32 位哈希，用于参数/模型一致性检查 | `units.js`；`hash_tests.mjs` |
| 几何验证 | GEOMETRY_VALIDATED | 已验证尺寸、位置、拓扑与空间关系，不证明结构受力合理 | 验收标准；本阶段目标下界 |
| 结构关系验证 | STRUCTURE_VALIDATED | 在几何基础上验证构件组成、连接/支承路径与结构逻辑；不证明承载/规范 | 当前真实性等级（见 README/GAP） |
| 教学假设参数 | teaching assumption | 无规范/实测来源、仅用于教学演示的参数；全部模型构件均带此标签 | `meta.teaching_assumption`；GAP-158 |