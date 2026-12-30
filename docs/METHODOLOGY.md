# BASIN local inertia v2

Read alongside the [audit](scientific/baseline-audit.md), [results](validation/verification.md) and [evidence matrix](research/evidence-matrix.md). The public summary is at /methodology. Inputs use scenario schema 1. Reopening an old configuration recomputes it with the current engine. Retain old exports and commit IDs if historical numerical identity matters.

## Domain and sources

The domain is a square of 12–32 cells per side. The lab defaults to a seeded synthetic valley. Each cell has width w in meters and area A = w². V is mobile volume, z is ground, H = z + V/A. Initial surface and detention stores are empty. Cell index increases east then south for geographic grids. Elevation edits apply before flow. No depression filling is used for hydraulic routing.

Each step adds rᵢ A Δt / 3,600,000 cubic meters, where rᵢ is rainfall in mm/h times any spatial multiplier. Enter a constant, six equal bins, a pulse with multipliers [0.1,0.5,1,1,0.3,0.1], or a cited series of regularly spaced whole minutes up to 120 minutes. CSV takes precedence. An event with 1% annual exceedance probability can happen in consecutive years. Arbitrary rain rates have no assigned return period.

A constant capacity f∞ or the event-time Horton curve f(t) = f∞ + (f₀ − f∞) exp(−kt) supplies potential infiltration. Integrate over Δt in hours and convert mm to m. The exponential term contributes (f₀ − f∞) exp(−kt) (1 − exp(−kΔt)) / k in mm. Decay continues during dry gaps. This simplification has no recovery, initial saturation measurement or explicit subsurface store. Multiply by the pervious fraction. Apply the larger of this depth and the specified patch capacity times duration. Withdraw at most available water. The two losses are never added.

Optional scenario fields include roughness (Manning n, 0.01–0.8), horton (initial ≥ infiltration in mm/h and decay 0.01–100 per hour), maxStepSeconds (0.5–10), and spatial with source and optional arrays roughness, impervious (0–1), rainFactor (0–5). Each array must have exactly N² entries on the same grid. These bounds are input safeguards. No site-specific land cover is inferred. No channels, drains, external inflow, backwater, evaporation or groundwater are supplied.

## Face equations

The reduced equations retain local acceleration, pressure slope and bed friction. They omit momentum advection and transverse coupling of friction. This is a browser implementation inspired by Bates et al. (2010), with its own implicit friction calculation and limiters. See src/engine/hydraulics.ts.

For each east and south face, oriented a to b, the effective depth h is max(0, max(Ha,Hb) − max(za,zb)). At h ≤ 10⁻⁷ m, reset unit discharge q to zero. Otherwise use the arithmetic mean of the two roughnesses, with uniform default 0.05 s/m⅓. Set g = 9.81 m/s².

    p = q_previous + g Δt h (Ha − Hb) / w
    k = g Δt n² / h^(7/3)
    q + k |q| q = p
    q = 2p / (1 + sqrt(1 + 4k |p|))

Discharge units are m²/s. Cap magnitude at h sqrt(gh) and count capped wet face updates. Momentum can persist against a reversed slope. A dry donor cannot supply volume. Each open exterior face uses zero water depth at the interior bed elevation, one cell width away, with no return flow. A corner has two such faces. A closed domain omits them.

Sum each donor's proposed exports |q| w Δt. If they exceed storage, multiply all outgoing fluxes by the ratio of available to proposed volume. Carry the scaled flux to the next step. Scatter equal and opposite volume deltas before updating storage. An open boundary has no receiving cell, so its export enters the ledger. Volumes below −10⁻¹⁰ m³ or nonfinite values abort the run. Smaller negative roundoff is clipped to zero.

The gravity-wave bound is 0.5 w / sqrt(g d), with d the current maximum depth plus an upper bound on rainfall and all releases into one cell over the maximum step. Repartition the remaining time to the next minute or profile boundary into equal steps respecting this bound and the configured ceiling. Recompute after each step. Abort after 50,000 steps. This condition and the critical-flow cap do not prove stability in all regimes. Rapid fronts, dam-break predictions, supercritical flow and hydraulic jumps require a different, verified formulation.

## Treatments

After infiltration a detention patch captures up to the available unfilled capacity, removing surface volume proportionately. Previously stored water releases to the center at up to the configured m³/s after capture. Later steps may recapture it. Overlapping facilities process in input order. This is ideal collection within a clipped square of radius 0–4 cells, default 2. The store does not raise surface head. There is no surveyed geometry, outlet rating, inlet limit or explicit overflow structure. Water beyond capacity remains mobile. A permeable patch changes loss capacity. Edits to z can represent a crude raised or lowered cell, including overtopping. Neither patch is an engineered structure.

## Accounting and comparison

At every minute, rainfall = surface + detained + infiltrated + boundary outflow + residual. Require |residual| ≤ max(10⁻⁷ m³, 10⁻⁹ × rainfall). Step-end peak depths are per-cell maxima, not concurrent inundation. The peak boundary flow is the largest step export divided by its duration. The chart samples step rates once a minute. The first time of the sampled maximum and the area ever reaching 50 mm are descriptive statistics, not hazard criteria. Compare removes both terrain edits and interventions for the original baseline. An input equality check excludes only labels and these two changes.

Explore candidate sites through /study. Priority flooding and eight-neighbor accumulation generate only a screening network. Rank clipped 5×5 footprints by upstream area and baseline stored water. Prefer multiple outlets. A local objective also prioritizes nearby centers with a flow path to the target and excludes footprints overlapping it. Reject oversized patches, any footprint containing a cell with >15% adjacent grade, and centers closer than three cells. These heuristic filters are not construction standards. Run up to 12 locations with half and full affordable storage and optionally unpriced permeability where no budget applies. Compare minimum benefits over the base and scaled storms. Screen out any recommendation with a per-cell peak increase above 10⁻⁶ m or boundary peak increase above 10⁻⁷ m³/s. These are numerical flags, not safety margins. Changes in timing or external downstream effects can still harm another location. Review all sites independently.

The separate /optimize exercise compares three fixed centerline sites and 100, 300 and 600 m³ single basins only, minimizing boundary peak. Its $50/m³ and the lab's $2,500 patch are legacy illustrative assumptions with no construction-price basis. Use explicit user costs or leave options unpriced in /study.

## Rendering

The scientific mesh passes through cell centers with the outside half cell extended to the edge. Triangles interpolate H and depth for display. The optional relief texture changes illumination only. Height scaling affects both elevation and depth and can be set to 1×. Shaded water adds a viewing-angle highlight. Neither mode creates waves or feeds geometry to the solver. Inspect cells for stored values. The map displays per-cell polygons over contextual roads and buildings. The ocean scenes are decorative, independent of the computation.
