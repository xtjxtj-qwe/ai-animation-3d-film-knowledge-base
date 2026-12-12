# 项目长期记忆 · AI 代码动画与 3D 影视制作知识库

- 工作区：`G:/mywork/AI/Project/AI代码动画与3D影视制作知识库`
- GitHub 仓库：`https://github.com/xtjxtj-qwe/ai-animation-3d-film-knowledge-base`（public，分支 `main`；`node_modules/` 已忽略，锁文件与成片证据已提交）
- 主规范：`AI 代码动画与 3D 影视制作知识库.md` V1.0（用户提供，不修改）
- 知识库入口：`00_Overview/INDEX.md`（任何动画任务先读此文件）
- 更新日志：`00_Overview/CHANGELOG.md`
- 缺口登记：`00_Overview/GAPS.md`
- 条目模板：`00_Overview/_TEMPLATE_知识条目.md`、`00_Overview/_TEMPLATE_失败案例.md`

## 强制工作流（所有动画制作任务）

1. 收到任务 → 先读 `00_Overview/INDEX.md` → 按任务类型进入对应领域目录读条目。
2. 将知识应用到制作方案；不得把"代码运行成功"等同于"视觉质量合格"。
3. 主动检查条目的「视觉效果标准」「质量检查标准」，逐条验证后交付。
4. 遇到知识缺口 → 登记到 `00_Overview/GAPS.md` → 研究 → 产出 VERIFIED 条目 → 关闭缺口。
5. 新知识必须带元数据（id/status/updated/source/verification/tech_version/project_validated/related）和 13 项标准格式。
6. 状态：DRAFT → VERIFIED（来源可追溯+示例可运行+视觉标准可检查）→ PRODUCTION（实际项目验证）；过时标 DEPRECATED 并注明替代 ID。
7. 命名：`{前缀}-{三位序号}_{英文短名}.md`。前缀见 INDEX 领域表。
8. 每轮任务结束：有值得保留的经验 → 追加当天日志；涉及规范变更 → 更新 CHANGELOG 与 INDEX。

## 当前基线

- 技术版本基线已锁定：`00_Overview/TECH_BASELINE.md`。范围 Blender 4.x / Three.js r160+ / Remotion 4.x / GSAP 3.x；验证锚点 Three.js 0.160.1、Node 22.23.4、ffmpeg 9.1、puppeteer-core 23.10.4、sharp 0.33.5、pngjs 7.0.0。跨锚点升级/核心 API 变更/渲染链升级/官方 breaking change/无法归因的视觉变化 → 必须重跑验证并回填基线。
- 已有 PRODUCTION 条目：11 条（AP-001/CINE-001/VD-001/LMR-001/DS-001/TA-001/MG-001/QC-001/QC-002/RC-001/FC-001）；10 条经 TC-001 成片验证，QC-002 经 18/18 自动阈值校验。GAP-001~005 全部 CLOSED。
- 量化验收：`00_Overview/QC_THRESHOLDS.json`（18 项阈值，唯一事实源）+ `artifacts/TC-001/src/validate_qc.mjs`；交付前必须跑通，且阈值不得为过检而放宽。
- 中文检索：`00_Overview/ALIASES.md` + `00_Overview/aliases.json`（11 条目 / 118 别名 / 9 歧义词）；收到口语化需求先查别名再读 INDEX。
- 首个验证项目：`artifacts/TC-001/`（Three.js r160.1 + Chrome headless + ffmpeg 9.1）；TC-001 PASSED，10/10 断言通过，确定性双渲染逐像素一致。
- 核心原则（用户制定）：技术服务于视觉，视觉服务于叙事，最终以成片质量作为评价标准。

## 用户偏好

- 中文回复，保留必要英文术语。
- 结论先行、步骤清晰、可直接使用；信息不足先提问，不硬猜。
