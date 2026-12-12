# AI 代码动画与 3D 影视制作知识库
版本：V1.0  
状态：持续建设中

## 1. 建设目标

建立一套能够持续积累专业动画制作知识的学习库，为 GPT、WorkBuddy、Codex 及其他 Agent 提供统一的专业知识参考。

目标不是单纯提高代码生成能力，而是让 Agent 逐步具备：

- 动画师的运动设计能力
- 电影摄影师的镜头设计能力
- 美术指导的视觉设计能力
- 导演的叙事与场面调度能力
- 技术美术的程序化实现能力
- 专业审片人员的质量判断能力

最终实现：

视觉设计 → 分镜规划 → 技术实现 → 动画制作 → 成片审查 → 迭代优化。

## 2. 知识库目录

01_Animation_Principles  
动画原理、动作设计、Timing、Spacing、重量感、惯性。

02_Cinematography  
摄影机、焦距、构图、运镜、景深、镜头衔接。

03_Visual_Design  
视觉层级、构图、色彩、形状语言、视觉引导。

04_Lighting_Materials_Rendering  
灯光、材质、PBR、渲染、后期合成。

05_Directing_Storytelling  
导演思维、分镜、场面调度、空间连续性、叙事节奏。

06_Technical_Art  
Blender、Three.js、Shader、GLSL、粒子、程序化动画。

07_Motion_Graphics  
Remotion、动态图形、文字动画、转场、声音同步。

08_Quality_Control  
专业审片、逐帧检查、视觉一致性、渲染质量。

09_Reference_Cases  
优秀作品、视觉参考、镜头拆解、技术实现案例。

10_Failure_Cases  
失败作品、问题分析、修正方法、经验教训。

## 3. 学习资料来源

优先采用以下来源：

- Blender Studio：https://studio.blender.org/training/
- Blender 官方手册：https://docs.blender.org/manual/
- Three.js 官方文档：https://threejs.org/docs/
- Three.js 官方案例：https://threejs.org/examples/
- Remotion 官方文档：https://www.remotion.dev/docs/
- GSAP 官方文档：https://gsap.com/docs/

其他专业课程、书籍、电影制作资料、优秀作品及技术社区也可以纳入。

优先级：
1. 专业制作团队和官方技术资料。
2. 有实际作品验证的专业教程。
3. 经过验证的社区技术方案。
4. 其他 AI 整理资料，必须经过验证后才能纳入正式规范。

## 4. 每条知识的标准记录格式

每项知识必须尽量包含：

### 知识名称
### 所属专业领域
### 核心原理
### 解决什么问题
### 专业制作方法
### 视觉效果标准
### 技术实现方法
### Blender / Three.js / Remotion 实现示例
### 优秀参考案例
### 常见错误
### Agent 执行规范
### 质量检查标准
### 参考来源

不能只收集概念，必须尽量转化为 Agent 能执行的制作方法。

## 5. Agent 使用规范

所有动画制作 Agent 必须遵守：

1. 接收任务后先检查本知识库。
2. 根据任务类型读取相关专业领域。
3. 将相关知识应用到制作方案。
4. 不得把代码成功运行等同于视觉质量合格。
5. 遇到知识缺口时主动开展研究。
6. 新知识经过验证后才能加入正式规范。
7. 每轮任务结束后记录值得保留的经验。
8. 对失败案例进行原因分析，避免重复犯错。

## 6. 知识更新机制

每次更新必须注明：

- 更新日期
- 知识来源
- 新增或修改的内容
- 验证方式
- 适用技术版本
- 是否已经经过实际项目验证

区分：
DRAFT：待验证知识  
VERIFIED：已经验证知识  
PRODUCTION：经过实际项目验证的生产规范  
DEPRECATED：已经过时的知识

## 7. 最终目标

让 Agent 不再只是按照指令拼接代码和生成简单动画。

而是能够理解专业动画制作规律，主动设计视觉效果，选择适合的技术路线，完成高质量动画，并通过实际成片不断改进。

核心原则：

**技术服务于视觉，视觉服务于叙事，最终以成片质量作为评价标准。**

---

## 8. V1.1 升级说明（2026-12-12）

本文件保留 V1.0 原始框架，不做重写。V1.1 的具体规范以 `00_Overview/INDEX.md` 为入口：

- 状态体系扩展为 DRAFT / REVIEWED / VERIFIED / LIMITED_PRODUCTION / PRODUCTION / DEPRECATED，详见 `00_Overview/STATUS_SYSTEM.md`。
- 条目元数据统一为 `00_Overview/METADATA_SCHEMA.md`；原 `domain` 字段迁移为 `category`，并新增 `evidence_level`、`verification_scope` 等字段。
- 新增 11-13 三个领域：角色动画与绑定、视觉特效与模拟、后期制作与声音设计。
- 质量规则分为 HARD_CONSTRAINT / PROFESSIONAL_PRINCIPLE / PROJECT_PARAMETER，见 `00_Overview/QC_THRESHOLDS.json`。
- TC-001 的证据边界重定义：仅支撑 LIMITED_PRODUCTION，不能证明完整 3D 影视生产能力。
- Agent 工作流、验证矩阵、审查与验证报告见 `00_Overview/` 对应文件。