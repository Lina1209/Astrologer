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

These details are preserved in `tests/fixtures/jpl-horizons-minor-body-controls.json`. The Swiss comparison uses the installed Swiss Ephemeris 3.02.00 WebAssembly adapter and its built-in Pholus calculation. The available fixture does not establish that the Swiss Pholus orbit solution is identical to JPL#24; therefore this is a cross-source comparison, not a like-for-like reproduction of one orbit fit.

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
2. JPL#24 provenance is known from the captured Horizons header. The exact orbit-solution provenance and element epoch used by the bundled Swiss Ephemeris Pholus data have not yet been independently confirmed in this repository.
3. The TT/TDB conversion in the acquisition script uses leading periodic terms. Its correction is on the order of milliseconds and should remain documented, but the observed position residuals must not be attributed to it without a separate controlled test.
4. No hard accuracy tolerance should be introduced from these nine samples alone.
5. Do not modify chart-facing Pholus positions based on this diagnostic.

## Follow-up required before accuracy claims

- Identify the exact Pholus orbital data and provenance bundled with the Swiss Ephemeris 3.02.00 distribution used by this project.
- Compare both engines at identical epochs and frames after confirming their orbit solutions and perturbation models.
- If source solutions differ, label the comparison as cross-solution and keep the measured residuals visible.
- Add a justified tolerance only after an independent accuracy requirement and adequate epoch sampling have been established.

## Reproduction

Run:

```sh
node --test tests/jpl-swiss-cartesian-comparison.test.js
```

The test currently checks finite states and epoch alignment, and emits residual diagnostics. It intentionally does not assert numerical accuracy.
