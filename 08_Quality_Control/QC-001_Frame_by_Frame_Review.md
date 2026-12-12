---
id: "QC-001"
title: "逐帧审片与交付前质量检查"
category: "08_Quality_Control"
status: "LIMITED_PRODUCTION"
evidence_level: "E3"
project_validated: true
verification_scope: 
  - "已验证：TC-001 五遍审片流程与无 P0/P1 结论。"
  - "未验证：长片复杂度、多人审片一致性、艺术质量评价。"
applicable_tools: 
  - "Blender VSE（范围未验证）"
  - "Remotion CLI（范围未验证）"
  - "通用帧序列"
applicable_scenarios: 
  - "短片交付前检查"
  - "自动化阈值 + 人工复核"
principles: 
  - "代码运行成功不等于视觉质量合格。"
  - "先叙事/空间，再运动，再视觉，再技术。"
exceptions: 
  - "风格化项目可调整检查顺序，但不得跳过任一层次。"
implementation_methods: 
  - "导出低分辨率预览与抽帧。"
  - "按五遍检查记录问题。"
acceptance_criteria: 
  - "无 P0，P1 全关闭。"
  - "问题含帧号与严重级。"
common_failures: 
  - "只看静帧。"
  - "用主观词作判据。"
source: 
  - "https://docs.blender.org/manual/en/latest/editors/video_sequencer/index.html"
  - "https://www.remotion.dev/docs/cli/"
last_reviewed: "2026-12-12"
verification: "TC-001 qc-report.md"
tech_version: "Three.js 0.160.1 / ffmpeg 9.1"
related: 
  - "AP-001"
  - "CINE-001"
  - "VD-001"
  - "DS-001"
  - "TA-001"
  - "MG-001"
  - "QC-002"
supersedes: null
---

# 逐帧审片与交付前质量检查

成片质量不是"能渲染出来"，而是通过分层检查：空间连续性 → 运动质量 → 视觉一致性 → 技术完整性。审片必须逐帧、分镜、带记录。

## 所属专业领域

08_Quality_Control · 所有动画任务的最终关口。不满足检查标准时不得交付。

## 核心原理

1. **代码运行成功 ≠ 视觉质量合格**（V1.0 规范第 5.4 条）。
2. **逐帧检查**：以帧为单位播放与抽帧，捕捉单帧闪烁、跳变、穿模、文字半透明不可读。
3. **分层检查**：先叙事/空间（DS-001），再运动（AP-001），再视觉（VD-001/LMR-001），最后技术（TA-001）。
4. **对照标准检查**：每条检查项必须引用具体条目与阈值，不得用"流畅/好看"作为判据。
5. **问题记录闭环**：每个问题写入失败案例模板（10_Failure_Cases），形成防复发规则。

## 解决什么问题

- 交付后发现闪烁、跳帧、穿模、音画不同步。
- 审查凭主观感觉，无法复现与追踪。
- 同类问题在多个项目中重复出现。

## 专业制作方法

1. **准备**：导出全片低分辨率预览（如 480p）+ 关键帧序列（每秒 2 帧）。
2. **第一遍·空间与叙事**：逐镜检查轴线、视线匹配、出/入画方向（DS-001）。
3. **第二遍·运动**：逐帧播放，检查中间帧位移单调性、过冲、错帧（AP-001）；抽帧做位移表。
4. **第三遍·视觉**：检查主焦点、对比度、色彩 60/30/10、明暗比、轮廓光（VD-001/LMR-001）。
5. **第四遍·文字与节奏**：静音阅读测试、暂停帧可读、节拍对齐（MG-001）。
6. **第五遍·技术**：确定性测试（同帧两次渲染一致）、音画同步、无未定义素材/字体、分辨率与帧率正确（TA-001）。
7. **记录**：每个问题按 ID 记录：镜头号、帧号、现象、关联条目、严重级（P0/P1/P2）。
8. **复检**：修复后重跑对应检查项，确认无回归。

## 视觉效果标准

- 无单帧闪烁、无角色/物体穿模、无背景跳变。
- 相邻镜头空间方向连续（DS-001 全项通过）。
- 运动检查表全项通过（AP-001）。
- 视觉层级与色彩标准全项通过（VD-001）。
- 文字停留帧数与可读性全项通过（MG-001）。
- 同帧两次渲染结果完全一致（TA-001）。
- 音画同步误差 ≤ 1 帧。
- 无 P0 问题；P1 问题全部关闭或经用户书面接受。

## 技术实现方法

- Blender：Video Sequence Editor 逐帧播放 + 帧序列导出；渲染前检查 Output 帧率/分辨率。
- Remotion：`npx remotion still` 抽帧渲染指定帧；`npx remotion render` 输出全片；临时目录存放抽帧图便于逐帧对照。
- 通用：建立检查表（checklist）文件，逐项勾选并附帧号证据；问题条目链接到对应领域条目 ID。

## Blender / Three.js / Remotion 实现示例

Remotion 抽帧检查：

```bash
# 抽第 120 帧静帧，用于逐帧检查
npx remotion still src/index.ts MyComp out/frame-0120.png --frame=120
# 渲染全片预览
npx remotion render src/index.ts MyComp out/preview.mp4 --scale=0.5
```

Blender：Output 属性核对帧率 24fps、分辨率；Render Animation 输出 PNG 序列后逐帧检查。

## 优秀参考案例

- Blender Manual · Video Sequencer — https://docs.blender.org/manual/en/latest/editors/video_sequencer/index.html
- Remotion CLI Docs — https://www.remotion.dev/docs/cli/

## 常见错误

| 错误 | 后果 | 正确做法 |
|---|---|---|
| 只看几帧静帧就交付 | 漏掉闪烁与跳变 | 逐帧播放 + 每秒 2 帧抽帧 |
| 用"流畅/好看"作判据 | 不可复现、无法追踪 | 引用条目阈值与帧号 |
| 先查技术再查叙事 | 结构性返工 | 按叙事→运动→视觉→技术顺序 |
| 问题只口头反馈 | 重复犯错 | 写入失败案例模板 |
| 修复后不复检 | 引入回归 | 重跑对应检查项 |
| 把渲染成功当合格 | 交付质量失控 | 全项检查通过才交付 |

## Agent 执行规范

1. 任何动画任务交付前必须执行本条目的五遍检查。
2. 检查项必须引用具体条目 ID 与阈值；禁止主观判据。
3. 每个问题记录镜头号、帧号、严重级，并写入失败案例模板。
4. 修复后必须复检并报告结果。
5. 存在 P0 问题或未关闭 P1 问题时不得交付，须明确说明。
6. 不得把代码运行成功等同于视觉质量合格。

## 质量检查标准

本条目本身即检查清单。交付时必须附：

- [ ] 五遍检查完成记录
- [ ] 抽帧序列路径
- [ ] 问题记录（含帧号、严重级）
- [ ] 复检结果
- [ ] 关联条目检查表全项通过
- [ ] 无 P0 / 未关闭 P1

## 参考来源

- Blender Manual · Video Sequencer — https://docs.blender.org/manual/en/latest/editors/video_sequencer/index.html （访问 2026-12-12）
- Remotion CLI Docs — https://www.remotion.dev/docs/cli/ （访问 2026-12-12）

---

## 更新记录
- 2026-12-12：创建，状态 VERIFIED（来源核验，仅来源核验）。
- 2026-12-12：TC-001 成片验证通过，升级 PRODUCTION（审片报告：`artifacts/TC-001/qc-report.md`）。
- 2026-12-12（V1.1）：按 STATUS_SYSTEM.md 复核证据，状态调整为 LIMITED_PRODUCTION（E3）。
