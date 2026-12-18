# EXECUTION_COMMAND — 用户在本机 PowerShell 手动执行的命令

## 前置说明

Agent 已核实 Sculta CLI 0.4.7 与命令格式，但**未执行建模**。以下命令由**用户本人**在本机 PowerShell 中运行。若安全中心拦截，立即停止，不绕过。

推荐直接运行封装脚本 `run_sculta_local.ps1`（见下）；本文同时列出等价原生命令，便于审查。

## 一、推荐方式：运行封装脚本

```powershell
Set-Location 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\tools\ScultaFoundation02\agent_execution\agent-exec-04-local-exec-01'
powershell -ExecutionPolicy Bypass -File .\run_sculta_local.ps1
```

脚本会：校验 CLI/输入存在 → 用经核实的参数执行 `sculta eval` → 把 stdout / stderr / 退出码分别落盘到 `run/`。不调用 Agent、不读凭据、不改系统配置、不申请权限、不安装下载。

## 二、等价原生命令（审查用）

```powershell
$NODE = (Get-Command node).Source
$CLI  = 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\tools\ScultaFoundation01\.sculta-env\node_modules\sculta-3d\bin\sculta.mjs'
$IN   = 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\tools\ScultaFoundation02\agent_execution\agent-exec-04-local-exec-01\input\flange_model.sculta'
$GLB  = 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\tools\ScultaFoundation02\agent_execution\agent-exec-04-local-exec-01\output\flange_model.glb'
& $NODE $CLI eval --strict --json --critique --scene --out $GLB $IN
"EXIT=$LASTEXITCODE"
```

## 三、参数依据（逐项来自 CLI 帮助 / 已验收参考运行）

| 参数 | 值 | 依据 |
|---|---|---|
| 子命令 | `eval` | `--help`：eval 用于构建并导出网格 |
| `--strict` | 开 | 默认；强制水密流形几何，失败返回码 3 |
| `--json` | 开 | stdout 输出机器可读 JSON 观察结果 |
| `--critique` | 开 | 确定性工艺/接触检查，供阶段 D 核对 |
| `--scene` | 开 | 导出所有命名部件；本脚本命名件仅 `flange`，`_bore`/`_hole` 为临时刀具不下导出 |
| 单位 | 由脚本 `units("mm")` 决定 | **不加 `--unit`**：CLI 默认 m，但脚本内 `units("mm")` 已显式声明毫米；与已验收 `REF-SCULTA-FLANGE-01` 命令格式一致，避免双重单位换算 |
| `--out` | `output/flange_model.glb` | `--out FILE` 写网格；由扩展名决定 GLB |
| 输入 | `input/flange_model.sculta` | 位置参数 `[file]` |

参考已验收历史格式 `REF-SCULTA-FLANGE-01`：`node sculta.mjs eval --strict --json --critique --scene --out <file.glb> <model.sculta>`（本任务完全沿用该格式，未增删参数）。 lint 阶段曾用 `--unit mm` 做只读语法检查，但正式导出不加此参数。

## 四、路径定义

| 项 | 值 |
|---|---|
| 工作目录 | `<仓库>/tools/ScultaFoundation02/agent_execution/agent-exec-04-local-exec-01` |
| 输入文件 | `input/flange_model.sculta`（SHA256 `f3264343…3b9dd31edd3`）|
| 预期 GLB | `output/flange_model.glb` |
| stdout | `run/stdout.txt` |
| stderr | `run/stderr.txt` |
| 退出码 | `run/exit_code.txt` |

## 五、预期输出

- 退出码 `0`：成功；`output/flange_model.glb` 存在。
- stdout：JSON 观察结果（尺寸、体积、部件数等），供阶段 D 核对。
- 非零退出码：见 `ENVIRONMENT.md` 退出码语义（1 脚本/导出错；2 参数错；3 strict 流形失败）。

## 六、失败时如何保存错误信息

1. 不要删除任何输出；保留 `run/stdout.txt`、`run/stderr.txt`、`run/exit_code.txt`。
2. 若已生成部分 GLB，保留原样并记录字节数与 SHA256，不覆盖、不重命名。
3. 若 Windows 安全中心阻止：停止，不申请例外、不换其他引擎；把阻止提示原文记录后停止。
4. 将实际情况回传，由 WorkBuddy 进入阶段 D 验证；**不要**自行用 Blender/其他脚本重建法兰。
