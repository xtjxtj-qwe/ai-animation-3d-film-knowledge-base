# Belt drive reusable modules

Pure Python standard-library modules; no Blender and no original-scene paths.

## Units / coordinates

- `X-Z` plane, metres.
- Pulley A at `(0,0)`, radius `R1`; pulley B at `(C,0)`, radius `R2`.
- Positive angular velocity is CCW.

## Geometry

```python
from belt_geometry import make_belt_path

path = make_belt_path(
    radius_a_m=0.10,
    radius_b_m=0.20,
    center_distance_m=0.50,
    mode="open",          # or "crossed"
)
```

Raises `ValueError` if:

- open: `C <= |R2-R1|`;
- crossed: `C <= R1+R2`;
- radius <= 0 or unknown mode.

Properties:

- `length_m`, `pulley_a`, `pulley_b`, `center_distance_m`
- `alpha_rad`, `tangent_points` (`A_upper`, `A_lower`, `B_upper`, `B_lower`)
- `wrap_a_rad`, `wrap_b_rad`, `line_length_m`
- `segments` (two `ArcSegment`, two `LineSegment`)
- `point_at(s)`, `tangent_at(s)`, `sample(n)`, `closure_error_m()`
- `arc_lengths_m()`, `segment_lengths_m()`

`point_at(s)` wraps by total length. `s` increases in the path direction that
corresponds to CCW on pulley A for both modes.

`approximate_open_length(r1, r2, c)` is the classical approximate formula; use
it only for open belts and as a check, not as exact geometry.

## Motion

```python
from belt_motion import BeltDrive

drive = BeltDrive(path, omega_a_rad_s=2.0*3.141592653589793)
state = drive.state()
# state.omega_a_rad_s, omega_b_rad_s, belt_speed_m_s,
# ratio_signed, ratio_abs, direction

drive.belt_offset_m(time_s)
drive.marker_positions(offset_m, count=24)
drive.sample_markers(time_s, count=24)
```

`omega_b = +R1/R2 * omega_a` for open, `-R1/R2 * omega_a` for crossed.
`belt_speed_m_s` is the magnitude `|omega_a| * R1`.

## Validation

```python
from belt_validation import validate_belt, validate_belt_pair

result = validate_belt(0.10, 0.20, 0.50, "open", samples=720)
pair = validate_belt_pair(0.10, 0.20, 0.50)
```

`validate_belt` checks:

- closure;
- each tangent point lies on its pulley circle;
- each tangent line is perpendicular to the radius at both ends;
- tangent line length;
- tangent direction continuity at all four joins;
- path clearance from both pulleys;
- arc count and length sum;
- open approximate-length error (open only);
- no-slip speed magnitude and ratio sign;
- direction label and marker count.

It is a centreline geometry check, not a flexible-belt or contact solver.

## Minimal example

```powershell
cd experiments\MechanicalBeltDrive01
python reusable\examples\minimal_example.py
```

Expected final line: `MINIMAL_EXAMPLE_OK`.

## Limits

- no belt width, thickness, sag, tension, elasticity, slip or friction;
- no tensioner, idler, guide or multi-pulley path;
- crossed belt crossing is geometric; no 3D pass-over or wear;
- no contact pressure, power rating, efficiency, vibration or life.
