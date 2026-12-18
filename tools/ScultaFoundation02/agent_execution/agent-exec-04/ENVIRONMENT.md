# ENVIRONMENT — 本机环境核对（环节A，只读）

核对时间：2026-12-18（GMT+8）。由 WorkBuddy Agent 只读检查；**未执行 CodeBuddy CLI、未读取任何凭据内容**。机器可读版本：`evidence/environment/environment_snapshot.json`。

## 已确认可用

| 工具 | 版本 | 路径 / 说明 |
|---|---|---|
| CodeBuddy CLI | `@tencent-ai/codebuddy-code` 2.191.3 | `agent-exec-02/.local/runner/node_modules/@tencent-ai/codebuddy-code/bin/codebuddy`（相对仓库根）|
| 隔离 profile | 存在 | `agent-exec-02/.local/profile`，经 `CODEBUDDY_CONFIG_DIR` 指定；沿用 EXEC-02 已授权登录态 |
| Sculta | `sculta-3d` 0.4.7 | `tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta.mjs` |
| Blender | 4.5.10 LTS | `C:/Program Files/Blender Foundation/Blender 4.5/blender.exe`（`--version` 已确认）|
| Three.js | 0.160.0 | `tools/ScultaFoundation01/.sculta-env/node_modules/three` |
| Node | v22.23.4 | PATH |
| ffmpeg | 9.1-full_build | PATH |

## 排除项

- `G:/mywork/tools/blender-4.5.17-windows-x64/blender.exe` 为 4.5.17，**不使用**（固定版本 4.5.10）。
- `artifacts/TC-001/node_modules/three` 为 0.160.1，**不使用**（固定版本 0.160.0，取 SCULTA env）。
- 全局 `codebuddy` / `cbc` 不在 PATH；不使用、不查找、不读取全局凭据目录。

## 版本读取方式

CLI/Sculta 版本从各包 `package.json` 读取（不运行 CLI），避免触发沙箱对全局凭据路径的访问。Blender 版本由 `blender.exe --version` 只读获得。

## 参考文档（Agent 可只读查阅）

- Sculta Skill 语法：`tools/ScultaFoundation01/knowledge/SCULTA_AGENT_SKILL_DRAFT.md`
- 语法示例（非法兰）：`bearing_housing.sculta`、`gearshaft.sculta`
- **排除** `flange.sculta` 与任何已有法兰 GLB——不得作为本次建模结果。
- usage 采集：`agent-exec-02/scripts/capture_usage.mjs`（复用，不复制实现）

## 安全边界

1. 不读取/复制全局 CodeBuddy 凭据。
2. 不提交账号、密码、Cookie、Token、授权文件。
- 不申请系统权限、不绕过安全中心/程序黑名单/沙箱。
- 若本机隔离 profile 不可用 → 立即 BLOCKED，记录真实错误，不切换到全局凭据。
- 真实 Agent 会话由用户本人启动；WorkBuddy 沙箱不代替执行。
