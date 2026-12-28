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

The project now uses the official Astrodienst-maintained
`swe3wasm@3.2.0`, which contains Swiss Ephemeris **3.02.00** compiled to
WebAssembly. It supports browsers, web workers and Node.js. The package
contains a 5.4 MB WASM module; Vite copies the WASM asset into the production
build without special configuration.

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

The SE3 adapter and focused regression tests have been committed, but the
application's existing synchronous calculation graph still uses
`Astronomy Engine`. This is an isolated integration boundary, not yet a
completed engine replacement. Existing UI results must not be labelled
Swiss Ephemeris until each chart mode has been migrated and verified.

Required follow-up:
1. Run the new SE3 regression tests and production build in CI; inspect
   browser loading and the emitted WASM asset.
2. Verify all adapter API assumptions against the exact npm release and
   compare positions, speeds, houses, nodes, apsides and asteroids against
   the package's native-C reference suite and GERMES 2.43 reference charts.
3. Migrate natal, moment, synastry, transit, progression, return, direction
   and archive calculations to the asynchronous initialization boundary.
4. Ensure all dependent numerical searches and interpretations await the
   same SE3 calculation source; avoid mixing engines within one chart.
5. Add engine/version, ephemeris source, date coverage, coordinate frame,
   zodiac, house system and fallback/error status to every chart result.
6. Decide where extended `.se3` files will be hosted, how they are cached,
   versioned and integrity-checked, and which date ranges are downloaded.
7. Run the complete test, audit, production-build and Pages workflows before
   enabling SE3 as the user-facing calculation engine.

## Third-party notices

- Swiss Ephemeris 3.02.00: copyright Astrodienst AG; dual-licensed under
  AGPL or the Swiss Ephemeris Professional License.
- `swe3wasm@3.2.0`: WebAssembly and JavaScript binding maintained by
  Astrodienst; its source repository contains the applicable license and
  attribution to contributors, including the author of `swisseph-wasm`.
- `astronomy-engine@2.1.19` remains in use by the existing application
  calculation path during migration. It must not be removed until every
  dependent calculation has been migrated and verified.

Preserve all upstream copyright and license notices when redistributing
third-party code or binaries. Do not use Astrodienst's name to promote this
application.
