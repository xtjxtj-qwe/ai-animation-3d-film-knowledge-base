# Stage 11 · 三维机械动画自动 QA

- 生成时间：2026-12-14T23:02:31
- 检查总数：23 ｜ PASS 23 ｜ FAIL 0 ｜ SKIPPED 0
- 自动 QA 不能替代人工观看；见 `MANUAL_VISUAL_REVIEW.md` 与 `renders/contact_sheet.png`。

| 分组 | 检查 | 结果 | 说明 |
|---|---|---|---|
| structure | required_object_count | PASS | 7 registered objects |
| structure | real_slot_geometry | PASS | {"profile_point_count": 28, "slot_bottom_count": 8, "expected_slot_bottom_count": 8, "min_radius_m":… |
| structure | rotation_center_at_wheel_center | PASS | wheel local origin = wheel center |
| motion_3d | geometry_real_slots | PASS | {"profile_point_count":28,"expected_point_count":28,"slot_bottom_count":8,"expected_slot_bottom_coun… |
| motion_3d | 144_sequential_unique_states | PASS | 144 |
| motion_3d | transform_matches_frame_state | PASS |  |
| motion_3d | 20_random_access_matches_sequential | PASS | all 20 match |
| motion_3d | 10_repeat_access_identical | PASS | all 10 identical |
| motion_3d | dwell_output_stationary_within_cycle | PASS | dwell frames=100, cycles=3 |
| motion_3d | static_parts_never_move | PASS | base/axes/guides constant in all 144 frames |
| motion_3d | input_output_relation | PASS | crank+pin match frame states |
| motion_3d | camera_independent_of_mechanism | PASS | camera moved, mechanism transforms unchanged |
| motion_3d | matrix_world_finite | PASS | last frame all matrixWorld finite |
| motion_3d | independent_browser_processes | PASS | 10/10 identical |
| motion_3d | coordinate_adapter_unit_tests | PASS | 10/10 |
| render | video_exists | PASS | {"exists": true, "width": 1280, "height": 720, "nb_frames": 144, "r_frame_rate": "24/1", "duration":… |
| render | resolution_1280x720 | PASS | 1280x720 |
| render | fps_24 | PASS | 24/1 |
| render | frame_count_144 | PASS | 144 |
| render | rendered_frame_sequence | PASS | 144 PNG |
| render | keyframes_present | PASS | all 8 present |
| render | contact_sheet | PASS | G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\Mechanical3DRenderingHyperFrames01\renders\contact… |
| render | three_check_views | PASS | front/side/iso |
