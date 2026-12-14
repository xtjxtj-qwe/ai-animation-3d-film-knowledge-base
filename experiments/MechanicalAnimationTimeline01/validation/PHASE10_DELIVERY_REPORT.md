# 第十阶段交付报告 · 机械动画确定性时间轴与 HyperFrames 学习验证

> 功能提交 SHA：`2943dd77dc682d32741e7463135fdd423761866b`
> 基础提交：`a98ee1ff218ab2184dd58279a28578c98e530aa6`
> 分支：`learning/mechanical-animation-timeline-hyperframes-01`

## 1. 交付清单

| # | 项目 | 位置 / 结果 |
|---|---|---|
| 1 | 分支与基础 commit | 见上；未修改 main、未合并任何阶段分支 |
| 2 | HyperFrames 六份研究 | `references/HyperFrames/`（PROJECT_ANALYSIS / AGENT_SKILLS_RESEARCH / SEEKABLE_ANIMATION_RESEARCH / COMPONENT_CATALOG_RESEARCH / VIDEO_QA_RESEARCH / ADOPTION_RECOMMENDATIONS） |
| 3 | 需求/帧接口知识 | `00_Overview/ANIMATION_TIMELINE_PRINCIPLES.md` |
| 4 | 统一帧计算接口 | `experiments/MechanicalAnimationTimeline01/reusable/frame_interface.py` |
| 5 | 帧状态 schema | `experiments/MechanicalAnimationTimeline01/schema/frame_schema.json` |
| 6 | 机构选择说明 | `experiments/MechanicalAnimationTimeline01/validation/MECHANISM_SELECTION.md` |
| 7 | 组件目录 | `experiments/MechanicalAnimationTimeline01/catalog/`（CATALOG.md + schema + 14 元数据 + 检索/组合工具） |
| 8 | 自动 QA | `experiments/MechanicalAnimationTimeline01/qa/run_qa.py` → `qa_report.json` + `QA_SUMMARY.md` |
| 9 | 自研 frame adapter | `experiments/HyperFramesSeekableAnimation01/src/{scene.html,adapter.js}` |
| 10 | 帧数据 | `experiments/HyperFramesSeekableAnimation01/validation/frames.json`（144 帧） |
| 11 | 样片 | `experiments/HyperFramesSeekableAnimation01/renders/seekable_geneva_6s.mp4` |
| 12 | 关键帧联系表 | `experiments/HyperFramesSeekableAnimation01/renders/contact_sheet.png` + `renders/keyframes/` 8 张 |
| 13 | 路线对比 | `experiments/MechanicalAnimationTimeline01/REMOTION_VS_HYPERFRAMES.md` |
| 14 | 索引/变更/GAP | `INDEX.md` §33；`CHANGELOG.md` 第十阶段条目；`GAPS.md` GAP-051~054 |

## 2. 测试结果

| 测试 | 总数 | PASS | FAIL | SKIPPED |
|---|---:|---:|---:|---:|
| 帧接口 `frame_interface_test_results.json` | 17 | 17 | 0 | 0 |
| 浏览器逐帧 `seekable_frame_tests.json` | 22 | 22 | 0 | 0 |
| 组件目录 `catalog_test_results.json` | 10 | 10 | 0 | 0 |
| 自动 QA `qa_report.json` | 59 | 57 | 0 | 2 |

SKIPPED 两项：官方 HyperFrames runtime（用户决定不安装）、人工观看（必须人工查看联系表）。

## 3. 144 帧确定性测试结果

- 顺序读取 144 帧：144 个唯一状态哈希，全部可求值。
- 随机读取 20 帧：与"随机后重复 seek"及"顺序基线"逐帧一致。
- 重复读取 10 帧 ×3（中间插入干扰帧）：全部一致。
- 独立 Chrome 进程重开 10 帧：与进程内结果哈希一致。
- 机械运动真实性：输入曲柄角跨度 > 1 rad、销平移跨度 > 0.1 m、输出槽轮跨度 > 1 rad；index/dwell 两阶段都存在；dwell 输出角速度严格为 0；静止件（机架、输入轴、输出轴）144 帧恒定；无跳变；方向符合外日内瓦定律。
- 摄像机独立性：5 帧对照中，改变摄像机数据只改变 camera transform，机械哈希与所有部件字段不变。

## 4. HyperFrames 样片

- 文件：`experiments/HyperFramesSeekableAnimation01/renders/seekable_geneva_6s.mp4`
- 规格：6 s / 1280×720 / 24 fps / 144 帧 / H.264 yuv420p
- 生成链路：Python 已验证运动学 → JSON → 本地 frame adapter → Chrome 逐帧截图 → FFmpeg
- **不是**官方 HyperFrames runtime 渲染（未安装）；见 GAP-051。

## 5. 对比结论

见 `REMOTION_VS_HYPERFRAMES.md`。摘要：
1. 继续保留 Remotion（已有参考案例与 skills，官方生态更成熟；本仓库无 Remotion 工程可对跑）。
2. HyperFrames 是值得观察的辅助工具候选，但本阶段不引入（未安装、无实测）。
3. 已建立统一机械动画时间轴接口，且与框架解耦。
4. 运动学、帧计算、组件、QA、规划/布局应独立于视频框架。
5. Agent 可自动调用顺序：帧求值 → schema 校验 → 乱序/重复测试 → 组件检索组合 → QA → 关键帧 → 渲染（须批准）。Skill 设计为提案，未安装。

## 6. 新增知识文档

- `references/HyperFrames/` 六份
- `00_Overview/ANIMATION_TIMELINE_PRINCIPLES.md`
- `experiments/MechanicalAnimationTimeline01/catalog/CATALOG.md`
- `experiments/MechanicalAnimationTimeline01/validation/MECHANISM_SELECTION.md`
- `experiments/MechanicalAnimationTimeline01/REMOTION_VS_HYPERFRAMES.md`
- 两个实验目录 README

## 7. 新增 GAP

| ID | 级别 | 内容 |
|---|---|---|
| GAP-051 | P1 | 官方 HyperFrames runtime 未安装、未验证 |
| GAP-052 | P2 | 验证片为 2.5D DOM 近似，非真实 3D/CAD 包络 |
| GAP-053 | P2 | 音频时间轴与人工成片观看未验证 |
| GAP-054 | P2 | Remotion 与 HyperFrames 未做同环境基准对比 |

## 8. 是否建议将 HyperFrames 纳入未来正式制作流程

**暂不建议。** 理由：用户明确拒绝安装第三方依赖；官方能力只经资料研究未经运行验证；自研兼容层只能证明本项目帧数据确定性；官方对比为单次运行。建议先在一个真实项目隔离试点，验证 lint/check/snapshot/render 与帧一致性后再评估。

## 9. 诚实边界

- 不把自研 adapter 写成 HyperFrames 官方验证。
- 不把 2.5D 近似写成 3D/CAD 包络。
- 不把自动 QA 写成人工成片验收。
- 不把无音频写成音画同步已验证。
- 不把 GSAP/摄像机运动写成机械运动。
- 证据不足的组件（audio.click_track）保持 UNVERIFIED。
