# Verification and validation record

Use Node 24 and npm ci. Run npm test and inspect tests/hydraulics.test.ts, tests/engine.test.ts, tests/geography.test.ts, tests/watershed.test.ts, tests/target.test.ts, tests/resolution.test.ts and tests/reference-swmm.test.ts. To reproduce the tabulated simulation results use

    npx vitest run tests/resolution.test.ts tests/reference-swmm.test.ts --reporter verbose

## Verification

- Uniform impermeable plane, closed, 240 m square, 24² cells, one hour at 60 mm/h. Analytical storage 3456 m³, maximum depth 0.06 m. Report difference from SWMM below.
- Lake at rest with SWASHES parabolic hump max(0, 0.2 − 0.05(x−10)²), 50² cells at 0.5 m. At initial stages 0.5 and 0.1 m the maximum depth drift stayed below 10⁻¹² m after 200 steps of 0.1 s. One case has an exposed crest.
- Uniform channel equilibrium checks a single face at h = 0.2 m, slope 0.001 and n = 0.04. The implicit solve reproduced the Manning normal discharge to 13 decimal places. This does not establish whole-channel behavior.
- A 0.4 m ridge blocked a 0.2 m initial pool. A 0.6 m pool overtopped it in the 100-step test. This checks wetting, positivity and conservation only. No dam-break wave-speed accuracy is claimed.
- Integrated Horton loss under continuous excess rain, timed six-bin forcing, spatial losses, release, overlap footprint size and zero rain have regression tests. A target-cell test failed initially because the protected cell could be inside its treatment. Footprints are now excluded at screening time.

## Refinement experiment

[All sixteen runs](plane.csv) use the same 240 m square, open edges, flat bed, uniform 60 mm/h for one hour, losses 5 mm/h, n = 0.05 and no interventions. With a 1.25 s ceiling the 12, 16, 24 and 32 cell grids give peaks of 0.82398, 0.82171, 0.81827 and 0.81588 m³/s. The 12 to 32 change is about 1%. Peak flow decreases as resolution increases. This is grid sensitivity, with no established grid-independent reference solution.

The initial integrator truncated steps at output boundaries. On the 32 grid its 10 s ceiling produced 0.8159211 m³/s, closer to the 1.25 s result than the 2.5 s ceiling (0.8159898). The refinement criterion failed. Repartitioning each remaining interval into equal admissible steps removed the very short final-step artifact. With the unchanged criterion, the 32 grid now gives 0.8162596, 0.8162060, 0.8159898 and 0.8158817 m³/s for 10, 5, 2.5 and 1.25 s. For each tested grid the 2.5 s peak is closer to the 1.25 s peak than the 10 s peak. A ceiling is not a fixed step. These data cannot establish an asymptotic convergence order.

## Independent engine comparison

In a Python environment install swmm-toolkit==0.17.0 and run python scripts/validation/reference_swmm.py from the root. The driver runs the SWMM 5.2.4 binary on four variations of [the input deck](../../scripts/validation/plane.inp), rejects warning and error reports, and extracts [water budgets](swmm.json). The TypeScript test converts volumes to basin-equivalent millimeters and checks each term against SWMM's 0.001 mm report resolution. All four passed the half-unit rounding tolerance with a small floating-point allowance.

| One-hour experiment | Maximum absolute budget-term difference (mm) |
|---|---:|
| Impervious | 5.33 × 10⁻¹³ |
| Constant loss | 2.00 × 10⁻¹² |
| 20 dry, 20 intense, 20 dry minutes | 0.00033334 |
| Supply limited | 7.33 × 10⁻¹² |

These are lumped, no-runoff water budgets. They do not validate hydraulic fluxes, street depths, detention performance, the pipe network or actual events. No HEC-RAS or other external 2D solver was run. A next comparison should share a surveyed metric DEM, explicit exterior stage or closed walls, hyetograph, roughness, losses and initial state. Export equal-time depths and edge fluxes. Compare the same cells and time windows and retain dry cells.

## Library and historical evidence

The [six pilot runs](library.csv) use independent 32² domains with the same forcing as the refinement test. At 480 m the largest modeled depth anywhere in the square was 0.553 m and peak aggregate boundary flow was 2.85 m³/s. Neither describes the library entrance. Absolute final mass residuals were at most 1.27 × 10⁻⁷ m³ across all six domains. The test requires less than 10⁻⁹ of rainfall. Both spacing and boundaries vary with width, so comparing these maxima is not a convergence test.

Run python scripts/validation/usgs.py for approved [Cypress Creek daily data](cypress-creek.json). The maximum daily means were 6,830 ft³/s on May 26, 2015, 13,500 on April 20, 2016, 29,700 on August 28, 2017 and 3,760 on September 19, 2019. This station drains 285 square miles. A USGS continuous precipitation query for station 08069000 on August 26–27, 2017 returned no features. Do not treat missing rainfall as zero. These observations are regional context only. BASIN has no corresponding historical inflows, historical infrastructure, surveyed floor levels or independent depth observations. Consequently no event calibration, field MAE, peak error, inundation IoU, NSE, or accuracy percentage is available.

A pilot could calibrate on earlier events with reliable joint observations and evaluate untouched later events plus spatial holdouts. Report sample counts, signed bias, MAE, RMSE, peak timing and volume, along with depth-threshold intersection/union, false alarms and missed wet cells. Exclude unknown coverage explicitly and retain false positives. Hydrograph skill requires consistent catchments, timestamps and units. Report threshold sensitivity and confidence intervals only with adequate independent observations.

## Does a site ranking survive plausible changes to inputs?

Run `node scripts/validation/pilot.mjs` from the project after npm ci to regenerate [all 180 comparisons](pilot.csv). For each of five settings the script runs two baselines and 36 designs under both storms, totaling 370 simulations. Each run starts dry on the 480 m extract, with 15 m cells, open edges and one hour of 60 or 75 mm/h. The objective cell 528 is just southeast of the map center, chosen for reproducibility. It is **not** a surveyed building entrance. Screen at most 5,625 m² per treatment. Compare 300 and 600 m³ ideal detention and a 40 mm/h permeable patch without prices. The candidate shortlist is regenerated at each setting, so this tests the complete selection process, not a derivative holding all sites fixed.

| Manning n | Loss capacity (mm/h) | Designs flagged | Numerical leader by cell | Smaller peak reduction across storms (mm) |
|---:|---:|---:|---|---:|
| 0.05 | 5 | 15 | 531, detention | 0.0045 |
| 0.03 | 5 | 17 | 624, detention | 0.0017 |
| 0.08 | 5 | 12 | 432, detention | 0.0535 |
| 0.05 | 0 | 15 | 531, permeability | 0.0023 |
| 0.05 | 15 | 15 | 624, detention | 0.0051 |

The tiny differences are shown to audit the computation. The CSV selected field and the JSON recommended object identify the arithmetic leader among unflagged cases. **None supplies evidence for a construction site.** The default cell peaks were about 2.6 and 3.1 mm. Changing roughness changed the leading location. Changing infiltration also changed the leading intervention. The 1 mm warning in the interface is a reporting precaution. It does not imply that differences above 1 mm are significant. These scenarios have no assigned probabilities. No observed water level or surveyed drainage network establishes their field accuracy.
