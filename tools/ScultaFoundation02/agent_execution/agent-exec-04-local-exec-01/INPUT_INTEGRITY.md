# INPUT_INTEGRITY — 输入文件一致性（EXEC-04-LOCAL-EXEC-01）

## 源文件

| 项 | 值 |
|---|---|
| 相对路径 | `tools/ScultaFoundation02/agent_execution/agent-exec-04/evidence/agent/flange_model.sculta` |
| 字节数 | 1037 |
| SHA256 | `f32643432943da2d29066cab8c6ec68774e34c29c7e2bf5e8ea0d3b9dd31edd3` |
| 编码 | UTF-8，无 BOM（首字节 `23 20 54 41` = `# TA`）|
| 换行 | LF × 30，无 CRLF，无 NUL 字节 |
| 内容格式 | Sculta-Pipe 文本脚本：注释头 + `units("mm")` + 参数常量 + `def ring(...)` 推导式 + `cyl/cut/bevel/mat` 管道建模 + `section()` 截面校验 |

## 副本

| 项 | 值 |
|---|---|
| 相对路径 | `tools/ScultaFoundation02/agent_execution/agent-exec-04-local-exec-01/input/flange_model.sculta` |
| 字节数 | 1037 |
| SHA256 | `f32643432943da2d29066cab8c6ec68774e34c29c7e2bf5e8ea0d3b9dd31edd3` |

## 一致性结果

| 检查 | 结果 |
|---|---|
| 字节数一致（1037 == 1037） | PASS |
| SHA256 一致 | PASS |
| `cmp` 逐字节比对 | PASS（BYTE_IDENTICAL）|
| 复制过程未改写/格式化 | PASS（仅 `cp`，无编辑）|
| 源文件未被修改 | PASS（源文件仍提交于 EXEC-04，本任务未触碰）|

**结论**：副本与源文件逐字节一致，SHA256 相同。禁止对本副本做任何格式 normalization 或重写；用户执行时应直接使用 `input/flange_model.sculta`。
