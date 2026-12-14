"""最小示例：一条轴系里五个模块怎么彼此约束。

不依赖 Blender，标准库即可运行：
    python experiments/MechanicalDrivetrainAssembly01/examples/minimal_example.py

五段输出：
    1. 布局      —— 各站位置、轴线、Oldham 偏置
    2. 万向节    —— 12 度夹角下的速度纹波与平均比
    3. Oldham    —— 1:1 输出、盘心轨道半径、滑动幅值
    4. 容量竞争  —— 离合器容量 vs 制动转矩，谁在什么接合度下赢
    5. 一个周期  —— 相位表、负载停止时刻、打滑帧数
"""

import math
import sys
from pathlib import Path

REPO = str(Path(__file__).resolve().parents[3])
if REPO not in sys.path:
    sys.path.insert(0, REPO)

from experiments.MechanicalDrivetrainAssembly01.reusable import (  # noqa: E402
    CycleSchedule,
    Drivetrain,
    DrivetrainSpec,
    validate_drivetrain,
)

spec = DrivetrainSpec()
drive = Drivetrain(spec=spec)


def hr(title):
    print("\n" + "=" * 68)
    print(title)
    print("=" * 68)


# ---------------------------------------------------------------- 1. 布局
hr("1. 布局")
print(f"轴线夹角 alpha          : {spec.alpha_deg:.1f} deg")
print(f"下游轴线单位向量        : ({spec.axis[0]:.6f}, {spec.axis[1]:.6f}, {spec.axis[2]:.6f})")
print(f"横向单位向量 perp       : ({spec.perp[0]:.6f}, {spec.perp[1]:.6f}, {spec.perp[2]:.6f})")
print(f"总长                    : {spec.summary['total_length_m']:.4f} m")
for name, s in spec.stations.items():
    print(f"  {name:<14s} s = {s * 1000:8.2f} mm")
print(f"Oldham 轴心偏置 e       : {spec.summary['oldham_offset_mm']:.1f} mm")
print(f"下游轴心相对上轴偏移     : (perp 方向) {spec.offset_m * 1000:.1f} mm  <- 只在这里发生一次偏移")

# ------------------------------------------------------------ 2. 万向节
hr("2. 万向节（12 度夹角）")
uj = spec.summary["uj"]
print(f"瞬时比 min / max        : {uj['ratio_min']:.6f} / {uj['ratio_max']:.6f}")
print(f"  = cos(alpha) / sec(alpha): {math.cos(spec.alpha_rad):.6f} / {1 / math.cos(spec.alpha_rad):.6f}")
print(f"max 出现在 theta        : {uj['ratio_max_theta_deg']:.1f} deg")
print(f"一圈平均比              : {uj['average_ratio_per_rev']:.9f}")
print("-> 平均是 1，但瞬时不是 1；下游的离合器输入转速因此带 2 倍频纹波。")
for theta_deg in (0.0, 45.0, 90.0):
    ratio = drive.uj.ratio(math.radians(theta_deg))
    print(f"   theta={theta_deg:5.1f} deg  ratio={ratio:.6f}  "
          f"clutch_in_speed={drive.clutch_input_speed(6.0, math.radians(theta_deg)):.6f} rad/s")

# -------------------------------------------------------------- 3. Oldham
hr("3. Oldham（e = 8 mm）")
old = spec.summary["oldham"]
print(f"速比                    : {old['speed_ratio']:.1f}（平行轴，同向）")
print(f"盘心轨道半径            : {old['orbit_radius_m'] * 1000:.3f} mm = e/2")
print(f"盘心公转频率比          : {old['orbit_frequency_ratio']:.1f}（2 倍频，位置周期 pi）")
print(f"两向滑动幅值            : {old['slide_amplitude_m'] * 1000:.3f} mm = e")
print(f"峰值滑速                : {old['peak_slide_speed_m_per_rad'] * 1000:.3f} mm/rad")
print(f"槽宽 / 所需槽长         : {old['slot_width_m'] * 1000:.3f} / {old['required_slot_length_m'] * 1000:.1f} mm")
for theta_deg in (0.0, 45.0, 90.0, 180.0):
    phi = math.radians(theta_deg)
    print(f"   phi={theta_deg:5.1f} deg  slide_in={drive.oldham.slide_input(phi) * 1000:+.3f} mm"
          f"  slide_out={drive.oldham.slide_output(phi) * 1000:+.3f} mm")

# ------------------------------------------------------- 4. 容量竞争
hr("4. 离合器容量 vs 制动转矩")
cap = drive.torque_capacity(1.0)
brake = drive.brake_torque()
print(f"离合器容量（接合 100%）  : {cap:.3f} N*m  (z={spec.summary['clutch']['friction_faces']}, "
      f"mu={spec.summary['clutch']['mu']}, F={spec.summary['clutch']['clamp_force_n']:.0f} N)")
print(f"制动转矩（两侧）         : {brake:.3f} N*m  (mu={spec.summary['brake']['mu']}, "
      f"F={spec.summary['brake']['clamp_force_n']:.0f} N)")
print(f"制动能赢的接合度阈值     : {drive.brake_wins_below() * 100:.3f}%")
print("-> 阈值是算出来的，不是脚本里写死的：接合度低于它，负载才会真的慢下来。")

# ---------------------------------------------------------- 5. 一个周期
hr("5. 一个周期（2.5 s）")
schedule = CycleSchedule()
for row in schedule.phase_table:
    print(f"   {row['phase']:<8s} {row['start_s']:.2f} .. {row['end_s']:.2f} s"
          f"  ({row['end_s'] - row['start_s']:.2f} s)")

result = drive.run(2.5, dt=5e-4)
stalled = [s for s in result.states if s.phase == "brake" and s.omega_load == 0.0]
slip = [s for s in result.states if s.slip > 1e-9]
print(f"采样点                  : {len(result.states)}  (dt = 5e-4 s)")
print(f"打滑采样点              : {len(slip)}")
print(f"制动相内停住时刻        : {stalled[0].t:.3f} s" if stalled else "制动相内未停住")
print(f"周期末负载转角          : {math.degrees(result.states[-1].theta_load):.3f} deg")
print(f"周期末电机转角          : {math.degrees(result.states[-1].theta_motor):.3f} deg")
peak = max(s.omega_load for s in result.states)
print(f"负载峰值角速度          : {peak:.6f} rad/s（= 电机的 6.0 x 万向节峰值 {uj['ratio_max']:.6f}）")

# ------------------------------------------------------------- 自检
hr("自检")
report = validate_drivetrain(spec=spec)
tot = report["summary"]
print(f"{tot['total']} 项检查: {tot['pass']} PASS / {tot['fail']} FAIL")
print("分组: " + ", ".join(f"{k} {v['pass']}/{v['total']}" for k, v in report["groups"].items()))

print("\nMINIMAL_EXAMPLE_OK")