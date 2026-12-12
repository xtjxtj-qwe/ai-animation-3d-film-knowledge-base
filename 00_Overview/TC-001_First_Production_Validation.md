---
id: TC-001
title: 首个成片验证用例 · Bounce & Title
type: production_test_case
status: PASSED           # READY | RUNNING | PASSED | FAILED
linked_gap: GAP-005
created: 2026-12-12
executed: 2026-12-12
result: "10/10 断言 PASS；无 P0/P1；逐像素确定性 PASS"
artifacts:
  - artifacts/TC-001/preview.mp4
  - artifacts/TC-001/frames/
  - artifacts/TC-001/motion-table.csv
  - artifacts/TC-001/shot-log.md
  - artifacts/TC-001/lighting-log.md
  - artifacts/TC-001/continuity-log.md
  - artifacts/TC-001/text-timing.md
  - artifacts/TC-001/reference-dissection.md
  - artifacts/TC-001/qc-report.md
  - artifacts/TC-001/determinism.json
---

# TC-001 · 首个成片验证用例

> 目的：用一个最小可交付成片，逐条验证知识库条目能否落地为合格画面；通过后把相关条目从 VERIFIED 升为 PRODUCTION，并关闭 GAP-005。

## 1. 用例规格

| 项 | 值 |
|----|----|
| 片名 | Bounce & Title |
| 时长 | 150 帧 @ 24fps = 6.25s |
| 分辨率 | 1280×720 |
| 技术栈 | Three.js r160+（3D 场景）+ HTML overlay（标题） |
| 渲染输出 | PNG 帧序列 + MP4 预览 |
| 核心原则 | 技术服务于视觉，视觉服务于叙事，以成片质量为评价标准 |

## 2. 场景脚本（分镜）

| 镜头 | 帧范围 | 景别 | 焦距 | 机位 | 内容 |
|------|--------|------|------|------|------|
| S01 | 0-47 | WS | 35mm | 固定正面 | 球体从上方落下、触地压缩、回弹一次 |
| S02 | 48-107 | WS→MS | 50mm（不变） | 距离 5m→2.6m 缓慢推近 | 球体继续轻弹，主体画幅占比增大 |
| S03 | 108-149 | CU | 85mm | 固定 | 标题「技术服务于视觉」入场、停留、退场 |

## 3. 覆盖条目与验证断言

| 条目 | 验证方法 | 通过标准 | 证据 |
|------|----------|----------|------|
| AP-001 Timing/Spacing | 导出 S01 下落段 0-24f 球体 y 位移表，计算逐帧位移差 | 位移差单调递增；有 2-3f 缓动区；过冲 3%-8%；附属压缩错帧 2f | `motion-table.csv` |
| CINE-001 景别与焦距 | 记录 S02 焦距与机位距离，测主体画幅占比 | 焦距恒 50mm；机位 5→2.6m；占比约 30%→60% ±5% | `shot-log.md` |
| VD-001 视觉层级 | 第 130 帧做灰度测试 + 缩略图测试（320px） | 标题为唯一主焦点；去色后层级保持；缩略图可读 | `frame-0130-gray.png` |
| LMR-001 三点布光 | 核对光强比例与暗部/亮部范围 | 主:补:轮廓 ≈ 2.5:0.9:1.8；暗部 ≥5%，亮部 ≤95%；补光不投影 | `lighting-log.md` |
| DS-001 空间连续性 | 标注 S01→S02 出/入画方向与视线 | 方向一致；无越轴；无方向反转 | `continuity-log.md` |
| TA-001 确定性 | 渲染第 60 帧两次，逐像素比对；检查随机源 | 两次结果完全一致；无 `Math.random()`；无 `Date.now()` 驱动动画 | `frame-0060-a.png` / `frame-0060-b.png` |
| MG-001 文字节奏 | 核对标题时序常量与静音阅读测试 | 入场 10f、停留 24f、退场 6f；暂停帧可读；位移 ≤ 字高 30% | `text-timing.md` |
| QC-001 逐帧审片 | 执行五遍检查并逐项勾选 | 无 P0；全部 P1 关闭；检查表全项通过 | `qc-report.md` |
| RC-001 参考拆解 | 拆解 1 个官方样例镜头并关联条目 ID | 五层拆解齐全；观察均关联条目 ID | `reference-dissection.md` |
| FC-001 防复发 | 检查代码是否存在线性插值/无错帧 | 有机运动无 linear；有错帧；无新增失败案例 | `qc-report.md` |

## 4. 执行步骤

1. 按 `02_Cinematography/CINE-001_Shot_Size_and_Focal_Length.md` 写分镜表（含焦距、机位、占比）。
2. 按 `04_Lighting_Materials_Rendering/LMR-001_Three_Point_Lighting.md` 布光，记录光强。
3. 按 `01_Animation_Principles/AP-001_Timing_and_Spacing.md` 写 beat 表与缓动曲线。
4. 按 `06_Technical_Art/TA-001_Procedural_Animation_Time_Base.md` 实现纯函数求值（帧号驱动）。
5. 按 `07_Motion_Graphics/MG-001_Text_Animation_Rhythm.md` 实现标题时序。
6. 渲染 PNG 序列 + MP4，按 `08_Quality_Control/QC-001_Frame_by_Frame_Review.md` 五遍审片。
7. 填写 `artifacts/TC-001/` 下全部证据文件，回填本用例 `executed` / `result` / `artifacts`。
8. 通过后：相关条目状态升 PRODUCTION；更新 `GAPS.md` 关闭 GAP-005；更新 `CHANGELOG.md`。

## 5. 通过 / 失败标准

- **PASSED**：上表 10 项断言全部通过 + QC-001 无 P0 + 证据齐全。
- **FAILED**：任一断言不通过 → 写明失败原因，新问题写入 `10_Failure_Cases/` 新条目，修复后重跑。
- 代码运行成功但任一视觉断言不通过 → 判定 FAILED，不得升 PRODUCTION。

## 6. 证据清单（执行后回填）

```
artifacts/TC-001/
  preview.mp4
  frames/frame-0060-a.png, frame-0060-b.png, frame-0130-gray.png
  motion-table.csv
  shot-log.md
  lighting-log.md
  continuity-log.md
  text-timing.md
  reference-dissection.md
  qc-report.md
```

## 7. 当前状态

- 用例状态：**PASSED**（2026-12-12 执行）
- GAP-005：CLOSED
- 10 条 VERIFIED 条目经本用例验证，全部升级为 PRODUCTION。
- 成片：`artifacts/TC-001/preview.mp4`；证据目录：`artifacts/TC-001/`
- 执行修正记录：CINE-001 断言中的机位距离 optical 修正为 5→2.6m（原 3.5m 无法在 50mm 下达 60% 占比）；修正后复检通过。
