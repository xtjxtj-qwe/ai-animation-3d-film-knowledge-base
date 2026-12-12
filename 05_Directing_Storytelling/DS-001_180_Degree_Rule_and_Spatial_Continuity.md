---
id: "DS-001"
title: "180 度线与空间连续性"
category: "05_Directing_Storytelling"
status: "LIMITED_PRODUCTION"
evidence_level: "E3"
project_validated: true
verification_scope: 
  - "已验证：TC-001 S01→S02→S03 出/入画方向与机位侧别记录。"
  - "未验证：多人对话场面调度、复杂轴线与跨场景连续性。"
applicable_tools: 
  - "Three.js 0.160.1"
  - "Blender 4.x（范围未验证）"
applicable_scenarios: 
  - "简单三镜头连续性检查"
principles: 
  - "同一场景机位保持在轴线一侧。"
  - "出/入画方向需连续。"
exceptions: 
  - "刻意越轴可用于心理失序，须有叙事理由并在分镜标注。"
implementation_methods: 
  - "画轴线图。"
  - "逐镜记录方向与视线匹配。"
acceptance_criteria: 
  - "continuity-log.md 无未解释的方向反转。"
common_failures: 
  - "无理由越轴。"
  - "视线不匹配。"
source: 
  - "https://en.wikipedia.org/wiki/180-degree_rule"
  - "https://docs.blender.org/manual/en/latest/editors/sequencer/index.html"
last_reviewed: "2026-12-12"
verification: "TC-001 continuity-log.md"
tech_version: "Three.js 0.160.1"
related: 
  - "CINE-001"
  - "VD-001"
  - "QC-002"
supersedes: null
---

# 180 度线与空间连续性

在对话/对峙场景中，用一条假想轴线约束所有机位，保证银幕方向稳定，观众不会因左右关系反转而失去空间感。

## 所属专业领域

05_Directing_Storytelling · 依赖 02_Cinematography 的景别与机位，直接决定剪辑是否连贯。

## 核心原理

1. **轴线（Axis of Action）**：由两个主要主体的连线或主体运动方向定义。
2. **180 度线规则**：所有机位必须位于轴线同一侧；越轴会导致 A 在看左边、下一镜 B 也在看左边，方向关系反转。
3. **越轴是叙事事件**：只有刻意表现混乱、立场转变、空间重构时才越轴，且需给出过渡（运动镜头穿过轴线、插入中性镜头、明确的新轴线建立镜头）。
4. **视线匹配（Eyeline Match）**：A 看向画右 → 下一镜 B 应看向画左。
5. **运动连续性（Match Cut）**：主体出画方向 = 下一镜入画方向；动作在剪辑点对齐。

## 解决什么问题

- 对话剪辑后观众分不清谁在对谁说话。
- 运动物体在剪辑后"瞬间掉头"。
- 场景空间尺寸感崩塌，显得混乱。

## 专业制作方法

1. 分镜阶段先画出轴线（平面俯视图），标注所有机位编号与所属侧。
2. 所有机位落在同一侧；需要越轴时，设计过渡镜头（摄影机移动穿过轴线，画面中可见过程）。
3. 建立镜头（Establishing Shot）先交代空间关系，再切近景。
4. 对话镜头遵守视线匹配；正反打（Shot/Reverse Shot）使用同焦距、相近机位高度。
5. 动作剪辑点选在动作进行中，动作方向与速度连续。
6. 剪辑后做「空间连续性检查」：逐对相邻镜头标注入画/出画方向与视线方向。

## 视觉效果标准

- 相邻镜头主体在画面中的方向关系一致（左/右、前/后）。
- 视线匹配：对话双方视线方向相反且互补。
- 运动匹配：出画方向 = 下一镜入画方向。
- 除有意图的越轴外，不存在轴线跨越。
- 越轴镜头必须能被观众解释为叙事意图（有过渡镜头）。
- 建立镜头在需要空间定位的段落开头出现。

## 技术实现方法

- Blender/Three.js：在场景中显式创建一条不可渲染的轴线对象（两点 + 方向），机位摆放时用其法向判断所属侧。
- 剪辑阶段用相邻镜头方向标注表核对；可编写脚本检测机位是否越轴。
- Remotion：用场景坐标常量维护机位方向，禁止在分镜间随意翻转 X 轴。

## Blender / Three.js / Remotion 实现示例

Three.js（轴线侧别检查）：

```js
// 轴线：由 A 指向 B
const A = new THREE.Vector3(0, 0, 0);
const B = new THREE.Vector3(4, 0, 0);
const axis = B.clone().sub(A).normalize();
const axisPoint = A.clone();

function cameraSide(camPos) {
  // 二维俯视：用叉积符号判断机位在轴线哪一侧
  const v = camPos.clone().sub(axisPoint);
  return axis.x * v.z - axis.z * v.x; // 正/负 = 两侧
}

const cam1 = new THREE.Vector3(2, 1.6, 5);
const cam2 = new THREE.Vector3(2, 1.6, 4); // 同侧，合法
console.log(cameraSide(cam1), cameraSide(cam2)); // 同号
```

## 优秀参考案例

- 180-degree rule（含越轴例外说明）：https://en.wikipedia.org/wiki/180-degree_rule
- Blender Sequencer 文档（镜头序列与剪辑）：https://docs.blender.org/manual/en/latest/editors/sequencer/index.html

## 常见错误

| 错误 | 后果 | 正确做法 |
|---|---|---|
| 正反打机位跨到轴线另一侧 | 左右关系反转，观众困惑 | 同侧摆放；越轴需过渡 |
| 对话双方都看画右 | 视线不匹配，对话无对象感 | A 看右，B 看左 |
| 运动出画方向在下一镜相反 | 物体"瞬移掉头" | 出画方向 = 入画方向 |
| 没有建立镜头直接切近景 | 空间关系不明 | 段落开头放建立镜头 |
| 越轴无任何过渡 | 观众读作剪辑错误 | 运动穿轴/中性镜头/重建轴线 |

## Agent 执行规范

1. 多镜头场景必须先输出轴线俯视图与机位侧别表。
2. 每个对话镜头标注视线方向，相邻镜头必须匹配。
3. 运动镜头标注出画/入画方向。
4. 越轴必须显式声明叙事意图与过渡方式，否则禁止。
5. 交付前执行空间连续性检查并报告结果。

## 质量检查标准

- [ ] 轴线与机位侧别表存在
- [ ] 所有机位同侧（或有意图的越轴及过渡）
- [ ] 对话视线匹配
- [ ] 运动出画/入画方向一致
- [ ] 需要空间定位的段落有建立镜头
- [ ] 相邻镜头方向标注检查通过

## 参考来源

- Wikipedia · 180-degree rule — https://en.wikipedia.org/wiki/180-degree_rule （访问 2026-12-12）
- Blender Manual · Sequencer — https://docs.blender.org/manual/en/latest/editors/sequencer/index.html （访问 2026-12-12）

---

## 更新记录
- 2026-12-12：创建，状态 VERIFIED（来源核验，仅来源核验）。
- 2026-12-12：TC-001 成片验证通过，升级 PRODUCTION（项目路径：`artifacts/TC-001/`）。
- 2026-12-12（V1.1）：按 STATUS_SYSTEM.md 复核证据，状态调整为 LIMITED_PRODUCTION（E3）。
