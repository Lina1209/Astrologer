# Swiss Ephemeris: AGPL integration

## License decision

The project owner selected the free GNU Affero General Public License edition.
The repository now contains the complete AGPL-3.0 license text in `LICENSE`,
and `package.json` declares `AGPL-3.0-only`.

The AGPL choice applies to the whole application when it incorporates Swiss
Ephemeris or a derivative binding. The project must remain under AGPL-3.0 or a
compatible license, and users interacting with a hosted modified version must
be able to obtain the corresponding source code. This is a material product
and distribution constraint, not merely a dependency notice.

Official licensing and source references:
- https://www.astro.com/swisseph/sweph_e.htm
- https://github.com/aloistr/swisseph3

## Engine version decision

The currently committed browser dependency, `swisseph-wasm@1.1.0`, embeds
Swiss Ephemeris **2.10.03**. It is an interim integration adapter only; it is
not the selected final engine.

The target is the official Swiss Ephemeris **3.02.00** C source and DE441-based
ephemeris. Version 3 has built-in planetary ephemerides for 1200–2400 CE.
Its extended compressed ephemeris covers approximately 13,000 BCE–17,000 CE
and is distributed in 51 files of roughly 600 years each. The complete set is
about 124 MB. The official project documents a WebAssembly binding among its
language bindings; the exact package, API, data-loading model and license
must be verified before replacing the interim dependency.

Official version/data documentation:
- https://www.astro.com/swisseph/swisseph3.htm
- https://www.astro.com/swisseph/swedownload_n.htm
- https://www.astro.com/swisseph/swephprg3.htm

## Interim runtime

The initial browser adapter is `src/swiss-ephemeris.js` and imports
`swisseph-wasm@1.1.0`. The wrapper embeds Swiss Ephemeris 2.10.03 and a
limited data set. Its documented bundled coverage is approximately
1800–2400 CE. The adapter rejects Moshier fallback rather than silently
claiming Swiss Ephemeris file precision.

This adapter is not yet wired into the existing chart calculation call graph.
Its API assumptions, object constants, result shapes, house cusp indexing and
browser loading behavior still require executable tests.

## Migration status

This is an integration foundation, not a completed replacement of the
existing Astronomy Engine call graph. The current application must not label
existing Astronomy Engine results as Swiss Ephemeris.

Required follow-up:
1. Verify and select the official Swiss Ephemeris 3 WebAssembly binding, or
   build the official SE3 C source to WASM with a reproducible pinned toolchain.
2. Confirm the SE3 built-in date range and add an explicit optional data-file
   strategy for extended historical/future dates and asteroid coverage.
3. Replace the interim 2.10.03 adapter only after API and reference-value tests
   pass; do not silently fall back to Moshier.
4. Migrate natal, moment, synastry, transit, progression, return, direction and
   archive calculations to the asynchronous engine.
5. Add engine/version, ephemeris source, date coverage, coordinate frame,
   zodiac and fallback status to every calculated chart.
6. Add regression controls against GERMES 2.43 and independent Swiss
   Ephemeris reference values, including positions, speeds, houses, nodes,
   apsides, Chiron and supported asteroids.
7. Run the complete test, audit, production-build and Pages workflows before
   enabling the new engine in the user interface.

## Current verification status

The GitHub Actions workflows have been queued for the license/package commits.
No passing test, audit, build or deployment result is claimed for these commits
until the corresponding workflow runs finish successfully.
