---
id: FC-001
title: 全程线性插值导致运动僵硬
domain: 10_Failure_Cases
status: PRODUCTION
updated: 2026-12-12
source:
  - internal: AP-001_Timing_and_Spacing
  - https://www.animationmentor.com/news/the-12-principles-of-animation-by-andreas-degaetano/
verification: 对照 AP-001 视觉标准核验 + 失败模式逻辑自检；未成片验证。
tech_version: "Blender 4.x / Three.js r160+ / Remotion 4.x / GSAP 3.x"
project_validated: true
related: [AP-001, QC-001]
severity: P1
---

# 全程线性插值导致运动僵硬

## 现象

- 可观察表现：物体从 A 到 B 匀速移动，起步与停止无减速；动作像 UI 进度条，缺乏重量与意图。
- 常见位置：角色肢体运动、镜头推拉、文字入场、程序化循环动画。
- 复现条件：所有关键帧插值设为 linear，或 Remotion `interpolate` 未指定 easing。

## 根因分析

1. 表象原因：中间帧位移恒定，Spacing 无变化。
2. 直接原因：实现时默认使用线性插值，未按有机运动要求设置缓动。
3. 根本原因：制作流程跳过了「beat 表 + 逐段帧数 + 缓动曲线设计」步骤（违反 AP-001 Agent 执行规范第 1、3 条）。
4. 放大因素：把所有动画对象用同一条缓动曲线，附属部分无错帧。

## 修正方法

1. 为每个动作段落写出 beat 表，指定起止帧（AP-001）。
2. 有机运动改用缓入缓出（如 `power2.inOut` / `Easing.bezier(0.42,0,0.58,1)`）。
3. 关键姿态首末各保留 2-3 帧缓动区；中间帧位移改为单调变化。
4. 加过冲 3%-8%，回弹 ≤ 主行动 25%。
5. 附属部分错帧 1-4 帧，避免整体同步。
6. 机械运动若确需 linear，须在方案中显式说明理由。

## 验证结果

| 指标 | 修正前 | 修正后 |
|------|--------|--------|
| 中间帧位移 | 恒定 | 由小→大→小，单调变化 |
| 起止缓动区 | 0 帧 | 首末各 2-3 帧 |
| 过冲 | 无 | 3%-8% |
| 附属错帧 | 无 | 1-4 帧 |
| 逐帧播放观感 | 机械、无重量 | 有加速/减速与重量感 |

## 防复发规则

1. 任何动画任务先输出 beat 表与逐段帧数，再写代码（AP-001）。
2. 禁止对有机运动使用 linear 插值；机械运动需用户明确要求。
3. 每个可动主体至少设置一组缓动 + 一组附属错帧。
4. 交付前必须逐帧播放并报告 spacing 检查方式（QC-001）。
5. 不得把"代码运行成功"等同于视觉质量合格。

## 关联条目

- 正确做法：AP-001（Timing 与 Spacing）
- 质量检查：QC-001（逐帧审片）
- 相关规范：TA-001（确定性时间基准）

## 参考来源

- 内部条目：AP-001 Timing 与 Spacing
- The 12 Principles of Animation — https://www.animationmentor.com/news/the-12-principles-of-animation-by-andreas-degaetano/ （访问 2026-12-12）

---

## 更新记录
- 2026-12-12：创建，状态 VERIFIED（对照 AP-001 核验，未成片验证）。
- 2026-12-12：TC-001 验证未复现本失败模式，升级 PRODUCTION（报告：`artifacts/TC-001/qc-report.md`）。
