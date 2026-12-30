# Pholus: JPL Horizons vs Swiss Ephemeris residuals

## Scope

This note records the observed comparison of geometric geocentric Cartesian ICRF states for Pholus (5145) at nine UTC epochs from 1900 through 2100, and the resulting production source correction. It is a diagnostic record, not an accuracy certification.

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

## Confirmed Swiss Ephemeris orbit-source split

The official Swiss Ephemeris 3 repository contains a direct developer note in commit [f439d6975e3e50319ff6b7e5bc8d35dcd88f776e](https://github.com/aloistr/swisseph3/commit/f439d6975e3e50319ff6b7e5bc8d35dcd88f776e), dated 18 December 2026. It resolves the key ambiguity in the earlier investigation:

- `SE_PHOLUS` reads Pholus from the built-in planetary file `sepl_18.se3`, which the developer explicitly identifies as containing the **old orbit**.
- The separate numbered-asteroid file `ast5/se05145.se1` was replaced on 16 December 2026 with a **newer Pholus orbit**.
- Swiss Ephemeris test suite 24.3 compares `SE_PHOLUS` with `SE_AST_OFFSET + 5145`; the two sources no longer meet the ordinary asteroid-file tolerance.
- The developer reports longitude/latitude differences as large as 4.97e-3 / 9.74e-4 degrees in 1800, 3.57e-5 degrees in longitude in 2000, 4.50e-5 / 2.79e-5 degrees in 2025, and 4.85e-4 / 3.29e-4 degrees in 2400. The test therefore gives Pholus its own 1e-2-degree tolerance; the note says that tolerance can return to the ordinary value once the planetary files are rebuilt with the newer orbit.

This repository pins `swe3wasm` 3.2.0, whose adapter identifies its engine as Swiss Ephemeris 3.02.00. Before PR #40, the chart adapter called `engine.SE_PHOLUS` and therefore used the old-orbit built-in path. Since PR #40 (main commit `e76d757`), the browser app loads the pinned `ast5/se05145.se1` file from its own origin and calculates Pholus with `SE_AST_OFFSET + 5145`. If that file cannot be loaded, the app falls back to `SE_PHOLUS` and labels the fallback in the calculation passport.

This is strong, source-specific evidence for an orbit-solution mismatch behind the earlier comparison. It does not, by itself, prove that every part of the measured Cartesian ICRF residual is explained by the orbit difference, nor does it establish an accuracy tolerance for the application's production result.

## Other relevant Swiss Ephemeris documentation

The official Swiss Ephemeris 3.02.00 documentation also establishes:

- Pholus is stored in the planetary ephemeris files `sepl*.se3`.
- Chiron and Pholus were recomputed in November 2026 with the Swiss Ephemeris `numint3` integrator and the 16 perturbing asteroids described in that documentation.
- Since December 2026, Swiss Ephemeris uses full-precision orbital elements from JPL's Small-Body Database for asteroids with a short observation arc (less than one orbital period), described as mostly Centaurs and trans-Neptunian objects.

The December developer note above makes the practical distinction explicit: the separate Pholus asteroid file has the newer orbit, while the built-in `SE_PHOLUS` data in `sepl_18.se3` remained on the old orbit at that point.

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

1. The previous application source was built-in `SE_PHOLUS` from `sepl_18.se3`, documented by the Swiss Ephemeris developer as the old orbit. The current browser production path is the separate numbered asteroid file when its checksum-verified asset is available.
2. A separate file `ast5/se05145.se1` contains a newer orbit as of 16 December 2026. Swiss Ephemeris' own test suite confirms that these two Pholus sources differ beyond its ordinary asteroid-file tolerance.
3. The JPL fixture records Horizons solution JPL#24. The new-vs-old Swiss file distinction is a concrete reason not to treat the built-in `SE_PHOLUS` calculation as a like-for-like reproduction of JPL#24.
4. The source note reports angular differences between the two Swiss Pholus paths. It does not directly quantify the contribution of that difference to our Cartesian ICRF residuals; a controlled calculation through both Swiss paths is still needed to measure it.
5. The TT/TDB conversion in the acquisition script uses leading periodic terms. Its correction is on the order of milliseconds and should remain documented, but the observed position residuals must not be attributed to it without a separate controlled test.
6. No hard accuracy tolerance should be introduced from these nine samples alone.
7. The production chart path now uses the numbered-asteroid file after checksum verification; if it is unavailable, the old built-in path is explicitly labelled rather than silently presented as equivalent.

## Separate-file validation path

The official Swiss Ephemeris asteroid-file index now lists the long file at `https://ephe.scryr.io/ephe/ast5/se05145.se1` with a directory timestamp of **16 December 2026 08:31** and size **178 KB**; the short 1500–2100 file is listed alongside it. This gives us a public source for the newer numbered-asteroid path.

The `swe3wasm` guide documents that `load_ephe_files()` can load numbered-asteroid files from a URL, and that numbered asteroids are calculated with `SE_AST_OFFSET + catalogue number`. An isolated comparison script now uses that API to load `ast5/se05145.se1`, calculate both `SE_PHOLUS` and `SE_AST_OFFSET + 5145` at the exact TT epochs in the captured JPL fixture, and report position/velocity residuals for both paths.

Run it through the GitHub Actions workflow **Compare Pholus orbit sources** (`.github/workflows/pholus-orbit-source-comparison.yml`). It runs on relevant pushes to the research branch or `main`, and can also be started manually. The JSON report is uploaded as a workflow artifact. It remains isolated from chart calculations and asserts no accuracy threshold.

## Measured comparison of both Swiss Pholus paths

The isolated workflow successfully loaded `ast5/se05145.se1` from the official public file host and compared both Swiss paths with the same nine JPL Horizons JPL#24 vectors, at the same TT epochs, center, frame, geometric corrections and units.

| Swiss path | Mean position residual | Maximum position residual | Maximum velocity residual |
|---|---:|---:|---:|
| Built-in `SE_PHOLUS` (`sepl_18.se3`, old orbit) | 0.0003975599 AU | 0.0011405067 AU | 6.0148759e-7 AU/day |
| `SE_AST_OFFSET + 5145` (`ast5/se05145.se1`, newer orbit) | 0.0000001376 AU | 0.0000002255 AU | 1.6846356e-8 AU/day |

The newer numbered-asteroid path reduced the maximum position residual by approximately **5,058×** over these nine sampled epochs. Its maximum position residual is about **34 km**; the old built-in path's maximum is about **170,617 km**. This is strong empirical evidence that the newer file is the appropriate Swiss path when matching the captured JPL Horizons solution. It is still a nine-epoch comparison, not a universal accuracy guarantee.

The downloaded file response reported:
- Last modified: **16 December 2026 08:31:06 GMT**
- Size: **182,508 bytes**
- `Access-Control-Allow-Origin`: absent
- SHA-256: `60ce5a60950d54fab2118541446bf90e8b7eb77a73397ace3610692e264bc704`

Because the file host does not advertise browser CORS access, the published browser app does not fetch it directly cross-origin. PR #40 adds a build-time downloader that verifies the pinned SHA-256 and places the file under `public/ephe/`; the browser then loads it from the application's own origin. The service worker precaches the file. If the file is missing or fails to load, the calculation passport explicitly identifies the built-in fallback.

The successful workflow report is available at [GitHub Actions run 52735423519](https://github.com/Lina1209/Astrologer/actions/runs/52735423519) (artifact: `pholus-orbit-source-comparison`, retained for 30 days).

## Follow-up

- Keep the SHA-256 pin synchronized only after reviewing upstream file changes and rerunning the isolated comparison.
- Expand the epoch grid and independently verify additional JPL Horizons intervals before describing the residuals as a general accuracy guarantee.
- Keep the explicit fallback and source provenance visible in every chart mode and archive record.
- Keep the old/new source distinction and all residuals visible; add a numerical tolerance only after an independent accuracy requirement and adequate epoch sampling have been established.

## Reproduction

Run:

```sh
node --test tests/jpl-swiss-cartesian-comparison.test.js
node scripts/compare-pholus-orbit-sources.mjs artifacts/pholus-orbit-source-comparison.json
```

The test checks finite states and epoch alignment, and emits the historical built-in-path residual diagnostics. The separate comparison script measures both Swiss paths against the captured JPL fixture without asserting a universal accuracy threshold.

## Official references

- Swiss Ephemeris developer commit documenting the old built-in Pholus orbit and newer `ast5/se05145.se1`: https://github.com/aloistr/swisseph3/commit/f439d6975e3e50319ff6b7e5bc8d35dcd88f776e
- Swiss Ephemeris 3.02.00 documentation, sections 2.3.1–2.3.6 and 2.3.8–2.3.9: https://www.astro.com/swisseph/swisseph3.htm?lang=e
- JPL Small-Body Database API documentation: https://ssd-api.jpl.nasa.gov/doc/sbdb.html
- JPL Small-Body Database Lookup: https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html

Documentation checked on 2026-12-30.
