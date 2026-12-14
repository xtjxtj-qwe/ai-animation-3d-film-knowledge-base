# 三维机械动画自动 QA 摘要（Stage 12）

- 机制数：2
- 浏览器通用 QA：29/29 PASS，FAIL 0
- 独立进程重载（10 帧 × 2 进程）：2/2 机构全部一致
- 渲染检查通过：2/2 片段

## geneva_external_4slot（外日内瓦槽轮（4 槽））

- 证据等级：VERIFIED
- 运动学来源：`experiments/MechanicalAnimationTimeline01/reusable/frame_interface.py -> MechanicalGenevaDrive01/reusable/geneva_motion.py`
- 通用 QA：14/14 PASS
  - PASS · registry_complete · {"roles":{"REQUIRED_DYNAMIC":3,"REQUIRED_STATIC":3,"OPTIONAL":1,"CAMERA":0},"missing":[]}
  - PASS · frame_data_complete · {"missing":{}}
  - PASS · frame_mechanism_id_matches · all 144 frames carry geneva_external_4slot
  - PASS · all_frames_apply_without_integrity_error · 144 frames applied
  - PASS · sequential_states_unique · 144 unique / 144
  - PASS · transform_matches_frame_state · sampled frames match exported TRS for driven parts
  - PASS · random_access_matches_sequential · 20 frames match
  - PASS · repeat_access_identical · 10 frames x3 identical
  - PASS · static_parts_never_move · static ids constant in all frames
  - PASS · camera_independent_of_mechanism · camera moved, mechanism hash eecded6d
  - PASS · matrix_world_finite · last frame all matrixWorld finite
  - PASS · geneva_dwell_output_stationary_within_cycle · dwell frames=100, cycles=3
  - PASS · geneva_output_only_moves_during_index · max dwell delta=0.000e+0 rad; entry-tail frames=[] residual<= 0.00e+0; later dwell frames bit-identical=true
  - PASS · geneva_crank_matches_input_angle · crank = Rz(theta) at all sampled frames
- 独立进程重载：一致，10 帧产生 10 个不同哈希

## slider_crank_inline（曲柄滑块（对心inline））

- 证据等级：VERIFIED
- 运动学来源：`experiments/MechanicalSliderCrank01/scripts/slider_kinematics.py (closed-form solve)`
- 通用 QA：15/15 PASS
  - PASS · registry_complete · {"roles":{"REQUIRED_DYNAMIC":4,"REQUIRED_STATIC":2,"OPTIONAL":1,"CAMERA":0},"missing":[]}
  - PASS · frame_data_complete · {"missing":{}}
  - PASS · frame_mechanism_id_matches · all 144 frames carry slider_crank_inline
  - PASS · all_frames_apply_without_integrity_error · 144 frames applied
  - PASS · sequential_states_unique · 144 unique / 144
  - PASS · transform_matches_frame_state · sampled frames match exported TRS for driven parts
  - PASS · random_access_matches_sequential · 20 frames match
  - PASS · repeat_access_identical · 10 frames x3 identical
  - PASS · static_parts_never_move · static ids constant in all frames
  - PASS · camera_independent_of_mechanism · camera moved, mechanism hash 1f18c18f
  - PASS · matrix_world_finite · last frame all matrixWorld finite
  - PASS · slider_rod_length_constant · max | |B-M| - L/2 | = 8.657e-13 m
  - PASS · slider_constrained_to_guide · lateral drift y=0.00e+0 z=0.00e+0; x range=[0.100000,0.200000] expected [0.100000,0.200000]
  - PASS · slider_crank_pin_on_crank_circle · max | |B| - r | = 4.706e-13 m
  - PASS · slider_reverses_direction · frames moving +X=71, -X=72 (reciprocating)
- 独立进程重载：一致，10 帧产生 10 个不同哈希

## 片段 geneva_external_4slot

- mp4 存在：True；分辨率 1280×720：True；24 fps：True；帧数与写入一致：True
- 空白帧可疑数：0（True）；关键帧 8 张；联系表：True
- ffprobe：`{"width": 1280, "height": 720, "nb_frames": "144", "r_frame_rate": "24/1", "duration_s": "6.000000"}`

## 片段 slider_crank_inline

- mp4 存在：True；分辨率 1280×720：True；24 fps：True；帧数与写入一致：True
- 空白帧可疑数：0（True）；关键帧 8 张；联系表：True
- ffprobe：`{"width": 1280, "height": 720, "nb_frames": "144", "r_frame_rate": "24/1", "duration_s": "6.000000"}`

## 边界

- 自动 QA 不替代人工观看；联系表与关键帧单独保存。
- 逐帧截图是离散采样，不能证明帧间连续碰撞或亚帧行为。
