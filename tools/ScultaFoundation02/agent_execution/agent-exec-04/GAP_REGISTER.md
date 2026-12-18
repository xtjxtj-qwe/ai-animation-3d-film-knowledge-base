# GAP_REGISTER — 本次发现的问题（阶段C + FIX-01 同步）

沿用 SCULTA-GAP 编号，读取最新编号 `SCULTA-GAP-051`（本目录阶段C）后递增。历史 001–046 定义与状态不变；本次新增从 `SCULTA-GAP-052` 起。不关闭历史 GAP、不重编号、不合并、不把一次性验证结果夸大成通用能力证明。

## 本次新增（阶段C）

### SCULTA-GAP-047 — WorkBuddy 沙箱无法代跑 CodeBuddy headless 会话（延续 EXEC-03）
- 状态：OPEN
- 证据：EXEC-03 中 WorkBuddy 工具启动 CLI headless 触发全局凭据路径读取 + reg.exe/wmic.exe 程序黑名单拦截（用户拒绝 2 次），返回 Authentication required。
- 本次处置：采用任务书指定的两环节方案——用户在本机终端执行真实 Agent（环节B），WorkBuddy 只准备执行包。不重试被拒权限、不换 shell 绕过。

### SCULTA-GAP-048 — 真实会话/usage/几何/下游证据采集（阶段C 已更新）
- 状态：RESOLVED（session_id / 实际模型 / usage 已采集；几何与下游因无 GLB 仍 NOT_TESTED）
- 原始描述（环节A）为「全部待采集」，阶段C 已按真实会话 `01a286a2` 更新：session_id、实际模型 `hy4-flash`、A 类 usage 全部取得，详见 `TOKEN_USAGE.md`、`evidence/usage/`。GLB / 几何 / Blender / Three.js 因无 GLB 仍 NOT_TESTED（不是「未采集」，而是「无法产生」），其阻塞见 GAP-050。

### SCULTA-GAP-049 — PowerShell 5.1 无 BOM UTF-8 中文脚本导致启动脚本失效
- 状态：RESOLVED（本次任务内验证；不改动历史 GAP）
- 证据：`evidence/agent/attempt_01_failed/`（duration=1ms、exit=null）；修复后重跑 `run_meta.json`（duration=198583ms、exit=0、stdout/stderr 生成）。
- 根因：首版脚本含中文且无 BOM，PS5.1 按 ANSI 解析损坏字面量；隔离测试复现。处置：脚本改为纯 ASCII。重跑成功，根因确认。

### SCULTA-GAP-050 — CodeBuddy Agent 工具权限层拒绝 Sculta CLI 执行（建模未成功）
- 状态：OPEN
- 现象：真实 Agent（会话 `01a286a2`，hy4-flash）独立写出合法 `flange_model.sculta`（1037 字节），但 Sculta CLI 的所有执行尝试被工具权限层拒绝（non-interactive 模式无法批准），node 进程未启动；仅 `node --version` 被批准。未生成 GLB。
- 证据：`evidence/agent/permission_blocker.txt`（7 次被拒命令与原始拒绝文本；逐字复制自未跟踪原件 permission_blocker.log，见 FIX-01 脱敏审计）、`flange_model.sculta`、原始 JSONL 中工具调用轨迹。
- 影响：本次端到端**未取得 GLB**；几何/Blender/Three.js 全部 NOT_TESTED。Agent 建模能力本身（脚本正确性）未获几何实证。
- 待办：在允许 Agent 调用本地 node/Sculta 的工具策略下重跑环节B；或由用户本机终端按 Agent 生成的脚本单独执行 Sculta 后回传 GLB。不得用参考脚本或旧模型替代。
- 注意：不可把此一次性阻塞夸大为「CodeBuddy 无法建模」的通用能力结论。

### SCULTA-GAP-051 — stream-json stdout 为 UTF-16LE 且含 GBK 乱码（已缓解，平台侧仍在）
- 状态：RESOLVED（本次缓解）/ 平台侧残余风险 OPEN
- 现象：`stdout.txt` 为 UTF-16LE BOM，部分字符串值 GBK 乱码；168 行中 32 行 JSON.parse 失败，含权威 usage 的 result 行因此不可直接解析。
- 处置（已修复部分）：`scripts/extract_agent_evidence.mjs` 用 UTF-16LE 解码 + 锚定正则从 result 行提取数值字段，未估算；验证脚本对可解析行做 `message.model` 交叉核验，并明确标注交叉验证范围（136/168 行）。
- 残余风险（未修复）：32 行仍不可解析，工具调用统计只能是下限（≥25），无法确知是否有遗漏调用；平台侧输出编码问题不在本仓库能力范围。不得把下限当成精确值。

## FIX-01 新增

### SCULTA-GAP-052 — EVIDENCE_INDEX 曾引用未提交的本地原始文件（幽灵条目）
- 状态：RESOLVED
- 现象：`EVIDENCE_INDEX.md` 含 `evidence/agent/permission_blocker.log`，但该文件从未进入 Git 树；索引声称覆盖全部交付文件，独立审核发现该路径在远程不可获取。
- 根因：索引生成器遍历本地目录而非 Git 跟踪集合；未跟踪的本地原件被当作交付证据。
- 处置（FIX-01/02）：原件 permission_blocker.log 保留为本地未跟踪证据并加入 `.gitignore`；新增逐字复制 + 脱敏审计的可提交等价文件 `permission_blocker.txt` 并纳入索引；索引生成器改为以 `git ls-files` 为权威集合。
- 校验：验证脚本 item 13 对「本地/Git索引/HEAD/索引文件」四集合双向比对，幽灵/遗漏/重复一律 FAIL。

### SCULTA-GAP-053 — run_agent.ps1 提取输出重定向使用未定义变量，且退出码语义错标
- 状态：RESOLVED（仅修复脚本，未重跑 Agent）
- 现象：`run_agent.ps1` 以 `Join-Path $AGENT ...` 写 extract_stdout/stderr（`$AGENT` 未定义），重定向目标从未生成；并把提取脚本退出码记为 `usage_capture_exit_code`，暗示已执行 EXEC-02 `capture_usage.mjs`（实际 NOT_RUN）。
- 处置（FIX-04）：改用已定义的 `$EVIDENCE`，正确捕获 `extraction_exit_code`；`run_meta.json` 增补 `session_id`/`actual_model_id`/`extraction_script`/`usage_capture_status=NOT_RUN`；环节B 原始未记录的字段标 `UNAVAILABLE`，不补造。
- 注意：本次只修脚本与元数据口径，未重跑 CodeBuddy Agent、未重复消耗 Token。

## 保留规则

- 历史 GAP 001–046 定义与状态不变；本目录 047–053 中 047/050 仍 OPEN，048/049/051(本次缓解)/052/053 已 RESOLVED（051 平台侧残余风险另记）。
- 新增 GAP 读取最新编号后递增；未验证事项不得标记为已解决。
- 不得以一次性干跑结果推断通用能力。
