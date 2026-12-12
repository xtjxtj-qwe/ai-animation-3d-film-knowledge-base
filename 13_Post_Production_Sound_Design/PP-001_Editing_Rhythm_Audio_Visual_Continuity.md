---
id: "PP-001"
title: "剪辑节奏与声画连续性"
category: "13_Post_Production_Sound_Design"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Blender VSE、Remotion 时间线、ffmpeg 帧处理官方文档能力。"
  - "未验证：长片剪辑节奏、复杂声画对位、观众接受度。"
applicable_tools: ["Blender VSE", "Remotion 4.x", "ffmpeg 9.x"]
applicable_scenarios: ["短片粗剪与精剪", "程序化镜头拼接", "帧级声画对位"]
principles: ["剪辑点由叙事或节奏目的决定，不由素材长度决定。", "动作镜头留 handle，声画对齐以帧为单位。"]
exceptions: ["实验性跳剪可不留 handle，但须记录创作理由。"]
implementation_methods: ["先做镜头目的表。", "再定剪辑点与 handle。", "用帧号对齐音频事件并导出检查表。"]
acceptance_criteria: ["每个剪辑点有目的说明。", "出/入画方向连续（DS-001）。", "声画事件误差在方案范围内。"]
common_failures: ["为「流畅」滥用同一长度镜头。", "没有 handle 导致返修困难。"]
source: ["https://docs.blender.org/manual/en/latest/editors/video_sequencer/index.html", "https://www.remotion.dev/docs/", "https://ffmpeg.org/documentation.html"]
last_reviewed: "2026-12-12"
verification: "官方来源核验 + 逻辑自检；未做项目验证"
tech_version: "Blender 4.x / Remotion 4.x / ffmpeg 9.x"
related: ["DS-001", "PP-003", "QC-001"]
supersedes: null
---

# 剪辑节奏与声画连续性

## 所属专业领域
13_Post_Production_Sound_Design · 连接导演叙事与最终成片的节奏层。

## 核心原理
剪辑不是把镜头接起来，而是控制信息释放的节奏。每个剪辑点都应回答「为什么此刻切」。声画连续性要求声音事件与画面事件在同一帧号体系中对位。

## 解决什么问题
- 镜头切换无目的，只是按素材顺序排列。
- 动作镜头没有 handle，剪辑点无法微调。
- 音效比画面早/晚，破坏因果感。

## 专业制作方法
1. 为每个镜头写一句话目的与情绪目标。
2. 标注剪辑点类型：动作切、视线切、节奏切、声桥切。
3. 动作镜头首尾留 8-12 帧 handle（项目参数，参考 CINE-001）。
4. 所有声音事件记录为帧号，不用秒表估算。
5. 导出剪辑表与声画事件表，逐项核对。

## 视觉效果标准
剪辑点可解释；动作不跳；声画因果明确；无未解释的方向反转。

## 技术实现方法
Blender VSE：影片条带 + 音频条带，显示帧号。
Remotion：用 `Sequence` 按帧组织镜头，音频用 `Audio` 对齐。
ffmpeg：抽帧与音轨检查，输出帧级对照表。

## Blender / Three.js / Remotion 实现示例

```tsx
<Sequence from={48} durationInFrames={60}><Shot02 /></Sequence>
<Audio src="hit.wav" startFrom={0} />
```

## 常见失败案例
- **现象**：打斗镜头乱。根因：剪辑点不在动作冲击帧。修正：把切点移到冲击后 1-2 帧。
- **现象**：音效「飘」。根因：用秒而非帧定位。修正：统一为帧号事件表。

## Agent 执行规范
先输出镜头目的表与剪辑点表，再拼接。不得把「素材时长」当作剪辑理由。

## 验收标准
- [ ] 镜头目的表存在
- [ ] handle 记录存在
- [ ] 声画事件按帧号对齐
- [ ] 连续性检查通过

## 参考来源
- Blender Manual · Video Sequencer（访问 2026-12-12）
- Remotion Docs（访问 2026-12-12）

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，未做项目验证。
