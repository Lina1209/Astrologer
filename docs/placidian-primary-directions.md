# Ptolemy / Placidus-classic primary-direction research modules

## Pair kernel

`src/placidian-primary-directions.js` implements the proportional semi-arc construction for one supplied promissor/significator pair. It calculates ascensional differences for both points, uses the **moving promissor's** diurnal/nocturnal semi-arc as the proportional denominator (DSA = 90° + AD; Regulus Ptolemy worksheet NSA = 180° − AD), and calculates SRC/SOR, proportional part and directional arc. The fixed significator supplies the meridian distance and its quadrant selects the day/night side. It exposes two regional conventions explicitly and returns unsupported statuses for circumpolar or inconsistent geometry.

## Chart-wide pair enumeration

`src/placidian-primary-directions-set.js` enumerates supplied promissor/significator pairs, skips same-name self-pairs, validates coordinates and requires an explicit quadrant for each significator. It does not infer houses or coordinates.

`src/placidian-chart-adapter.js` adapts a calculated natal chart:
- requires the selected house system to be Placidus;
- validates that all 12 cusps are unique and ordered and that MC matches the 10th cusp, then derives each point's house from the supplied cusps;
- maps houses 1–3, 4–6, 7–9 and 10–12 to the four quadrants;
- converts ecliptic coordinates to equatorial RA/declination using Swiss Ephemeris true obliquity;
- offers a zodiacal projection (beta = 0) and an actual-ecliptic-latitude projection;
- reports excluded objects instead of silently assuming missing latitude;
- exposes the regional formula convention in the UI, keeping the quadrant-table and oblique-descension variants explicitly selectable.

This is a research adapter, not a complete or professionally validated primary-direction engine. The quadrant mapping depends on the supplied Placidus cusp sequence and the current house assignment convention; validate it against independent worked charts before treating it as a production result.

## Not implemented by these modules

- dexter/sinister naming and the alternative historical aspect-projection conventions;
- ASC/DSC, MC/IC and house-cusp significators in the pair engine;
- direct/converse event selection and duplicate-event resolution for the full chart;
- key-based conversion of directional arcs to ages/dates;
- Placidus Under the Pole;
- full Placidian Mundo position-circle construction;
- Regiomontanus directions.

Do not label solar arc or secondary progressions as primary directions. Do not mix the zodiacal semi-arc construction with Mundo or Under-the-Pole methods.

## Formula convention and independent control

For the Ptolemy / Placidus-classic worksheet implementation, the kernel now follows the explicit Regulus Technical Notes formulas on p. 4: DSA = 90° + AD and NSA = 180° − AD. The same document's p. 13 worked example explicitly says to use the moving planet's nocturnal semi-arc when its aspect ray falls below the horizon, even if the natal body itself is above it. This is why the aspect-ray altitude, not merely the natal planet's house, selects DSA versus NSA.

Other semi-arc formulations use a complementary 90° − AD quantity for a nocturnal *half*-arc. That is a different convention and must not be silently mixed into the Regulus Ptolemy worksheet method. The current implementation follows Regulus terminology and formula; numerical parity still requires reproducing the accompanying workbook's worked example and a GERMES 2.43 control chart.

## Validation status

Unit tests cover pair enumeration, input validation, quadrant assignment and explicit unsupported cases. They are software regression tests, not independent numerical controls. The adapter has not been validated against a published complete-chart result, native Swiss Ephemeris C output, or a supplied GERMES 2.43 export. It must remain clearly marked as research until those controls pass.

## References

- Regulus Astrology, Technical Notes on Primary Directions (2009/2011), mathematical outline for Ptolemy directions, Placidus-under-the-pole section, and Placidian Mundo worked examples: https://regulus-astrology.com/pdf/PD%20-%20Technical%20Notes%20on%20Primary%20Directions.pdf
- Astro Gold, Primary Directions Options: distinctions between semi-arc, Regiomontanus, Placidus-under-the-pole and zodiacal/mundo methods: https://www.astrogold.io/AG-MacOS-Help/primary_directions_options.html

## Zodiacal aspect-ray coordinate builder

`src/primary-direction-aspect-promissors.js` now constructs the two ecliptic ray coordinates for non-axial aspects (currently the default major set is conjunction, sextile, square, trine and opposition). Conjunction and opposition are emitted once; the other aspects produce both the minus and plus ecliptic positions. The output contains ecliptic longitude/latitude and equatorial RA/declination using the supplied true obliquity.

The latitude policy is explicit: `zero` projects the aspect ray onto the ecliptic; `promissor` retains the natal promissor's ecliptic latitude. The neutral `minus` / `plus` labels are intentional: dexter/sinister naming is not assigned until the chosen historical convention is fixed.

This is a coordinate-construction building block; it does not itself calculate a directional arc, resolve direct/converse event semantics, or convert arcs into dates. The chart adapter now uses these coordinates in a separate horizon/semi-arc diagnostic described below. That diagnostic must not be mistaken for a completed aspect-promissor engine.

### Aspect-ray horizon and semi-arc selection

The aspect-ray module exposes `placidianAspectRaySemiArc`. It determines the aspect point's actual altitude from equatorial coordinates, geographic latitude and RAMC. The aspect point's side of the horizon selects the moving promissor's diurnal versus nocturnal semi-arc, while the moving promissor's declination supplies its ascensional difference. This avoids the unsafe shortcut of selecting the semi-arc only from the natal house of the receiving planet: an aspect ray can be on the opposite side of the horizon from that planet.

Horizon-boundary and circumpolar cases return explicit unsupported statuses instead of guessed values. This geometry is now used by `calculatePtolemyNatalAspectDirections`, which feeds the aspect target and its actual quadrant into the proportional SRC/SOR kernel.

This behavior follows the worked-example note in Regulus Technical Notes, p. 13, which explicitly distinguishes the Moon's natal house from the side of the horizon occupied by its dexter sextile when selecting Venus's semi-arc. Astro Gold's method overview likewise describes Placidus semi-arc as proportional travel along each point's own diurnal or nocturnal semi-arc. See:
- https://regulus-astrology.com/pdf/PD%20-%20Technical%20Notes%20on%20Primary%20Directions.pdf
- https://www.astrogold.io/AG-MacOS-Help/primary_directions_options.html


## Direct and classical converse pair modes

`calculatePtolemyDirectionSet` accepts `directionMode`:
- `direct` (default): the supplied significator remains fixed and the promissor is the moving point;
- `converse`: classical converse exchanges those roles, so the original promissor becomes fixed and its own chart quadrant is required;
- `both`: returns both rows for every non-self pair.

This follows the classical distinction described by Martin Gansten: direct carries the promissor to the significator, while classical converse carries the significator to the promissor under the same primary motion. Some modern programs instead define converse as moving the promissor backwards; that is a different convention and is not silently mixed into this implementation. See https://astrology.martingansten.com/wp-content/uploads/2020/08/PrimaryDirectionsChapter.pdf and https://docs.rhythmseven.com/aquila/direction-profection-studies/primary-direction-settings.

The chart adapter and Placidus directions UI now expose `direct`, `converse` and `both`; the default remains `direct`. The UI labels converse as classical role exchange, not as the modern convention of moving the promissor backwards. These are software-supported research options, not verified numerical parity claims against GERMES 2.43.


## Natal chart aspect-ray diagnostics

`calculatePtolemyNatalAspectPromissorGeometry` in `src/placidian-chart-adapter.js` now connects each included natal point to its major zodiacal aspect-ray coordinates and runs the horizon/semi-arc diagnostic for each ray. The Placidus directions report displays the ray longitude, actual altitude, selected diurnal/nocturnal semi-arc and explicit unsupported cases. The ecliptic-latitude option is respected; the zodiacal projection uses zero latitude.

This is deliberately a diagnostic layer, not yet a directional-arc calculation. It does not feed aspect rays into the proportional SRC/SOR kernel, because the exact aspect-ray proportional formula, ray/significator role, dexter/sinister naming and direct/converse treatment still require a fixed historical convention and a numerical worked-chart control. No aspect-ray row is presented as a dated event or as a completed primary direction.


## Zodiacal aspect primary directions

`calculatePtolemyNatalAspectDirections` now enumerates directions from each natal body to the major zodiacal aspect points of every other natal body. In direct mode, the natal body is the moving promissor and the aspect point of the other body is the fixed significator. In classical converse mode, the fixed and moving roles are exchanged. The `both` mode emits both sets. The UI uses the existing direct/converse selector for this calculation as well.

The aspect ray's actual local position determines the fixed point's quadrant in direct mode. The ray's side of the horizon selects the moving planet's day/night semi-arc; the moving planet's own declination supplies AD. The pair kernel therefore uses the moving promissor's semi-arc as the proportional denominator. This matches the worked note in Regulus Technical Notes, p. 13: the Moon's dexter sextile can fall below the horizon even when the Moon itself is above it, and the nocturnal semi-arc of moving Venus is then used. The code deliberately does not infer dexter/sinister from the neutral `minus`/`plus` coordinate label.

This is a first software implementation of zodiacal aspect directions, not a claim of numerical parity. It follows the Regulus Ptolemy worksheet convention DSA = 90° + AD and NSA = 180° − AD. This formula choice is now explicit in code and regression tests; independent numerical validation against the original workbook and GERMES 2.43 is still pending. The calculation also still lacks angle/cusp significators, additional aspect families, event de-duplication, time-key conversion and GERMES 2.43 comparison.
