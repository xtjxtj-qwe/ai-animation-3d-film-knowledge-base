# Planetary reusable modules

These modules are pure Python 3.10+ standard-library code. They do not import
Blender, do not reference the original `.blend`, and do not use absolute paths.

## Coordinate / units

- 2-D `X-Z` plane; `Y` is thickness.
- Lengths in metres; angles in radians unless a field ends in `_deg`.
- Positive angular velocity is CCW.

## Import

```python
from planetary_geometry import PlanetaryGearSet, ExternalGear
from planetary_kinematics import PlanetaryKinematics, PlanetaryState
from planetary_validation import validate_planetary
```

When this directory is not on `sys.path`, add it explicitly:

```python
import sys
sys.path.insert(0, r"<path-to>/MechanicalPlanetaryGear01/reusable")
```

## PlanetaryGearSet

```python
PlanetaryGearSet(
    module_m=0.020,
    sun_teeth=20,
    planet_teeth=20,
    ring_teeth=60,
    planet_count=3,
    planet_angles_deg=(0.0, 126.0, 234.0),
    pressure_angle_deg=20.0,
    addendum_coeff=1.0,
    dedendum_coeff=1.25,
    ring_band_m=0.04,
)
```

Construction raises `ValueError` when:

- `Zr != Zs + 2Zp`;
- any tooth count is below 6;
- `planet_teeth` is odd (this phase convention needs an even planet);
- the explicit angle list length does not equal `planet_count`.

Useful properties:

- `center_distance_m` = `m*(Zs+Zp)/2`
- `ring_pitch_radius_m`, `ring_tip_radius_m`, `ring_root_radius_m`
- `planet_placements` (angle + phase)
- `planet_centers_m()`
- `sun.profile_points()`, `planets[i].profile_points()`
- `ring_profile_points()`, `ring_outer_points()`
- `summary()`
- `is_equal_spacing`, `assembly_integer_condition`

`ring_profile_points()` is an **illustrative** internal outline with reduced
tooth thickness and shortened tip radius, not a standard internal involute hob
profile. Do not use it for contact-strength or manufacturing analysis.

## PlanetaryKinematics

```python
kin = PlanetaryKinematics(gears)
state = kin.ring_fixed(omega_sun=1.0)   # A
state = kin.sun_fixed(omega_ring=1.0)   # B
state = kin.carrier_fixed(omega_sun=1.0) # C

state.omega_sun_rad_s
state.omega_ring_rad_s
state.omega_carrier_rad_s
state.omega_planet_rad_s
kin.willis_residual(state)
```

Ratios:

- `ratio_carrier_to_sun_ring_fixed()`
- `ratio_carrier_to_ring_sun_fixed()`
- `ratio_ring_to_sun_carrier_fixed()`

Sampling:

```python
sample = kin.sample(state, time_s=2.0)
# sun_angle_rad, ring_angle_rad, carrier_angle_rad,
# planet_centres, planet_angles_rad, willis_residual
```

The returned angles are rigid rotations relative to the t=0 pose. The gear
profiles already include their tooth phase; do not add `180/Zs` or `180/Zr`
again in a downstream renderer.

## Validation

```python
result = validate_planetary(
    gears,
    interference_steps=24,
    allow_non_equal_spacing=False,
)
```

Returns a dictionary with:

- `checks` — named booleans (tooth relation, centre distance, phase, spacing,
  self-intersection, Willis, ratios, directions);
- `states` — A/B/C states;
- `phase_errors` — per planet sun/ring gap errors;
- `interference_scan` — max point-in-polygon overlaps at sampled phases;
- `details` — dimensions, self-intersection counts, radius errors.

A group with `(Zs+Zr)/3` non-integer must be called with
`allow_non_equal_spacing=True`; the result still keeps
`equal_spacing=False` so the limitation is not hidden.

## Minimal example

```powershell
cd experiments\MechanicalPlanetaryGear01
python reusable\examples\minimal_example.py
```

Expected final line: `MINIMAL_EXAMPLE_OK`.

## Limits

- rigid kinematics only; no contact, load, friction, inertia, compliance;
- no standard internal involute tooth profile;
- 2-D point-in-polygon interference sampling is not a substitute for a
  conjugate contact solver;
- no claim of engineering qualification or manufacturing readiness.
