# Remotion License and Version Audit (WP-01)

Task: `TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01`  
Audit date: 2026-12-20 (Asia/Shanghai)  
Evidence directory: `evidence/licenses/`  
**This is an engineering provenance record, not legal advice.** License eligibility for production/commercial use must be confirmed by the actual using legal entity.

## 1. Conclusion

| Question | Finding |
|---|---|
| Is Remotion OSI open source? | **No.** Remotion core is source-available under the proprietary **Remotion License** (`remotion`, `@remotion/cli`, `@remotion/renderer` package.json: `SEE LICENSE IN LICENSE.md`). |
| Can it be used for free? | **Only if the user qualifies for the Free License:** an individual; a for-profit organization with **up to 3 employees**; a non-profit/not-for-profit; or a user evaluating it and not yet using it commercially. Commercial video/image creation is allowed under Free License for eligible users, subject to restrictions. |
| What if the user/entity does not qualify? | A **Company License** (or Enterprise) is required. Official pricing captured 2026-12-20: Automators `$0.01/render` with `$100/month` minimum; Creators `$25/month/seat`; Enterprise from `$500/month`. |
| Any functional difference Free vs Company? | Official FAQ: “No. There is no difference in functionality between the Free License and Company License.” |
| Additional paid add-ons/accounts? | **No paid feature, license key, or account was used or required for this validation.** The local CLI pipeline (`remotion versions`, `still`, `render`) ran fully offline from local packages under the Free-License evaluation/individual-owner path. Any separately sold add-ons/cloud services/paid features are outside this validation and would require their own entitlement; none were used. |
| Is `@remotion/three` MIT = Remotion free for all? | **No.** `@remotion/three@4.0.550` declares `MIT` in its package.json, but it peer-depends on `remotion@4.0.550`, and the Remotion runtime remains governed by the Remotion License. Do not describe Remotion as MIT or unconditionally free. |
| Selected version | **Remotion 4.0.550** (all Remotion packages aligned), React/ReactDOM **18.3.1**, `@react-three/fiber` **8.18.0**, Three.js **0.160.0**, TypeScript **5.6.3**. |
| Upgrade decision | **No blind upgrade.** 4.0.550 already matched all Remotion packages and passed actual npm/typecheck/render/decode tests; 5.0 would change headcount/telemetry terms. Stay on 4.0.550. |

## 2. Exact installed versions and package license fields

Machine-readable evidence: `evidence/runtime_versions.json`, `evidence/package_compatibility.json`, `evidence/licenses/all_installed_license_metadata.json`.

| Package | Installed version | `package.json` license field | Installed license file / evidence |
|---|---|---|---|
| `remotion` | 4.0.550 | `SEE LICENSE IN LICENSE.md` | `evidence/licenses/remotion_4.0.550_LICENSE.md` (2,849 bytes) |
| `@remotion/cli` | 4.0.550 | `SEE LICENSE IN LICENSE.md` | `evidence/licenses/remotion_cli_4.0.550_LICENSE.md` (2,849 bytes) |
| `@remotion/renderer` | 4.0.550 | `SEE LICENSE IN LICENSE.md` | `evidence/licenses/remotion_renderer_4.0.550_LICENSE.md` (2,849 bytes) |
| `@remotion/three` | 4.0.550 | `MIT` | No top-level LICENSE file in installed package; `package.json` metadata recorded in `all_installed_license_metadata.json` + official docs snapshot |
| `react` | 18.3.1 | `MIT` | `evidence/licenses/react_18.3.1_LICENSE.txt` (1,086 bytes) |
| `react-dom` | 18.3.1 | `MIT` | `evidence/licenses/react-dom_18.3.1_LICENSE.txt` (1,086 bytes) |
| `three` | 0.160.0 | `MIT` | `evidence/licenses/three_0.160.0_LICENSE.txt` (1,081 bytes) |
| `@react-three/fiber` | 8.18.0 | `MIT` | No LICENSE file bundled; `package.json` metadata recorded in `all_installed_license_metadata.json` |
| `typescript` | 5.6.3 | `Apache-2.0` | `evidence/licenses/typescript_5.6.3_LICENSE.txt` (9,197 bytes) |
| `@types/react`, `@types/react-dom`, `@types/three` | 18.3.12 / 18.3.1 / 0.160.0 | `MIT` | `package.json` metadata recorded in `all_installed_license_metadata.json` (dev typings only) |

The three installed Remotion core `LICENSE.md` copies are byte-identical 2,849-byte files. The local copies are archived as evidence; the exact installed package tree is reproducible from the committed lockfile (`npm ci` verified exit 0).

## 3. Official license terms (with sources)

Official snapshot with verbatim quotes and capture status: `evidence/licenses/remotion_official_license_snapshot.md`.

Sources fetched 2026-12-20:
- https://www.remotion.dev/license
- https://www.remotion.dev/docs/license
- https://www.remotion.dev/docs/terms (v5, upcoming; page says effective for Remotion 5.0)
- https://www.remotion.dev/docs/terms-4-0 (v4.0 terms)
- https://www.remotion.dev/docs/license/pricing (page last updated Dec 19, 2026)
- https://www.remotion.dev/docs/license/faq
- https://www.remotion.dev/docs/license/5-0-changes (page last updated Dec 11, 2026)
- https://raw.githubusercontent.com/remotion-dev/remotion/main/LICENSE.md (referenced; exact 4.0.550 installed copy archived)
- https://www.remotion.dev/docs/three and https://www.remotion.dev/docs/three-canvas (integration guidance)

### 3.1 Free License eligibility (4.0.550 `LICENSE.md` / FAQ)

- Eligible: **an individual** (personal or commercial), **a for-profit organization with up to 3 employees**, **a non-profit or not-for-profit organization**, or someone **evaluating whether Remotion fits and not yet using it in a commercial way**.
- Allowed for eligible users: use, reproduce, modify, distribute, and prepare derivative works of Remotion **for the purpose of creating videos and images**, including commercially.
- Restriction: “It is not allowed to copy or modify Remotion code for the purpose of selling, renting, licensing, relicensing, or sublicensing your own derivate of Remotion.” The FAQ also prohibits offering a service where end-users upload their own Remotion code for rendering.
- No Free License account needed: FAQ says no contact/account is required under the Free License; AI agents do not need a separate seat (the people using them still need seats where a seat count applies).
- Automated rendering under Free License is allowed: FAQ says any number of local/cloud renders can be automated for eligible users.

### 3.2 Company License / pricing (official pricing page, captured 2026-12-20)

| Plan | Price shown | When relevant |
|---|---|---|
| Free License | $0 for eligible users | Individuals; for-profit ≤3 people; non-profit; evaluation not yet commercial |
| Remotion for Automators (Company License) | `$0.01 per render`, `$100/month minimum` | Ineligible entity / usage; includes all features per page |
| Remotion for Creators (Company License) | `$25/month per seat` | Ineligible team members/creators |
| Enterprise License | Starting at `$500/month` | Enterprise terms |
| Paid add-ons/services | Not used / not purchased | The validated local CLI pipeline did not use any paid feature, cloud service or account-gated component |

### 3.3 Upcoming 5.0 changes (staying on 4.0)

Official 5.0-changes page (captured 2026-12-20): 5.0 terms count contractors and founders in headcount, add usage-reporting/telemetry for Automators, and state that users who do not accept 5.0 changes can stay on Remotion 4.0 or must stop using Remotion. **This task locks 4.0.550 and does not upgrade to 5.0.** If Stage36 later upgrades, the 5.0 terms must be re-audited.

## 4. Version compatibility and actual verification

- Chosen set matches `@remotion/three@4.0.550` peer requirements (`remotion 4.0.550`, `@react-three/fiber >=8.0.0`, `react/react-dom >=16.8.0`, `three >=0.137.0`) and `@react-three/fiber@8.18.0` peers (`react >=18 <19`, `three >=0.133`).
- Lockfile: `src/remotion/package-lock.json`, lockfileVersion 3, 317 package entries, SHA-256 `8878fc25089c2df91d457f3b5f591b51cf65fcb46fbd34a8c3b9a03ec94d60d0`; exact root versions (no carets).
- Actual runs under Node 22.23.2 / npm 10.9.8: `npm install` exit 0 (267 packages), `npm ci` exit 0 (267 packages), `npm ls --depth=0` exit 0, `remotion versions` exit 0 (“All packages have the correct version.”), `tsc --noEmit` exit 0, Remotion composition registered (`PipelineValidation`, 1920×1080, 30 fps, 360 frames), 360-frame H.264 render exit 0, full FFmpeg decode exit 0.
- `remotion --version` is not a valid CLI invocation here (returns usage, exit 1); the valid check is `node node_modules/@remotion/cli/remotion-cli.js versions`.
- Official ThreeCanvas integration: `@remotion/three` `<ThreeCanvas width height>` with `@react-three/fiber` and `useCurrentFrame()` is the documented integration path; our validation used exactly that (`src/remotion/src/PipelineValidation.tsx`). See `REMOTION_THREEJS_PIPELINE_REPORT.md` for frame/render evidence.

## 5. Project-specific license judgment (for this validation)

- This task is an **internal technical validation / evaluation** for the project owner, using local CLI rendering of a 12-second generic test scene; it is not resale/relicensing of Remotion and is not distribution of a Remotion derivative as a product. On the facts recorded here, it is treated as within the Free License evaluation/individual-owner path, subject to the using entity actually qualifying (individual or ≤3-person organization / qualifying non-profit / non-commercial evaluation).
- **Stage36 condition:** before any Stage36 production/commercial use, the using entity must confirm Free License eligibility under the applicable Remotion version. If it is a 4+ person organization or otherwise ineligible, a Company/Enterprise License must be purchased before such use. This condition is also recorded on ledger item `REM-LIC-001` in `ASSET_SOURCE_LEDGER.json`.
- The validation project's own code (registration, camera rig, QA scripts) is project-internal validation code, not a grant of MIT rights to Remotion itself. No Remotion source is sold, rented, sublicensed, or offered as a third-party rendering service.
- If Stage36 later uses paid features/add-ons/cloud services or upgrades to Remotion 5.x, a new license audit is required before that use.

## 6. Deliverable evidence map

| Evidence | File |
|---|---|
| Official terms snapshot (URLs, quotes, capture notes) | `evidence/licenses/remotion_official_license_snapshot.md` |
| Installed 4.0.550 Remotion License copies | `evidence/licenses/remotion_4.0.550_LICENSE.md`, `remotion_cli_4.0.550_LICENSE.md`, `remotion_renderer_4.0.550_LICENSE.md` |
| React/ReactDOM/three/TypeScript license texts | `evidence/licenses/react_18.3.1_LICENSE.txt`, `react-dom_18.3.1_LICENSE.txt`, `three_0.160.0_LICENSE.txt`, `typescript_5.6.3_LICENSE.txt` |
| Package license metadata (including packages with no LICENSE file) | `evidence/licenses/all_installed_license_metadata.json` |
| Runtime + compatibility probes | `evidence/runtime_versions.json`, `evidence/package_compatibility.json` |
| Install/typecheck/versions logs | `evidence/logs/npm_install_reverify.log`, `npm_ci_reproduction.log`, `remotion_typecheck.log`, `remotion_compositions.log`, `runtime_probe_stdout.log` |
| Actual render/decode evidence | `evidence/render_log.json`, `evidence/video_integrity.json`, `evidence/frame_validation.json` |
| Ledger item | `ASSET_SOURCE_LEDGER.json` → `REM-LIC-001` (status VERIFIED with license condition) |