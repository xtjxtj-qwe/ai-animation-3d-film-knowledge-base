# FIX-04 修正报告（FIX04_REPORT）

- 任务：`TASK-STAGE36-CURRICULUM-DESIGN-FIX-04`（启动申请文件数量最终一致性修正）
- 日期：2026-12-20（Asia/Shanghai）
- 精确基线：`audit/stage36-curriculum-design-fix-03` @ `82a999df8ba3e92dbd67fabb9114770a2eb927a4`
- 新分支：`audit/stage36-curriculum-design-fix-04`
- 性质：**最后一轮文档数量口径修正**。不重新设计课程、不重新执行工具链验证、不启动 Stage36 正式开发。
- 主体修正提交：以分支 HEAD 为准（本文件不内嵌提交 SHA，避免 Manifest 自引用迭代）。

---

## 1. F-07 修正前后对照

| 项 | 修正前 | 修正后 |
|---|---|---|
| **启动申请 §2 第 10 项** | `本交付目录 11 份文档 + Manifest` | 明确数量构成：核心课程设计文档 **11 份**（含 `README.md`）；修正与审核报告 **5 份**（`FIX01_REPORT.md`、`FIX01_CONSISTENCY_SCAN.md`、`FIX02_REPORT.md`、`FIX03_REPORT.md`、`FIX04_REPORT.md`）；`EVIDENCE_MANIFEST.json` **1 份**；目录实际文件总数 **17 个**；Manifest 入表 **16 个文件 + 自身 1 个** |
| **README 文件清单** | 16 项 | 17 项（补入 `FIX04_REPORT.md`）；数量口径同步为 17 = 17 = 16 + 1；阅读顺序扩为 11 步；分支/本轮基线、保护确认中的任务分支与文件范围同步 |
| **启动申请 §9** | FIX-03 阶段历史 | **保持不变**：主体设计完成 → FIX-01（F-01/F-02/F-03）→ FIX-02（F-04）→ FIX-03（F-05/F-06）收尾与独立审核；CONDITIONAL GO 非用户授权；正式开发未启动 |

### 1.1 数量冲突处理（已获用户选择）

任务书原始检查值写「目录 16 个 / Manifest 15+自身 / 报告 4 份」，但同一任务要求新增 `FIX04_REPORT.md`，新增后实际为 **17 个 / 16+自身 / 报告 5 份**。已向用户报告冲突，用户选择 **按 17 项修正**：保留新增报告，并把 README、Manifest、启动申请 §2 全部对齐到真实数量。原始 16 的固定检查值不再作为通过标准；其余课程设计内容、启动条件与 CONDITIONAL GO 结论不变。

---

## 2. 修改文件清单

| 文件 | 修改内容 |
|---|---|
| `STAGE36_LAUNCH_APPLICATION.md` | §2 第 10 项证据栏替换为 11 + 5 + 1 = 17 的数量口径；§9 未改 |
| `README.md` | 分支/本轮基线更新为 fix-04；清单 16→17 项；新增数量口径与启动时点构成；阅读顺序 10→11 步；保护确认中任务分支与文件范围更新；修正记录标题覆盖 FIX-04 并补条目 |
| `FIX04_REPORT.md` | 本报告（新增） |
| `EVIDENCE_MANIFEST.json` | 全目录实际扫描后重建，入表 16 个文件（不含 Manifest 自身） |

未修改其余 13 个文件（11 份原文档中的其他文件 + FIX01_REPORT + FIX01_CONSISTENCY_SCAN + FIX02_REPORT + FIX03_REPORT 内容不变）。

---

## 3. 全目录一致性复核（14 项）

| # | 检查项 | 结果 |
|---|---|---|
| 1 | README 清单 17 项，实际目录 17 个，Manifest 16+自身，三者一致 | PASS |
| 2 | 启动申请 §2 第 10 项：11 核心 + 5 报告 + 1 Manifest = 17 | PASS |
| 3 | 启动申请 §9 FIX-03 阶段历史保持原文，未改 | PASS |
| 4 | 课程 10 课、6 模块、教师指导 28.0 学时（M5 不单列） | PASS |
| 5 | 学习者总投入 36–48 小时 | PASS |
| 6 | 45–60 s / 1920×1080 / 30 fps / 6 章节 / ≥18 镜 / ≥120 在镜构件 | PASS |
| 7 | TV-01～TV-13 全部 NOT_RUN（13/13） | PASS |
| 8 | 真实性等级边界不变，无 `PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED` 正向声称 | PASS |
| 9 | 资产台账 57 条 = 45 VERIFIED / 9 PENDING / 3 REJECTED + 5 条验证专用资产独立统计 | PASS |
| 10 | Remotion 核心三包许可与 `@remotion/three` MIT 区分不变 | PASS |
| 11 | 峰值预警 3.2 GB、峰值硬上限 3.5 GB、长期保留 0.3–1.0 GB（硬上限 1.2 GB）、G 盘可用 ≥10 GB | PASS |
| 12 | 每波次入库四级分级（≤0.4 目标 / >0.4 预警审核 / 0.6 硬上限 / >0.6 暂停申请） | PASS |
| 13 | 启动申请结论仍为 CONDITIONAL GO，且明确非用户授权 | PASS |
| 14 | 未创建正式开发分支/目录，未制作模型或视频 | PASS |

### 3.1 一致性复核命令与结果

```bash
python - <<'PY'
import json, pathlib, re, subprocess
root = pathlib.Path('experiments/Stage36CurriculumDesign')
readme = (root/'README.md').read_text(encoding='utf-8')
launch = (root/'STAGE36_LAUNCH_APPLICATION.md').read_text(encoding='utf-8')
m = json.loads((root/'EVIDENCE_MANIFEST.json').read_text(encoding='utf-8'))
actual = [p.name for p in root.iterdir() if p.is_file()]
rows = re.findall(r'^\| \d+ \| `([^`]+)` \|', readme, re.M)
assert len(rows) == 17 == len(set(rows))
assert len(actual) == 17 == len(m['files']) + 1
assert '本交付目录 11 份文档 + Manifest' not in launch
for token in ['11 份','5 份','1 份','17 个文件','16 个文件 + 自身 1 个']:
    assert token in launch, token
base = subprocess.run(['git','show','82a999df8ba3e92dbd67fabb9114770a2eb927a4:experiments/Stage36CurriculumDesign/STAGE36_LAUNCH_APPLICATION.md'],capture_output=True,text=True).stdout
def sec9(s):
    i=s.find('## 9. 声明'); return s[i:].replace('\r\n','\n')
assert sec9(base) == sec9(launch), 'section 9 changed'
active = [p for p in root.iterdir() if p.is_file() and p.suffix=='.md' and not p.name.startswith('FIX')]
whole = '\n'.join(p.read_text(encoding='utf-8',errors='ignore') for p in active)
for token in ['28.0 学时','36–48 小时','45–60 s','13/13 NOT_RUN','45 VERIFIED / 9 PENDING / 3 REJECTED','3.2 GB','3.5 GB','1.2 GB','CONDITIONAL GO','≤ 0.4 GB','0.6 GB']:
    assert token in whole, token
assert '28.5 学时' not in whole
print('CONSISTENCY PASS; README=17; dir=17; manifest=16; sec9=unchanged')
PY
```

- 退出码：**0**
- 结果：**CONSISTENCY PASS; README=17; dir=17; manifest=16; sec9=unchanged**

关键词实测：`28.5` 在生效文档 0 处（仅 FIX-01 报告/扫描报告历史引用）；`PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED` 的所有命中均在「不宣称 / 不可达 / 验收 FAIL / ≠」等禁止或定义语境，0 处正向声称；`本交付目录 11 份文档 + Manifest` 旧表述 0 命中。

**记录但不扩大修订范围**：`FINAL_PROJECT_SPEC.md` 与 `VALIDATION_AND_ACCEPTANCE_MATRIX.md` 中的等级词仍属定义/禁止语境，非正向声称，不修改。

---

## 4. 数量口径（实测目录扫描）

- 实际文件总数：**17**（含 `EVIDENCE_MANIFEST.json`）
- README 清单条目数：**17**
- Manifest 入表文件数：**16**（不含 Manifest 自身）
- 构成：核心课程设计文档 11 份（含 README）+ 修正与审核报告 5 份（`FIX01_REPORT.md`、`FIX01_CONSISTENCY_SCAN.md`、`FIX02_REPORT.md`、`FIX03_REPORT.md`、`FIX04_REPORT.md`）+ Manifest 1 份 = 17

---

## 5. Manifest 重建与独立验证

### 5.1 重建

- 命令：`python inline manifest builder (sha256 over exact LF-normalized file bytes)`
- 方式：对 `experiments/Stage36CurriculumDesign/` 实际扫描；排除 `EVIDENCE_MANIFEST.json` 自身；逐文件记录相对路径、精确字节数、SHA-256 与分类；汇总 `total_files` / `total_bytes` / `by_category`。
- 结果：入表 **16** 个文件；目录实际 **17** 个文件；文件集合无遗漏、无多余。

### 5.2 独立验证（非仅解析 JSON）

独立验证脚本（重新打开磁盘文件并复算）：

```bash
python - <<'PY'
import hashlib, json, pathlib
root = pathlib.Path('experiments/Stage36CurriculumDesign')
m = json.loads((root/'EVIDENCE_MANIFEST.json').read_text(encoding='utf-8'))
actual = sorted(p.name for p in root.iterdir() if p.is_file())
listed = sorted(f['path'] for f in m['files'])
assert actual == sorted(listed + ['EVIDENCE_MANIFEST.json']), (actual, listed)
for f in m['files']:
    b = (root/f['path']).read_bytes().replace(b'\r\n', b'\n')
    assert len(b) == f['bytes'], f['path']
    assert hashlib.sha256(b).hexdigest() == f['sha256'], f['path']
assert m['summary']['total_files'] == len(listed)
assert m['summary']['total_bytes'] == sum(f['bytes'] for f in m['files'])
by = {}
for f in m['files']:
    c = by.setdefault(f['category'], {'files':0,'bytes':0})
    c['files'] += 1; c['bytes'] += f['bytes']
assert m['summary']['by_category'] == by
print('VERIFY PASS; files=%d; dir_total=%d' % (len(listed), len(actual)))
PY
```

- 退出码：**0**
- 结果：**VERIFY PASS; files=16; dir_total=17**

Git blob 一致性验证（提交后独立执行）：

```bash
python - <<'PY'
import hashlib, json, pathlib, subprocess
root = pathlib.Path('experiments/Stage36CurriculumDesign')
m = json.loads((root/'EVIDENCE_MANIFEST.json').read_text(encoding='utf-8'))
for f in m['files']:
    git_path = (root/f['path']).as_posix()
    blob = subprocess.run(['git','show','HEAD:'+git_path], capture_output=True).stdout
    assert hashlib.sha256(blob).hexdigest() == f['sha256'], f['path']
print('blob-vs-manifest: PASS; files=%d' % len(m['files']))
PY
```

- 退出码：**0**
- 结果：**blob-vs-manifest: PASS; files=16**

`git diff --check`：退出码 **0**，无空白错误。

---

## 6. Git 保护检查

| 保护对象 | 期望 SHA | 结果 |
|---|---|---|
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 未修改 |
| Stage24 归档 | `7d619ea0531f01777b3410d651f2c0c25429edde` | 未修改 |
| Stage25 归档 | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 未修改 |
| Stage35 归档 | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 未修改 |
| FIX-03 基线分支 | `82a999df8ba3e92dbd67fabb9114770a2eb927a4` | 未修改（只读基线） |
| 历史 GAP（`00_Overview/GAPS.md`） | 与基线 blob 一致 | 未修改 |
| Stage36 Pipeline Validation / Preflight | 未触碰 | 未修改 |

- 变更范围：仅 `experiments/Stage36CurriculumDesign/` 内 4 个文件；目录外变更 0。
- 是否创建 Stage36 正式开发分支：**否**（未创建 `learning/bridge-production-01`）。
- 是否创建 `experiments/BridgeProduction01/`：**否**。
- 未制作正式桥梁模型/视频、未安装或升级依赖、未删除历史证据、未在 G 盘以外创建项目文件/工作树/缓存/日志/临时文件、未为通过存储检查删除正式成果或转移磁盘。

---

## 7. 结论与限制

- **F-07 RESOLVED**：启动申请 §2 第 10 项数量口径准确；README、Manifest、启动申请三处数量一致。
- **FIX-03 阶段历史**：保持不变，仍正确。
- 启动申请结论仍为 **CONDITIONAL GO**，未改变；CONDITIONAL GO 只是启动建议，**不是用户授权**。
- 原始任务书「16 个 / 15+自身 / 4 报告」检查值因新增报告产生冲突，已按用户选择改为「17 个 / 16+自身 / 5 报告」；该调整仅涉及数量口径，不改课程设计内容、启动条件与结论。
- 未解决问题/限制：Remotion 许可主体资格、依赖安装批准、正式任务书与用户授权仍未闭环（属启动条件 C1–C6，非本任务范围）。完成后推送并**立即停止**，等待 ChatGPT 独立审核；不合并、不归档、不启动 Stage36。
