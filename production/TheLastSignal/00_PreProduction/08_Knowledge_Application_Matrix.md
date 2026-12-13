# Knowledge Application Matrix

> 只记录**真正改变了制作决策**的条目。状态按知识库 V1.1：`LIMITED_PRODUCTION/E3` 仅在声明范围内使用；`REVIEWED/E1` 仅作参考，不作为最终验收依据。

| 制作决策 | 知识库条目 ID | 实际应用位置 | 验证证据 |
|---|---|---|---|
| 先 beat 表再调逐帧位移；落地压缩 4f、手部错帧 3f，不全程线性 | AP-001（LP/E3）+ FC-001（VERIFIED/E2） | `09_Beat_Table.md`；`01_Production/src/film.js` 角色姿态段 | 运动表 + QC `delta_monotonic_increasing` 类检查；源码 forbidden_patterns 无 Math.random/Date.now |
| 景别变化优先改机位距离；相邻焦距比 ≤1.5x，例外写明动机 | CINE-001（LP/E3） | `05_Shot_List_and_Camera_Plan.md` 10 镜焦距表；`01_Production/src/film.js` `cameraAt(frame)` | 焦距/距离表 + 缩略图测试 + `focal_constant` 检查 |
| 每镜唯一主焦点；60/30/10；灰度后层级不丢 | VD-001（LP/E3） | `03_Visual_Style_and_Color.md` 三级表；`01_Production/src/film.js` 核心与能量环 | `02_Render/contact-sheet-v2.png` + `luma_percentiles` 检查 |
| 主光=信号，肩灯 0.25、轮廓 0.35；补光不投影 | LMR-001（LP/E3） | `06_Lighting_and_Sound_Plan.md` 灯光表；`01_Production/src/film.js` 灯光段 | 灯光参数表 + `luma_percentiles` 检查 |
| 轴线沿 +Z，机位 x<0；S07 反打由门框中性镜头过渡 | DS-001（LP/E3） | `04_World_Character_Environment.md`；`visual/layout_topdown.svg` | 机位侧别表 + 空间连续性 QC |
| 唯一时间输入 frame；seeded RNG；同帧重复渲染一致 | TA-001（LP/E3） | `07_Asset_List_and_Tech_Architecture.md`；`src/*.js` | `02_Render/determinism/determinism.json` 逐像素一致 + `pixel_identical` 检查 |
| 片尾无文字解释，靠光点呼应完成情绪收束；若用文字须先做可读性测试 | MG-001（LP/E3） | `01_Story_and_Screenplay.md` S09–S10；本片**决定不使用片头片尾文字** | 分镜与成片审片；无文字即无可读性风险 |
| 接触类动作必须有物理落点：指尖世界坐标 + 接触平面收敛，禁止悬空特效点 | CA-001 / CA-002（REVIEWED/E1，仅参考）+ VFX-001（REVIEWED/E1） | `src/film.js` 指尖 tip 对象、`glassGap`/`handZ` 指标、门 1000f 与玻璃 1506f 接触帧表 | `metrics.json` 中 `glassGap≈0.02`；f990 与 f1540 成片帧；独立审片复核 |
| 交付前逐镜五遍审片 + 量化阈值 | QC-001 / QC-002（LP/E3） | `04_QC/` 全套报告 | `qc-threshold-report.json`、`media-qc.json`、独立评估报告 |
| 参考案例拆解先意图后参数，不贴链接冒充研究 | RC-001（VERIFIED/E2） | `00_PreProduction/visual/` 图纸与镜头意图表 | 图纸 + 镜头表均先写叙事目的 |
| 全线性插值导致僵硬 → 加缓动/错帧/过冲 | FC-001（VERIFIED/E2） | `09_Beat_Table.md`；`src/ease.js` | 源码检查 + 中间帧位移表 |
| 先画层级与 FK/IK 表再写角色；控制骨不形变 | CA-001（REVIEWED/E1，仅参考） | `04_World_Character_Environment.md` 层级图；`src/film.js` buildExplorer() Group 层级 | 层级图与代码一致；**未做 glTF 导出验证**，不声明该条已验证 |
| 重心轨迹先于关键帧；脚掌接地约束 | CA-002（REVIEWED/E1，仅参考） | `09_Beat_Table.md` 重心行；`explorerAt(frame)` + 姿态段 | 脚步事件表 + 连续帧采样检查；长距离滑移属未验证范围 |
| 情绪 beat 表先于表情；本片不做面部形变 | CA-003（REVIEWED/E1，仅参考） | `02_Director_Statement.md` 表演指导 | 明确不走形态键路线，避免越界使用 |
| 粒子先写意图与发射表；小规模用 Points，不盲目 GPGPU | VFX-001（REVIEWED/E1，仅参考） | `07_Asset_List_and_Tech_Architecture.md` 尘埃 220 点；`01_Production/src/film.js` 尘埃段 | 发射表 + 缩略图主焦点未被覆盖 |
| 不引入刚体缓存/Alembic：本片无破坏镜头 | VFX-002（REVIEWED/E1） | 技术选型表明确弃用 | 无需缓存证据 |
| Shader uniform 用 uFrame；不堆叠无用节点 | VFX-003（REVIEWED/E1，仅参考） | `01_Production/src/film.js` coreMat ShaderMaterial | 同帧一致性测试 |
| 剪辑点由镜头目的决定，不由素材时长决定 | PP-001（REVIEWED/E1，仅参考） | `05_Shot_List_and_Camera_Plan.md` 每镜叙事目的列 | 镜头目的表；独立评估的剪辑节奏项 |
| 先写参考帧与色偏，再调色；不拿「电影感」当理由 | PP-002（REVIEWED/E1，仅参考） | `03_Visual_Style_and_Color.md` 色彩脚本 | 色彩脚本 + 灰度/百分位检查；HDR 色彩管理仍未验证 |
| 先写声音事件表，再合成；不默认所有音轨等响 | PP-003（REVIEWED/E1，仅参考） | `06_Lighting_and_Sound_Plan.md` 声事件表 + 混音层级 | `scripts/make_audio.mjs` 事件与帧号一致；削波检查 |

| 材质必须有反射来源：有 envMapIntensity 必须有 environment | LMR-001（REVIEWED/E1，仅参考） | `src/film.js` `makeEnvTexture()` + `PMREMGenerator` → `scene.environment` | 玻璃/金属出现环境高光条（f1540、f1340）；**知识库没有这条检查，已记为 FILM-GAP-16** |
| 增强面必须双面：机位在玻璃内侧时单面材质被背面剔除 | 无（知识库无此条） | `src/film.js` glassGlintMat / streakMat / hazeMat `side: DoubleSide` | f1540 前后对比：单面时玻璃完全不可见，双面后出现掠射高光；已记为 FILM-GAP-16 的伴生项 |
| 关节挂载：胶囊/圆柱以自身中心为原点，挂到关节须下移半个身长 | 无（CA-002 未覆盖） | `src/film.js` `buildExplorer()` 骨架长度表 + `thigh.position.y=-0.225` | 三轮返工后才修对；已记为 FILM-GAP-13 |
| 接地约束优先于人工起伏 | CA-002（重心轨迹/脚掌接地，REVIEWED/E1） | `renderFrame()` 接地反解（测两只靴子世界坐标取最低者压到 0） | 1800 帧 `footContact=0`（TLS-009 消费该值） |
| 构图指标必须来自测量，且不得用截断值冒充 | 无（本片自建，已提案 QC 通用规则） | `renderFrame()` 真实包围盒投影 + `subjectInFrame` | TLS-005..008 四镜区间检查；S07/S04 出画置 `null` |
| 声像层级要与叙事权重对齐 | PP-003（响度层级，REVIEWED/E1，仅参考） | `scripts/make_audio.mjs` 事件实测电平 + `contact_vs_door_db` | 接触 onset -1.0dBFS 全片最响，门 -4.9dBFS |
| **贴图与标量的组合语义**：`roughnessMap` 是**相乘**，不是替换 | 无（LMR-001 未写） | `src/film.js` `makeSuitDetail()` 底调 0xB4 + `roughnessMap` | 底调 0x80 时角色变发亮黑色橡胶（S09 f1560 手部特写）；提到 0xB4 后恢复织物感。已记为 FILM-GAP-20 |
| **背光机位必须有轮廓光**，否则角色读成纸板剪影 | LMR-001（轮廓光原则，REVIEWED/E1，仅参考） | `src/film.js` `charRim`（跟随人物、后侧 1.15m、短距衰减） | S08 f1350 前后对比：无轮廓光时肩线与头盔边缘全丢；强度按镜头分档（S08 1.05 / S03 0.18） |
| **反射要有"形状"**：面罩只加亮点会读成塑料玩具 | 无（LMR-001 只讲反射来源，未讲反射形状） | `src/film.js` `makeSoftboxTexture()` + 两片**球面**软箱（平面会像贴纸） | S03 f400：面罩出现随视角滑动的软箱高光，读作玻璃而非黑塑料 |
| **多镜头同时失败时，先查共享资产，再改单镜取景** | 无（诊断顺序缺失） | 第五轮停止逐镜调机位，一次性修资产（bump/roughness/软箱/轮廓光/接触光） | 第三、四轮逐镜改机位的效果在抽帧横比中不成立；已记为 FILM-GAP-21 |
| **构图指标必须声明是否含画外部分，且须整镜包含判定** | 无（本片自建，已提案 QC 通用规则） | `validate_qc.mjs` `subject_ratio` 新增 `position:"all"` 与 `max_clipped` | TLS-005..008 改为逐帧包含；S04 横向出画置 `null`（旧逻辑报 1.000/11.498 自相矛盾） |
| **确定性比对的前提是同源**：逐字节比对只能证明"两次渲染一样"，不能证明"这 1800 帧来自同一份代码" | QC-002（"逐字节、不做有损比较"，LP/E3）——**本条只给了比对方法，没给同源约束** | `scripts/render.mjs` 计算 4 个页面加载文件的 sha256 指纹写入每段 metrics；`merge_metrics.mjs` 见不同指纹拒绝合并 | 指纹 `63bf8fbedeb1b47c`；f200 旧帧与同源新帧字节差 YAVG 0.34（差异正好是后来才加的控制台支架）。已记为 FILM-GAP-24 |
| **派生指标必须有定义域**：输入落在定义域外时置 `null` 并给原因字段，不能用 `false` 冒充"测量结果为假" | 无（GAP-19 只处理了纵向占比，横向是同一个病的另一条腿） | `renderFrame()` 横向包围盒判定前置 `subjectBehind` 条件，新增 `subjectBehind` 字段 | S07 后置主体 180 帧：`behind` 180/180、`offLateral` 全 `null`、`inFrame` 全 `false`（旧逻辑同一种状态给出两种互斥结论）。已记为 FILM-GAP-25 |
| **动态材质：色相/质感属于资产定义，不得由动画参数驱动**；动画参数只能进亮度、粗糙度这类强度通道 | 无（VFX-003 只讲 uniform 与节点，没讲"哪些通道允许被动画驱动"） | `coreMat` 色相固定 `mix(cold,warm,0.84)`，`uPulse` 只驱动亮度与菲涅尔边缘；顶点位移删除 | S07 f1080 / f1170 / f1450 三帧色相同族（旧实现 36 帧脉冲把整颗球在橙/青之间来回拽）。已记为 FILM-GAP-26 |

## 真实 GAP（知识库未提供，不得伪造）

| GAP | 缺口 | 本片处理 |
|---|---|---|
| GAP-A | 无“科幻设施场景设计”的专门条目 | 由导演阐述与视觉图纸自行定义，标记为项目设定，不冒充知识库规范 |
| GAP-B | CA-001~003 无完整角色绑定项目验证 | 角色使用刚性 Group 层级 FK，不声明 IK/glTF 绑定通过 |
| GAP-C | PP-002 缺 HDR/色彩科学工作流 | 仅做 8-bit 相对明度与色偏控制，不声明电影级调色 |
| GAP-D | PP-003 缺响度标准与平台适配 | 只做相对层级与削波检查，不声明响度合规 |
| GAP-E | 知识库无 60–90s 长片级 QC Profile 范例 | 新建 `04_QC/profile.json`，属于项目参数，不写入知识库通用规则 |
