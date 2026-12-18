# --scene export variant (Stage B, preserved raw evidence)

This directory preserves the **first real Sculta 0.4.7 execution** of Stage B, which used the
Stage A `run_local.ps1` command with `--scene`.

- Command: `node <sculta.mjs> eval --strict --json --critique --scene --out bearing_housing.glb bearing_housing.sculta`
- Result: exit 0, `ok:true`, GLB 93168 B, SHA256 `37f4a07e3efeba79cef21e7f08ad195a750b25f84dda4a6dd430f779d3074e2d`.
- Sculta stderr warning: `--scene includes 5 consumed helper part(s) [base, body, rib_l, rib_r, support]`.
- The GLB therefore contains **6 meshes**; the frozen `check_geometry.mjs` reads `meshes[0]`
  (`base`) and could not observe the body/bore/rib geometry of the assembled housing.
  Frozen checker result on this variant: overall `NOT_TESTED`, 21 OBSERVED / 6 NOT_TESTED / 0 FAIL.

These files are kept unchanged as raw evidence and diagnosis material. They are **not** the
formal Stage B export. The formal export omits `--scene` so that the final `housing` solid is the
single exported mesh, which is the frozen single-solid deliverable; see `../raw/sculta/` and
`../run_meta.json` (`scene_flag=false`, with reason). No file here was edited to manufacture a pass.
