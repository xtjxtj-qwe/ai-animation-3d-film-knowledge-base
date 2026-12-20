# 依赖安装前审计（DEPENDENCY_INSTALL_AUDIT）

- 任务：`TASK-STAGE36-FINAL-READINESS-AND-AUTHORIZATION-PACKAGE-01`（WP-02）
- 日期：2026-12-20（Asia/Shanghai）
- 锁定基线：`audit/stage36-curriculum-design-fix-04` @ `e0af7c5f2c15a83a1f43bc2e99db781435a0411d`
- 审计对象：`experiments/Stage36PipelineValidation/src/remotion/package.json` 与 `package-lock.json`
- 性质：**安装前批准材料**。本任务未执行 `npm install` / `npm ci` / `npm update` / `pip install` 或任何依赖安装命令。

---

## 1. 结论先行

| 项 | 结论 |
|---|---|
| 锁文件可用性 | `package-lock.json` 为 lockfileVersion 3；根依赖与 `package.json` 完全一致；316 个包条目全部有 `resolved` 与 `integrity`；静态上可直接用于 `npm ci` |
| 主要风险 | 锁文件全部 `resolved` 指向 `registry.npmmirror.com`（镜像源），而当前 npm registry 为 `https://registry.npmjs.org/`；安装前必须明确批准镜像源，或另行批准重锁到官方源 |
| 版本漂移 | Node 要求 22.23.2 / 实测 22.23.4；npm 要求 10.9.8 / 实测 10.9.9；Python 基线 3.13.16 / 实测 3.13.14。属 patch 级漂移，须用户确认是否接受 |
| 安装体积 | 历史实测 `node_modules` **302 MB**；npm cache 另计（当前默认 cache 在 C 盘用户目录，实际安装前必须重定向到 G 盘项目内） |
| 安装批准 | **未批准**。需用户明确批准后才可执行 `npm ci` |

---

## 2. 审计文件

| 文件 | 路径 | 状态 |
|---|---|---|
| `package.json` | `experiments/Stage36PipelineValidation/src/remotion/package.json` | 已读取；精确版本锁定 |
| `package-lock.json` | `experiments/Stage36PipelineValidation/src/remotion/package-lock.json` | 已静态解析；4,169 行 |
| 历史环境审计 | `experiments/Stage36PipelineValidation/NODE_RUNTIME_AUDIT.md` | 已读取；记录当时 cache/TEMP 重定向到 G 盘 |
| 历史存储报告 | `experiments/Stage36CurriculumDesign/STORAGE_AND_RESOURCE_BUDGET.md` | 已读取；记录 302 MB 实测值 |

---

## 3. 直接依赖逐项清单

| 包名 | 版本 | 来源（锁文件 resolved host） | 许可证 | 用途 | 解包体积（registry 元数据） |
|---|---:|---|---|---|---:|
| `remotion` | 4.0.550 | `registry.npmmirror.com` | `SEE LICENSE IN LICENSE.md`（Remotion License） | 核心运行时 | 2,232,860 B |
| `@remotion/cli` | 4.0.550 | `registry.npmmirror.com` | `SEE LICENSE IN LICENSE.md` | CLI / compositions / render | 623,236 B |
| `@remotion/renderer` | 4.0.550 | `registry.npmmirror.com` | `SEE LICENSE IN LICENSE.md` | Node 渲染与 compositor | 3,176,223 B |
| `@remotion/three` | 4.0.550 | `registry.npmmirror.com` | `MIT`（元数据） | ThreeCanvas / R3F 集成 | 57,428 B |
| `react` | 18.3.1 | `registry.npmmirror.com` | MIT | UI/Composition 运行时 | 318,101 B |
| `react-dom` | 18.3.1 | `registry.npmmirror.com` | MIT | Remotion peer/runtime | 4,513,549 B |
| `three` | 0.160.0 | `registry.npmmirror.com` | MIT | Three.js 场景与 GLB 查看 | 31,554,931 B |
| `@react-three/fiber` | 8.18.0 | `registry.npmmirror.com` | MIT | R3F 渲染桥 | 423,267 B |
| `typescript` | 5.6.3 | `registry.npmmirror.com` | Apache-2.0 | dev typecheck | 22,437,312 B |
| `@types/react` | 18.3.12 | `registry.npmmirror.com` | MIT | dev typings | 小型 typings |
| `@types/react-dom` | 18.3.1 | `registry.npmmirror.com` | MIT | dev typings | 小型 typings |
| `@types/three` | 0.160.0 | `registry.npmmirror.com` | MIT | dev typings | 1,052,729 B |

上表“解包体积”是 npm registry 元数据中的 `dist.unpackedSize`，不含传递依赖；不能替代总安装体积。总安装体积以历史实测 **302 MB `node_modules`** 为估算基线。

---

## 4. 锁文件静态审计结果

| 检查 | 结果 |
|---|---|
| `lockfileVersion` | 3 |
| 根 `dependencies` 与 `package.json` 一致 | 是 |
| 根 `devDependencies` 与 `package.json` 一致 | 是 |
| `engines` 与 `package.json` 一致 | 是（Node 22.23.2 / npm 10.9.8） |
| 包条目数（排除根） | 316 |
| 缺 `resolved` 或 `integrity` 的条目 | 0 |
| `resolved` host | 316/316 = `registry.npmmirror.com` |
| 许可证分布（前几项） | MIT 251、ISC 17、`SEE LICENSE IN LICENSE.md` 17、BSD-2 9、BSD-3 7、Apache-2.0 5、MPL-2.0 4 |
| 是否存在不必要直接依赖 | 未发现。`@remotion/renderer` 虽未直接 import，但为 CLI 渲染必需；`react-dom` 为 Remotion peer/runtime；`@types/*` 为 typecheck 必需 |

---

## 5. 版本与运行条件漂移

| 组件 | 课程设计/锁文件要求 | 本轮实测 | 判定 |
|---|---|---|---|
| Node.js | 22.23.2 | **22.23.4** | patch 漂移；需用户确认 |
| npm | 10.9.8 | **10.9.9** | patch 漂移；需用户确认 |
| Python | 3.13.16 | **3.13.14** | patch 漂移；需用户确认 |
| Blender | 4.5.10 | 4.5.10 LTS | 一致 |
| Three.js | r160 / 0.160.0 | 锁文件 0.160.0 | 一致 |
| Remotion | 4.0.550 | 锁文件 4.0.550；运行时未安装 | 版本一致，运行条件 `NOT_RUN` |
| React | 18.3.1 | 锁文件 18.3.1 | 一致 |
| TypeScript | 5.6.3 | 锁文件 5.6.3 | 一致 |
| FFmpeg | 9.1 | 9.1 | 一致 |
| Cycles | CPU 基线 | 4.5.10 可用；CUDA 极小测试本轮通过 | 一致（GPU 不作承诺） |

注意：`npm ci` 对 `engines` 不满足通常给出 `EBADENGINE` 警告而非硬失败；但本任务不实际执行，也不假定一定成功。

---

## 6. 来源、许可证与风险

| 风险 | 说明 | 缓解/批准要求 |
|---|---|---|
| R-D1 镜像源 | 锁文件 316 个 `resolved` 均指向 `registry.npmmirror.com`；当前配置指向官方 registry | 用户批准镜像源，或批准生成新锁文件切换到官方源（后者会改文件，需单独任务） |
| R-D2 npm cache 越界 | 当前 `npm config get cache` = `C:\Users\lms89\AppData\Local\npm-cache`，在 G 盘外 | 实际安装前设置 `npm_config_cache` 与 `TMP`/`TEMP` 到 `<worktree>\.tasktmp` |
| R-D3 patch 漂移 | Node/npm/Python 均非锁定 patch | 用户确认接受或先修正环境 |
| R-D4 Remotion 许可主体 | 核心包受 Remotion License；主体资格未确认 | 见 WP-01；C3 未闭环前不得生产使用 |
| R-D5 体积增长 | 302 MB `node_modules` + cache + 临时帧 | 纳入 3.2/3.5 GB 工作树预算；不入库 |

---

## 7. npm ci 可行性判断（未执行）

**静态结论**：锁文件结构完整、根依赖一致、全部条目有完整性与解析地址，因此 `npm ci` 在批准镜像源与环境漂移后可直接使用现有锁文件。

**未验证项**（保持 `NOT_RUN`）：
- 镜像源实际可达性与下载速度。
- 当前 Node/npm patch 漂移下 `npm ci` 是否产生 `EBADENGINE` 警告后仍成功。
- 实际安装体积是否仍为 302 MB。
- 安装后 `tsc --noEmit`、`remotion compositions` 与最小渲染是否通过。

以上不得在批准前执行，也不得提前写为 PASS。

---

## 8. 安装前后验证方法（预案，未执行）

安装前：
```bash
python - <<'PY'
import json
p = 'experiments/Stage36PipelineValidation/src/remotion/package-lock.json'
lock = json.load(open(p, encoding='utf-8'))
assert lock['lockfileVersion'] == 3
entries = {k: v for k, v in lock['packages'].items() if k}
assert all('resolved' in v and 'integrity' in v for v in entries.values())
print('LOCK_STATIC_OK', len(entries))
PY
```

安装后（获批后执行）：
```bash
cd experiments/Stage36PipelineValidation/src/remotion
node node_modules/typescript/bin/tsc --noEmit
node node_modules/@remotion/cli/remotion-cli.js versions
node node_modules/@remotion/cli/remotion-cli.js compositions src/index.ts
```

回滚方式：删除未入库的 `node_modules/` 与 G 盘 `.tasktmp/npm-cache`；保留锁文件与源码不变。不得删除任何正式成果或历史证据。

---

## 9. 限制

- 本审计不安装依赖、不联网下载 tarball（仅读取 registry 元数据与官方许可文本）。
- 本审计不构成 Remotion 法律许可资格确认。
- 本审计不修改 `package.json` / `package-lock.json`。
- 实际安装需用户明确批准，见 `DEPENDENCY_APPROVAL_MANIFEST.json` 与 `DEPENDENCY_INSTALL_PLAN.md`。
