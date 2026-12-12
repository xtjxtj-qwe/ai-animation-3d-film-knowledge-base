---
id: "PP-003"
title: "声音设计、拟音与混音层级"
category: "13_Post_Production_Sound_Design"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：MDN Web Audio API 节点图；MDN `OfflineAudioContext` 文档明确 `startRendering()` 离线渲染到 `AudioBuffer`，不输出到设备；Remotion 官方 Automate 页面列出视频产品案例。"
  - "未验证：帧级同步的实测误差、专业混音、响度标准、空间音频交付、多语言对白；Remotion 音频 API 细节待逐页核验。"
applicable_tools: ["Web Audio API", "Remotion 4.x", "Blender VSE", "ffmpeg"]
applicable_scenarios: ["短片声音分层", "浏览器端精确同步", "轻量空间音频"]
principles: ["声音分三层：对白/主体事件、拟音、环境/音乐。", "先保证因果同步，再追求空间感。"]
exceptions: ["实验性声画对位可故意错位，须记录创作理由。"]
implementation_methods: ["列声音事件表（帧号、层级、优先级）。", "先铺对白与主体事件，再补拟音与环境。", "用增益与压缩控制层级，避免叠加削波。"]
acceptance_criteria: ["关键事件与画面同步误差在方案范围内。", "对白可懂。", "无削波与突兀音量跳变。"]
common_failures: ["所有声音等响导致混乱。", "用真实时间而非帧号调度。"]
source:
  - "https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API"
  - "https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext"
  - "https://www.remotion.dev/automate"
last_reviewed: "2026-12-12"
verification: "MDN 与 Remotion 官方页面核验；未做项目验证"
tech_version: "Web Audio API（浏览器实现版本各异）/ Remotion 4.x"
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

## 实时播放 / 离线渲染 / 帧级同步的边界

| 能力 | 实际含义 | 不能推出什么 |
|------|----------|--------------|
| `AudioContext`（实时） | 按音频时钟调度节点；适用于浏览器播放 | 不等于视频帧级同步，浏览器渲染与音频设备时钟独立 |
| `OfflineAudioContext.startRendering()` | 离线把节点图渲染为 `AudioBuffer`，不输出到硬件 | 不等于自动对齐画面帧；仍需时间→帧映射 |
| 帧级同步 | 把事件帧号 `f` 映射为秒 `f / fps`，再测量音画偏差 | 需要实测；仅有 API 不能直接宣称达标 |
| Remotion 项目交付 | 官方页面显示产品用 Remotion 预览并渲染视频 | 本条未核验其音频 API 细节，不得据此写参数 |

**待验证**：本库尚无带音频的成片；`audio_sync_tolerance` 只是项目参数，实际同步误差必须按 QC Profile 实测（QC-024）。

## 常见失败案例
- **现象**：撞击声晚于画面。根因：用秒手动对齐且未实测。修正：写帧号事件表并测量偏差；实时播放用音频时钟调度不等于离线交付同步。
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
