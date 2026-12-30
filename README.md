# BASIN

Explore how rain moves across terrain and compare conceptual flood mitigation options. This research prototype has no validated local forecast accuracy.

[Report and screenshots](docs/EXECUTION.md) · [Numerical results](docs/validation/verification.md) · [Pilot brief](docs/pilot/barbara-bush-library.md) · [Research](docs/research/evidence-matrix.md)

Production alias: https://basin-sigma.vercel.app/
Source: https://github.com/projectsingularity11/basin

## Run

Node.js 24 LTS, npm:

```sh
npm ci
npm run dev
```

No API keys, paid map account, database, or sign-in are required. The geographic workflow depends on public USGS, Photon and OpenFreeMap services. If your execution environment requires an outbound proxy, Node 24 supports `NODE_USE_ENV_PROXY=1`; no proxy credentials are stored in this repository.

## Use

For a repeatable local exercise, open `/lab` and choose **Try Barbara Bush Library**. The 480 m square uses 15 m cells averaged from 1 m USGS elevations. Run a storm, inspect a location, then screen sites to reduce peak depth at that cell under two storms. Inspect the alternative and compare against the original terrain. A small change or an unstable ranking cannot justify a location.

Open `/earth`, search a U.S. place, and click to position a 240 / 480 / 960 m region. Choose a 24 / 32-cell grid and load genuine USGS elevation. In `/lab`, set a storm, run, replay, add a hypothetical intervention, and compare independent runs. The source drawer exposes retrieval, resolution, CRS, vertical-reference qualifications, and original request. Synthetic demo mode remains explicit. Saved scenarios and experiment records are local to the browser; export JSON before clearing browser storage.

The reference experience serves the homepage and Expeditions. Secondary ocean scenes use interactive Three.js animation. The scientific terrain uses a separate demand-driven renderer.

## Routes

`/` ocean experience · `/earth` real-region selection · `/lab` simulation · `/compare` independent scenarios · `/optimize` constrained detention search · `/case-study` Harvey/library evidence · `/methodology` equations and limits · `/experiments` measured records · `/about` project context.

`GET /api/places?q=...` proxies a bounded, validated Photon search. `GET /api/elevation?lon=...&lat=...&side=...&size=...&name=...` acquires a small USGS Float32 raster in local metric UTM coordinates. Errors are explicit, with no fabricated terrain fallback.

## Checks

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

`BASE_URL` runs browser tests against an existing deployment. Numerical tests include a provenance-bearing, genuinely retrieved Spring, Texas elevation fixture. Browser tests exercise a separate live-provider workflow. External service failures must be reported separately from fixture results.

## Scientific limits

The local-inertia solver assumes initial dryness, uniform or supplied spatial rainfall factors, constant or event-decay infiltration and a simplified exterior boundary. Buildings on the basemap do not affect routing. Pipes, creek levels, groundwater and historical Harvey terrain are absent. Four USGS observation windows supply context only. Read [equations and assumptions](docs/METHODOLOGY.md) before interpreting results.

## Design, performance and delivery

See `docs/DESIGN_REFERENCES.md`, `docs/COPY_AUDIT.md`, `docs/PERFORMANCE.md`, `THIRD_PARTY.md` and `public/licenses`. The cursor is a bounded ripple/refraction effect, not a full fluid solver. 60 FPS is a target requiring hardware profiling, not a universal achieved result. WebGL failure preserves a CSS ocean fallback and selectable 2D terrain.

Deploy to the existing `basin` Vercel project in Project Singularity, linked to GitHub `main`, with Node 24. Local builds alone do not establish deployment success; verify the actual production commit and live geographic journey.

## Flood mitigation study

The [watershed study](https://basin-sigma.vercel.app/study) traces drainage and compares modeled detention alternatives across two storms. The [Harvey case study](https://basin-sigma.vercel.app/case-study) includes a reproducible screening study based on USGS terrain near the Barbara Bush Branch Library. Copernicus GLO-30 adds terrain screening where public tiles are available. See [methods and limits](docs/FLOOD_STUDY.md).
