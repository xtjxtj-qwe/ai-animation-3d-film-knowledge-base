# ENVIRONMENT — Sculta 本机环境只读检查（EXEC-04-LOCAL-EXEC-01）

## 操作系统

| 项 | 值 |
|---|---|
| OS | Microsoft Windows NT 10.0.19045.0（Windows 10 22H2 内核版本）|
| `$env:OS` | `Windows_NT` |
| 架构 | `AMD64` |

## Sculta CLI

| 项 | 值 |
|---|---|
| 是否在全局 PATH | **否**（`Get-Command sculta` 未找到）|
| 实际安装位置 | `tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/`（第一阶段隔离环境，只读复用）|
| 主入口 | `tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta.mjs` |
| CMD shim | `tools/ScultaFoundation01/.sculta-env/node_modules/.bin/sculta.cmd` |
| package.json | `name=sculta-3d`, `version=0.4.7`, `bin.sculta=bin/sculta.mjs` |
| 版本（实测 `--version`） | `sculta 0.4.7`（node 入口与 cmd shim 两条路径均实测通过，exit 0）|
| 目标版本 | 0.4.7 —— **匹配** |

## CLI 帮助检查（只读，未建模）

- `sculta --help`：确认 6 个子命令 `eval / lint / render / draw / spec / mcp`，退出码语义 0 成功 / 1 脚本或导出错 / 2 参数错 / 3 strict 流形检查失败。
- `sculta help eval`：确认 eval 完整参数。
- GLB 导出相关：`--out|-o FILE` 可重复；`--scene` 导出所有命名部件（否则仅最后修改部件）；`--unit|-u UNIT`（m|cm|mm|um|in|ft，默认 m）；`--strict`（默认，强制水密流形）；`--json`（机器可读 stdout）；`--critique`（确定性工艺检查）。
- 历史参考命令 `REF-SCULTA-FLANGE-01/meta.json` 中的已验收格式：`node <sculta.mjs> eval --strict --json --critique --scene --out <file.glb> <model.sculta>`，本次沿用同一格式。
- `sculta spec --topic scene`：确认 `--scene` 语义与下划线前缀 `_` 的临时件不导出行为——本脚本中 `_bore`/`_hole` 为临时刀具，`flange` 为唯一命名导出件。

## 输入脚本语法匹配检查（只读）

- 命令：`node <sculta.mjs> lint --unit mm --strict --json --critique input/flange_model.sculta`（**无 `--out`，未导出任何 GLB/STEP/STL**）。
- 结果：exit 0，`{"clean":true,"findings":[],"warnings":[],"boolean_approximate":false,"text":"OK lint: 0 findings"}`。
- 结论：脚本文法与 Sculta 0.4.7 匹配，`units("mm")` 与 CLI `--unit mm` 兼容；真实布尔 cut 未被判为近似。
- 检查后 `input/` 内仅有 `.sculta` 一个文件，无 GLB 生成。

## 已知限制

1. CLI 不在全局 PATH：必须用**绝对/相对路径**调用 `sculta.mjs`，或经 `.bin/sculta.cmd` shim。本次脚本采用相对本任务目录推导的路径，不改系统 PATH。
2. Git Bash 下直接调用 `sculta.cmd` 带引号路径失败（shell 路径转换问题）；**本机 PowerShell 下 shim 调用成功**（`sculta 0.4.7`，exit 0）。用户执行脚本应使用 PowerShell。
3. 本任务未安装任何软件、未修改全局 PATH、未读取 CodeBuddy 或其他工具凭据、未请求安全中心放行。
4. 阶段 D（几何/Blender/Three.js/WebGL 渲染）尚未开展；本检查只证明 CLI 可用与语法匹配，不代表建模成功。
