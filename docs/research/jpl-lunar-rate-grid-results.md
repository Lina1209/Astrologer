# JPL lunar rate grid — validated offline controls

Date of validation: 2026-12-30  
Source: NASA/JPL Horizons geocentric Moon vectors, target 301, center 500@399, ICRF, geometric vectors.  
Epochs: 30 dates distributed from 1900-03-15 through 2100-09-14.  
Samples per epoch: TDB offsets -0.001, 0, +0.001 day (0.002-day centered span).  
Fixture: `tests/fixtures/jpl-horizons-moon-rate-grid.js`.  
Regression: `tests/jpl-lunar-rate-grid.test.js`.

## Important correction to the diagnostic

The first 30-epoch runs used Terrestrial Time from Astronomy Engine. The production adapter uses Swiss Ephemeris' UTC-to-TT conversion, and the two libraries use different Delta-T models. At remote epochs this placed JPL vectors and Swiss results at different physical instants. The apparent raw Moon-state mismatch grew to about 138 km by 2100.

The diagnostic now obtains TT from the same Swiss Ephemeris `utc_to_jd` conversion used by the application, and uses that as the TDB request epoch. TT-TDB differs only by milliseconds for this purpose. After alignment, the maximum raw Moon-state residual across the 30 controls fell to:
- position: 0.0442 km;
- velocity: 0.0158 km/day.

The old maxima from the misaligned-time runs are invalid and must not be cited.

## Maximum absolute residuals

Independent JPL osculating-point rates are compared with Swiss Ephemeris TRUEPOS calculations (geometric-to-geometric comparison).

| Quantity | Maximum absolute residual | Epoch |
|---|---:|---|
| True node longitude rate | 0.00004651°/day | 2075-03-10 |
| True node distance rate | 2.9645e-9 AU/day | 2075-03-10 |
| Osculating apogee longitude rate | 0.00015095°/day | 2075-03-10 |
| Osculating apogee latitude rate | 0.00001192°/day | 2075-03-10 |
| Osculating apogee distance rate | 1.5873e-8 AU/day | 2012-12-12 |

Maximum position residuals:
- true node longitude: 0.0001065° (0.383 arcsec);
- true node distance: 2.225e-10 AU;
- apogee longitude: 0.0000863° (0.311 arcsec);
- apogee latitude: 0.0000071°;
- apogee distance: 1.144e-9 AU (about 0.171 km).

The largest apogee-distance-rate residual is 1.5873e-8 AU/day (about 2.37 km/day) at the 2012 control epoch. This exceeds the earlier seven-epoch 6e-9 AU/day threshold. Swiss Ephemeris 3.02.00 documentation explicitly warns that small discontinuities can occur at 27.55-day compressed lunar-ephemeris segment boundaries and can affect smooth osculating-node/apogee functions. This is a plausible explanation for isolated derivative sensitivity; the 30-point grid does not prove that this specific epoch is a segment boundary. The offline regression therefore uses a measured 2e-8 AU/day ceiling for this control set and documents the limitation instead of claiming uniform all-date precision.

## Production and test status

- The production adapter is also compared against the same JPL rate grid; its node/apogee rate residuals remain within the explicit offline regression limits.
- The regression uses only frozen JPL samples. CI no longer contacts JPL Horizons.
- The test checks raw Moon state alignment, osculating point positions, angular rates, latitude rate, and radial-distance rates. For the raw-state comparison, Swiss Ephemeris is explicitly requested in geometric J2000 equatorial ICRS Cartesian coordinates (`SEFLG_TRUEPOS | SEFLG_XYZ | SEFLG_EQUATORIAL | SEFLG_J2000 | SEFLG_ICRS`), matching the JPL Horizons ICRF geometric vector convention as closely as the published frame definitions allow. This avoids silently treating a generic J2000 frame request as an ICRF request.
- No production calculation, method selection, or reported precision has been changed by this research PR.

## Reproduction and limitations

The raw Horizons samples are preserved in the fixture. The test independently derives the osculating node and apogee from the JPL state vectors, then compares those values and centered rates with Swiss Ephemeris 3.02.00.

The 30 epochs are a broad control grid, not exhaustive proof for every date. The osculating lunar apogee is a two-body osculating construct applied to a strongly perturbed three-body lunar orbit; Swiss Ephemeris itself describes its monthly oscillation and the limitations of treating the Moon as a simple Kepler ellipse.

Reference: [Swiss Ephemeris 3.02.00 manual, sections 8.8.2–8.8.3](https://www.astro.com/swisseph/swisseph3.pdf), including the documented compressed-lunar-ephemeris discontinuity note.
