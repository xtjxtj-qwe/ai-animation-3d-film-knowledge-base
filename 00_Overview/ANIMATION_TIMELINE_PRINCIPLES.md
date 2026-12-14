# 机械动画确定性时间轴原则（正式知识条目 · Stage 10）

> 版本：V1.0 / 2026-12-14。来源：`references/HyperFrames/` 研究 + `experiments/MechanicalAnimationTimeline01/`、`experiments/HyperFramesSeekableAnimation01/` 实测。
> 标记含义：`VERIFIED` 有本项目实测证据；`DERIVED` 由官方事实或已验证模块推导；`APPROXIMATION` 近似实现；`UNVERIFIED` 尚无证据。

## 1. 统一帧接口 `[DERIVED → VERIFIED（本项目实现层）]`

```
evaluate_frame(frame_index, fps, animation_config) → {
  time_s, mechanism{input_state, parts, motion_parameters, phase, evidence_level, state_hash},
  camera{...}, determinism{...}
}
```

- 时间只由 `frame_index / fps` 决定；整数帧、有限时长。
- 机械状态必须是帧号的纯函数：禁止上一帧状态、累计 delta、墙钟、随机数、播放速度依赖。
- 支持顺序、逆序、随机、重复访问；同帧同状态。
- 摄像机状态必须与机械状态分离；开关摄像机不得改变任何机械字段。
- 静止件显式声明，dwell 阶段输出件必须严格静止。

## 2. 复用边界 `[VERIFIED]`

- 机械运动学必须复用已验证模块（本阶段：外日内瓦槽轮，100 PASS / 0 FAIL）。
- 适配层只做 `frame → theta → sample(theta) → 部件 transform` 的映射，不复制公式。
- 呈现坐标与尺寸为 `APPROXIMATION`；运动学本体为 `VERIFIED`；动力学/工程可行性不在证据范围内。

## 3. 框架无关分层 `[DERIVED]`

1. 机械运动学与规划（第 1–9 阶段）
2. 确定性帧计算与 schema（本阶段）
3. 组件目录与组合规则（本阶段）
4. 自动 QA（本阶段）
5. 呈现层：HTML adapter / Remotion composition / Blender 场景（可替换）

任何视频框架都不得反向定义机械状态。

## 4. Agent 技能组织 `[DERIVED]`

- 入口 Skill 承载契约；references 分主题；scripts 固定调用；CLI/脚本输出 JSON。
- 三类设计示例：视频项目规划、机械动画制作、动画质量验收。
- 本阶段三个 Skill **未安装、未执行**：`UNVERIFIED`。

## 5. 自动 QA `[VERIFIED（自研层）]`

- 机械运动：真实运动对象、输入/输出关系、静止件静止、无跳变、方向正确、摄像机独立。
- 时间轴：总帧数、帧率、随机帧、重复帧、音画时长（未使用音频时记 SKIPPED）。
- 渲染：文件存在、可解码、分辨率/帧率、空白帧、关键帧。
- 输出 `qa_report.json` + `QA_SUMMARY.md` + 关键帧联系表。
- 自动 QA **不替代人工观看**；失败项保留，不得改成 PASS。

## 6. HyperFrames 采纳结论 `[DERIVED]`

- 官方具备：HTML-native 视频描述、seekable 逐帧渲染、frame adapter 契约、虚拟时钟、lint/check/snapshot、约 450 个 catalog blocks、10 个发布 skill。
- 本项目吸收：逐帧 seek 规范、禁止非确定性 API、组件先检索、关键帧复核、Skill 组织方式。
- 本项目不引入：HyperFrames CLI/runtime 与第三方依赖（用户决定）、用 GSAP 生成机械运动、框架绑定 `data-*` 作为长期标准。
- 官方 HyperFrames 实际渲染、lint、check、snapshot：**UNVERIFIED**（未安装）。

## 7. Remotion 并存 `[DERIVED]`

- 保留 Remotion 参考案例与 skills；本阶段未安装 Remotion 工程，未做对跑基准。
- 官方对比文档为单次运行，不构成统计结论；不因工具新就默认更优。
- 统一帧接口让同一份帧数据可喂给不同呈现层。

## 8. 证据与失败案例

- 帧接口：`experiments/MechanicalAnimationTimeline01/validation/frame_interface_test_results.json`（17/17 PASS）
- 浏览器逐帧：`experiments/HyperFramesSeekableAnimation01/validation/seekable_frame_tests.json`（22/22 PASS）
- 组件目录：`experiments/MechanicalAnimationTimeline01/validation/catalog_test_results.json`（10/10 PASS）
- 自动 QA：`experiments/MechanicalAnimationTimeline01/qa/qa_report.json`（59 项 / 57 PASS / 0 FAIL / 2 SKIPPED）
- 失败/缺口：官方 HyperFrames 未安装、动力学未验证、音频组件 UNVERIFIED、呈现层近似。

## 9. 来源

- `references/HyperFrames/PROJECT_ANALYSIS.md`
- `references/HyperFrames/SEEKABLE_ANIMATION_RESEARCH.md`
- `references/HyperFrames/AGENT_SKILLS_RESEARCH.md`
- `references/HyperFrames/COMPONENT_CATALOG_RESEARCH.md`
- `references/HyperFrames/VIDEO_QA_RESEARCH.md`
- `references/HyperFrames/ADOPTION_RECOMMENDATIONS.md`
- `experiments/MechanicalAnimationTimeline01/REMOTION_VS_HYPERFRAMES.md`
