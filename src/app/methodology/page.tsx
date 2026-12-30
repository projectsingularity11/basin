import { ResearchScene } from '@/components/research-scene';
import Link from 'next/link';
import { ArrowUpRight, ArrowRight, FlaskConical } from 'lucide-react';
import { disclaimer } from '@/components/shell';
export const metadata = { title: 'Methods & limitations' };
const sections = [
  ['purpose', '01', 'A model you can inspect'],
  ['conservation', '02', 'Account for every drop'],
  ['rainfall', '03', 'Rainfall & infiltration'],
  ['routing', '04', 'Conservative surface routing'],
  ['detention', '05', 'Interventions & boundaries'],
  ['validation', '06', 'What the tests establish'],
  ['optimization', '07', 'A bounded search'],
  ['provenance', '08', 'Data, uncertainty & next steps'],
];
export default function Methodology() {
  return (
    <main id="main">
      <ResearchScene
        species="angler"
        title={['Model', 'methods']}
        image="/research/elevation.webp"
        caption="USGS 3DEP elevation · Spring, Texas"
        description="See how rain becomes runoff and what the results can tell you."
        action="Read the methods"
      />
      <section className="article-layout content-width">
        <aside className="article-aside method-toc">
          <span className="eyebrow">IN THIS DOCUMENT</span>
          {sections.map(([id, num, title]) => (
            <a href={`#${id}`} key={id}>
              <span className="mono">{num}</span>
              {title}
            </a>
          ))}
          <Link className="button compact" href="/experiments">
            <FlaskConical size={14} />
            Experiment records
          </Link>
        </aside>
        <article className="prose">
          <section id="purpose">
            <span className="eyebrow">01 / MODEL SCOPE</span>
            <h2>A model you can inspect.</h2>
            <p>
              BASIN is a deterministic conceptual rainfall–runoff and storage model on a rectangular
              grid. It explores how defined inputs and hypothetical interventions affect simulated
              storage and perimeter outflow. It is not a full shallow-water solver, a pipe-network
              model, a certified flood map, or an operational forecast.
            </p>
            <div className="disclaimer">
              <p>{disclaimer}</p>
            </div>
            <p>
              The engine uses SI units internally: seconds, meters, square meters, and cubic meters.
              The synthetic default has 24 × 24 cells, each 10 × 10 m, covering 57,600 m².
              Real-region grids use 24 or 32 cells per side over 160 m to 3.84 km square selections.
              Configurable 16- and 32-cell grids change the domain extent while retaining 10 m
              cells.
            </p>
            <p>
              Synthetic terrain is a deterministic analytical surface. Valley and slope presets
              include a seeded linear-congruential perturbation of less than 0.08 m. The flat test
              plane has exactly zero elevation. Elevation edits add specified offsets to individual
              cells. These are synthetic values without a geographic coordinate reference system or
              real vertical datum.
            </p>
          </section>
          <section id="conservation">
            <span className="eyebrow">02 / CONSERVATION</span>
            <h2>Account for every drop.</h2>
            <div className="equation">V₀ + P = S + D + I + Q + ε</div>
            <p>
              Initial storage V₀ is zero at the start of every storm. P is cumulative rainfall
              input, S surface storage, D detention storage, I cumulative infiltration, Q cumulative
              boundary outflow, and ε the numerical residual. All terms have units m³. Internal
              transfers cancel because the same volume is subtracted from one cell and added to the
              other.
            </p>
            <p>
              Each run checks every output frame. A residual above max(10⁻⁷ m³, 10⁻⁹ × P) raises an
              error. The interface shows the residual; it does not replace it with a fabricated
              zero. Floating-point summation introduces tiny residuals even in a conservative
              algorithm.
            </p>
          </section>
          <section id="rainfall">
            <span className="eyebrow">03 / SOURCES & SINKS</span>
            <h2>Rainfall & infiltration.</h2>
            <div className="equation">
              ΔVᵣ = r A Δt / 3,600,000
              <br />
              ΔVᵢ = min(V, f A Δt / 3,600,000)
            </div>
            <p>
              Rainfall intensity r and infiltration capacity f are entered in mm/h; A is cell area
              in m², and Δt is the time step in seconds. One millimeter is 0.001 m. Rainfall is
              added to every cell, then infiltration removes at most the available water.
            </p>
            <p>
              The pulse profile uses six equal-duration bins with intensity multipliers [0.1, 0.5,
              1, 1, 0.3, 0.1]. Its specified intensity is the peak, so total rainfall differs from a
              constant storm at that intensity. The editable profile specifies six actual mm/h
              intensities. Storms and the 0, 5, 15, and 40 mm/h infiltration presets are
              illustrative assumptions, not measured soil parameters or Harvey observations.
            </p>
            <p>
              Choose constant infiltration or an event-time Horton curve f(t) = f∞ + (f₀ − f∞)
              exp(−kt). BASIN integrates capacity over each step, including dry intervals, and
              limits loss to available water. Spatial rainfall multipliers and impervious fractions
              can be supplied by cell in JSON. There is no soil-moisture state, groundwater,
              evapotranspiration, saturation recovery, or subsurface return flow. Infiltrated water
              leaves the modeled surface system.
            </p>
          </section>
          <section id="routing">
            <span className="eyebrow">04 / NUMERICAL METHOD</span>
            <h2>Conservative surface routing.</h2>
            <div className="equation">
              H = z + V / A<br />
              h = max(0, max(H₁,H₂) − max(z₁,z₂))
              <br />q + g Δt n² |q| q / h⁷ᐟ³ = q₀ + g Δt h (H₁ − H₂) / w
            </div>
            <p>
              Local inertia v2 advances the signed unit discharge q across each cell face from its
              previous value q₀. Water above the higher bed drives exchange. The pressure gradient
              uses water surface H, cell width w and gravity g = 9.81 m/s². Friction uses Manning’s
              n, default 0.05 s/m⅓, an uncalibrated assumption. Adjacent n values are averaged.
            </p>
            <p>
              BASIN solves the friction term implicitly and omits momentum advection. It resets flux
              on faces at or below 0.0000001 m depth, limits speed to √(gh) and scales outgoing
              transfers to the donor’s available volume before applying all changes together. Rapid
              flow, dam breaks and hydraulic jumps are outside the supported regime.
            </p>
            <p>
              Time steps respect a gravity-wave Courant factor of 0.5 and a ten-second ceiling. Each
              interval ends at the next rainfall bin or minute. Diagnostics count capped face
              updates. The limits protect the calculation but cannot establish field accuracy. See{' '}
              <a href="https://doi.org/10.1016/j.jhydrol.2010.03.027">Bates et al. (2010)</a> for
              the reduced equations.
            </p>
            <p>
              Metrics such as peak outflow, peak total surface storage, and maximum cell depth are
              tracked at every solver step. Charts and playback sample the calculated state every
              minute, so charted peak rates can differ from full-run peak metrics. Playback is a
              replay of computed snapshots; pause stops the replay. Editing inputs invalidates the
              prior run.
            </p>
          </section>
          <section id="detention">
            <span className="eyebrow">05 / INTERVENTIONS</span>
            <h2>Storage with explicit rules.</h2>
            <p>
              A detention intervention captures surface water from a clipped square patch (default 5
              × 5 cells) centered on the selected cell. After rainfall and infiltration, the patch
              captures available surface water proportionally up to its free capacity. Previously
              stored water then releases to the center cell at up to the specified outlet rate. It
              may be recaptured in later steps. Overlapping interventions process in array order.
              These are explicit conceptual simplifications, not a physical basin design.
            </p>
            <p>
              Detained volume has separate accounting and does not affect surface hydraulic head.
              Uncaptured overflow stays on the surface and routes normally. The model does not
              excavate a basin or simulate stage–storage curves. A permeable patch increases local
              infiltration to the greater of the base and patch capacities. Overlapping permeability
              patches use the maximum capacity.
            </p>
            <p>
              Illustrative cost is $50 per m³ of detention capacity and $2,500 per permeable patch.
              These are hypothetical comparison inputs with no claim to construction pricing or site
              feasibility. The 5 × 5 capture footprint does not imply a feasible depth, grading, or
              land requirement.
            </p>
            <h3>Open versus closed boundaries</h3>
            <p>
              Closed boundaries permit no external transfer. Open boundaries connect each exterior
              face to an external cell at the same bed elevation with zero water depth. The same
              routing formula and outgoing limiter apply. The removed volume is accumulated as
              boundary outflow. This is free drainage, not a river stage, sewer inlet, or calibrated
              downstream condition.
            </p>
            <h3>How the picture relates to the model</h3>
            <p>
              Water colors encode computed cell depths from 0 to 0.25 m, clamped above that range.
              The 3D terrain interpolates neighboring elevation samples for legibility while the
              engine uses cell elevations. The water surface interpolates cell depths; opacity fades
              below 0.002 m in the depth view to preserve terrain legibility. Use the cell inspector
              for exact depth. The model includes no building geometry. The 2D alternative shows
              selectable cells with the same numerical values.
            </p>
          </section>
          <section id="validation">
            <span className="eyebrow">06 / EVIDENCE</span>
            <h2>What the tests establish.</h2>
            <div className="status-list">
              <div>
                <span className="badge">IMPLEMENTED</span>
                <p>
                  Rainfall, infiltration, conservative routing, open and closed boundaries,
                  detention, permeability, local terrain edits, serialization, comparison, and
                  bounded optimization.
                </p>
              </div>
              <div>
                <span className="badge teal">TESTED MATHEMATICALLY</span>
                <p>
                  Automated tests check rainfall conversion, zero-rain behavior, a closed-plane
                  analytical result, available-water limits, mass balance, nonnegative finite
                  storage, determinism, intervention effects, constrained search, and invalid input
                  rejection. The repository validation log records actual executions.
                </p>
              </div>
              <div>
                <span className="badge amber">EXPERIMENTAL</span>
                <p>
                  All hydrological predictions. Mathematical invariants establish code properties,
                  not agreement with a real watershed or Hurricane Harvey.
                </p>
              </div>
              <div>
                <span className="badge muted">PLANNED</span>
                <p>
                  Physical calibration, observed-event validation, surveyed terrain ingestion, error
                  bars from parameter ensembles, and more appropriate hydraulic routing.
                </p>
              </div>
            </div>
            <p>
              The case study includes USGS regional discharge for context. Four closed-plane tests
              match EPA SWMM 5.2.4 water budgets within report rounding. Those tests do not check
              routing. The experiment interface accepts user measurements and displays an explicitly
              uncalibrated model comparison. A comparison alone is not validation.
            </p>
          </section>
          <section id="optimization">
            <span className="eyebrow">07 / SEARCH</span>
            <h2>A bounded search.</h2>
            <p>
              The objective is minimum peak boundary outflow. The optimizer evaluates the
              no-intervention baseline and feasible combinations of one detention basin at three
              centerline locations with three capacities: 100, 300, or 600 m³. Each candidate must
              meet the hypothetical budget and capture-footprint constraints.
            </p>
            <p>
              All nine possible interventions use the same model with identical nonintervention
              inputs. Ties favor lower cost. The selected result is globally best only within this
              tiny enumerated set. The cheapest feasible intervention provides a simple reference
              strategy; equal-cost ties use enumeration order. There is no AI, continuous
              optimization, or claim of globally optimal infrastructure.
            </p>
          </section>
          <section>
            <h2>Rank flood-relief sites</h2>
            <p>
              The watershed study traces drainage across the selected square and simulates two
              storms without added mitigation. It estimates the land that drains into each entire
              treatment footprint and the water that collects within it. It rejects steep cells and
              oversized footprints, then tests up to 12 spaced sites, giving several drainage
              outlets a chance to be represented. It compares two basin capacities and, when
              selected, an infiltration treatment.
            </p>
            <p>
              Choose aggregate peak outflow or a protected cell’s peak depth. The study ranks the
              smaller reduction across two storms. It excludes footprints covering a protected cell
              and withholds a recommendation if any cell peak rises by more than 10⁻⁶ m or aggregate
              peak flow by more than 10⁻⁷ m³/s. These are numerical tolerances. No downstream
              channel is modeled. Confirm drainage, soil, available land, and downstream impacts
              before using a candidate for design.
            </p>
          </section>
          <section id="provenance">
            <span className="eyebrow">08 / PROVENANCE & NEXT STEPS</span>
            <h2>Keep the evidence attached.</h2>
            <p>
              Terrain inputs may be USGS 3DEP bare-earth elevation, Copernicus GLO-30 surface
              elevation, or an explicitly labeled synthetic demonstration. Rainfall, infiltration,
              intervention properties and costs remain user assumptions. Historical source metadata
              lives separately in the source registry. A typed dataset-provenance interface records
              provider, retrieval date, units, coordinate reference system, horizontal resolution,
              vertical datum, processing, license, and limitations for future adapters. The Earth
              workflow requests USGS 3DEP Float32 GeoTIFFs in a local WGS84 UTM square and uses
              bilinear resampling supplied by USGS. Rows run north to south. Missing cells reject
              the request; they are never fabricated. Output cell spacing is not a claim of native
              source resolution or accuracy.
            </p>
            <p>
              The model may include real bare-earth topography, but omits floodplain hydraulics,
              channel conveyance, drainage networks, buildings, levees, sediment, changing
              infiltration, and uncertain downstream conditions. Present runs are deterministic
              estimates without prediction intervals. Do not use them for emergency response or
              engineering design.
            </p>
            <p>
              Next, build a measured tabletop catchment, quantify rainfall input and collection
              losses, measure outflow through time, repeat at least three times, and report
              measurement uncertainty. Hold out experiments for evaluation after calibration.
              Compare hydrograph timing, volume, peak flow, and closure; publish failures as well as
              successes.
            </p>
            <div className="button-row">
              <Link className="button primary" href="/experiments">
                Record an experiment <ArrowRight size={15} />
              </Link>
              <Link className="button ghost" href="/case-study#sources">
                Research sources <ArrowUpRight size={15} />
              </Link>
            </div>
          </section>
        </article>
      </section>
    </main>
  );
}
