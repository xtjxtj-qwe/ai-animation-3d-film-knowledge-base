# FIX-01 修正报告（FIX01_REPORT）

- 修正任务：`TASK-STAGE36-LICENSE-DEPENDENCY-PLAN-FIX-01`
- 日期：2026-12-20（Asia/Shanghai）
- 修正基线：`audit/stage36-license-dependency-plan-01` @ `6a41e9903c98ceae470b11786220a32a77a28ca0`（远程实际 HEAD，确认基于 `6202bdde5fa4a4036501f319d770f21e861f931f`）
- 修正分支：`audit/stage36-license-dependency-fix-01`
- 性质：审计修正；**不是依赖安装任务**，不安装依赖、不启动 Stage36、不修改锁文件。

---

## 1. 基线确认

| 项 | 值 |
|---|---|
| 修正基线分支 | `audit/stage36-license-dependency-plan-01` |
| 修正基线 SHA（远程实际 HEAD） | `6a41e9903c98ceae470b11786220a32a77a28ca0` |
| 本地 HEAD | 与远程一致 |
| 是否基于 `6202bdd` | 是（`git merge-base --is-ancestor 6202bdd audit/stage36-license-dependency-plan-01` → YES） |
| 未预期变化 | 无；从精确 SHA 创建 worktree，未覆盖任何提交 |

---

## 2. WP-01：Remotion 4.0 / 5.0 许可适用性纠正

### 2.1 问题
上一轮把**当前 FAQ / 定价页（含 5.0 新规）**与 **4.0.550 原始 LICENSE.md 条款**写入同一张结论表，导致把 5.0 规则误读为 4.0.550 条款。

### 2.2 修正：三组独立证据

| 组 | 来源 | 版本范围 | 关键结论 |
|---|---|---|---|
| A | `raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/LICENSE.md` | **仅 4.0.550** | 个人 / ≤3 员工营利组织 / 非营利 / 评估可用 Free；允许商业制作视频、修改软件；禁止出售/出租/再许可衍生品；不符合资格需 Company License。原文仅 `up to 3 employees`，**无** contractor/founder 计入、usage reporting、Creators/Automators 定价等概念 |
| B | `remotion.dev/docs/license/5-0-changes`（Last updated Dec 19, 2026） | **仅 5.0+** | 5.0 License 仅升级后适用，可留 4.0；5.0 起明确 contractor/freelancer/founder 计入人数（4 人门槛）；Automators 须设 usage reporting；引入 automatic billing；Creators 起价降至 $25/月、静帧免费等。**不得套用 4.0.550** |
| C | FAQ（Last updated Dec 19, 2026）/ 定价页 / v4 条款页 | **当前滚动页** | 保留现行政策；与 4.0.550 原文不一致处（如 `up to 3 people`、`4-person threshold`、代理机构合并、Creators $25/席、Automators $0.01/render）标 `USER_CONFIRMATION_REQUIRED`，不作为 4.0 条款 |

### 2.3 版本适用关键纠正
- `4-person threshold`、contractor/freelancer/founder 计入 → **5.0 起明示**（B 组原文 `starting with Remotion 5.0`），4.0.550 原文无此定义。
- usage reporting / automatic billing → **5.0 起**规则，4.0.550 原文无。
- Creators $25/月/席、Automators $0.01/render、Enterprise $500/月起 → **当前定价产品**，非 4.0.550 原始许可证条款。
- 4.0.550 原文唯一提及 5.0 的句子是预告链接 `In Remotion 5.0, the license will slightly change.`，仅为提示，不是 4.0 条款内容。

### 2.4 落地文件
- `REMOTION_LICENSE_REVIEW.md`：新增 §0 修正要点、§1 按版本分组结论、§3 A 组、§4 B 组、§5 C 组、§8 待确认事项扩至 U-01～U-10。
- `OFFICIAL_SOURCE_REGISTER.md`：新增 S-03（5.0 变化页），来源加证据组 A/B/C 标注，新增 §3 B 组原文摘录，明确 C 组与 A 组冲突时以 A 组为准。

---

## 3. WP-02：自动化渲染许可分类

### 3.1 本项目使用方式（工程事实）
本地 Remotion CLI 渲染：是；程序化视频渲染：是；AI Agent 编写代码并触发渲染：是；成片由使用者自行发布：是；第三方工程上传 / 代渲染 / SaaS：**否**。

### 3.2 分类结论（不替用户认定）
- 当前 FAQ 将 `npx remotion render` / 代码调用 `renderMedia()` 列为 automation；本项目工作方式**字面上符合**当前 FAQ 的 automation 定义。
- 但 **4.0.550 原始 LICENSE.md 未定义 automation**，也未对自动化附加额外许可要求（§3.2 允许商业使用与修改）。
- 当前 FAQ 明确：符合 Free License 资格时可自动化任意数量渲染（本地或云端），无需额外购买许可。
- 是否构成官方定义的 automation、是否需额外许可、4.0.550 与当前许可产品的版本适用问题 → 记 `USER_CONFIRMATION_REQUIRED`（U-09 / U-10），Agent 不认定用户类别。

---

## 4. WP-03：Manifest 哈希口径统一

### 4.1 问题
上一轮 Manifest 声明 `hash_algorithm: SHA-256 over exact file bytes (LF-normalized)`，即先做 LF/CRLF 规范化再哈希，却声称"原始文件字节"，口径不一致。

### 4.2 修正
- 明确口径：**SHA-256 与字节数均针对磁盘原始文件字节**（`path.read_bytes()` 结果），**不做 LF/CRLF 规范化**，不做任何预处理。
- 字节数与哈希取自同一份原始字节，口径一致。
- 换行统一：本目录全部文件统一为 **LF 原始字节**（本机 `core.autocrlf=true`，工作树原为 CRLF、git blob 为 LF）。统一后磁盘原始字节与 git blob 字节逐字节一致，两种口径在此等价。
- `hash_algorithm` 字段改为 `SHA-256 over exact raw file bytes (no normalization)`，新增 `hash_scope` 说明口径与换行统一事实。
- 重新计算全部文件；验证文件数量、字节总数、路径唯一性；README 计算规则同步更新（§4）。
- 不伪造、不复用旧哈希。

### 4.3 复算结果（见下节验证）
- 入表文件数：8（Manifest 自身除外）；目录实际文件：9。
- 总字节数 / 分类统计：见 `EVIDENCE_MANIFEST.json` summary 与 §6 验证输出。

---

## 5. WP-04：交付材料同步

| 文件 | 变更 |
|---|---|
| `REMOTION_LICENSE_REVIEW.md` | 重写：A/B/C 三组证据、版本适用纠正、自动化分类、U-01～U-10 |
| `OFFICIAL_SOURCE_REGISTER.md` | 重写：新增 S-03、分组标注、B 组原文摘录 |
| `DEPENDENCY_LOCK_PLAN.md` | 许可证列标注 4.0.550 口径；新增 R-6 版本适用待确认 |
| `INSTALLATION_APPROVAL_CHECKLIST.md` | 许可口径标注；新增 P-7 automation 待确认；影响声明补版本适用 |
| `GO_NO_GO_REPORT.md` | 修正基线、版本适用纠正、WP 表更新、待确认事项加版本适用/自动化分类两行 |
| `README.md` | 任务信息、清单 9 项、版本适用要点、哈希口径（原始字节） |
| `FIX01_REPORT.md` | 新增本报告 |
| `EVIDENCE_MANIFEST.json` | 按原始字节口径重建 |

所有状态与修正后证据一致：Remotion 许可 `PARTIALLY_MET`、依赖方案 `MET`、环境 `PARTIALLY_MET`、安装授权 `USER_CONFIRMATION_REQUIRED`、Wave1 `NOT_AUTHORIZED`，总体 `NO-GO FOR FORMAL DEVELOPMENT`。

---

## 6. 验证命令与结果

### 6.1 本地原始字节复算（提交前）
命令：Python 打开磁盘文件 `read_bytes()`，对每文件复算字节数与 SHA-256；校验集合、总数、路径唯一性、分类统计、README 数量、口径声明。
结果（总字节数以最终 Manifest summary 为准，此处不内嵌易变值）：
```
LOCAL_VERIFY PASS; listed=8; dir=9; readme_rows=9; hash=SHA-256 over exact raw file bytes (no LF/CRLF normalization)
LOCAL_EXIT=0
```
- 入表 8 文件 = 目录 9 文件 − Manifest 自身；README 清单 9 项 = 目录 9 文件；路径无重复。
- 字节数与 SHA-256 同源（`read_bytes()`），无规范化；`hash_scope.byte_and_hash_same_source=true`。

### 6.2 git diff --check
```
DIFF_CHECK_EXIT=0
```

### 6.3 提交后验证（git blob 比对 + 保护检查）
提交后对每个入表文件取 `git show HEAD:<path>` 的 blob 字节，与 Manifest 复算值比对；核对保护引用、GAP blob、正式开发分支/目录、目录外变更。结果见最终交付结论（随本报告同批提交，提交后输出）。

### 6.4 说明
- 总字节数、分类统计的权威值以 `EVIDENCE_MANIFEST.json.summary` 为准；本报告不内嵌易变数字，避免自引用循环。
- Manifest 不含自身哈希；重建后 §6.1 命令重新执行仍应通过。

---

## 7. 边界与停止

- 未安装任何依赖；未执行 `npm install` / `npm ci` / `npm update` / `pip install`。
- 未修改 `package.json` / `package-lock.json`；未升级 Remotion。
- 未创建正式 Stage36 开发分支；未启动 Wave1；未制作模型/视频。
- 未修改 main、Stage24/25/35 归档、历史课程或 GAP。
- 未在 G 盘项目根外创建项目文件、缓存、Worktree、日志或临时目录。
- 完成后立即停止，等待 ChatGPT 独立审核。本任务不构成安装授权或 Stage36 正式启动授权。
