# Stage 10 机械动画自动 QA 摘要

- 总计 59 / PASS 57 / FAIL 0 / SKIPPED 2
- 官方 HyperFrames `lint/check/snapshot/render`：**未运行**（用户决定不安装）
- 自动 QA 不替代人工观看；须查看关键帧联系表。

| category | id | verdict | detail |
|---|---|---|---|
| frame | FRAME_144_FRAMES_EVALUATED | PASS |  |
| frame | FRAME_REQUIRED_FIELDS_PRESENT | PASS |  |
| frame | FRAME_ALL_NUMERIC_FIELDS_FINITE | PASS |  |
| frame | FRAME_DETERMINISM_FLAGS_ASSERTED | PASS |  |
| frame | FRAME_THETA_=_THETA0_+_OMEGA_*_(FRAME/FPS) | PASS |  |
| frame | FRAME_20_FRAMES_IN_RANDOM_ORDER_IDENTICAL | PASS | frames=[6, 8, 9, 15, 16]... |
| frame | FRAME_10_FRAMES_X3_IDENTICAL_(INCL._CAMERA_TOGGLE) | PASS | frames=[7, 15, 27, 28, 43]... |
| frame | FRAME_INPUT_CRANK_ROTATES | PASS | span=15.5989 rad |
| frame | FRAME_DRIVE_PIN_TRANSLATES | PASS | dx=0.3111 dy=0.3111 m |
| frame | FRAME_OUTPUT_WHEEL_ROTATES | PASS | span=4.7124 rad |
| frame | FRAME_OUTPUT_SIGN_FOLLOWS_GENEVA_LAW | PASS | -0.0000 -> -4.7124 rad |
| frame | FRAME_DECLARED_STATIC_PARTS_NEVER_MOVE | PASS | positions constant and rotations zero across 144 frames |
| frame | FRAME_DWELL_OUTPUT_ANGULAR_VELOCITY_IS_ZERO | PASS | dwell_frames=100 |
| frame | FRAME_OUTPUT_WHEEL_CONSTANT_WITHIN_EACH_DWELL_RUN | PASS | runs=3 |
| frame | FRAME_NO_UNEXPECTED_OUTPUT_JUMP | PASS | max_step=0.26049 rad |
| frame | FRAME_CAMERA_ON/OFF_LEAVES_MECHANISM_IDENTICAL | PASS |  |
| frame | FRAME_CAMERA_ORBIT_CAN_MOVE_INDEPENDENTLY | PASS |  |
| duration is 144 frames | BROWSER_DURATION_IS_144_FRAMES | PASS | 144 |
| 144 sequential seeks returned 144 hashes | BROWSER_144_SEQUENTIAL_SEEKS_RETURNED_144_HASHES | PASS | 144 |
| all sequential frame states unique | BROWSER_ALL_SEQUENTIAL_FRAME_STATES_UNIQUE | PASS | unique=144 |
| 20 random frames requested | BROWSER_20_RANDOM_FRAMES_REQUESTED | PASS |  |
| random-order seek matches repeat seek | BROWSER_RANDOM-ORDER_SEEK_MATCHES_REPEAT_SEEK | PASS | frames=[68, 115, 29, 111, 20]... |
| random-order seeks match sequential baseline | BROWSER_RANDOM-ORDER_SEEKS_MATCH_SEQUENTIAL_BASELINE | PASS |  |
| 10 frames repeated 3 times | BROWSER_10_FRAMES_REPEATED_3_TIMES | PASS |  |
| all repeated frames identical | BROWSER_ALL_REPEATED_FRAMES_IDENTICAL | PASS | frames=[24, 44, 46, 49, 78, 84, 89, 90, 106, 131] |
| 5 frames: mechanism hash unchanged by camera | BROWSER_5_FRAMES:_MECHANISM_HASH_UNCHANGED_BY_CAMERA | PASS |  |
| 5 frames: mechanical parts unchanged by camera | BROWSER_5_FRAMES:_MECHANICAL_PARTS_UNCHANGED_BY_CAMERA | PASS |  |
| 5 frames: camera transform changed | BROWSER_5_FRAMES:_CAMERA_TRANSFORM_CHANGED | PASS |  |
| output wheel actually rotates in browser DOM | BROWSER_OUTPUT_WHEEL_ACTUALLY_ROTATES_IN_BROWSER_DOM | PASS | span=270.00 deg |
| index and dwell phases both present | BROWSER_INDEX_AND_DWELL_PHASES_BOTH_PRESENT | PASS | index=44 dwell=100 |
| dwell output stays visually static | BROWSER_DWELL_OUTPUT_STAYS_VISUALLY_STATIC | PASS | dwell_unique=3 |
| no sudden output jump | BROWSER_NO_SUDDEN_OUTPUT_JUMP | PASS | max_step=14.925 deg |
| 10 frames identical after fresh Chrome launch | BROWSER_10_FRAMES_IDENTICAL_AFTER_FRESH_CHROME_LAUNCH | PASS | [{"frame": 24, "fresh_hash": "7ca120e4", "inpage_hash": "7ca120e4", "same": true}, {"frame": 44, "fresh_hash": "5df3652c |
| 144 PNG frames captured | BROWSER_144_PNG_FRAMES_CAPTURED | PASS | captured=144 |
| ffmpeg encoded MP4 | BROWSER_FFMPEG_ENCODED_MP4 | PASS | c,h,v,p: 52% 33% 13%  2%
[libx264 @ 000001874dba6080] Weighted P-Frames: Y:0.0% UV:0.0%
[libx264 @ 000001874dba6080] ref |
| video resolution 1280x720 | BROWSER_VIDEO_RESOLUTION_1280X720 | PASS | {"width": 1280, "height": 720, "r_frame_rate": "24/1", "nb_frames": "144"} |
| video 24 fps | BROWSER_VIDEO_24_FPS | PASS | 24/1 |
| 8 keyframes copied | BROWSER_8_KEYFRAMES_COPIED | PASS |  |
| contact sheet created | BROWSER_CONTACT_SHEET_CREATED | PASS |  |
| scope | OFFICIAL_HYPERFRAMES_RUNTIME | SKIPPED | user declined installation; self-developed adapter only |
| catalog | CATALOG_12+_COMPONENT_METADATA_FILES_LOADED | PASS |  |
| catalog | CATALOG_ALL_12_SUGGESTED_CATEGORIES_COVERED | PASS | 3d-scene, audio-timeline, camera-motion, caption, chart, data-panel, light-effect, mechanical-annotation, mechanical-mov |
| catalog | CATALOG_QUERY_INTERMITTENT_INDEXING_+_VERIFIED_RETURNS_GENEVA_WHEEL | PASS | ['mechanical.geneva_wheel'] |
| catalog | CATALOG_QUERY_CAMERA_+_INDEPENDENT_FINDS_2_COMPONENTS | PASS | ['camera.orbit_independent', 'camera.static_three_quarter'] |
| catalog | CATALOG_FREE-TEXT_SEARCH_FINDS_DWELL-RELATED_COMPONENTS | PASS | ['audio.click_track', 'caption.timeline_note', 'chart.phase_timeline', 'mechanical.geneva_wheel'] |
| catalog | CATALOG_EVIDENCE_FILTER_REJECTS_LOW-GRADE_MOVING_PARTS | PASS | ['mechanical.drive_crank', 'mechanical.drive_pin', 'mechanical.geneva_wheel'] |
| catalog | CATALOG_ROOT_COMPOSITION_CLOSES_REQUIRED_DEPENDENCIES | PASS | FEASIBLE |
| catalog | CATALOG_ALL_SELECTED_INPUTS_COMPUTABLE_FROM_EVALUATE_FRAME() | PASS | [] |
| catalog | CATALOG_NO_UNKNOWN_COMPATIBLE-COMPONENT_EDGES | PASS | [] |
| catalog | CATALOG_UNVERIFIED_AUDIO_COMPONENT_FLAGGED | PASS | FEASIBLE_WITH_WARNINGS |
| render | VIDEO_EXISTS | PASS | G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\HyperFramesSeekableAnimation01\renders\seekable_geneva_6s.mp4 |
| render | VIDEO_READABLE | PASS |  |
| render | RESOLUTION_1280x720 | PASS | 1280x720 |
| render | FPS_24 | PASS | 24/1 |
| render | FRAME_COUNT_144 | PASS | 144 |
| render | DURATION_6S | PASS | 6.000s |
| render | NO_BLANK_KEYFRAMES | PASS | checked=8 bad=[] |
| render | CONTACT_SHEET | PASS | G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\HyperFramesSeekableAnimation01\renders\contact_sheet.png |
| scope | MANUAL_VIEW_REQUIRED | SKIPPED | automatic QA cannot replace human watching; contact sheet must be reviewed |
