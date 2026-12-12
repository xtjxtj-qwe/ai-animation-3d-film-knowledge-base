# 项目长期记忆 · AI 代码动画与 3D 影视制作知识库（V1.1）

- 工作区：`G:/mywork/AI/Project/AI代码动画与3D影视制作知识库`
- GitHub 仓库：`https://github.com/xtjxtj-qwe/ai-animation-3d-film-knowledge-base`（public）
- 工作分支：`knowledge-base-v1.1`（V1.1 升级）；main 保持 V1.0 交付状态
- 主规范：`AI 代码动画与 3D 影视制作知识库.md`（V1.0 原文 + V1.1 附录）
- 知识库入口：`00_Overview/INDEX.md`；任何动画任务先读此文件，再读 `STATUS_SYSTEM.md` 与 `AGENT_USAGE.md`

## 强制工作流（V1.1）

1. 收任务 → 读 INDEX → 判断项目类型/风格 → 选 1-4 个领域 → 先查 `ALIASES`/`aliases.json`。
2. 优先使用 VERIFIED 及以上；LIMITED_PRODUCTION 必须检查 `verification_scope`，超范围降级为参考。
3. 规则分三类：HARD_CONSTRAINT 阻断；PROFESSIONAL_PRINCIPLE 可偏离但须写明理由；PROJECT_PARAMETER 按项目配置，禁止当行业定律。
4. 制作前输出「视觉方案 + 技术方案」；执行中分阶段调用对应条目，不是一次性读完。
5. 交付前跑 `metadata_validator.mjs`、`link_checker.mjs`、`artifacts/TC-001/src/validate_qc.mjs`，再做 QC-001 五遍审片与 LEVEL 4 艺术七问。
6. 状态：DRAFT → REVIEWED → VERIFIED → LIMITED_PRODUCTION → PRODUCTION；证据不足必须降级。元数据按 `METADATA_SCHEMA.md`，宁缺勿编。
7. 失败写 `10_Failure_Cases` 模板：现象→根因→修正→验证→防复发；重复两次且有效才可升 VERIFIED。
8. 每轮结束：追加当天日志；规范变更同步 INDEX / CHANGELOG / GAPS。

## 当前基线（V1.1 复核）

- 条目总数 30：9 `LIMITED_PRODUCTION/E3`、2 `VERIFIED/E2`、19 `REVIEWED/E1`。**当前无 PRODUCTION**。
- TC-001 PASSED 但仅验证单球 + 标题的 Web 最小用例；支撑 LIMITED_PRODUCTION，不证明完整 3D 影视能力。
- QC：`QC_THRESHOLDS.json` v1.1，21 项（7 硬性 / 6 原则 / 8 项目参数）；21/21 PASS，无 REVIEW。
- 自动校验：metadata 30 条 0 错；links 69 文件/36 链接 0 失效；别名 30 条目/218 别名/15 资源/12 歧义词。
- 新增领域：11 角色绑定、12 视觉特效、13 后期声音（各 3 条 REVIEWED/E1）；案例库 RC-002~011 共 10 个官方来源案例。
- 版本：`TECH_BASELINE.md` V1.1，检查日 2026-12-12；Blender 4.x 基线但官方文档已 5.3，Three.js 上游 0.187.0，均不得静默升级。
- 缺口：GAP-001~005 CLOSED；GAP-006~010 OPEN（角色/VFX/后期项目验证、LEVEL3/4、案例拉片）。
- 核心原则（用户制定）：技术服务于视觉，视觉服务于叙事，最终以成片质量作为评价标准。

## 用户偏好

- 中文回复，保留必要英文术语。
- 结论先行、步骤清晰、可直接使用；信息不足先提问，不硬猜。
