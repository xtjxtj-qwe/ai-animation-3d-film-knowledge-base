# 预检测试日志说明

- `evidence/logs/` 下的 `.log` 文件为任务执行时保存的实际日志；仓库根 `.gitignore` 含有 `*.log`，本任务仅对 `experiments/Stage36Preflight/evidence/logs/` 这一具体目录执行 `git add -f` 纳入交付证据，未修改 `.gitignore`。
- `ffmpeg_decode_smoke.log`、`ffmpeg_encode_smoke.log`、`ffmpeg_full_decode_stage35.log` 为 0 字节，表示命令使用 `-v error` 时成功产生空 stderr；对应命令退出码均为 0，规格与结果见 `../smoke_video_ffprobe.json`、`../stage35_video_ffprobe.json` 与 `../environment_checks.json`（ENV-T06、ENV-T07）。
- `blender_eevee.log`、`blender_cycles.log`、`blender_sequence.log`、`blender_open_stage25_blend.log` 为 Blender 实际 stdout/stderr 记录；`threejs_smoke.log` 为 Three.js smoke 结果；`remotion_dependency_check.log` 为只读依赖检查结果（未安装/未运行 Remotion）。
- 所有测试均运行于 G 盘项目 worktree；未修改归档资产；smoke 结果不等同于 Stage36 正式验收。