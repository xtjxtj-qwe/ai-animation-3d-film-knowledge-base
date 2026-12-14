# MechanicalRackPinion01 reusable modules

Pure-Python standard rack-and-pinion geometry and kinematics. Units: metres and radians unless a name ends in `_deg`.

## Modules

### `rack_geometry.py`

Defines `PinionGear`, `Rack` and closed 2-D X-Z outlines.

```python
from rack_geometry import PinionGear, Rack

pinion = PinionGear(module_m=0.02, teeth=20, pressure_angle_deg=20.0, phase_deg=-90.0)
rack = Rack(module_m=0.02, length_m=1.25)
pts_p = pinion.profile_points(flank_samples=10, tip_samples=5, root_samples=5)
pts_r = rack.profile_points()
```

Key properties:

| Object | Property | Meaning |
|---|---|---|
| `PinionGear` | `pitch_radius_m` | `r = m z / 2` |
| `PinionGear` | `base_radius_m` | `rb = r cos α` |
| `PinionGear` | `addendum_radius_m` | `ra = r + m` |
| `PinionGear` | `root_radius_m` | `rf = r - 1.25m` |
| `PinionGear` | `tip_land_angle_rad()` | 齿顶 land 角宽 |
| `PinionGear` | `tip_space_angle_rad()` | 齿顶间空隙角宽 |
| `Rack` | `pitch_m` | `p = πm` |
| `Rack` | `length_m` | 自动吸附到偶数齿距 |
| `Rack` | `tooth_centers` | 齿中心列表 |
| `Rack` | `tip_half_width_m` | 齿顶半宽 |
| `Rack` | `root_half_width_m` | 齿根半宽 |
| `Rack` | `body_bottom_m` | 齿条实体底边 |

The rack outline starts at a gap centre on both ends, because the length is snapped to an even number of pitches. Default `phase_offset_m=None` gives tooth centres at `p/2 + k p`, i.e. a gap at `x=0`.

`PinionGear` root below the base circle is a radial/arc approximation, not a trochoid. `Rack` root corners are simplified straight/arc transitions.

### `rack_motion.py`

```python
from rack_motion import standard_rack_pinion
pair = standard_rack_pinion(0.02, 20, 1.25)
pair.center_height_m          # 0.2
pair.pitch_m                  # 0.062831853
pair.rack_displacement(theta) # r*theta
pair.rack_velocity(omega)     # r*omega
pair.sample(theta, omega)     # dict
pair.sample_cycle(96, omega)  # 97 samples including endpoint
```

Default assembly:

- pinion centre `(0, r)`;
- rack pitch line `z=0`;
- pinion phase `−90°`;
- positive `theta` → positive rack X.

`standard_rack_pinion()` rejects a pinion whose phase is not `−90°` because the visual phase convention would be broken.

`RackPinionPair` also rejects a pinion/rack pair whose pressure angle, addendum coefficient or dedendum coefficient differs. Module mismatch is rejected as before. The error is raised at construction time, before any geometry or animation is generated.

`sample()` returns two independent direction flags:

| Field | Meaning |
|---|---|
| `displacement_positive_x` | `x > 0`: current displacement points to +X |
| `velocity_positive_x` | `v > 0`: instantaneous velocity points to +X |

They intentionally differ at a reversal: the rack can still be at +X while moving back toward the origin. The old field `direction_positive_x` was removed because it conflated position with velocity.

### `rack_validation.py`

```python
from rack_validation import validate_pair
result = validate_pair(pair, omega_rad_s=1.5707963267948966, interference_steps=36)
```

Returns:

- `center_height_error_m`
- `pitch_m`
- `x_errors_m`, `v_errors_m_s`
- `self_intersections` (pinion/rack)
- `phase_errors`
- `interference_scan` records
- `checks`, `passes`

`interference_scan()` is a 2-D point-in-polygon solid-overlap screen around the pitch line. It is not a tooth-contact solver.

## Dependencies

- Python 3.10+ (tested 3.13.16)
- No third-party package
- Blender only for scene/renders; modules do not import `bpy`

## Minimal example

```powershell
python reusable/examples/minimal_example.py
```

Actual expected ending: `MINIMAL_EXAMPLE_OK`. The script also runs an alternate `m=0.03, z=18` case and writes `examples/minimal_example_result.json`.

## Use in another project

```python
import sys
sys.path.insert(0, r"<path-to>/experiments/MechanicalRackPinion01/reusable")
from rack_motion import standard_rack_pinion

pair = standard_rack_pinion(0.02, 20, 1.25)
pts_p = pair.pinion.profile_points()
pts_r = pair.rack.profile_points()
```

Place the pinion at `(0, 0, r)` and the rack at `(0, 0, 0)`, then:
- rotate pinion by `-theta` around the normal to the tooth plane;
- translate rack by `r*theta` along X.

Do not scale one part without scaling the other: module, pitch, and centre height are coupled.

## Known limitations

- no real contact, load, friction, backlash, guide clearance, inertia or reverse-drive dynamics;
- rack root is simplified;
- only standard 20° spur rack/pinion;
- no helical, profile-shifted, internal or non-standard rack;
- interference scan is a discrete screen;
- rack length is finite and must cover the intended stroke;
- no manufacturing tolerance or CAD-grade inspection.
