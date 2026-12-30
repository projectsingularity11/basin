# BASIN research branch

Recoverable starting point 64deb02, local branch baseline/pre-hydraulics. Initial 24 Vitest checks passed. Development branch research/basin-hydraulics.

1. Audit sources, storage and routing. Replace fixed transfer coefficient, verify invariants and report sensitivity.
2. Verify library coverage and datum. Keep historical analysis separate from hypothetical storms.
3. Expose objective, alternatives, site effects and risk transfer. Preserve constraints and export inputs.
4. Replace the disconnected lab illustration with direct terrain inspection. Keep Expeditions intact. Inspect desktop and mobile.
5. Run automated checks, review production risks, publish verified changes and check deployment.

## Baseline audit

Next rewrites serve the entrance and expeditions from public/reference. The entrance uses a colored emphasis element under an editorial stylesheet. Next app tools use a separate shared shell. Provider retains the active inputs and run in memory. Saved inputs are local to the browser. Earth fetches USGS resampled elevations or Copernicus surface samples through fixed-host API routes. Synthetic surfaces use seeded perturbations. See docs/FLOOD_STUDY.md for original coverage.

The original laboratory ran synchronously inside a timer. Study and Optimize used workers. The original lab surface averaged only two diagonal samples per corner, ignoring the other two. The rendered height could mismatch the picked value. Pointer-down also placed a selection on orbit. Detention rings misrepresented clipped square treatment areas. The 2D elevation scale used absolute height divided by maximum, obscuring relief. Comparison always called the terrain synthetic, even for geographic runs.

The comparison baseline removed interventions but retained user elevation edits. The search preselected up to twelve centers with contributing area and ponding, then ranked the minimum aggregate peak reduction across two storms. It could miss local impacts. Checking only the center grade could allow a steep footprint. Permeability was unpriced, while the lab assigned placeholder dollar values. The solver tracked whole-grid volume, not observed local flood risk. The minute hydrographs could miss step peaks. A low volume residual verifies accounting alone.

## Release report

The original [routing audit](scientific/baseline-audit.md) found a fixed 0.08 m/s transfer coefficient and a 45% donor cap. The replacement integrates a signed discharge across each face under pressure slope and Manning friction, retaining local acceleration. Adaptive steps, donor limits, dry handling and explicit error checks support bounded, low-speed experiments. Corner cells drain across both open faces. The lab and comparison jobs run outside the render thread. [Equations, units, assumptions and controls](METHODOLOGY.md) and the [source matrix](research/evidence-matrix.md) describe the decision and alternatives.

The [library pilot](pilot/barbara-bush-library.md) now has [six documented terrain extracts](geospatial/library-terrain.md) covering squares from 160 to 3,220 m wide. The largest includes a one-mile radius. Averages range from 5 to 100.625 m per model cell. The 1 m raster and fine relief texture cannot establish depth accuracy. At 480 m, two terrain vintages differed by 64 mm mean absolute elevation, with a maximum 815 mm. This includes possible real changes and processing differences. Neither raster is ground truth for the other.

[Verification and validation record](validation/verification.md) includes analytical cases, a failed time refinement check and its correction, 16 refinement runs, 6 pilot balances, 4 EPA SWMM comparisons and four historical discharge windows. Maximum absolute final residual across the pilot widths was below 1.27 × 10⁻⁷ m³. No 2D professional engine comparison or holdout field validation has been completed. No real-world prediction error or improvement over the old solver is established.

## Visual walkthrough

[Previous laboratory](screenshots/before.webp) · [Terrain](screenshots/pilot.webp) · [Storm](screenshots/water.webp) · [Site search](screenshots/whale.webp) · [Methods](screenshots/deep.webp)

The entry heading uses the site's uniform display treatment. Expedition scenes were left intact. The other tools use the original rigged whale, manta and whale shark with a school of fish, a procedural deep-sea anglerfish, animated lighting and scroll and pointer response. These are artistic scenes. Pause, reduced motion and hidden-page handling limit animation. Software renderers use lower resolution. Hardware frame rate and photorealism are unverified.

Start with the storm controls, then inspect results and diagnostics. Rotate the elevation mesh, switch to plan, compare a cell with the map, change treatments, and inspect the baseline/proposal divider and differences. The depth key has equal visual intervals for 0, 50 and 250 mm. It expands the shallow range. Deeper values saturate visually and remain in the inspector. Light and transparency affect colors outside the quantitative view. Coarse boundaries, sparse contextual buildings and missing utility data preclude site design.

## Reproduction and release controls

Use Node 24, npm ci, npm run typecheck, npm run lint, npm test, npm run build, npx playwright install chromium and npm run test:e2e. The live browser test requires OpenFreeMap, Photon and USGS. Provider connectivity is separate from the offline tests. The library raster, scenario and budgets can be used without provider requests. The browser caches saved work locally. Export important inputs before changing site or browser.

No paid services, account credentials, hosted model queue or new environment secrets are required. Check npm audit --omit=dev. Native OrbitControls replace the only Drei import, removing the cross-env and cross-spawn chain. Keep the last known release at 64deb02 for rollback. Revert the release commit on main or restore the previously verified deployment. Keep original exports because numerical behavior has changed.

## Work still needed, in order

1. Survey thresholds and cross-sections, reconcile datums, identify upstream contributions and obtain authorized drainage plans. Collect time-aligned rainfall, tailwater and independent flood observations.
2. Evaluate full shallow-water routing and sewer coupling with surveyed data. Test dam-break propagation, steep terrain, obstacle bypass, mesh refinement and independent hydraulic reference cases. Calibrate and then test frozen parameters on different events and locations.
3. Test real parcels and constructible designs with local engineers. Assess downstream stages, maintenance, ownership, utility conflicts, costs and regulations. Idealized storage and permeability patches do not represent rated outlets, culverts or floodwalls.
4. Larger progressive meshes, aerial imagery, explicit velocity inspection, cross-sections, georeferenced raster export and physical device performance tests remain open. No claims of regulatory readiness, certified accuracy or library partnership.

## Pilot decision

The [370-run sensitivity experiment](validation/verification.md#does-a-site-ranking-survive-plausible-changes-to-inputs) produced three different leading cells when roughness changed. No design has a robust case for construction from this evidence. Start a discussion with the [collaboration brief](pilot/barbara-bush-library.md). The immediate opportunity is supervised measurement and education.

## Test record

Forty-two Vitest checks in seven files passed together. Two further [overlay checks](../tests/overlay.test.ts) passed separately, covering inverse projection at six widths, shared vertices, clipped treatments and unscaled depth. Import checks caught a difference between historic two-corner bounds and the current four-corner envelope. The validator now accepts either representation when the projected extent and EPSG code match the model. TypeScript and ESLint passed. The production dependency audit reported zero known vulnerabilities after removal of Drei.

The Chromium checks use SwiftShader. The live-provider journey reached the comparison screen but hit its original timeout during screenshot capture. It passed with a longer allowance. The original reference decoders failed with the installed Three.js. The new headers load compatible Draco and Basis decoders on their own paths. Check the supporting [notices](../THIRD_PARTY.md). Browser tests measure functionality, not a frame-rate guarantee.

All six Chromium journeys passed in one 7.8-minute run against the local production build. These included the live place search and USGS request, intervention and comparison, saved study round trip, pilot and cancellation, error fallback, keyboard navigation, 390/768/1024/1440 px layouts and an automated accessibility check on the mobile lab settings. The full suite used reduced motion. After the late changes to depth colors, import compatibility and site feedback, a second production build succeeded. Normal-motion checks on that build include [orbit and cell picking](screenshots/detail.webp) and [mobile storm results](screenshots/mobile.webp).

Both library browser journeys passed again on the final build, including worker progress, saving and reopening, CSV export, playback, targeting and cancellation. The live 3D [whale shark](screenshots/compare.webp) and [manta](screenshots/manta.webp) scenes rendered and responded to pause.
