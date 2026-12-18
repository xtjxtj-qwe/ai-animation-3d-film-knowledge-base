# VALIDATION_REPORT — 阶段 A～C 只读验收（EXEC-04-LOCAL-EXEC-01）

## 验证口径

脚本：`scripts/validate_local_exec_01.mjs`（9 项，只读）。
状态：PASS / FAIL / NOT_TESTED；未执行的项目不标 PASS。
默认严格最终 HEAD 模式；提交前可用 `--pre-commit`（仅豁免未提交差异）。

## 提交前验证结果

| 项 | 值 |
|---|---|
| 分支 | `tools/sculta-foundation-02-agent-exec-04-local-exec-01` |
| 基线 | `7ec7d8ea211815fd19b89ff1a253f4b3978f95ee`（祖先校验通过）|
| 命令 | `node scripts/validate_local_exec_01.mjs --pre-commit` |
| 退出码 | 0 |
| PASS / FAIL | **9 / 0** |
| 索引 | 8 项（提交前集合），四集合 0 问题 |
| 保护目录 | 提交差异 + 工作区 + 暂存区 0 命中目录外 |

## 状态明细（9 项）

| ID | 检查项 | 状态 | 依据 |
|---|---|---|---|
| 1 | 基线与分支正确 | PASS | 分支为 local-exec-01，基线为 HEAD 祖先，非 main |
| 2 | 输入副本与源文件 SHA256 一致 | PASS | 两侧均 `f3264343…3b9dd31edd3` |
| 3 | Sculta CLI 0.4.7 存在且版本匹配 | PASS | `sculta.mjs` 存在，package.version=0.4.7 |
| 4 | 执行脚本安全可读 | PASS | 纯 ASCII；无安装/下载/凭据/其他引擎调用；含已核实命令 |
| 5 | 阶段 A～C 未生成 GLB | PASS | 目录内无 `.glb`；Agent 未执行建模 |
| 6 | 索引四集合双向完整 | PASS | 索引/本地/Git索引/HEAD 一致 |
| 7 | 保护目录无修改 | PASS | 变更全部位于本任务目录 |
| 8 | 无敏感凭据 | PASS | 已跟踪文件无凭据模式 |
| 9 | 阶段 D 未提前开展 | PASS | 无几何/Blender/Three.js/执行产物 |

## 重要说明

- 阶段 A～C 仅做基线与输入检查、Sculta 只读环境检查、执行包准备；**Agents 未执行 `sculta eval`、未重跑 Agent、未消耗 Token、未生成 GLB**。
- 静态分析/lint 只证明语法匹配，不替代任何实际建模或渲染结果。

---

## 阶段 D 追加验收（用户手动执行后）

用户在本机终端手动执行成功（exit 0，GLB `8b681a2d…49262837`，70520B）。阶段 D 三项独立验证：

| 验证 | 脚本 | 结果 |
|---|---|---|
| GLB 结构 + 几何 | `scripts/validate_glb_geometry.mjs` | PASS 13 / NOT_TESTED 1（WebGL）；`evidence/geometry/glb_validation.json` |
| Blender 4.5.10 导入 | `scripts/import_blender.py` | PASS，exit 0，1 mesh；`evidence/blender/import_result.json` |
| Three.js 0.160 解析 | `scripts/parse_threejs.mjs` | PASS，parse_success=true，0 warnings；`evidence/threejs/parse_result.json` |

- 三方一致：1 mesh / 2304 顶点 / 2328 三角面；bbox 100×100×12 mm；watertight、非流形 0、边界 0、退化 0、连通组件 1。
- **WebGL 渲染 NOT_TESTED**（未启动浏览器）。
- 汇总：`evidence/stage_d_summary.json`。
- 说明：阶段 D 验证脚本修复了 3 处自身 bug（stdout UTF-16LE 解码、glTF 米单位换算、Three.js 路径层级）与 run 脚本 `Out-File` 管道 bug；均为验证侧脚本，不改变用户生成的 GLB 或原始日志。
