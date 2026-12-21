# 存储容量前后快照（十进制字节）

原始 JSON：`evidence/storage/storage_snapshot_before.json`。项目根为 `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`；G 盘是唯一允许写入盘。

## 1. 任务开始快照

来自 FIX-05 worktree 基线创建时的实测记录（工作会话轨迹）：

| 指标 | 数值 |
|---|---:|
| 项目根占用 | 3,420,821,515 B（约 3.421 GB，53098 files） |
| 项目根距 3.5GB 硬上限余量 | 79,178,485 B |
| G 盘剩余 | 25,264,689,152 B |
| FIX-05 worktree 初始占用 | 730,078 B / 48 files |

此时项目根已超过 3.2GB 预警线。完整 checkout 估算需新增约 108 MB，会使项目根超过 3.5GB 硬上限，因此在写入前采用 `--no-checkout` + sparse-checkout（只选 `00_Overview`、`experiments/Stage36StorageGovernanceFix05`、`tools`），worktree 初始仅约 0.73 MB，避免先写入再清理。

## 2. 提交前最终快照（Manifest 生成前）

实测时间：2026-12-21T19:14:51.794Z（`storage_snapshot_before.json`）：

| 指标 | 数值 | 约束/判断 |
|---|---:|---|
| 项目根占用 | 3,430,788,837 B（约 3.4308 GB，54129 files） | 低于 3.5GB 硬上限，余量 69,211,163 B |
| 是否超过 3.2GB 预警线 | 是 | 按高占用策略：Remotion 高占用操作必须有签名审批且不得超过硬上限 |
| FIX-05 worktree 占用 | 10,697,325 B（约 10.7 MB，1079 files） | 位于 G 盘项目根内部 |
| FIX-05 交付目录占用 | 9,777,164 B（约 9.78 MB） | 紧凑 JSON + 必要日志；未复制 FIX-03/04 历史证据 |
| G 盘剩余 | 23,398,555,648 B（约 23.4 GB） | ≥ 10,000,000,000 B 最低要求 |
| 任务前后增量 | +9,967,322 B（约 +9.97 MB） | 主要是测试原始证据、文档和新增/修改源码 |

## 3. 清理与不复制旧证据

- 测试结束已清理 `tools/storage-governance/.tasktmp` 和 `.storage-governance-runtime`（测试夹具在 G 盘项目根内创建，由 harness 清理）。
- 未复制或覆盖 FIX-02、FIX-03、FIX-04 已有完整证据；通过报告引用历史路径与 SHA。
- 未下载大型依赖、未执行 `npm ci`、未保存中间帧/渲染产物/缓存副本。
- 未删除任何未经确认的已有文件；只删除本任务自身创建的临时目录和重复测试输出目录。

## 4. 说明

- 快照时间戳早于 `EVIDENCE_MANIFEST.json` 写入与 Git 提交；Manifest 自身（约数 MB）和 Git 提交对象会使最终根大小略有增加，但仍保持在 3.5GB 硬上限内；提交后实际 HEAD 与最终占用在交付回复中报告。
- 所有阈值均按十进制字节：预警 3,200,000,000 B，硬上限 3,500,000,000 B，G 盘最低剩余 10,000,000,000 B。