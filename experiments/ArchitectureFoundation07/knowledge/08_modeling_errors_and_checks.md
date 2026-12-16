# 楼盖三维建模常见错误与检查方法

## 1. 学习目标
建立“先研究真实构造、再统一参数/schema、再建模验证”的工作顺序；掌握楼盖三维教学模型的几何检查、结构关系检查、负向测试、哈希与参数变体、Blender/浏览器/视频验收方法，能识别“画得像”但结构关系错误的情况。

## 2. 基本原理
楼盖模型的可信度不来自渲染漂亮或测试数量多，而来自：唯一参数源可追溯、构件分类明确、构件与关系显式可查询、几何尺寸与标高可计算、负向变异能被真实捕获、相同输入哈希确定、不同参数变体受同一规则检查。PASS/FAIL/NOT_APPLICABLE 必须分开统计，不适用项不能计入 PASS；缺失必需构件必须 FAIL，不能因断言被跳过而 PASS。

## 3. 真实构件组成
模型通用结构：`components`（含 `id/type/category/group/system/zone/bbox/size/center/z_range/attrs`）、`relations`（`support/adjacent/assembly/opening_in/embedded_in`）、`openings`、`zones`、`meta/params`。六场景 A～F 各自生成独立构件清单、关系清单和哈希；`attrs` 显式标记 `teaching_assumption`/`structural`，非结构面层不得作为结构 support 来源。

## 4. 典型构造
检查体系分六层：① 通用 OV01～06（schema/单位/等级/坐标系、ID 唯一与关系引用、bbox/size 一致性、教学标签、结构/非结构分类、确定性哈希）；② 场景专项 A01～F06（必需构件、标高与几何对位、支承/装配/孔洞关系）；③ 负向 20 用例（删支承梁/板/肋/钉/void、错位梁板、标高偏移、删关系、改标签）；④ 哈希 18 项与参数变体；⑤ 进度状态与固定相机逐帧对象变化；⑥ Blender 几何、SVG 图纸、浏览器 WebGL/React 面板与 Remotion 视频检查。

## 5. 三维建模方法
坐标：数据层 mm、Z 向上、右手系；场景层统一 `/1000` 转 m，不分散换算。模型输出纯函数 `build(sceneId, variant)`，哈希基于稳定序列化（含 attrs）；动画进度为纯函数 `progressFor/stateForScene/animatedBbox`，不依赖相机运动。浏览器场景由 Three.js 读取本阶段模型生成 Mesh 并暴露 `ARCH19.probe()` 非背景像素比例；React+TS 面板控制场景/变体/进度/视角；SVG 由 model_dump 直接生成。

## 6. 参数和量级
所有主要尺寸来自 `config/floor_system.js` 唯一参数源，支持 `standard` 与 `wide` 两套有意义变体；跨度—板厚/梁高量级表逐行注明体系、适用范围、来源与限制，明确是教学量级而非统一经验比例或规范限值。禁止在多个源码文件重复硬编码同一尺寸。

## 7. 常见错误
1. 为了让检查 PASS 而降低检查标准或把缺失构件判 N/A；正确做法是修正知识/模型并加入可失败负向用例。
2. 只改测试不改模型，掩盖真实结构错误。
3. 尺寸/标高在多文件硬编码不一致，或动画/截图取自旧模型。
4. 用普通楼板模型代替六类体系，或把移动相机/切字幕当成动画。
5. 把无梁楼盖/组合楼板几何检查说成冲切/承载力验算；把教学假设说成规范值。
6. 直接修改 ARCH-01～18 历史目录、公共验收标准或历史 GAP。

## 8. 已验证内容
- 模型/结构：standard 63/63 PASS、wide 63/63 PASS（合计 126/126，NOT_APPLICABLE 单列不计 PASS），必需构件缺失 FAIL。
- 负向：20/20 捕获预期错误（A01～F06 各场景覆盖）。
- Node：22/22；哈希：18/18；参数变体：126/126；进度：7/7。
- Blender：6 场景 230 对象，拓扑/尺寸/非流形检查通过。
- 浏览器 QA：29/29（六场景双变体、5 视角、React 面板切换、进度、统一对比视图、零页面错误），截图 7 张（6 场景 + 对比视图）。
- 视频：10/10（360 帧/12.0s/1280×720/30fps/H.264/SHA256 固定、无冻结、A/C/E 固定相机逐帧对象几何变化 119/119 pairs）。
- SVG 图纸 9 张；模型导出 `assets/model_dump.json`。

## 9. 教学假设
模型为教学 AABB 表达，所有尺寸、材料类别、节点简化与时间轴阶段分配均为教学假设；AABB 相交/包围/贴齐只证明几何与关系一致，不证明材料、粘结、锚固、施工工艺或受力性能真实成立。真实性等级由证据推导为 STRUCTURE_VALIDATED，包含 GEOMETRY_VALIDATED。

## 10. 未验证内容
未做任何承载力/稳定/变形/裂缝/冲切/抗震/防火/耐久性计算与规范符合性审查；未做真实配筋与节点深化；未做结构动力学/施工时变分析；未验证真实 BIM 交换格式/工程算量；新缺口登记为 GAP-149～156 并保持 OPEN，不得提前关闭。

## 11. 参考资料与来源链接
- 住房和城乡建设部：https://www.mohurd.gov.cn/
- 国家标准全文公开系统：https://openstd.samr.gov.cn/bzgk/gb/
- The Concrete Centre：https://www.concretecentre.com/
- SteelConstruction.info：https://www.steelconstruction.info/
- PCI：https://www.pci.org/
- MIT OpenCourseWare：https://ocw.mit.edu/
- 项目内规范：`00_Overview/DOMAIN_FOUNDATION_ACCEPTANCE_STANDARD.md`、`00_Overview/GAPS.md`、本目录 `CONVENTIONS.md`；公开标准名称仅作概念核对，未引用条文编号与设计数值。