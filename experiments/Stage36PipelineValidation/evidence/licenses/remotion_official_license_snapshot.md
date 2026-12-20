# Official License Evidence Snapshot — Remotion and Companions

Fetched on 2026-12-20 (Asia/Shanghai, UTC+8) for `TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01`.

This file records what the official documents and the installed package license files say. It is an engineering provenance record, **not legal advice**. Eligibility for the Remotion Free License vs. Company License depends on the legal entity that uses Remotion; the entity must confirm eligibility before production/commercial use.

## 1. Official URLs consulted

| Topic | Official URL | Status at capture |
|---|---|---|
| Licensing landing / Free vs Company | https://www.remotion.dev/license | Fetched |
| License and terms (v4) | https://www.remotion.dev/docs/license | Fetched in earlier preflight; see also v4 terms below |
| Terms and Conditions (v5, upcoming) | https://www.remotion.dev/docs/terms | Fetched; page states it takes effect on Remotion 5.0 |
| Terms and Conditions (v4.0, current 4.x) | https://www.remotion.dev/docs/terms-4-0 | Fetched |
| Pricing | https://www.remotion.dev/docs/license/pricing | Fetched (page last updated Dec 19, 2026) |
| License FAQ | https://www.remotion.dev/docs/license/faq | Fetched |
| 5.0 license changes | https://www.remotion.dev/docs/license/5-0-changes | Fetched (last updated Dec 11, 2026) |
| Repository LICENSE.md | https://raw.githubusercontent.com/remotion-dev/remotion/main/LICENSE.md | Referenced; local copy from installed 4.0.550 package: `remotion_4.0.550_LICENSE.md` |
| @remotion/three docs | https://www.remotion.dev/docs/three | Fetched |
| ThreeCanvas docs | https://www.remotion.dev/docs/three-canvas | Fetched (last updated Dec 16, 2026) |

## 2. Remotion license — actual status

- Remotion is **not OSI open-source software** under the Remotion License. The official Terms (v5, upcoming) state: “Remotion is not open-source software according to the Open Source Initiative (OSI) definition. Instead, it operates under a proprietary license called the Remotion License.” The installed `remotion@4.0.550`, `@remotion/cli@4.0.550`, `@remotion/renderer@4.0.550` `package.json` license fields are **`SEE LICENSE IN LICENSE.md`**, and each installed package bundles the same 2,849-byte `LICENSE.md` (SHA-256 `53e92b6560f26f9d913a8ac97e4861e013c99ee9164fa0b11c25d8a02672fc09`, copies stored in this directory).
- Installed 4.0.550 `LICENSE.md` (verbatim key clauses):
  - Eligibility: “You are eligible to use Remotion for free if you are: an individual; a for-profit organization with up to 3 employees; a non-profit or not-for-profit organization; evaluating whether Remotion is a good fit, and are not yet using it in a commercial way”.
  - Allowed: “Permission is hereby granted, free of charge, to any person eligible for the "Free License", to use the software non-commercially or commercially for the purpose of creating videos and images and to modify the software to their own liking...”
  - Disallowed: “It is not allowed to copy or modify Remotion code for the purpose of selling, renting, licensing, relicensing, or sublicensing your own derivate of Remotion.”
  - Company License: “You are required to obtain a Company License to use Remotion if you are not within the group of entities eligible for a Free License.”
- Official FAQ (captured 2026-12-20):
  - Free License eligibility: individual (personal or commercial), organization/team up to 3 people, non-profit/not-for-profit, or evaluation not yet commercially using it.
  - “Does the Free License have restrictions in functionality? No. There is no difference in functionality between the Free License and Company License.”
  - “No Seat is needed for: AI agents. Only the people using them need a Seat.” (relevant to AI-assisted coding; not a license exemption for the using entity).
  - “You don't have to contact us to use Remotion under the Free License. You also don't need a Remotion account to use the Free License.”
  - Automation under Free License is allowed: “Under the Free License, you can automate any number of renders locally or in the cloud.”
  - Commercial use under Free License is allowed subject to the restrictions above; the Free License does **not** permit selling/renting/relicensing Remotion itself or offering a service where end-users upload their own Remotion code for rendering.
- Official pricing / Company License (captured 2026-12-20; page last updated 2026-12-19):
  - Free License: individuals and companies up to 3 people, “All features included”, “Unlimited commercial use” (terms apply).
  - Company License is required if ineligible for Free License. Pricing shown: **Remotion for Automators** `$0.01 per render`, `$100/mo minimum`; **Remotion for Creators** `$25/mo per seat`; **Enterprise License** starting at `$500 per month`.
- Upcoming 5.0 changes (captured 2026-12-20): if upgraded to 5.0, the 5.0 terms apply; contractors and founders count toward headcount; Automators must set up usage reporting/telemetry. Staying on 4.0 remains permitted per the page: “If you don't want to accept these changes, you can stay on Remotion 4.0, or you must stop using Remotion.” This task locks **4.0.550**; no upgrade to 5.0 was performed.
- Paid features/add-ons and account-gated services: the validated pipeline uses only the local open CLI pipeline (`remotion render/still/versions`) on the Free-License-eligible evaluation path; it does not use Lambda, Cloud Run, Player embedding, Remotion Studio account services, or any separately sold component. No paid account, key, or subscription was needed or configured. If Stage36 later uses paid features/add-ons or is executed by an ineligible entity, a Company/Enterprise License or separate add-on purchase must be obtained — this report does not claim those are free.

## 3. Package-by-package license facts (installed 4.0.550 set)

| Package | Installed version | `package.json` license | Local license evidence | Engineering interpretation |
|---|---|---|---|---|
| `remotion` | 4.0.550 | `SEE LICENSE IN LICENSE.md` | `remotion_4.0.550_LICENSE.md` | Proprietary Remotion License; Free License only for eligible users, otherwise Company License |
| `@remotion/cli` | 4.0.550 | `SEE LICENSE IN LICENSE.md` | `remotion_cli_4.0.550_LICENSE.md` | Same Remotion License |
| `@remotion/renderer` | 4.0.550 | `SEE LICENSE IN LICENSE.md` | `remotion_renderer_4.0.550_LICENSE.md` | Same Remotion License |
| `@remotion/three` | 4.0.550 | `MIT` | No top-level LICENSE file in package; `package.json` + `all_installed_license_metadata.json`; official docs page | Integration package metadata declares MIT; it peer-depends on `remotion@4.0.550`, so Remotion runtime use is still governed by the Remotion License. Do not infer that Remotion core is MIT/free-for-all from this package. |
| `react` | 18.3.1 | `MIT` | `react_18.3.1_LICENSE.txt` (1,086 bytes) | MIT |
| `react-dom` | 18.3.1 | `MIT` | `react-dom_18.3.1_LICENSE.txt` (1,086 bytes) | MIT |
| `three` | 0.160.0 | `MIT` | `three_0.160.0_LICENSE.txt` (1,081 bytes) | MIT |
| `@react-three/fiber` | 8.18.0 | `MIT` | No LICENSE file in installed package; `package.json` + `all_installed_license_metadata.json` | MIT; peer range requires React `>=18 <19` and three `>=0.133`, satisfied by React 18.3.1 / three 0.160.0 |
| `typescript` | 5.6.3 | `Apache-2.0` | `typescript_5.6.3_LICENSE.txt` (9,197 bytes) | Apache-2.0 (dev tool) |
| `@types/react`, `@types/react-dom`, `@types/three` | 18.3.12 / 18.3.1 / 0.160.0 | `MIT` | `package.json` metadata | MIT dev typings |
| `@remotion/licensing` (transitive via CLI/renderer) | 4.0.550 | see lockfile/package metadata | bundled in `node_modules`; dependency tree | Remotion License governs Remotion packages; no paid account configured |

## 4. Project-specific eligibility judgment (engineering, not legal advice)

- This task is an **internal technical validation / evaluation** performed for the project owner, not a commercial distribution or resale of Remotion itself. The validated use (local CLI renders of a 12-second technical sample) falls within the Free License evaluation/individual path described by the official terms, provided the using entity is an individual or an organization of at most 3 people (or otherwise qualifies).
- **Condition / blocker for Stage36 production:** If Stage36 is executed by or for an organization with 4+ people (counted per the applicable 4.0/5.0 rules) or any other entity not eligible for the Free License, a Company/Enterprise License must be purchased before such use. The license evidence is verified; entity eligibility is an explicit Stage36 governance gate, not silently assumed.
- No Remotion source was sold, rented, sublicensed, or offered as a rendering service for third-party Remotion code. The test MP4 is a technical validation sample, not a Stage36 course deliverable.
- The test project's own code is project-internal validation code; it is not presented as MIT-licensed Remotion itself.