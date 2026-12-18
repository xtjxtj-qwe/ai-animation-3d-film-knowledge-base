# AGENT_EXECUTION — Agent 会话与执行过程

## 状态：BLOCKED（本次无真实 Agent 会话）

- 完整 Agent 会话次数：**0**
- session_id：`UNAVAILABLE`
- 本次实际模型：`UNAVAILABLE`（无会话）
- Agent 工具调用轨迹：无
- Agent 生成脚本：无
- Agent 生成 GLB：无

## 已发生的调用（仅为环境探测，非建模会话）

### 调用 #1 — CLI 版本/能力探测

```
node <EXEC02>/.local/runner/node_modules/@tencent-ai/codebuddy-code/bin/codebuddy --version
```
- 结果：`2.191.3`
- 沙箱：读取全局凭据路径被拦截（用户拒绝 #1）

### 调用 #2 — headless 会话尝试

```
cd tools/ScultaFoundation02/agent_execution/agent-exec-03
export CODEBUDDY_CONFIG_DIR=<EXEC02>/.local/profile
node <EXEC02>/.local/runner/node_modules/@tencent-ai/codebuddy-code/bin/codebuddy \
  -p "只输出 READY，不要调用任何工具。" \
  --output-format json --max-turns 1 --permission-mode acceptEdits
```
- 进程退出码：`0`
- stdout：`evidence/session/isolation_probe.stdout.json`（0 B，无 JSON）
- stderr：`evidence/session/isolation_probe.stderr.txt`
  - `Authentication required. Please use /login command to sign in to your account`
- session_id / usage / model：`UNAVAILABLE`
- 沙箱拦截（用户拒绝 #2）：
  - 凭据路径 `C:/Users/<REDACTED>/AppData/Local/CodeBuddyExtension/Data/Public/auth/Tencent-Cloud.coding-copilot.info`
  - 程序黑名单 `reg.exe`、`wmic.exe`

原始记录：`evidence/environment/headless_probe.json`。

## 为何交互 READY 探针成功而 headless 失败

08:08 的 READY 探针（session `01a2867a-1221-7bd4-8891-baefee473aca`，`hy4-flash`，26281/21/26302）在交互 TUI 中完成，不经 WorkBuddy 工具沙箱，能读取已授权 profile。经 WorkBuddy 工具启动的 headless 进程走了不同的认证路径，读取全局凭据文件并调用黑名单程序，被拦截后返回认证要求，无法建立会话。**该探针数据属历史证据，不计入本次实验 usage。**

## 供用户在本地隔离终端复现的建模命令（未执行，需用户自行运行）

> 仅在用户选择"手动跑真实会话"时使用。命令不含任何凭据；使用已授权 profile，不重新登录。

```bash
cd tools/ScultaFoundation02/agent_execution/agent-exec-03 2>/dev/null || \
  cd tools/ScultaFoundation02/agent_execution/agent-exec-03
export CODEBUDDY_CONFIG_DIR="../agent-exec-02/.local/profile"
# 提示词见 evidence/agent/flange_agent_prompt.txt
node ../agent-exec-02/.local/runner/node_modules/@tencent-ai/codebuddy-code/bin/codebuddy \
  -p "$(cat evidence/agent/flange_agent_prompt.txt)" \
  --output-format stream-json --model hy4-flash --max-turns 40 \
  --permission-mode acceptEdits \
  > evidence/agent/agent_run.stdout.jsonl 2> evidence/agent/agent_run.stderr.log
echo "exit=$?"
```

## Agent 提示词（供手动会话使用，未在本任务中执行）

见 `evidence/agent/flange_agent_prompt.txt`。要求 Agent 自行查 Sculta Skill、自写建模脚本、实际调用 Sculta CLI、检查几何、导出 GLB、如实记录工具调用，不得用参考脚本冒充。
