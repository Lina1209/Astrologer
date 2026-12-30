# Independent JPL Horizons controls for minor bodies

Status: acquisition utility added; numerical comparison is not yet validated.

## Purpose

Collect an offline, reproducible set of geocentric Cartesian state vectors for the six minor bodies used by the application:

- 2060 Chiron;
- 5145 Pholus;
- 1 Ceres;
- 2 Pallas;
- 3 Juno;
- 4 Vesta.

The acquisition utility is \`scripts/fetch-jpl-minor-body-controls.mjs\`. It uses Node's built-in \`fetch\` and writes a local fixture to \`tests/fixtures/jpl-horizons-minor-body-controls.json\`. It is intentionally not called by normal unit tests or the Pages build: CI must remain deterministic and must not depend on JPL availability.

## Run the acquisition

From the repository root, with Node.js 20 or newer and network access:

\`\`\`sh
node scripts/fetch-jpl-minor-body-controls.mjs
\`\`\`

An alternate output path may be supplied as the first argument.

The script requests nine UTC instants distributed from 1900 through 2100. It records the exact UTC instant, the Swiss Ephemeris TT Julian day, the TDB Julian day sent to Horizons, the target name/signature returned by Horizons, and each raw Cartesian state.

## Coordinate and time contract

The query requests:

- target: the numbered minor body (the four numbered asteroids are selected using the unambiguous semicolon syntax);
- center: \`500@399\`, the Earth geocenter;
- ephemeris type: \`VECTORS\`;
- time type: \`TDB\`;
- reference system: \`ICRF\`;
- reference plane: \`FRAME\`;
- vector correction: \`NONE\` (geometric vectors, no light-time or stellar-aberration correction);
- vector table: \`2\` (position and velocity);
- units: AU and AU/day.

Horizons accepts TDB or UT for vector-table time input. The script starts from the exact UTC instants used by the application, obtains TT from Swiss Ephemeris \`utc_to_jd\`, then applies the leading periodic TDB-TT correction (milliseconds) to form the Horizons TDB query epochs. This avoids using two unrelated Delta-T implementations to choose nominally identical epochs. The exact TT and TDB values are both retained in the fixture.

The production adapter returns apparent ecliptic-of-date positions by default. Those values must **not** be compared directly to JPL's geometric ICRF Cartesian vectors. The next validation step must request Swiss Ephemeris geometric Cartesian states using \`SEFLG_TRUEPOS | SEFLG_XYZ | SEFLG_EQUATORIAL | SEFLG_J2000 | SEFLG_ICRS\` and compare x/y/z and vx/vy/vz in matching units. A separate, explicitly transformed comparison may later test the application's ecliptic-of-date output.

## Acceptance rules before adding regression thresholds

1. Run the acquisition script and inspect every Horizons target name and signature. Confirm that all six targets resolve to the intended numbered bodies.
2. Verify that each body has exactly nine states, finite components, and strictly matching epoch order.
3. Record the Horizons retrieval date, target solution/signature, API query settings, and raw response metadata in the committed fixture.
4. Compare Swiss geometric ICRF state vectors against JPL vectors at the exact paired epochs. Report maximum position and velocity residuals separately for each body.
5. Set per-body tolerances from observed residuals plus a documented margin. Do not copy lunar tolerances or planetary tolerances to minor bodies.
6. For Chiron and Pholus, discuss the JPL orbit-solution uncertainty and the limitations of long-range numerical propagation. For Ceres, Pallas, Juno, and Vesta, note that Swiss Ephemeris' published built-in data are derived from SB441-N16 / DE441; a JPL Horizons comparison may therefore validate frame conversion and the Swiss compressed-file adapter without being fully independent of the underlying planetary solution.
7. Do not claim the six bodies are independently validated until the fixture has been acquired, the comparison test passes, and the residuals and limitations are documented.

## References

- NASA/JPL Horizons API v1.3: https://ssd-api.jpl.nasa.gov/doc/horizons.html
- Horizons lookup API and small-body database description: https://ssd-api.jpl.nasa.gov/doc/horizons_lookup.html
- Swiss Ephemeris documentation and asteroid data provenance: https://www.astro.com/swisseph/swisseph3.pdf
