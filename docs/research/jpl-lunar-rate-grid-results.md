# JPL lunar rate grid — diagnostic results

Date of run: 2026-12-30  
Diagnostic commit: `6aa1b180f6ff9f68e338e0a0fe7de5045b024241`  
Source: JPL Horizons geocentric Moon vectors, 30 epochs from 1900-03-15 through 2100-09-14. Three vector states per epoch at TDB offsets -0.01, 0, +0.01 day.  
Production reference: Swiss Ephemeris 3.02.00 via the application's geocentric adapter.

## Maximum absolute residuals

| Quantity | Maximum residual | Epoch | Unit |
|---|---:|---|---|
| True node longitude rate | 0.00009226682373 | 1914-11-19 | deg/day |
| True node distance rate | 6.85687544e-9 | 2082-08-26 | AU/day |
| Osculating apogee longitude rate | 0.00138436714423 | 2096-04-28 | deg/day |
| Osculating apogee latitude rate | 0.00011405878748 | 2096-04-28 | deg/day |
| Osculating apogee distance rate | 1.60415028e-8 | 2082-08-26 | AU/day |

## Interpretation and status

This is a diagnostic observation, not a validated accuracy claim. The 30-epoch grid shows that the seven-epoch rate-control maxima from the earlier regression do not bound the residuals over the full 1900–2100 sample. Several maxima exceed the existing seven-epoch test thresholds, particularly for the osculating apogee rates in the late-century sample.

The network diagnostic only verifies that the 30 JPL epochs can be fetched, parsed, and differentiated. It deliberately does not assert that the residuals meet the earlier thresholds. A green CI run therefore means the diagnostic completed, not that all 30 epochs pass an accuracy tolerance.

No production code, numerical tolerances, or public accuracy claims are changed by this report. PR #17 must remain unmerged until the outlying epochs and the comparison methodology are investigated, and any resulting regression fixture has independently justified tolerances.

## Method notes

- JPL vector states are requested in ICRF, geocentric to Earth, in AU and AU/day, with TDB sample times.
- The independent calculation derives the osculating eccentricity vector and orbital angular momentum from each state, then obtains the node and apogee directions.
- Ecliptic-of-date orientation is supplied by Astronomy Engine's EQJ-to-ECT rotation.
- Centered differences use a total span of 0.02 day. The frame dates use the matching UTC instants offset by ±0.01 day.
- The diagnostic is network-dependent and should not become a permanent CI dependency. Once the outliers are understood, preserve the required JPL samples as a static, provenance-documented fixture and remove the network test.
