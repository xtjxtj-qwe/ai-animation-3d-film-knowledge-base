# MechanicalGearPair01 reusable modules

Pure-Python, Blender-optional gear geometry and kinematics modules. All dimensions are in **metres** and all angles are in **radians** unless the name ends in `_deg`.

## Modules

### `gear_geometry.py`

Generates a standard external spur-gear outline in the local 2-D X-Z plane.

Main API:

```python
from gear_geometry import SpurGear, external_center_distance_m

g = SpurGear(
    module_m=0.02,
    teeth=20,
    pressure_angle_deg=20.0,
    addendum_coeff=1.0,
    dedendum_coeff=1.25,
    phase_deg=0.0,
)

pts = g.profile_points(flank_samples=10, tip_samples=5, root_samples=5)
```

| Input | Unit | Meaning |
|---|---|---|
| `module_m` | m | 模数，必须 >0 |
| `teeth` | — | 齿数，至少 6 |
| `pressure_angle_deg` | ° | 分度圆压力角，建议 20° |
| `addendum_coeff` | — | 齿顶高系数，默认 1.0 |
| `dedendum_coeff` | — | 齿根高系数，默认 1.25 |
| `phase_deg` | ° | 齿轮自身绕轴的初相位 |

Returned `profile_points()` is a list of `(x, z)` points in metres, closed by a duplicate last point. The outline is a true involute above the base circle; below the base circle it uses a radial segment and a circular root arc, **not** a trochoid.

Useful properties: `pitch_radius_m`, `base_radius_m`, `addendum_radius_m`, `root_radius_m`, `circular_pitch_m`, `tip_land_angle_rad()`, `tip_space_angle_rad()`, `undercut_risk()`.

### `gear_motion.py`

Nominal rigid-body kinematics for an external pair.

```python
from gear_motion import standard_external_pair
pair = standard_external_pair(module_m=0.02, driver_teeth=20, driven_teeth=30)
pair.center_distance_m      # 0.5
pair.ratio_abs              # 1.5 = z2/z1 = omega1/omega2
pair.driven_angle(theta1)   # signed negative angle
pair.ratio_omega(omega1)    # signed negative omega
pair.sample(theta1, omega1) # dict
pair.sample_cycle(96, omega1) # 97 samples including endpoint
```

`standard_external_pair()` requires an **even driven tooth count** because it uses the simple initial phase `180/z2` degrees. The driver is at `(-a/2, 0)`, driven at `(+a/2, 0)`.

`ExternalGearPair` now validates that the driver and driven gears share:

- module;
- pressure angle;
- addendum coefficient;
- dedendum coefficient;
- the simple visible phase convention.

Any mismatch raises `ValueError`; a pair with incompatible pressure angle or tooth proportions is never silently accepted.

Because the absolute-value pressure-angle interface is unsigned, the reported pressure angle stays in 0°–90°; it does not tell which side of the tooth carries the load.

### `gear_validation.py`

```python
from gear_validation import validate_pair, interference_scan
result = validate_pair(pair, omega_driver_rad_s=1.5707963267948966, interference_steps=36)
```

`validate_pair()` returns:

- `center_distance_error_m`
- `ratio_abs`, `expected_ratio`, `ratio_error`
- `driver_omega_rad_s`, `driven_omega_rad_s`, `direction_ok`
- `self_intersections` (driver/driven)
- `tip_land_deg`, `tip_space_deg`
- `phase_errors_deg`
- `interference_scan` records
- `checks`, `passes`

`interference_scan()` is a discrete **screen**, not a tooth-contact solver. It tests local profile points against the other gear's closed polygon at sampled phases.

## Dependencies

- Python 3.10+ (tested on 3.13.16)
- No third-party Python package required
- Blender is only needed for the scene builder and renders; the three modules import no `bpy`

## Run the minimal example

```powershell
python reusable/examples/minimal_example.py
```

It prints the A case, validates the pair, runs an alternate `m=0.03, z1=18, z2=24` case and writes `examples/minimal_example_result.json`. It does not depend on any absolute experiment path.

## Use in another Blender project

```python
import sys
sys.path.insert(0, r"<path-to>/experiments/MechanicalGearPair01/reusable")
from gear_motion import standard_external_pair

pair = standard_external_pair(0.02, 20, 30)
pts1 = pair.driver.profile_points()
pts2 = pair.driven.profile_points()
```

Build a mesh from `pts1/pts2` as an extruded closed outline. Rotate the driver by `-theta1` around the axis normal to the tooth plane and the driven by `-theta2`; do not change the phase unless you also revalidate the pair.

## Known limitations

- no real tooth contact, friction, backlash, inertia, spring, bearing or torque;
- root fillet is simplified;
- only even driven tooth counts in the convenience constructor;
- no profile shift, helical, internal, bevel or planetary gears;
- interference scan is a local point-in-polygon screen, not a contact solver;
- no manufacturing tolerance or CAD-grade tooth inspection.
