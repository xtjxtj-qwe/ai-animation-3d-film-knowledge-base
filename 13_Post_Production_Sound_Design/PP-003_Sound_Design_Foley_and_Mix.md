---
id: "PP-003"
title: "声音设计、拟音与混音层级"
category: "13_Post_Production_Sound_Design"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：MDN Web Audio API 的高精度时序、节点图、空间化节点；Remotion 音频文档入口。"
  - "未验证：专业混音、响度标准、空间音频交付、多语言对白。"
applicable_tools: ["Web Audio API", "Remotion 4.x", "Blender VSE", "ffmpeg"]
applicable_scenarios: ["短片声音分层", "浏览器端精确同步", "轻量空间音频"]
principles: ["声音分三层：对白/主体事件、拟音、环境/音乐。", "先保证因果同步，再追求空间感。"]
exceptions: ["实验性声画对位可故意错位，须记录创作理由。"]
implementation_methods: ["列声音事件表（帧号、层级、优先级）。", "先铺对白与主体事件，再补拟音与环境。", "用增益与压缩控制层级，避免叠加削波。"]
acceptance_criteria: ["关键事件与画面同步误差在方案范围内。", "对白可懂。", "无削波与突兀音量跳变。"]
common_failures: ["所有声音等响导致混乱。", "用真实时间而非帧号调度。"]
source: ["https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API", "https://www.remotion.dev/docs/"]
last_reviewed: "2026-12-12"
verification: "官方来源核验 + 逻辑自检；未做项目验证"
tech_version: "Web Audio API / Remotion 4.x"
related: ["PP-001", "MG-001", "TA-001"]
supersedes: null
---

# 声音设计、拟音与混音层级

## 所属专业领域
13_Post_Production_Sound_Design · 决定成片是否「值得观看」的听觉层。

## 核心原理
声音不是画面的附件。专业声轨按功能分层：对白/主体事件负责信息，拟音负责物理可信，环境与音乐负责空间与情绪。混音的优先级由叙事决定，而不是由音量决定。

## 解决什么问题
- 画面能播放但声音像一堆素材叠加。
- 对白被音乐盖住。
- 浏览器端音画不同步。

## 专业制作方法
1. 写声音事件表：帧号、层级、事件、优先级。
2. 先铺对白和主体事件（如撞击、脚步）。
3. 再加拟音层，控制与主体的距离感。
4. 最后加环境与音乐，用侧链/闪避让出对白。
5. 用帧号调度所有事件；检查削波与音量跳变。

## 视觉效果标准
静音看画面仍可读；闭眼听声可理解空间与事件；对白优先清晰。

## 技术实现方法
Web Audio API：`AudioContext` + `AudioNode` 图；`GainNode` 控层级，`DynamicsCompressorNode` 防削波，`PannerNode` 做空间化。
Remotion：用帧号对齐 `Audio` 片段，导出前做静音与单轨检查。
Blender VSE：轻量叠加与音量自动化。

## Blender / Three.js / Remotion 实现示例

```js
const ctx = new AudioContext();
const gain = ctx.createGain();
gain.gain.setValueAtTime(0.8, ctx.currentTime);
```

> 实时播放使用 `AudioContext` 时间；离线交付必须映射到帧号（TA-001）。

## 常见失败案例
- **现象**：撞击声晚于画面。根因：用秒手动对齐。修正：写帧号事件表。
- **现象**：音乐盖住对白。根因：没有闪避规则。修正：对白段降低音乐增益 6-10 dB（项目参数）。

## Agent 执行规范
先输出声音事件表，再写代码。不得默认所有音轨等响。响度标准与平台适配属未验证范围，须标注。

## 验收标准
- [ ] 声音事件表存在
- [ ] 对白清晰
- [ ] 关键事件同步
- [ ] 无削波

## 参考来源
- MDN · Web Audio API（访问 2026-12-12）
- Remotion Docs（访问 2026-12-12）

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，未做项目验证。
