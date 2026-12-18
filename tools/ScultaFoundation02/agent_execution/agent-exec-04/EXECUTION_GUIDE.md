# EXECUTION_GUIDE — 环节B 执行与证据回传

## 前置条件

- 用户已在本机 PowerShell 终端，且有已授权的隔离 profile：`agent-exec-02/.local/profile`。
- 若该 profile 不可用：**立即停止**，把真实错误记录到 `evidence/agent/blocked.json`，状态记 BLOCKED；不得切换到全局凭据。

## 重要：attempt_01 失败与修复（2026-12-18）

首次执行输出 `session_id=UNAVAILABLE`、`exit code` 为空、`duration=1ms`，未生成 stdout/stderr。原始证据已归档到 `evidence/agent/attempt_01_failed/`（run_meta.json、session_summary.json），不覆盖、不删除。

根因：`run_agent.ps1` 首版为无 BOM UTF-8 且含中文字符，PowerShell 5.1 按 ANSI 解析导致字符串字面量损坏，`node` 调用行失效（隔离测试复现：`Join-Path` 参数变空）。**与 CodeBuddy 授权、profile、CLI 无关。**

修复：脚本重写为**纯 ASCII**（`non_ascii=0`，PowerShell `ParseFile` 通过），提示词仍以 UTF8 从 `AGENT_TASK_PROMPT.md` 读取。请重新执行下方命令（会覆盖 `run_meta.json`/`session_summary.json`/stdout/stderr，首次失败证据已另存归档）。

## 步骤 1：在本机终端启动真实 Agent

```powershell
Set-Location 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\tools\ScultaFoundation02\agent_execution\agent-exec-04'
powershell -ExecutionPolicy Bypass -File .\scripts\run_agent.ps1
```

说明：
- 脚本从自身位置推导仓库根路径，不依赖硬编码个人路径。
- 只设置进程级 `CODEBUDDY_CONFIG_DIR` 指向隔离 profile，不读全局凭据。
- 请求模型 `hy4-flash`；**实际服务端模型**由会话 JSONL 提取到 `evidence/agent/session_summary.json`，不照抄请求参数。
- 若需调整最大轮次：`-MaxTurns 60`；默认 40。
- 若 Agent 因权限模式无法写文件，可显式加 `-PermissionMode bypassPermissions`（仅本机、仅限本隔离会话；不申请系统权限、不改生产 Agent 配置）。

## 步骤 2：脚本产生的原始证据

`evidence/agent/`
- `stdout.txt` / `session.jsonl` — stream-json 原始流（= 原始会话记录）
- `stderr.txt` — 原始 stderr
- `run_meta.json` — 退出码、起止时间、耗时、CLI 版本、权限模式、命令
- `session_summary.json` — 真实 `session_id`、`actual_model_id`
- `flange_model.sculta` / `flange_model.glb` — Agent 自写脚本与导出模型

`evidence/usage/`
- `raw_result.json` / `usage_record.json` / `capture_stdout.txt` / `capture_stderr.txt`

## 阶段B 判定

- 若真实会话成功：继续几何 / Blender / Three.js 验证（阶段C）。
- 若授权、模型、CLI 阻塞：保留真实错误（stdout/stderr/退出码），记录 BLOCKED，不伪造。

## 阶段B 成功后的下游验证命令（供阶段C 使用）

几何（GLB 结构与指标，需真实数值）：
```powershell
node tools/ScultaFoundation02/agent_execution/agent-exec-04/scripts/validate_agent_exec_04.mjs
```

Blender 4.5.10 导入检查（输出写 `evidence/blender/import_result.json`）：
```powershell
& 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe' -b --python-expr "<import GLB, print object count, bbox, topology>" 2>&1 | Tee-Object evidence/blender/import.log
```

Three.js 0.160.0 GLTFLoader 解析（输出 `evidence/threejs/parse_result.json`；仅解析，不宣称 WebGL 渲染）：
```powershell
node tools/ScultaFoundation01/.sculta-env/node_modules/three/examples/jsm/loaders/GLTFLoader.js   # 由阶段C 脚本以 ESM 方式解析 GLB
```

## 证据回传

阶段B 结束后，把 `evidence/agent/`、`evidence/usage/` 中的原始文件保留在任务目录即可；WorkBuddy 在阶段C 完成几何/Blender/Three.js 验证、重新生成 `EVIDENCE_INDEX.md`、运行验证脚本、提交推送。

## 禁止

不读取全局凭据、不重新登录、不把 READY 探针 Token 计入本次、不伪造 JSONL/usage/GLB、不把 GLTFLoader 解析说成 WebGL 渲染通过。
