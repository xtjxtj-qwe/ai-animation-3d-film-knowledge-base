---
id: "VD-001"
title: "视觉层级与视觉引导"
category: "03_Visual_Design"
status: "LIMITED_PRODUCTION"
evidence_level: "E3"
project_validated: true
verification_scope: 
  - "已验证：TC-001 第 130 帧标题与背景灰度对比 72.5%、缩略图可读性。"
  - "未验证：复杂场景多主体层级、品牌色彩系统。"
applicable_tools: 
  - "Three.js 0.160.1 + HTML overlay"
  - "Remotion 4.x（范围未验证）"
applicable_scenarios: 
  - "单主焦点标题画面"
  - "简单图形层级设计"
principles: 
  - "视线首先落到对比最强区域。"
  - "主焦点唯一。"
exceptions: 
  - "多焦点叙事画面允许多个高对比区，但需说明阅读顺序。"
implementation_methods: 
  - "灰度测试 → 缩略图测试 → 主焦点定位。"
acceptance_criteria: 
  - "灰度图主焦点可辨。"
  - "标题对比度满足方案声明阈值。"
common_failures: 
  - "多个高对比区竞争视线。"
  - "强调色大面积滥用。"
source: 
  - "https://en.wikipedia.org/wiki/Visual_hierarchy"
  - "https://www.remotion.dev/docs/"
last_reviewed: "2026-12-12"
verification: "TC-001 frame-0130-gray.png + qc-threshold-report.json（TH-011）"
tech_version: "Three.js 0.160.1"
related: 
  - "CINE-001"
  - "DS-001"
  - "MG-001"
  - "QC-002"
supersedes: null
---

# 视觉层级与视觉引导

通过大小、对比、色彩、位置、深度建立「先看什么、后看什么」的阅读顺序，让画面在无文字说明时也能传达重点。

## 所属专业领域

03_Visual_Design · 与 02_Cinematography 的构图、05_Directing_Storytelling 的叙事重点配合。

## 核心原理

1. 观众视线首先落到**对比最强**的区域，而非制作者认为最重要的区域。
2. 层级由五个变量控制：尺寸、明度/色度对比、位置（三分交点/中心）、孤立程度、运动。
3. 同一画面只允许**一个主焦点**；次焦点通过层级递减排序，避免竞争。
4. 引导线（真实线条、视线方向、运动轨迹、光影边界）决定视线移动路径。
5. 色彩面积遵循 60/30/10 分配（主色/辅助色/强调色），强调色只用于主焦点与关键信息。

## 解决什么问题

- 画面元素平均用力，观众不知道看哪里。
- 关键信息被背景吞没；字幕与主体争夺注意力。
- 多镜头风格漂移，颜色/字号/留白不统一。

## 专业制作方法

1. 写一句话：「本镜头最重要的信息是 ___」，据此指定主焦点。
2. 用尺寸与对比建立三级层级：主（100%视觉权重）、次（40%-60%）、环境（< 20%）。
3. 安排引导：主体视线/运动方向指向下一个信息点；避免线条把视线引出画外。
4. 用色彩脚本固定 60/30/10，强调色仅用于主焦点。
5. 留白：主焦点周围保留 ≥ 主体高度 20% 的低对比区域。
6. 缩略图测试：320px 宽下 2 秒内能否识别主体与动作。
7. 灰度测试：去色后层级仍然成立才算合格。

## 视觉效果标准

- 主焦点唯一，且落在三分交点或中心 ±5% 画幅范围。
- 主焦点与背景明度差 ≥ 30%（以 0-1 归一化亮度计）。
- 字幕/关键信息对比度 ≥ 4.5:1（小字）或 ≥ 3:1（大字）。
- 色彩面积接近 60/30/10，强调色面积 ≤ 10%。
- 去色后层级排序不变。
- 缩略图测试通过。

## 技术实现方法

- Three.js：用发光强度/emissive 与尺寸控制层级；后期 bloom 仅作用于主焦点对象层。
- Blender：用灯光对比与材质明度差建立层级；合成阶段控制暗角引导视线。
- Remotion：用 `fontSize`、`color`、`opacity` 定义层级变量，统一在样式常量中，禁止逐处硬编码。

## Blender / Three.js / Remotion 实现示例

Three.js（主焦点发光 + 背景压暗）：

```js
const heroMat = new THREE.MeshStandardMaterial({
  color: 0xffb703, emissive: 0xffb703, emissiveIntensity: 0.6,
});
scene.background = new THREE.Color(0x0d1b2a); // 低明度背景
```

Remotion（集中定义层级变量）：

```tsx
const HIERARCHY = {
  primary: { fontSize: 96, color: "#FFD166", opacity: 1 },
  secondary: { fontSize: 42, color: "#E0E1DD", opacity: 0.9 },
  ambient: { fontSize: 24, color: "#8D99AE", opacity: 0.6 },
};
```

## 优秀参考案例

- Visual hierarchy 原则综述：https://en.wikipedia.org/wiki/Visual_hierarchy
- Remotion 官方文档（时间轴与样式组织）：https://www.remotion.dev/docs/

## 常见错误

| 错误 | 后果 | 正确做法 |
|---|---|---|
| 多个高对比区域并存 | 视线竞争、重点丢失 | 只保留一个主焦点 |
| 用饱和度代替明度建立层级 | 去色后层级消失 | 先用明度，再用色相 |
| 强调色大面积使用 | 强调失效、画面刺眼 | 强调色面积 ≤ 10% |
| 引导线指向画外 | 视线流失 | 引导线收束于画内信息点 |
| 逐处硬编码字号/颜色 | 风格漂移 | 集中定义样式常量 |

## Agent 执行规范

1. 设计任何画面前先写出「最重要信息」一句话。
2. 输出时必须列出主/次/环境三级元素及各自的尺寸、明度、颜色。
3. 主焦点唯一；出现第二个主焦点须说明意图。
4. 交付前执行缩略图测试与灰度测试，并报告结果。
5. 字号、颜色、间距必须来自集中样式常量。

## 质量检查标准

- [ ] 主焦点唯一且在目标位置 ±5%
- [ ] 主焦点与背景明度差 ≥ 30%
- [ ] 文本对比度达标
- [ ] 色彩面积约 60/30/10，强调色 ≤ 10%
- [ ] 灰度测试层级不丢失
- [ ] 缩略图测试通过

## 参考来源

- Wikipedia · Visual hierarchy — https://en.wikipedia.org/wiki/Visual_hierarchy （访问 2026-12-12）
- Remotion Docs — https://www.remotion.dev/docs/ （访问 2026-12-12）

---

## 更新记录
- 2026-12-12：创建，状态 VERIFIED（来源核验，仅来源核验）。
- 2026-12-12：TC-001 成片验证通过，升级 PRODUCTION（项目路径：`artifacts/TC-001/`）。
- 2026-12-12（V1.1）：按 STATUS_SYSTEM.md 复核证据，状态调整为 LIMITED_PRODUCTION（E3）。
