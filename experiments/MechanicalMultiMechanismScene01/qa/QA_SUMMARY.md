# Stage 13 QA 摘要

- 自动化检查：**16/16 PASS**（`qa/qa_report.json`）
- 浏览器页内 QA（`scene/index.html?mode=qa`）：144 帧顺序应用，apply_errors=0，唯一变换哈希=144/144，互锁 ok=True，违规=0，WebGL=WebGL2
- 互锁状态计数（浏览器与 Node 一致）：`{"INDEXING": 44, "DWELL": 55, "FEEDING": 20, "RETRACTING": 17, "READY": 8}`
- 工件到达帧：44（Node：44）
- 独立进程重载：10 帧 × 2 进程，逐帧哈希与 Node 顺序哈希比对，不一致 0 项
- 自研逐帧 MP4：`renders/multi_mechanism_scene_6s.mp4` → 1280×720 / 24fps / 144 帧 / 6.000 s
- 官方 HyperFrames MP4：`renders/official_multi_mechanism_scene_6s.mp4` → 1280×720 / 24/1 / 144 帧 / 6.0 s
- 静帧：`renders/stills/wide_master044.png`, `renders/stills/wide_index_master007.png`, `renders/stills/index_closeup_master065.png`, `renders/stills/feed_closeup_master040.png`, `renders/stills/top_master065.png`

## 三类证据严格区分

| 类别 | 产物 | 说明 |
|---|---|---|
| 官方 HyperFrames render | `renders/official_multi_mechanism_scene_6s.mp4`、`validation/official_check_multi_mechanism.json`、`validation/official_render_multi_mechanism.log` | 由 `npx hyperframes render` 对隔离项目 `official_multi_mechanism_scene/` 生成 |
| 自研逐帧测试 | `renders/multi_mechanism_scene_6s.mp4`、`renders/multi_mechanism/frames/`、`validation/render_results.json` | 每帧独立无头 Chrome 截图（绝对帧号随机访问）+ ffmpeg |
| 人工视觉审查 | `qa/MANUAL_VISUAL_REVIEW.md` | 逐张查看联系表与静帧后的人工结论，非自动化判定 |

## 浏览器 QA 原始结果

```json
{
  "status": "OK",
  "mode": "qa",
  "scene_id": "indexing_feed_station_01",
  "frames": 144,
  "apply_errors": 0,
  "apply_error_sample": [],
  "unique_transform_hashes": 144,
  "interlock_ok": true,
  "interlock_states": {
    "INDEXING": 44,
    "DWELL": 55,
    "FEEDING": 20,
    "RETRACTING": 17,
    "READY": 8
  },
  "interlock_violations": 0,
  "interlock_violations_by_code": {},
  "transitions": 12,
  "payload_delivered_frame": 44,
  "payload_face_clearance_m": [
    0.04501586444199998,
    0.145
  ],
  "payload_mode": "linear-pusher-only (GAP-13-02)",
  "namespace": {
    "namespaces": [
      "FEED",
      "IDX"
    ],
    "instances": {
      "IDX": "indexer",
      "FEED": "feeder"
    },
    "total_objects": 14,
    "count_by_namespace": {
      "IDX": 7,
      "FEED": 7
    },
    "shared_local_ids_disambiguated": [
      "base_frame",
      "drive_axis",
      "drive_crank",
      "drive_pin",
      "axis_reference"
    ],
    "separator": "::"
  },
  "counts": {
    "instances": 2,
    "required_dynamic": 7,
    "required_static": 5,
    "optional": 2,
    "meshes": 18,
    "registered_objects": 14
  },
  "driven_per_frame": 8,
  "apply_ms_total": 27.2,
  "apply_ms_per_frame": 0.1896,
  "webgl": "WebGL2"
}
```
