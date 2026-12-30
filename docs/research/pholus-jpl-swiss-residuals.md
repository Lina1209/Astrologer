# Pholus: JPL Horizons vs Swiss Ephemeris residuals

## Scope

This note records the observed comparison of geometric geocentric Cartesian ICRF states for Pholus (5145) at nine UTC epochs from 1900 through 2100. It is a diagnostic record, not an accuracy certification and not a production-calculation change.

## Reference provenance

The captured NASA/JPL Horizons response identifies the target as **5145 Pholus (1992 AD)** and records:

- JPL orbit solution: **JPL#24**
- Solution date: **2024-10-11 16:28:19**
- Observation count: **397**, with observations spanning 1977–2018
- Osculating-element epoch: **2010-06-22 TDB**
- Horizons center: Earth geocenter (399), using DE441
- State type: geometric Cartesian vectors, ICRF, AU and AU/day
- Small perturbers: enabled, source SB441-N16

These details are preserved in `tests/fixtures/jpl-horizons-minor-body-controls.json`.

## What the current Swiss Ephemeris documentation establishes

The official Swiss Ephemeris 3.02.00 documentation (revision 20 December 2026) adds important context:

- Pholus is stored in the planetary ephemeris files `sepl*.se3`.
- Chiron and Pholus were recomputed in November 2026 with the Swiss Ephemeris `numint3` integrator and the 16 perturbing asteroids described in that documentation.
- Since December 2026, Swiss Ephemeris uses full-precision orbital elements from JPL's Small-Body Database for asteroids with a short observation arc (less than one orbital period), described as mostly Centaurs and trans-Neptunian objects. The documentation explains that these are the same orbit elements used by Horizons.

Pholus is a Centaur, and the captured JPL#24 observations span less than its approximately 91-year orbital period. This makes the short-arc policy relevant to the investigation. However, the published documentation does **not** explicitly name Pholus as one of the objects switched to SBDB elements, nor does it publish the exact Pholus element epoch, orbit-solution identifier, or seed state used to generate the bundled `sepl*.se3` data.

Consequently, the project's Swiss Ephemeris 3.02.00 / `swe3wasm` 3.2.0 calculation cannot yet be declared a reproduction of JPL#24. The November 2026 integrator and perturbation-model information is now known; the exact Pholus seed orbit provenance remains to be verified against the actual distributed data.

## Measured position residuals

The test reports Euclidean Cartesian position residuals. No acceptance threshold is asserted.

| UTC epoch | Position residual (AU) |
|---|---:|
| 1900-01-01 | 0.0011405067 |
| 1925-01-01 | 0.0004553573 |
| 1950-01-01 | 0.0002414086 |
| 1975-01-01 | 0.0000990280 |
| 2000-01-01 | 0.0000106818 |
| 2025-01-01 | 0.0000738943 |
| 2050-01-01 | 0.0002502264 |
| 2075-01-01 | 0.0007696586 |
| 2100-01-01 | 0.0005372774 |

The velocity residual ranges from approximately 1.22e-8 to 6.01e-7 AU/day. The position residual is smallest near 2000 and increases toward both ends of the sampled interval, with a larger early-epoch maximum.

## Interpretation and limits

1. The non-monotonic, epoch-dependent pattern is consistent with differences between orbit solutions and their propagated states; it does not by itself identify the cause.
2. Swiss Ephemeris documents a November 2026 Pholus recomputation with `numint3` and 16 perturbing asteroids, and a December 2026 policy of using JPL SBDB elements for short-arc asteroids. The documentation does not explicitly confirm which Pholus orbit solution/epoch was used in the distributed file.
3. JPL#24 provenance is known from the captured Horizons header. The exact orbit-solution provenance and element epoch used by the bundled Swiss Ephemeris Pholus data have not yet been independently confirmed in this repository.
4. The TT/TDB conversion in the acquisition script uses leading periodic terms. Its correction is on the order of milliseconds and should remain documented, but the observed position residuals must not be attributed to it without a separate controlled test.
5. No hard accuracy tolerance should be introduced from these nine samples alone.
6. Do not modify chart-facing Pholus positions based on this diagnostic.

## Follow-up required before accuracy claims

- Inspect the exact Swiss Ephemeris 3.02.00 distribution and its embedded Pholus data to identify whether the December 2026 SBDB short-arc policy was applied to Pholus.
- If SBDB elements were used, retrieve the corresponding full-precision SBDB orbit solution, solution epoch, and orbit identifier, then compare it with the captured Horizons JPL#24 solution.
- Recompute both sources at identical epochs, centers, frames, corrections, and time scales after confirming their orbit solutions and perturbation models.
- If source solutions differ, label the comparison as cross-solution and keep the measured residuals visible.
- Add a justified tolerance only after an independent accuracy requirement and adequate epoch sampling have been established.

## Reproduction

Run:

```sh
node --test tests/jpl-swiss-cartesian-comparison.test.js
```

The test currently checks finite states and epoch alignment, and emits residual diagnostics. It intentionally does not assert numerical accuracy.

## Official references

- Swiss Ephemeris 3.02.00 documentation, sections 2.3.1–2.3.6 and 2.3.8–2.3.9: https://www.astro.com/swisseph/swisseph3.htm?lang=e
- JPL Small-Body Database API documentation: https://ssd-api.jpl.nasa.gov/doc/sbdb.html
- JPL Small-Body Database Lookup: https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html

Documentation checked on 2026-12-30.
