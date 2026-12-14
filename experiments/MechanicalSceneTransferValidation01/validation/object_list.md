# 对象清单（由 scene_plan.json 生成，勿手改）

场景 `reciprocating_transfer_clamp_unit` / profile `reciprocating_transfer_clamp` / 21 个动画对象 + 20 个静态对象

## 动画对象

| 对象 | 组 | 角色 | 运动类型 | 绑定通道 / 端点 | 父对象 | 每周期 |
|---|---|---|---|---|---|---|
| `motor_shaft` | motor | input_shaft | rotation_continuous | revolute motor.shaft_angle_rad (gain 1.0, offset 0.0) | - | 连续旋转（每周期 2 转） |
| `driver_gear` | gear_pair | input_gear | rotation_continuous | revolute motor.shaft_angle_rad (gain 1.0, offset 0.0) | - | 连续旋转（每周期 2 转） |
| `driven_gear` | gear_pair | output_gear | rotation_continuous | revolute gear_pair.driven_angle_rad (gain 1.0, offset 0.0) | - | 连续旋转（每周期 1 转，反向） |
| `reduced_shaft` | gear_pair | output_shaft | rotation_continuous | revolute gear_pair.driven_angle_rad (gain 1.0, offset 0.0) | - | 连续旋转（每周期 1 转） |
| `wq_crank_disc` | whitworth | crank_disc | rotation_continuous | revolute carriage.crank_angle_rad (gain 1.0, offset 0.0) | - | 连续旋转（每周期 1 转） |
| `wq_crank_pin` | whitworth | crank_pin | orbit | orbit carriage.crank_angle_rad | - | 绕曲柄中心公转（半径 = 曲柄半径） |
| `wq_lever` | whitworth | slotted_lever | linkage_swing | revolute carriage.lever_angle_rad (gain 1.0, offset 1.5707963267948966) | - | 绕固定铰点摆动（摆角 ±beta） |
| `wq_link` | whitworth | connecting_link | linkage_swing | point_link carriage.lever_end -> carriage.slider_point | - | 随摇杆端与滑座连线摆动 |
| `wq_slider_pin` | whitworth | slider_pin | linear_translation | point2d carriage.slider_point | - | 随滑座平移 |
| `carriage_body` | carriage | ram_body | linear_translation | prismatic carriage.ram_x_m | - | 每周期一次直线往复（行程 120.1 mm，去程慢回程快） |
| `carriage_head` | carriage | pusher_plate | linear_translation | prismatic carriage.ram_x_m | - | 与滑座同速平移，推头前面推动工件 |
| `clamp_cam` | clamp | cam | rotation_continuous | revolute gear_pair.driven_angle_rad (gain 1.0, offset 0.0) | - | 连续旋转（与减速轴同相） |
| `clamp_pad` | clamp | presser_foot | linear_translation | point2d toggle.pad | - | 每周期一次下压/抬起（行程约 3.4 mm），夹紧期间保持 |
| `clamp_link_in` | clamp | input_link | linkage_swing | point_link toggle.fixed_pivot -> toggle.joint | - | 随肘节摆动的输入连杆 |
| `clamp_link_out` | clamp | output_link | linkage_swing | point_link toggle.pin -> toggle.joint | - | 随肘节摆动的输出连杆 |
| `clamp_pin` | clamp | crank_pin | linkage_swing | point2d toggle.pin | - | 绕肘节曲柄中心公转 |
| `clamp_yoke` | clamp | yoke | linear_translation | point2d toggle.pad | - | 随压脚升降 |
| `workpiece_0` | workpiece_transfer | workpiece | workpiece_transfer | workpiece（由工件模型给出） | - | 被推头从取料位推到工位，夹紧保持后卸料 |
| `workpiece_1` | workpiece_transfer | workpiece | workpiece_transfer | workpiece（由工件模型给出） | - | 被推头从取料位推到工位，夹紧保持后卸料 |
| `workpiece_2` | workpiece_transfer | workpiece | workpiece_transfer | workpiece（由工件模型给出） | - | 被推头从取料位推到工位，夹紧保持后卸料 |
| `workpiece_3` | workpiece_transfer | workpiece | workpiece_transfer | workpiece（由工件模型给出） | - | 被推头从取料位推到工位，夹紧保持后卸料 |

## 静态对象

| 对象 | 组 | 角色 | 位置 (x, y, z) m |
|---|---|---|---|
| `clamp_bracket` | clamp | bracket | (0.1067, 0.0350, 0.1601) |
| `clamp_hanger` | frame | hanger | (0.1067, 0.0350, 0.2151) |
| `base_plate` | frame | base | (0.1300, 0.0200, -0.2000) |
| `column_left` | frame | frame | (-0.2620, 0.0000, 0.0550) |
| `column_right` | frame | frame | (0.5220, 0.0000, 0.0550) |
| `top_beam` | frame | frame | (0.1300, 0.0000, 0.3000) |
| `motor_body` | motor | housing | (-0.0990, 0.1750, 0.0000) |
| `motor_flange` | motor | mount | (-0.0990, 0.1040, 0.0000) |
| `bearing_reduced` | frame | bearing | (0.0000, -0.1150, 0.0000) |
| `pivot_bracket` | frame | pivot_mount | (0.0000, 0.0300, 0.0700) |
| `carriage_bed` | frame | slide_way | (0.0000, -0.0810, -0.0480) |
| `rail_left` | frame | guide_rail | (0.1300, -0.1000, 0.0270) |
| `rail_right` | frame | guide_rail | (0.1300, -0.0500, 0.0270) |
| `rail_support_a` | frame | support | (-0.0711, -0.0750, -0.0050) |
| `rail_support_b` | frame | support | (0.2567, -0.0750, -0.0050) |
| `magazine_back` | feed | magazine | (-0.0461, -0.0750, 0.1000) |
| `magazine_floor` | feed | magazine | (-0.0111, -0.0750, 0.0260) |
| `bed_pedestal_a` | frame | pedestal | (-0.1700, -0.0810, -0.1230) |
| `bed_pedestal_b` | frame | pedestal | (0.1700, -0.0810, -0.1230) |
| `motor_pedestal` | motor | mount | (-0.0990, 0.1750, -0.1240) |

周期 2.5 s / 216 帧 @ 24 fps。
所有动画对象的位姿只来自 `binding` 声明的通道或端点，没有任何关键帧位移。
