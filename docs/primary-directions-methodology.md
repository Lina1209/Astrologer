# Primary directions: method taxonomy and implementation contract

## Purpose

This document prevents the application from treating different primary-direction schools as interchangeable. A primary direction rotates the natal celestial sphere and converts a directional arc to an age/date using an explicitly selected key. It is not a secondary progression and is not a solar-arc direction.

The current `src/primary-directions.js` remains a deliberately limited meridian subset to natal MC/IC. It must not be described as a complete primary-direction engine.

## Method families that must remain separate

### 1. Meridian directions to MC/IC

The existing module converts ecliptic coordinates to equatorial right ascension and declination, then measures the direct and converse meridian arcs to natal MC and IC. It supports a zero-ecliptic-latitude zodiacal projection and an actual-ecliptic-latitude projection. An opt-in `includeAnglesAsPromissors` mode adds natal ASC and DSC as promissors to the MC/IC targets; the default remains off to preserve existing result sets.

This is only the meridian subset. It does not solve directions to ASC/DSC as significators, interplanetary aspects, mundane positions, or Placidus position circles. ASC/DSC as significators are calculated by the separate OA/OD horizon-angle module; the two geometries must not be merged into one formula.

### 2. Ptolemy / Alchabitius / Placidus-classic semi-arc interplanetary directions

A published worked-method description specifies the following sequence:

1. Compute right ascension and oblique ascension for both significator and promissor.
2. Form the signed/cyclic differences in the right circle (SRC) and in the region (SOR).
3. Determine the proportional part from the absolute SRC–SOR difference.
4. For a significator below the horizon, use lower meridian distance divided by nocturnal semi-arc (LMD/NSA); above the horizon, use upper meridian distance divided by diurnal semi-arc (UMD/DSA).
5. Apply the quadrant-specific addition/subtraction rule to obtain the directional arc.
6. Convert the arc to age using the selected key.

The implementation must encode quadrant and direct/converse conventions explicitly. It must not infer them from a generic RA difference or silently switch between oblique ascension and oblique descension.

### 3. Placidian Mundo directions

Mundo directions work with a point's actual mundane position and semi-arc rather than merely its zodiacal longitude. A published worked example expresses the proportional placement as:

`cuspalDistance_promissor = cuspalDistance_significator / semiArc_significator * semiArc_promissor`

The relevant diurnal or nocturnal semi-arc depends on whether the bodies are above or below the horizon. The full implementation also needs the planet-specific position-circle/cusp geometry and must account for the promissor's actual declination.

This method must not be approximated by applying one shared zodiacal longitude shift to every body.

### 4. Placidus under the pole

This is a distinct zodiacal direction method that derives a pole for the significator and computes the promissor's oblique ascension under that pole. It is not the same as Placidian Mundo and is described in the published source as an approximation to the true semi-arc method.

### 5. Regiomontanus under the pole

This uses a different position-circle construction and a different significator pole from Placidus under the pole. It must have a separate implementation and validation set.

## Geometry primitives already available

- `src/placidus-semi-arc.js`: diurnal/nocturnal semi-arcs, ascensional difference, circumpolar and grazing status, and temporal fractions.
- `src/placidus-mundo.js`: proportional scaling of a promissor's cuspal distance. This is one Mundo calculation primitive, not a complete direction engine.
- `src/local-sphere.js`: ecliptic-to-equatorial and local-horizon coordinates, hour angle, altitude, and semi-arc diagnostics.
- `src/spherical-geometry.js`: great-circle and directed-arc operations.
- `src/placidus-cusps.js`: research solver for Placidus house cusps, not a primary-direction solver.

These primitives are not, by themselves, a complete primary-direction algorithm. In particular, a temporal fraction is not a position-circle intersection and cannot be substituted for the complete direction arc without a declared method.

## Published numerical control: Placidian Mundo proportional distance

A reproducible published control is available in Regulus Astrology's *Technical Notes on Primary Directions*, pp. 11–12, reproducing Sepharial's King Edward VII example (9 November 1841, London). For direct Venus to conjunction with the Moon, the source gives:

- Moon's cuspal distance from the 8th Placidus cusp: 24.34 right-ascension degrees;
- Moon's diurnal semi-arc: 85.45°;
- Venus' diurnal semi-arc: 82.45°;
- scaled Venus cuspal distance: 23.48° (source precision: two significant digits);
- Venus' own 8th-cusp reference: 155.47°;
- target position: 178.96°;
- Venus right ascension: 198.39°;
- reported directional arc: 19.42867° (19°26′), compared with Sepharial's 19°25′ and the Placidus program's 19.42824°;
- projected date using the source's procedure: 14 April 1861.

The `scaleMundoCuspalDistance` helper and its regression test reproduce only the proportional-distance step. They do not claim to calculate the planet-specific cusps or the complete Mundo direction. The source explicitly distinguishes the diurnal semi-arcs used here (both bodies above the horizon) from nocturnal semi-arcs required below the horizon.

This is a published method-control fixture, not an independent end-to-end validation of a complete primary-direction engine. The complete Placidian Mundo method remains research-only until planet-specific cusps, aspects, direct/converse motion, all quadrants, and independently sourced full-chart controls are implemented and verified.

## Validation contract before exposing a new method

Each method must have:

- at least one independently published numerical worked example with a known directional arc;
- independent control data that is not generated by the production implementation;
- direct and converse cases, including exact 0° and 180° boundaries;
- significators in all four quadrants and both hemispheres;
- non-zero ecliptic latitude and an explicitly documented zero-latitude alternative;
- circumpolar and grazing cases that return explicit unsupported statuses rather than NaN or fabricated dates;
- aspect promissors (dexter/sinister) tested independently from conjunctions;
- a documented time key and reproducible arc-to-date conversion;
- clear output metadata naming the exact school, projection, latitude convention, motion, key, and limitations.

A method remains research-only until these controls pass. The UI must show the exact method and its limitations, and must never label solar arc or secondary progressions as primary directions.

## References

- Regulus Astrology, *Technical Notes on Primary Directions* (2009/2011), especially the mathematical outline for Ptolemy directions, the Placidus-under-the-pole section, and the King Edward VII Placidian Mundo worked examples: https://regulus-astrology.com/pdf/PD%20-%20Technical%20Notes%20on%20Primary%20Directions.pdf
- Astro Gold, *Primary Directions Options*, for a concise distinction between Placidus semi-arc, Regiomontanus, Placidus under the pole, and zodiacal/mundo direction types: https://www.astrogold.io/AG-MacOS-Help/primary_directions_options.html

The references describe astrological calculation conventions. They are not evidence that astrological interpretations predict real-world events.


## Placidian Mundo pair kernel (research scope)

`src/placidus-mundo.js` now includes `calculatePlacidianMundoDirection`, a single-pair conjunction kernel built on the proportional cuspal-distance relation:

`CD_promissor = CD_significator / SA_significator × SA_promissor`.

Inputs include the significator's measured distance from the relevant cusp, the selected significator semi-arc, the promissor's corresponding semi-arc, the promissor-specific cusp anchor in right ascension, and the promissor's natal right ascension. The semi-arc type is explicit (`diurnal` or `nocturnal`) and is selected according to the significator/aspect point's side of the horizon. The caller must provide the correct individual Placidus cusp anchor and consistent RA measurements; this kernel does not derive planet-specific cusps or house specula.

A regression control uses the published King Edward VII Venus-to-Moon example (Regulus Astrology, *Technical Notes on Primary Directions*, pp. 11–12): Moon cuspal distance 24.34 RA°, Moon DSA 85.45°, Venus DSA 82.45°, Venus cusp anchor 155.47 RA°, Venus RA 198.39°, and published arc 19.42867°. The implementation preserves full precision internally; with the rounded published inputs it obtains 19.43453°, within 0.01° of the worksheet result. This is an explicit rounding-tolerance comparison, not an exact full-precision reproduction.

The kernel can express direct and converse motion as opposite RA arc orientations and marks arcs at or above 180° as ambiguous for automatic date projection. It remains a pair-level conjunction calculation. Chart-wide point/cusp generation, mundanely measured aspects, planet-specific house cusps, complete direct/converse enumeration, UI chart integration and comparison against a full GERMES 2.43 output remain outstanding. No full Placidian Mundo engine or software parity is claimed.


## Planet-specific Placidus Mundo cusp anchors

The new `src/placidus-mundo-cusps.js` module calculates the twelve **right-ascension anchors on one body's own parallel of declination**. It is deliberately not an ecliptic-longitude house cusp calculator and not a complete primary-direction engine.

For a body with declination `δ` at geographic latitude `φ`, it first calculates its own diurnal and nocturnal semi-arcs. The intermediate anchors are placed at one-third and two-thirds of the corresponding semi-arc from the shared MC/IC. The MC and IC anchors are shared; the intermediate RA anchors vary with the body's declination. The Ascendant and Descendant anchors are independently cross-checked using both the diurnal and nocturnal routes. Circumpolar and grazing cases return no cusp set.

This follows the distinction in the published Placidian Mundo worked example: each planet has its own diurnal/nocturnal path and customized set of house cusps, while the 4th and 10th cusps remain common. The Placidus mundane-position construction also defines house divisions as proportional positions on the body's own semi-arc. See Regulus Astrology, *Technical Notes on Primary Directions*, pp. 11–12, and Alexey Borealis, *Mundane Position in the Placidus System* and *House Cusps in Placidus System*.

Validation is currently geometric: independent one-third/two-thirds formulas, shared MC/IC, variation with declination, horizon-side consistency, and explicit unsupported statuses. This does **not** yet prove parity with Janus, Morinus, Kolev, or GERMES. The next required control is to reproduce the published Edward VII Venus/Moon customized cusp anchors from the complete source worksheet, then wire this module into the pair kernel without substituting ecliptic cusps for individual RA anchors.


## Integrated planet-pair geometry (research scope)

`calculatePlacidianMundoPlanetPair` connects the individual cusp-anchor generator to the proportional pair kernel. For the selected house number, it:

1. builds a separate twelve-anchor RA cusp set for the significator's declination;
2. builds another set for the promissor's declination;
3. measures the significator's RA distance from its own same-numbered cusp in the explicitly selected direction;
4. selects the corresponding diurnal or nocturnal semi-arc for each body;
5. scales the significator's cusp-distance/semi-arc ratio to the promissor's semi-arc; and
6. measures the direct or converse RA arc from the promissor's own same-numbered cusp.

This follows the published definition of Placidus mundane position: the ratio of meridian distance to the body's own semi-arc is preserved, and house-cusp mundane positions are spaced in 30-degree increments from the oblique ascension of the Ascendant. The inverse transformation maps those mundane positions back to RA on each body's own declination circle (Alexey Borealis, *Mundane Position in the Placidus System*, 8 May 2024: https://alexeyborealis.com/blog/placidus-mundane/). The one-third/two-thirds semi-arc expressions in the cusp helper are the corresponding RA distances from MC/IC for those 30-degree mundane divisions.

The wrapper deliberately requires the caller to specify the relevant cusp number, horizon-side semi-arc type, and forward/backward distance orientation. It does not infer which mundane cusp is appropriate for a significator/aspect point, determine the aspect's own declination, enumerate all planet/aspect combinations, or prove a full chart result. Circumpolar and grazing cusp sets remain unsupported. The existing King Edward VII fixture still validates the proportional step with published rounded inputs; an end-to-end independent test of the customized Venus/Moon speculum remains outstanding. Therefore this integration is a research tool, not a complete or GERMES-equivalent primary-direction engine.


## Forward/inverse Placidian Mundo position transform (research scope)

`src/placidian-mundo-position.js` adds a general equatorial-coordinate transform, separate from the planet-specific cusp-anchor and proportional-distance helpers:

- Forward: for a point above the horizon, preserve its upper meridian distance / diurnal semi-arc ratio; below the horizon, preserve its lower meridian distance / nocturnal semi-arc ratio. Transfer that fraction to 90° on the celestial equator to obtain its mundane right ascension.
- Inverse: take a target mundane RA, determine its MC/IC side, and transfer the corresponding fraction of 90° back onto the promissor's own diurnal/nocturnal semi-arc at its declination.
- Pair wrapper: move one promissor to the significator's mundane RA and return an explicitly signed RA arc. Key/date projection remains a separate step.

The derivation follows Alexey Borealis, *Mundane Position in the Placidus System* (8 May 2024), equations (1)–(3): https://alexeyborealis.com/blog/placidus-mundane/ . The author's primary-direction derivation gives the endpoint approach and a Churchill numerical example, but that example is not yet encoded as a fixture because the full natal input set needed to independently reproduce its mundane position is not present in the project.

Tests currently cover the zero-declination equatorial identity, forward/inverse round trips in both hemispheres and on both sides of the horizon, explicit circumpolar refusal, and a zero-arc identity. These are mathematical consistency tests, not an independent published chart-level validation. This module remains research-only; it does not enumerate mundane aspect points, select significators/promissors automatically, handle every classical motion convention, or establish GERMES parity.

References:
- Alexey Borealis, *Mundane Position in the Placidus System*: https://alexeyborealis.com/blog/placidus-mundane/
- Alexey Borealis, *Primary Direction in Placidus System*: https://alexeyborealis.com/blog/placidus-direction/
- Solar Fire manual, *Primary Directions*: https://alabe.com/SFXManual/primary_directions_in_solar_fi.html

## Mundane aspect-direction primitive (research scope)

`calculatePlacidianMundoAspectDirection` in `src/placidian-mundo-position.js` adds a separate aspect-direction primitive:

1. Convert the significator's actual equatorial position (including its declination) to its Placidus mundane position.
2. Construct the selected mundane aspect point by adding or subtracting the aspect angle on the mundane-position circle.
3. Inverse-transform that target mundane position to the promissor's own declination circle using its own diurnal/nocturnal semi-arc.
4. Measure the signed RA arc from the promissor's initial position to that endpoint. Direct/converse sign convention is explicit; age/date projection remains separate.

This is the primary-mundane convention described by the Solar Fire manual: mundane aspects are measured from the actual mundane position of the significator, while zodiacal aspect directions instead form an ecliptic aspect point from the promissor's longitude. These are different methods and must not be merged. See Solar Fire, *Primary Directions*, “Mundane or Zodiacal”: https://alabe.com/SFXManual/primary_directions_in_solar_fi.html . Astrodienst's *Mundane Aspect* overview also distinguishes mundane aspects from zodiacal aspects: https://www.astro.com/astrowiki/en/Mundane_Aspect .

The API calls its two branches `forward` and `backward` on the mundane-position circle. These labels specify the signed construction only; they do not claim to settle every historical dexter/sinister convention or every school's treatment of converse motion. Tests include an equatorial identity control, both branches, converse sign reversal, non-zero and differing declinations, and invalid inputs. These are mathematical controls, not an independently published full-chart numerical fixture.

This remains a research primitive. It does not yet enumerate every promissor/significator/aspect combination, select the correct aspect branch according to a complete historical school, integrate with the application's chart UI, or establish GERMES 2.43 parity. Do not present it as a complete Placidus primary-direction engine.



## Zodiacal aspect-point construction (research primitive)

`src/zodiacal-aspect-promissor.js` builds a conventional zodiacal aspect point before any directional-arc calculation. It applies the selected aspect angle to the promissor's ecliptic longitude, using the decreasing-longitude branch for dexter and increasing-longitude branch for sinister, then converts the resulting ecliptic longitude/latitude to equatorial RA and declination with the shared coordinate transform.

The aspect ray's ecliptic latitude is an explicit choice: `zero` projects it onto the ecliptic, while `promissor` retains the promissor's ecliptic latitude. The returned result records the exact branch, latitude mode, aspect point, RA and declination. Conjunction and opposition have no dexter/sinister branch. The helper accepts named major aspects or a caller-supplied angle between 0° and 180°.

This is not a full zodiacal primary-direction method: it does not calculate the significator's pole/OA, semi-arc proportional correction, directional arc, direct/converse event date, or chart-wide combinations. Nor is it Morinus' mundane circle of aspects or Bianchini's latitude construction. Regulus' notation guide distinguishes zodiacal projections from mundo directions and explicitly distinguishes zero and full latitude assignments; the Regulus technical notes define the separate Ptolemy semi-arc arc calculation. See:
- Regulus Astrology, *Primary Directions Notation*, pp. 2–3: https://www.regulus-astrology.com/pdf/Primary%20Directions%20Notation.pdf
- Regulus Astrology, *Technical Notes on Primary Directions*, pp. 4–5: https://regulus-astrology.com/pdf/PD%20-%20Technical%20Notes%20on%20Primary%20Directions.pdf
- Astrodienst, *Primary Directions*: https://www.astro.com/astrowiki/en/Primary_Directions

Validation includes longitude wraparound, dexter/sinister branch separation, conjunction/opposition handling, zero/full promissor-latitude modes, and an independently expanded spherical-coordinate conversion fixture. A published full-chart directional-arc control is still required before exposing this primitive as a finished zodiacal direction engine.


## Chart-wide semi-arc position diagnostics

`src/placidian-semiarc-chart.js` applies the forward Placidus semi-arc position transform to every supplied natal point. Each point is evaluated using its own equatorial declination and the chart's RAMC/geographic latitude. The result records its diurnal/nocturnal semi-arc, fraction through that semi-arc, altitude, equatorial mundane position and one of four geometric sky quadrants: upper-east, upper-west, lower-east, lower-west. Horizon and meridian boundaries are marked explicitly rather than forced into a quadrant.

The internal offset is RA − RAMC, the negative of conventional local hour angle. The new layer calls it `meridianOffset` and uses its sign consistently for east/west classification. Quadrant names are geometric diagnostics, not house numbers.

Unsupported circumpolar and grazing points remain in the chart result with null semi-arc fraction and null mundane position. A mixed chart returns `partial`, preserving both solved and unsupported points.

Solar Fire describes semi-arc positions as proportional positions within the four major quadrants, with each point measured against its own semi-arc. Astro Gold likewise defines Placidus semi-arc positions using the fraction of the object's own diurnal/nocturnal semi-arc and notes that circumpolar points cannot be used as significators:
- Solar Fire, *Primary Directions*: https://alabe.com/SFXManual/primary_directions_in_solar_fi.html
- Astro Gold, *Primary Directions Options*: https://www.astrogold.io/AG-MacOS-Help/primary_directions_options.html
- Martin Gansten, *Primary Directions*, chapter 1: https://astrology.martingansten.com/wp-content/uploads/2020/08/PrimaryDirectionsChapter.pdf

This layer is not a direction enumerator. It does not yet pair promissors with significators, generate aspect rays, resolve classical converse by swapping roles, or project an arc to a key date. Those operations must consume these diagnostics only after separate published numerical controls are in place.


## Chart-wide Placidus semi-arc conjunction enumeration (research scope)

`src/placidian-semiarc-directions.js` adds a first chart-wide orchestration layer for mundane conjunction candidates. It iterates every unordered pair of supplied equatorial chart points. The direct candidate uses the first point as promissor and the second as significator. When enabled, the classical-converse candidate swaps those roles and runs a fresh direct pair calculation. This is deliberately different from the modern shortcut of negating the signed direct arc.

The module delegates geometry to the existing `calculatePlacidianMundoConjunction` kernel and preserves unsupported circumpolar/grazing results. It returns signed RA arcs and explicit metadata; it does not project dates. The existing key-date module intentionally rejects a classical-converse label because classical converse must be represented by the swapped-role geometry, not by a negative direct arc.

Scope is intentionally narrow: conjunctions only. Mundane aspect branches, zodiacal aspects, historical dexter/sinister selection, a complete school-specific promissor/significator catalogue, UI integration, and independent published full-chart numerical validation are not included. This is an enumeration scaffold, not a finished or GERMES-equivalent primary-direction engine.


## Chart-wide mundane aspect enumeration (research scope)

`src/placidian-semiarc-aspect-directions.js` adds a batch enumerator over unordered chart-point pairs, caller-supplied aspect angles and explicit forward/backward mundane branches. It delegates every candidate to the existing one-pair `calculatePlacidianMundoAspectDirection` kernel, so the significator's actual mundane position and the promissor's own declination circle remain separate parts of the geometry.

When classical converse is enabled, the pair roles are exchanged and the calculation is performed again. It is not represented by negating the direct arc. The result keeps the signed RA arc and unsupported statuses; it does not project symbolic dates.

This module is specifically for mundane aspects. It does not reuse the separate zodiacal/ecliptic aspect-promissor geometry. The branch labels forward/backward are geometric labels only and do not settle all historical dexter/sinister conventions. A complete historical promissor catalogue, independent published full-chart numeric validation, date projection and UI integration remain outstanding.


## Integrated Placidus semi-arc aspect report (research scope)

`src/placidian-semiarc-aspect-report.js` now composes the chart-wide mundane aspect enumerator, the symbolic Ptolemy/Naibod key-date projection layer, and the diagnostic polar SVG chart into one report. Each candidate carries its own geometry status, signed arc, aspect branch, direct/classical-converse motion label, date-projection status and a short explanation tied to that exact candidate. The report also returns counts for solved geometry, unsupported geometry, projected dates, ambiguous arcs and candidates deliberately left undated.

The chart displays only numeric geometric arcs and includes the exact candidate labels; its radius is explicitly diagnostic and does not encode arc magnitude. Date estimates remain symbolic key conversions. Classical converse candidates retain their independently recalculated swapped-role geometry but remain undated by this projection layer. Negative direct arcs are not silently treated as direct dates; modern converse estimates are available only through the explicit opt-in flag and are labelled separately.

This is an integration/reporting layer, not a completed UI workflow or a full historical primary-direction engine. It does not resolve the historical dexter/sinister convention, supply a full school-specific promissor catalogue, or replace independent published full-chart numerical validation. The report's SVG/HTML fragment must be inserted by the application as trusted internally generated markup, not by interpolating user-supplied HTML.


## Explicit point catalogues for the integrated mundane aspect report

`src/placidian-semiarc-point-catalog.js` exposes three explicit source catalogues: the seven traditional planets, all ten major planets, and every ephemeris point actually returned by the active natal calculation. The all-points catalogue can therefore include lunar nodes, apogee/perigee variants, Chiron, Pholus, the four major asteroids, and the separately labelled hypothetical Selena h56 when those positions are available. Missing or invalid positions are reported as excluded; no coordinates are fabricated. The selected zodiacal or actual-ecliptic latitude mode is applied consistently to every included point.

Chart angles and house cusps are deliberately not appended to this body catalogue: they have different source geometry and should be integrated only through a separately specified method. The all-points option is an expanded research catalogue, not a claim that every listed point belongs to every historical school or is a traditional promissor/significator. The UI shows the selected catalogue and the exact number of included points; the table and diagnostic chart remain bounded for readability.
