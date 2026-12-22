# 存储容量报告（WP-06）

## 1. 预算标准

- 唯一允许写入磁盘：G 盘；
- 项目根：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`；
- 预警线：`3,200,000,000` B（3.2GB 十进制）；
- 硬上限：`3,500,000,000` B（3.5GB 十进制）；
- G 盘最低可用：`10,000,000,000` B；
- 本轮新增交付规模目标：尽量小于 50MB，不复制依赖，不保存重复大型数据。

## 2. 容量事件与整改披露

创建 FIX-08 Worktree 时首次执行了完整 checkout，项目根从约 `3,461,368,526` B 增至 `3,601,736,542` B，**一度超过 3.5GB 硬上限**。随后对该 Worktree 执行 sparse-checkout：

```text
git sparse-checkout set 00_Overview tools experiments/Stage36StorageGovernanceFix08
```

该操作仅裁剪 FIX-08 Worktree 工作副本中未展开的实验目录，没有删除 Git 对象、主工作树正式课程/资产/历史证据或任何其他 Worktree；裁剪后项目根降至 `3,463,583,053` B。该容量事件属于本任务执行偏差，已如实披露。

## 3. 运行时快照

### 3.1 最终 Governance 运行前后

来源：`evidence/storage_run_snapshot.json`

| 指标 | before | after | delta |
|---|---:|---:|---:|
| 项目根字节数 | 3,473,626,362 | 3,473,493,716 | -132,646 |
| 文件数 | 60,427 | 60,428 | +1 |
| `E:\Temp` 递归文件数 | 865 | 866 | +1（未归属短暂 `.tmp`，见事故报告） |

Governance 退出码为 0；运行后 `.tasktmp` 残留文件为 0。

### 3.2 交付前当前快照（2026-12-22T14:16Z 左右）

| 指标 | 数值 |
|---|---:|
| 项目根总字节数 | **3,473,610,054** B |
| 项目根文件数 | 60,439 |
| 距离 3.5GB 硬上限余量 | 26,389,946 B |
| 距离 3.2GB 预警线 | 超出 273,610,054 B（仍低于硬上限） |
| G 盘可用空间 | **26,803,548,160** B（> 10GB） |
| FIX-08 Worktree 工作副本 | 11,152,695 B / 1,195 文件 |
| FIX-08 evidence | 9,923,214 B / 1,110 文件 |
| FIX-08 交付文档（Manifest 前） | 44,046 B / 9 文件 |

FIX-08 新增测试证据约 9.9MB，全部位于 G 盘 `experiments/Stage36StorageGovernanceFix08/evidence/`；未保存重复大型日志或复制依赖，新增规模低于 50MB。最终 Manifest 为小型 JSON 文本（预计 < 0.2MB）；最终提交对象会占用少量额外空间，本项目在提交后仍低于 3.5GB 硬上限。

## 4. 预警线说明

项目根持续高于 3.2GB 预警线，主要原因是主项目已有的跨领域课程、Blender/视频资产、多个历史 Worktree 与 Git 仓库对象。FIX-08 未通过删除正式课程、源码、Blend、视频或有效测试证据来降低占用；新增内容仅限测试脚本副本、FIX-08 证据与小型文档。当前低于 3.5GB 硬上限，但余量仅约 26.4MB，因此后续任务必须继续控制新增证据规模，禁止再创建大型重复工作副本。

## 5. 写入合规与限制

- 所有 FIX-08 实际测试日志、结果 JSON、marker、Manifest 均写入 G 盘 Worktree；
- 未在 C/D/E/F 创建项目文件、Worktree、克隆、缓存或测试输出；未使用 `%TEMP%`/`%TMP%` 默认目录作为项目输出；
- 运行期 `E:\Temp` 出现 1 个短暂未归属 `.tmp`，未删除、未隐瞒，作为 `E_TEMP_TRANSIENT_FILE_PROCESS_ATTRIBUTION = NOT_RUN` 与 `OS_LEVEL_FILESYSTEM_WRITE_SANDBOX_OR_QUOTA = NOT_RUN` 披露；
- 主项目其他分支存在 3 个既有 Node `os.tmpdir()` 测试风险文件，未修改、未执行，详见 `WRITE_PATH_AUDIT.md`。