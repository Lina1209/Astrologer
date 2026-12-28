# Swiss Ephemeris: AGPL integration

## Decision

The project selects the free GNU Affero General Public License (AGPL) edition of
Swiss Ephemeris. The application must remain open source under AGPL-3.0 or a
compatible license, and the corresponding source must be offered to users of
the hosted service. This choice applies to the application as a whole when it
uses Swiss Ephemeris. See the official licensing section:
https://www.astro.com/swisseph/swisseph3.pdf

## Runtime

The initial browser integration uses `swisseph-wasm@1.1.0`, a WebAssembly
wrapper around Swiss Ephemeris 2.10.03. The wrapper's own repository documents
its AGPL-3.0-or-later license, bundled ephemeris data, and verification against
the native C implementation:
https://github.com/prolaxu/swisseph-wasm

The bundled compressed Swiss Ephemeris data covers approximately 1800–2400 CE.
For dates outside that interval, the wrapper can fall back to Moshier for some
bodies. Our adapter explicitly rejects that fallback rather than silently
claiming Swiss-Ephemeris precision. Expanded historical/future coverage and
additional asteroid files require a separately planned data distribution.

## Adapter boundary

`src/swiss-ephemeris.js` introduces an asynchronous API because WASM must be
initialized before calculation:

- `initializeSwissEphemeris()`
- `calculateSwissGeocentricPositions(instant)`
- `calculateSwissHouses(instant, latitude, longitude, houseSystem)`

The adapter returns exact longitude and speed fields and identifies its
calculation source. It includes the major planets, mean/true lunar nodes,
mean/osculating lunar apogee, Chiron and the four major asteroids.

## Migration status

This is an integration foundation, not yet a completed replacement of the
existing synchronous Astronomy Engine call graph. The current application
must be migrated to await the new adapter in all chart modes, and all existing
independent reference tests must be rerun against Swiss Ephemeris. Until then,
the UI must not label existing Astronomy Engine results as Swiss Ephemeris.

Required follow-up:

1. Add AGPL-3.0 license text and third-party notices to the repository root.
2. Migrate natal, moment, synastry, transit, progression, return, direction and
   archive calculations to the asynchronous adapter.
3. Add explicit ephemeris coverage/fallback status to each calculated chart.
4. Add regression controls against GERMES 2.43 and independent Swiss Ephemeris
   reference values, including coordinates, speeds, houses and special points.
5. Run the full test/build/Pages workflow before enabling the new engine in UI.
