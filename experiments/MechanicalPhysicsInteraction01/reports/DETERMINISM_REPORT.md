# 确定性验证报告（DETERMINISM_REPORT）

- 日期：2026-12-15；Rapier 0.21.0，Node v22.23.2。
- 脚本：`../validation/run_determinism.js`；数据：`../validation/determinism.json`；日志：`../logs/determinism.log`。
- 范围声明：**同进程、同 WASM 构建、同刚体创建顺序、固定步长**下的可重放；**未验证跨 OS/浏览器/架构位级一致**，未启用 Rapier 官方 deterministic 特性（GAP-076）。

## 1. 时间配置

输出 24fps；物理 120Hz；每主帧 5 子步；144 帧（0–143）= 720 物理步。

## 2. 结果总表

| 验证 | 规模 | 结果 | 最大差 |
|---|---|---|---|
| 顺序访问 | 144 帧哈希 | 全部生成（见 JSON `sequential.frame_hashes`） | — |
| 固定种子随机访问 | 种子 20261215，30 帧（含重复） | `all_hash_match=true` | 0 |
| 重复访问 | 15 帧 × 3 次 | `all_equal=true` | 0 |
| 独立世界重放 | 11 个目标帧（12/27/40/55/68/81/95/108/121/134/143） | `all_hash_match=true` | 0 |
| 快照恢复 | f50（15214 B） | f50 差 0，续跑 f80 差 0 | 0 |

`acceptance` 六项布尔（sequential_144_frames、random_30、repeat_15x3、replay_10、snapshot_restore、snapshot_continue）全部 true。

## 3. 方法学要点

- 随机访问/独立重放不是读缓存：对每个目标帧 `rebuild()` 出全新世界，从 step 0 以相同 kinematic 输入重放，再与顺序态比较。
- 状态指纹包含位置、四元数、线/角速度等；逐帧 `max_abs_diff` 为 0（同进程）。
- 快照使用 `world.takeSnapshot()` 与**静态** `R.World.restoreSnapshot(bytes)`；恢复后通过 `forEachRigidBody/forEachCollider` 按创建顺序重绑注册表（`Registry.reindexHandles()`），否则会读到旧 body 包装的冻结变换并把 kinematic 目标写入失效世界。该缺陷在开发期被 f80 差异（约 1.154/16 处不一致）暴露并修复。

## 4. 限制

1. 不含跨进程/跨浏览器/跨 CPU 比对；浏览器仅验证“同机两次全新运行 f143 一致”（20 项浏览器测试之一）。
2. 含关节的世界未做快照句柄重绑；D3 关节可重复性由“两次 rebuild 重放指纹一致”证明，而非快照恢复。
3. 像素/编码层不确定（GPU 光栅化、字体、x264），不在物理哈希范围内；视频帧由每帧独立 seek 截图生成，但不承诺跨机器像素一致。
4. 全量重放为 O(f)；长轴随机定位成本与快照加速覆盖率另记 GAP-081。

## 5. 复现

```powershell
node validation/run_determinism.js
```

退出码 0 且 JSON `acceptance` 全 true 即为通过。
