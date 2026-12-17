# 12 次 Agent 初步试验结果（TASK-SCULTA-02-AGENT-EXEC-01）

- 生成日期：2026-12-18
- 基线分支/提交：`tools/sculta-foundation-02-agent-exec-01` / `11331f4fc3b4d24da90a79ec71294d97a04def6c`
- 试验计划文件：`evidence/pilot_runs_manifest.json`
- Token 分析输出：`evidence/pilot_token_analysis.json`（`INSUFFICIENT_DATA_ALL_UNAVAILABLE`）
- 环境审计：`ENVIRONMENT_AUDIT.md`

## 1. 执行结论

**环境调查未通过，12 次真实 Agent 试运行未执行。**

| 指标 | 数值 |
|---|---:|
| 计划试运行数 | 12 |
| 实际完成（COMPLETED） | 0 |
| 失败（FAILED） | 0 |
| 阻塞（BLOCKED） | 12 |
| 由 Agent 实际完成 | 0（无任何 Agent 会话启动） |
| 可用于正式 Token 分析的 A 类运行 | 0 |
| 产出模型文件 | 0 |

阻塞原因码：`ENV_AUDIT_NOT_PASSED_NO_AGENT_SESSION_OR_TOKEN_DATA`。阻断项：无独立可追溯 Agent 会话执行通道；当前平台不向 Agent 提供真实 Token usage；WorkBuddy 无头 CLI 需交互登录（见 `GAP.md` SCULTA-GAP-036/037/039）。

所有 12 条计划记录均写明 `agent_id/session_id/model/started_at/completed_at/input_tokens/output_tokens/total_tokens/tool_calls/retries/validation_result = "UNAVAILABLE"`，`completion_status="BLOCKED"`，未生成任何虚假会话、Token、执行时间或模型文件；`evidence/pilot_runs/` 仅含说明文件，未创建任何伪试点输出。

## 2. 计划矩阵与实际状态

| 引擎 | 模式 | 对象 | 计划 run_id | 实际状态 | Token |
|---|---|---|---|---|---|
| Sculta | Cold Start | 带孔法兰 | SCULTA-COLD-FLANGE-01 | BLOCKED | UNAVAILABLE |
| Sculta | Cold Start | 齿轮轴组件 | SCULTA-COLD-GEARSHAFT-01 | BLOCKED | UNAVAILABLE |
| Sculta | Cold Start | 轴承座 | SCULTA-COLD-HOUSING-01 | BLOCKED | UNAVAILABLE |
| Sculta | Skill Prepared | 带孔法兰 | SCULTA-SKILL-FLANGE-01 | BLOCKED | UNAVAILABLE |
| Sculta | Skill Prepared | 齿轮轴组件 | SCULTA-SKILL-GEARSHAFT-01 | BLOCKED | UNAVAILABLE |
| Sculta | Skill Prepared | 轴承座 | SCULTA-SKILL-HOUSING-01 | BLOCKED | UNAVAILABLE |
| Blender | Cold Start | 带孔法兰 | BLENDER-COLD-FLANGE-01 | BLOCKED | UNAVAILABLE |
| Blender | Cold Start | 齿轮轴组件 | BLENDER-COLD-GEARSHAFT-01 | BLOCKED | UNAVAILABLE |
| Blender | Cold Start | 轴承座 | BLENDER-COLD-HOUSING-01 | BLOCKED | UNAVAILABLE |
| Blender | Skill Prepared | 带孔法兰 | BLENDER-SKILL-FLANGE-01 | BLOCKED | UNAVAILABLE |
| Blender | Skill Prepared | 齿轮轴组件 | BLENDER-SKILL-GEARSHAFT-01 | BLOCKED | UNAVAILABLE |
| Blender | Skill Prepared | 轴承座 | BLENDER-SKILL-HOUSING-01 | BLOCKED | UNAVAILABLE |

## 3. 环境能力探针（不计入 12 次试运行）

为区分“引擎不可用”与“Agent 实验计量不可用”，做了独立环境能力探针（原始证据在 `evidence/environment_probe/`，命令/时间/退出码/输出哈希见 `logs/environment_probe.log`）：

- Sculta CLI 0.4.7：版本/帮助/eval 探测退出码 0；20×20×5 mm 带孔小板导出 `probe_model.glb`（5580 B），JSON 观测水密、0 非流形/0 边界/0 退化。
- Blender 4.5.10 LTS：版本与 Python 脚本探测退出码 0；导出 `probe_cube.glb`（1744 B），stdout/stderr/退出码可捕获。
- Sculta MCP 服务端 raw stdio：initialize/tools list/eval/inspect 成功（工具 `eval/inspect/tx/export`），但当前 Agent 工具注册表未暴露 Sculta MCP。
- WorkBuddy CLI 2.185.0：帮助可用；无头 `-p` 探测 stderr 返回 `Authentication required`，未产生会话与 usage。

上述均为能力探针，不是建模试运行成果，**不进入** 12 次矩阵统计，不用于任何 Token 比较。

## 4. 模型质量与下游验证

因 0 次试运行输出，**无模型可供质量验证**；以下项目全部为 `UNAVAILABLE`（不填充通过/失败）：

- 外形尺寸、孔径/孔位/孔距、齿轮真实齿形/齿数、轴与挡圈结构、轴承座安装孔与加强筋、倒角、部件数量
- 边界边、非流形边、退化面、自相交、体积、水密性
- Blender 导入验证、Three.js GLTFLoader 解析、WebGL 渲染测试（未测试）

未来试运行输出将复用 `scripts/geometry_validation/validate_geometry.py` 与 `scripts/downstream_validation/` 既有验证流程，Agent 输出与参考模型分开存储。

## 5. 验收状态逐项回答

| 项 | 结果 |
|---|---|
| A1 Sculta 执行通道真实可用 | 是（CLI 实测通过；MCP 仅服务端 raw stdio 可用，平台发现/调用否） |
| A2 Blender 执行通道真实可用 | 是（版本/脚本/导出实测通过） |
| A3 Agent 会话可追溯 | 否（无隔离会话 API；当前单 MainAgent；WorkBuddy 无头未认证） |
| A4 Token 数据真实可取得 | 否（A 类平台 usage 不可得，全部 D/UNAVAILABLE） |
| B1 12 次试验计划完整 | 是（`evidence/pilot_runs_manifest.json` 12 条唯一组合） |
| B2 实际完成次数 | 0 |
| B3 阻塞次数 | 12 |
| B4 失败次数 | 0 |
| B5 是否确实由 Agent 完成 | 无完成项，未启动任何试验 Agent 会话 |
| C1 Token 来源可靠 | 否，无 A 类数据；未用 B/C 估算替代 |
| C2 原始会话记录存在 | 否，无试运行会话记录；仅环境探针命令日志 |
| C3 实验结果可复核 | 无试运行结果可复核；计划与阻塞记录可复核 |
| C4 模型通过独立几何验证 | 不适用（0 输出） |
| D1 具备初步比较条件 | 否 |
| D2 是否发现 Skill 对 Token 消耗影响 | 否，无可比数据，不作结论 |
| D3 是否可以继续完整 36 次实验 | 否，须先解决 SCULTA-GAP-036/037/039 |
| E 仓库保护 | 仅新增 `agent_execution/`；分支基于 `11331f4`；`main`、第一阶段、Stage26～32、原始参考数据未改（由 `scripts/validate_agent_execution.mjs` 校验） |

## 6. 下一步

1. 先解决平台真实 usage/会话可追溯（SCULTA-GAP-036）与授权无头 Agent 执行器（SCULTA-GAP-037/039）；建议先做 1 次端到端干跑验证 JSON 真实 usage 字段后再执行 12 次。
2. 在具备条件前，不启动完整 36 次实验，不产出任何 Token 节省率结论。
3. 具体条件与建议见 `GAP.md` 与 `ENVIRONMENT_AUDIT.md` 第 8 节。