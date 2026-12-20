# Stage36 启动前置审计与资产来源锁定交付包

任务：`TASK-STAGE36-PREFLIGHT-AND-ASSET-LOCK-01`
仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
任务分支：`audit/stage36-preflight-asset-lock-01`（基线/起点 `ead265aae7d421bd09e68ffe1a27e14d0df9ce5d`）
交付目录：`experiments/Stage36Preflight/`

> 本任务是 Stage36 启动前审计，不是 Stage36 正式开发；未启动 Stage36，未创建 Stage36 开发分支或 `experiments/BridgeProduction01/`，未修改 `main`、Stage24/25/35 正式归档或历史 GAP。

## 快速结论

- **启动门槛**：G1、G2、G5、G6、G7 = **MET**；G3 资产来源、G4 技术环境 = **PARTIALLY_MET**。
- **是否具备启动条件**：**尚未达到全部核心门槛 MET；不建议当前直接启动 Stage36**，需先补齐 Remotion/React 许可与运行时验证、Node 版本锁定、音频策略、并重新提交独立审核。详见主报告 §8。
- **阶段状态**：Stage24（已审核并归档）、Stage25（两轮独立审核并归档）、Stage35（已归档）均已实时核验；Stage36 尚未启动；Stage37 及以后不得启动。
- **资产台账**：12 类、57 条 —— **VERIFIED 42 / PENDING 12 / REJECTED 3**；无来源不明的外部素材被标为 VERIFIED。
- **环境实测**：Blender 4.5.10 LTS（Eevee/Cycles CPU smoke、Stage25 `.blend` 只读打开）、Three.js r160 vendored + Chrome 159 headless WebGL2 SwiftShader、FFmpeg 9.1 编解码与 Stage35 成片完整解码均通过；**Remotion/React 当前运行时未安装，Remotion 输出 NOT_RUN**；Cycles GPU 设备检测到但本轮未渲染；全部 Stage36 正式测试 **NOT_RUN**。
- **GAP**：224 条（OPEN 217 / CLOSED 7）；Stage24/25/35 相关 GAP 全部保持 OPEN，未修改、未关闭、未合并、未重编号。
- **历史保护**：6 项远程基线与关键归档 SHA 匹配；`main`、Stage24/25/35 未修改；GAP 不变。

## 交付文件（按阅读顺序）

| 文件 | 内容 |
|---|---|
| `README.md` | 本交付包说明（本文件） |
| `STAGE36_PREFLIGHT_REPORT.md` | 总报告：WP-01～WP-08、阶段核验/冲突、课程范围与分类、门槛判定、遗留问题、执行记录 |
| `STAGE36_PREFLIGHT_REPORT.json` | 总报告机器可读版 |
| `ASSET_SOURCE_LEDGER.md` | 资产来源台账（12 类、57 条，完整字段与逐条判断依据） |
| `ASSET_SOURCE_LEDGER.json` | 资产来源台账机器可读版（含每条 SHA-256/字节/状态） |
| `VALIDATION_MATRIX.md` | 5 级真实性等级、13 个技术验证用例（输入/输出/判定/失败处理/当前 NOT_RUN 状态） |
| `TECHNICAL_ENVIRONMENT_AUDIT.md` | WP-04 软件/版本/实测命令与退出码、未执行项原因、两条跨软件交付链评估 |
| `DEPENDENCY_AND_GAP_AUDIT.md` | WP-06 GAP 总数/分类/Stage24/25/35 相关 GAP 与前置依赖分析 |
| `ARCHIVE_PROTECTION_REPORT.md` | 受保护远程引用、关键归档资产 SHA-256 重算、历史保护执行情况与口径说明 |
| `STORAGE_POLICY_COMPLIANCE.md` | WP-07 存储位置、外部残留扫描、根工作区保护与临时目录清理 |
| `EVIDENCE_MANIFEST.json` | 本目录除自身外的交付/证据文件清单（相对路径、字节数、SHA-256、角色） |
| `scripts/build_preflight_data.mjs` | 生成基线/归档保护/GAP/状态冲突证据的只读脚本 |
| `scripts/build_asset_ledger.mjs` | 生成资产台账 MD/JSON 的脚本 |
| `scripts/blender_smoke.py` | Blender Eevee/Cycles/3 帧序列 smoke 脚本 |
| `scripts/three_smoke.mjs` | Three.js r160 + Chrome headless CDP smoke 脚本 |
| `evidence/environment_checks.json` | 环境检查机器可读汇总（含工具状态、ENV-T01～T08 实际结果、NOT_RUN 项） |
| `evidence/git_baseline.json` | 远程基线 SHA、任务分支起点、worktree 列表 |
| `evidence/archive_protection.json` | 归档关键文件哈希重算结果与树统计 |
| `evidence/gap_audit.json` | GAPS.md 逐行解析结果（224 行、OPEN/CLOSED、相关 GAP 明细） |
| `evidence/status_conflicts.json` | 历史/全局文档过期状态扫描定位（只记录、不修改） |
| `evidence/logs/` | Blender/Three.js/Remotion 检查/FFmpeg 实际日志 |
| `evidence/blender_smoke/`、`evidence/threejs_smoke_result.json`、`evidence/*ffprobe.json` | smoke 实际输出与结果 |

## 复现/复核方式

在项目根（`G:`）只读复核关键证据（不创建新工作区；不下载依赖）：

```powershell
$root = 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库'
git -C $root ls-remote --heads origin
git -C "$root\.worktrees\stage36-preflight-asset-lock-01" log -1 --format='%H %s'
# 证据文件完整性（在 worktree 根目录执行）：
node -e "const fs=require('fs'),c=require('crypto'),m=JSON.parse(fs.readFileSync('experiments/Stage36Preflight/EVIDENCE_MANIFEST.json','utf8'));let bad=0;for(const f of m.files){const b=fs.readFileSync(f.path);const h=c.createHash('sha256').update(b).digest('hex');if(h!==f.sha256||b.length!==f.bytes){bad++;console.log('MISMATCH',f.path)}}console.log('checked',m.files.length,'bad',bad)"
```

重建审计数据脚本（均只读归档 ref；运行前需 `git fetch` 相关远端分支；不修改归档）：

```powershell
$root = 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库'
$wt = "$root\.worktrees\stage36-preflight-asset-lock-01"
$env:PREFLIGHT_PROJECT_ROOT = $root
$env:PREFLIGHT_WORKTREE = $wt
node "$wt\experiments\Stage36Preflight\scripts\build_preflight_data.mjs"
node "$wt\experiments\Stage36Preflight\scripts\build_asset_ledger.mjs"
```

## SHA 与自引用说明

- 任务分支起点（可在报告内直接引用）：`ead265aae7d421bd09e68ffe1a27e14d0df9ce5d`；内容冻结提交：`6d0c419ad547567c87c7339dc4fd581ae26cc459`。
- `evidence/logs/*.log` 被根 `.gitignore` 的 `*.log` 规则默认忽略；本任务仅对 `experiments/Stage36Preflight/evidence/logs/` 这一具体目录执行 `git add -f` 纳入证据，未修改 `.gitignore`。
- Git 提交不能包含自身 SHA：本报告不预写最终提交 SHA；推送后的最终远程 HEAD 以 `git ls-remote --heads origin audit/stage36-preflight-asset-lock-01` 返回为准。主报告 §10.3 已区分“基线 SHA / 内容冻结提交 SHA / 最终分支 HEAD”。
- 本任务到此停止，等待 ChatGPT 独立审核；不自行宣布 Stage36 启动或审核通过。