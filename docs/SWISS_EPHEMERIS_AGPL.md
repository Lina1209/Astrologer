# Swiss Ephemeris: AGPL integration

## License decision

The project owner selected the free GNU Affero General Public License edition.
The repository contains the complete AGPL-3.0 license text in `LICENSE`, and
`package.json` declares `AGPL-3.0-only`.

The AGPL choice applies to the whole application when it incorporates Swiss
Ephemeris or a derivative binding. The project must remain under AGPL-3.0 or a
compatible license. Users interacting with a modified hosted version must be
offered the corresponding source code under AGPL section 13. This is a
material product and distribution constraint.

Official license and project sources:
- https://www.astro.com/swisseph/swisseph3.htm
- https://github.com/aloistr/swisseph3
- https://github.com/aloistr/swe3wasm

## Selected calculation engine

The project uses the Astrodienst Swiss Ephemeris **3.02.00** calculation
library compiled to WebAssembly by the `swe3wasm@3.2.0` binding project
(maintainer: Alois Treindl). It supports browsers, web workers and Node.js.
The package contains a 5.4 MB WASM module. The project uses Vite 8.4.6 and
excludes `swe3wasm` from dependency pre-bundling so the Emscripten module can
resolve its adjacent WASM binary correctly during development.

The new adapter is `src/swiss-ephemeris.js` and imports `swe3wasm`.
It uses the same C API names, constants and result structures as Swiss
Ephemeris 3:
- `initializeSwissEphemeris()`
- `calculateSwissGeocentricPositions(instant)`
- `calculateSwissHouses(instant, latitude, longitude, houseSystem)`
- `loadSwissEphemerisFilesForRange(start, end, baseUrl)`

The adapter uses `utc_to_jd()` to derive both TT and UT1, calculates
geocentric positions with `calc_ut()`, and obtains house cusps/angles from
`houses_ex2()`. It requests `SEFLG_SWIEPH | SEFLG_SPEED` and verifies the returned
Swiss Ephemeris flag. SE3 reports missing out-of-range ephemeris files as
calculation errors; the adapter surfaces these errors instead of silently
claiming a result.

## Pholus numbered-asteroid data file

The chart calculation uses the separate Swiss Ephemeris numbered-asteroid file
`ast5/se05145.se1` for Pholus when it is available. The file is fetched during
`npm run dev` / `npm run build` by `scripts/ensure-pholus-ephemeris.mjs`,
checked against a pinned SHA-256, and placed under `public/ephe/` so the browser
loads it from the application's own origin. The service worker precaches it for
offline use. If it is unavailable, the calculation explicitly falls back to
the built-in `SE_PHOLUS` source and the calculation passport labels that
fallback.

The file is part of the Swiss Ephemeris data distribution. The project has
selected the AGPL edition; preserve upstream notices and the project licence.
The official Swiss Ephemeris download and licensing pages describe the asteroid
file layout and the library's dual AGPL/professional licensing model:
- https://www.astro.com/swisseph/swedownload_e.htm
- https://www.astro.com/swisseph/sweph_e.htm

The pinned file checksum is recorded in the bootstrap script. A change to the
upstream file is rejected until its new checksum and numerical effect have
been independently reviewed. The measured comparison against JPL Horizons
JPL#24 is documented in `docs/research/pholus-jpl-swiss-residuals.md`.

## Ephemeris data coverage

Swiss Ephemeris 3.02.00 has built-in planetary and main-asteroid data for
1200–2400 CE; no external files are needed in this interval. The extended
DE441 range is approximately 13,000 BCE–17,000 CE and requires the relevant
51 compressed `.se3` files, each covering about 600 years. The adapter
provides an explicit loader for a user-configured, self-hosted base URL.
It does not silently choose a third-party CDN or download a large data set
without the application owner's decision.

The built-in bodies include Ceres, Pallas, Juno, Vesta, Chiron and Pholus.
Other numbered asteroids require their separate asteroid files. A chart
outside the built-in range must not be presented as a successful SE3
calculation unless the necessary files have been loaded and verified.

Official data documentation:
- https://www.astro.com/swisseph/swedownload_e.htm
- https://www.astro.com/swisseph/bindings/wasm/

## Migration status

The SE3 runtime is now connected to the application's main geocentric position
and house-calculation paths:

- `src/ephemeris.js` calculates the Sun, Moon, planets, mean/true nodes,
  mean/osculating lunar apogee, Chiron, Pholus and Ceres/Pallas/Juno/Vesta
  through Swiss Ephemeris 3.02.00. The mean perigee is the point opposite the
  mean apogee. Selena h56 remains separately labelled and uses its published
  hypothetical orbital-element model; it is not a physical body.
- Transit, transit-calendar, synastry, secondary-progression and return/solar
  arc calculations consume the shared SE3 positions. Transit, progression,
  solar/lunar return, solar-arc and meridian-direction results expose the
  engine version, ephemeris description and built-in data coverage as
  structured provenance fields. Their object lists include Chiron and the
  four main asteroids.
- `src/houses.js` uses Swiss Ephemeris `houses_ex2()` for the currently
  enabled Equal, Whole Sign and Placidus systems, Ascendant, MC, Vertex and ARMC.
  Part of Fortune day/night selection uses SE3 equatorial solar coordinates.
- The module graph initializes WASM once before synchronous chart functions
  are used. Vite targets modern ES modules (`esnext`) because native
  top-level-await is required; older browsers without this feature are not
  supported by this build.
- The limited MC/IC primary-direction module now obtains true obliquity from
  Swiss Ephemeris 3.02.00 (SE_ECL_NUT). It remains a restricted meridian
  method, not a complete Placidus semi-arc primary-direction engine.
- The user interface exposes Equal, Whole Sign and Placidus through Swiss
  Ephemeris. Koch, Regiomontanus and other systems remain disabled until their
  app-level workflows and independent controls are completed. Placidus may
  return an explicit error at high latitudes; the adapter does not silently
  substitute another house system.

## Date coverage and data files

Built-in planetary and main-asteroid data cover 1200–2400 CE. For dates outside
that interval, the official extended DE441 range (approximately 13,000 BCE to
17,000 CE) requires the corresponding compressed `.se3` files. The adapter
offers an explicit loader, but the application now packages the single pinned Pholus `.se1` file for same-origin
loading; the general extended `.se3` file set is still not downloaded or cached
automatically.
Calculations without required files fail visibly; they must not be described
as a successful SE3 result.

## Verification status

The latest GitHub Actions run passed:
- Node.js 20, 22 and 24: unit tests, dependency audit and production build.
- Chromium Playwright production smoke: one natal chart was calculated from
  the built site. The test verified a successful HTTP 200 WASM response with
  the WebAssembly magic header, app module readiness, valid form submission,
  Swiss Ephemeris 3.02.00 result metadata, chart-wheel SVG, twelve house cusps,
  and no uncaught browser or console errors.
- GitHub Pages preview build and deployment.

The production browser smoke now exercises natal and moment charts, synastry,
transits, secondary progressions, solar/lunar returns, and the limited MC/IC
meridian-direction report. Each report must display a calculation passport
with engine/version, ephemeris source, built-in coverage, coordinate frame,
zodiac and house-system status. The synastry passport lists both independently
calculated charts. These UI checks do not replace independent numerical
comparison against native Swiss Ephemeris C or GERMES 2.43.

Natal archive records now preserve validated calculation metadata (engine,
version, ephemeris, built-in coverage, coordinate frame, zodiac, house system
and extended-file status) through local storage and JSON backup round-trips.
Automated tests cover preservation and rejection of malformed metadata.

## Remaining validation

1. Compare identical full chart inputs against GERMES 2.43 and native Swiss
   Ephemeris C reference values, including house cusps, angles, speeds,
   Chiron, asteroids, nodes and apsides.
2. Keep the calculation passport and structured provenance fields synchronized
   as new chart modes and ephemeris sources are added. The natal archive
   preserves metadata through backup/restore; archive support for other chart
   types remains to be designed alongside their save workflows.
3. Choose a self-hosted location and integrity/version strategy for the
   extended `.se3` files before enabling dates outside 1200–2400.
4. Finish the full Placidus semi-arc primary-direction implementation before
   describing it as a complete professional direction system.

## Third-party notices

- Swiss Ephemeris 3.02.00: copyright Astrodienst AG; dual-licensed under
  AGPL or the Swiss Ephemeris Professional License.
- `swe3wasm@3.2.0`: WebAssembly and JavaScript binding project by Alois
  Treindl; it contains the Swiss Ephemeris 3.02.00 C library from Astrodienst.
  Preserve the upstream copyright and dual-license notice included in the
  package and its source repository.
- `astronomy-engine@2.1.19` remains in use for auxiliary orbital calculations
  and the separately modelled hypothetical Selena h56 point. The limited
  MC/IC primary-direction module now obtains true obliquity from Swiss
  Ephemeris 3.02.00; this does not make the current meridian method a complete
  Placidus semi-arc primary-direction implementation.

Preserve all upstream copyright and license notices when redistributing
third-party code or binaries. Do not use Astrodienst's name to promote this
application.
