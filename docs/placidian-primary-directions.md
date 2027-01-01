# Ptolemy / Placidus-classic primary-direction research modules

## Pair kernel

`src/placidian-primary-directions.js` implements the proportional semi-arc construction for one supplied promissor/significator pair. It calculates ascensional differences for both points, uses the **fixed significator's** diurnal/nocturnal semi-arc as the proportional denominator (DSA = 90° + AD_sig; NSA = 90° − AD_sig), and calculates SRC/SOR, proportional part and directional arc. The fixed significator supplies both the meridian distance and the semi-arc denominator; its quadrant selects the day/night branch. It exposes two regional conventions explicitly and returns separate unsupported statuses for tangent (grazing), circumpolar and inconsistent geometry. Tangency is detected with a 1e-12 tolerance on |tan(latitude) × tan(declination)| so floating-point rounding does not mislabel an exact horizon-grazing point as an ordinary circumpolar point.

## Published Ptolemy numerical control and SRC/SOR orientation

A regression control in `tests/placidian-primary-directions-reference-controls.test.js` reproduces Rumen Kolev's published recomputation of Robert Zoller's direct Jupiter-trine-to-Sun example:

- RAMC: 259.94481°;
- significator RA / AD / DSA / OA: 307.1138° / −17.4412° / 72.5588° / 324.555°;
- promissor RA / AD / OA: 354.6761° / −1.99861° / 356.6747°;
- SRC = RA(promissor) − RA(significator) = 47.5623°;
- SOR = OA(promissor) − OA(significator) = 32.11972°;
- proportional part = 10.0389°;
- published directional arc = 37.523°.

The pair kernel now defines SRC and SOR in the same direction as the worked example: from the fixed significator toward the moving promissor. Reversing both differences leaves their absolute separation unchanged but flips the comparison used by the quadrant table, which can return the complementary, incorrect arc. The published numerical control guards this convention directly.

Source: Rumen Kolev, “Zoller and the Alcabitius Primary Direction Method,” recomputation section, pp. 8–9 of the published article: https://www.scribd.com/document/641588887/Zoller-and-the-alcabitius-method. The method taxonomy and quadrant adjustment rules are also documented in Regulus Astrology, *Technical Notes on Primary Directions*, pp. 4–5: https://regulus-astrology.com/pdf/PD%20-%20Technical%20Notes%20on%20Primary%20Directions.pdf.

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
- a separate mundane/under-the-pole algorithm for ASC/DSC/MC/IC; angle/cusp zodiacal points are an optional extension of the pair engine;
- duplicate-event resolution across the full chart;
- key-based age/date conversion for the Ptolemy and Naibod zodiacal OA/OD subset is implemented separately in `src/horizon-angle-directions.js`; it is not part of this proportional semi-arc pair kernel;
- Placidus Under the Pole;
- full Placidian Mundo position-circle construction;
- Regiomontanus directions.

Do not label solar arc or secondary progressions as primary directions. Do not mix the zodiacal semi-arc construction with Mundo or Under-the-Pole methods.

## Formula convention and independent control

For the Ptolemy / Placidus-classic worksheet implementation, the kernel uses the geometrically complementary semi-arcs: DSA = 90° + AD and NSA = 90° − AD. Their sum is exactly 180°. The Regulus Technical Notes, p. 4, print `NSA = 180° − AD`; taken literally alongside the printed DSA formula, this gives a sum of 270° and cannot represent the two complementary semi-arcs. Independent primary-directions references give NSA = 90° − AD, consistent with the spherical geometry. We therefore treat the Regulus line as a likely typographical error, not as an alternative convention. The regression suite now explicitly checks both formulas and the 180° identity. Page 13 of the Regulus PDF contains a worked horizon-side example, but it belongs to the separate Placidian Mundo section (pp. 11–13), not the Ptolemy zodiacal method. It must not be cited as a worked validation of this zodiacal kernel. For Ptolemy, the selection follows the fixed significator's above/below-horizon position as described on p. 4; when the fixed significator is an aspect point, its own calculated position is used to classify that point.

This resolves the semi-arc identity and reproduces one published Ptolemy worked pair, including the fixed-significator denominator and proportional part. It does not establish full chart-wide parity or equivalence with GERMES 2.43; a complete chart comparison is still required.

## Validation status

Unit tests cover pair enumeration, input validation, quadrant assignment, explicit tangent-versus-circumpolar classification and unsupported cases. A hand-calculated zero-declination control checks direct and classical-converse role exchange independently: with RAMC=130°, direct uses fixed RA=100° / moving RA=80° and yields the normalized RA displacement 340°; after exchanging roles (fixed RA=80° in Q3, moving RA=100°) the converse yields 20°. With both declinations zero, AD=0° and both semi-arcs are 90°; SRC and SOR coincide, so the normalized fixed-to-moving RA displacement is the expected arc. This is a narrow formula-level control, not a published converse or complete-chart validation. Unit tests remain software regression tests, not proof of full numerical parity. The adapter has not been validated against a published complete-chart result, native Swiss Ephemeris C output, or a supplied GERMES 2.43 export. It must remain clearly marked as research until those controls pass.

## References

- Regulus Astrology, Technical Notes on Primary Directions (2009/2011), mathematical outline for Ptolemy directions, Placidus-under-the-pole section, and Placidian Mundo worked examples: https://regulus-astrology.com/pdf/PD%20-%20Technical%20Notes%20on%20Primary%20Directions.pdf
- Astro Gold, Primary Directions Options: distinctions between semi-arc, Regiomontanus, Placidus-under-the-pole and zodiacal/mundo methods: https://www.astrogold.io/AG-MacOS-Help/primary_directions_options.html

## Zodiacal aspect-ray coordinate builder

`src/primary-direction-aspect-promissors.js` now constructs the two ecliptic ray coordinates for non-axial aspects (currently the default major set is conjunction, sextile, square, trine and opposition). Conjunction and opposition are emitted once; the other aspects produce both the minus and plus ecliptic positions. The output contains ecliptic longitude/latitude and equatorial RA/declination using the supplied true obliquity.

The latitude policy is explicit: `zero` projects the aspect ray onto the ecliptic; `promissor` retains the natal promissor's ecliptic latitude. The neutral `minus` / `plus` labels are intentional: dexter/sinister naming is not assigned until the chosen historical convention is fixed.

This is a coordinate-construction building block. The chart adapter now uses these coordinates in the aspect-direction kernel described below; this builder itself does not resolve event dates.

### Aspect-ray horizon and semi-arc selection

The aspect-ray module exposes `placidianAspectRaySemiArc`. It determines the aspect point's actual altitude from equatorial coordinates, geographic latitude and RAMC, then selects the aspect ray's own diurnal/nocturnal semi-arc using its own declination. The moving natal promissor's AD is checked separately. This is important because the aspect ray is the fixed significator in direct aspect directions; its own horizon side and AD determine the proportional denominator.

Horizon-boundary and circumpolar cases return explicit unsupported statuses instead of guessed values. This geometry is now used by `calculatePtolemyNatalAspectDirections`, which feeds the aspect target and its actual quadrant into the proportional SRC/SOR kernel.

This behavior follows the Ptolemy proportional rule: the ratio uses LMD/NSA when the fixed significator is below the horizon and UMD/DSA when it is above. For direct aspect directions, the fixed significator is the calculated aspect point, so its actual horizon position and its own AD determine the denominator. The often-cited p. 13 horizon example is in the distinct Placidian Mundo section and is not used here as evidence for Ptolemy. See:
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

This diagnostic is retained as a reusable geometry API and regression surface. The chart-wide aspect-direction calculation is performed separately by `calculatePtolemyNatalAspectDirections`; neither API converts arcs into dates.


## Aspect-ray quadrant role regression

The chart-adapter regression suite independently recomputes the local-sphere quadrant of each direct fixed aspect ray from its equatorial coordinates, geographic latitude and RAMC offset. It separately checks that classical converse uses the original natal promissor as the fixed point and takes that point's Placidus-house quadrant, rather than borrowing the aspect ray's quadrant. This is a role/selection regression only; it does not independently validate the complete directional arc or a published converse example.

## Zodiacal aspect primary directions

`calculatePtolemyNatalAspectDirections` now enumerates directions from each natal body to the major zodiacal aspect points of every other natal body. In direct mode, the natal body is the moving promissor and the aspect point of the other body is the fixed significator. In classical converse mode, the fixed and moving roles are exchanged. The `both` mode emits both sets. The UI uses the existing direct/converse selector for this calculation as well.

The aspect ray's actual local position determines the fixed point's quadrant in direct mode. The ray's side of the horizon selects the fixed aspect point's day/night semi-arc; the ray's own declination supplies its AD. The natal moving promissor's AD is separately used in the SRC/SOR construction. The pair kernel therefore uses the fixed significator's semi-arc as the proportional denominator, with complementary DSA = 90° + AD_sig and NSA = 90° − AD_sig. This applies the Ptolemy proportional rule to the actual aspect point treated as the fixed significator. The separate p. 13 example is Placidian Mundo and is not treated as a Ptolemy control. The code deliberately does not infer dexter/sinister from the neutral `minus`/`plus` coordinate label.

This is a first software implementation of zodiacal aspect directions, not a claim of numerical parity. The semi-arc definitions are constrained by the astronomical identity DSA + NSA = 180°. Independent numerical validation against the original workbook and GERMES 2.43 is still pending. The calculation also still lacks angle/cusp significators, additional aspect families, event de-duplication and time-key conversion.


## Optional house-cusp and angle points

`calculatePtolemyNatalDirectionPairs` accepts `includeHouseCusps: true`. It adds all 12 supplied Placidus cusp longitudes as zodiacal points to both the significator and promissor sets. The four angular cusps are labeled ASC (1), IC (4), DSC (7) and MC (10); intermediate cusps retain their house numbers. For a cusp exactly on a quadrant boundary, the adapter applies an explicit following-house convention: cusp 1 → quadrant I, 4 → II, 7 → III, 10 → IV. The option is off by default to preserve the existing planet-only pair count.

This is a zodiacal cusp-point extension of the same Ptolemy pair kernel. It is **not** a complete mundane direction of the angles and does not replace the separate MC/IC meridian calculation. The ASC/DSC horizon-angle and all intermediate cusp results still require independent comparison against a published cusp/angle workbook and GERMES 2.43 before professional validation. The UI exposes the option as a checkbox; it is not silently enabled.


## Separate zodiacal directions to ASC and DSC (OA/OD)

`src/horizon-angle-directions.js` implements the distinct horizon-angle method for zodiacal promissors:
- to ASC: `OA_P = RA_P − AD_P`, `OA_ASC = RAMC + 90°`, arc = `OA_P − OA_ASC`;
- to DSC: `OD_P = RA_P + AD_P`, `OD_DSC = RAMC − 90°`, arc = `OD_P − OD_DSC`;
- `AD = asin(tan(latitude) × tan(declination))`, retaining signed declination and geographic latitude;
- equatorial coordinates are normalized to [0°, 360°); the signed arc is the shortest directed difference in [−180°, +180°), preserving positive/direct and negative/converse motion; the age uses the absolute arc and selected key.

The implementation is deliberately separate from both the MC/IC meridian subset and the Ptolemy proportional semi-arc pair engine. It supports zodiacal projection (zero ecliptic latitude) and actual ecliptic latitude, reports circumpolar/tangent points as excluded rather than inventing an OA/OD, and explicitly handles 0°/360° wraparound. High-latitude cases are accepted only while the ascensional-difference geometry remains real and non-tangent.

Formula-level regression tests reproduce the published Prince Charles example: Pluto to ASC (15.70°) and Jupiter to DSC (−45.54°), within rounding tolerance. An additional integration regression independently recomputes RA(MC), OA/OD target coordinates, each promissor's AD, signed arc and Naibod age from the returned equatorial coordinates; it checks the complete module output rather than only hand-calculating the textbook example's intermediate arithmetic. Reference: *Primary Directions*, Chapter II, formulas II-1 and II-2 and the zodiacal examples, pp. 22 and 26: https://www.krizna.in/001-Epics/Primary-Directions-Astrology-English/001-Primary-Directions-Astrology-English.pdf

This is a first zodiacal OA/OD implementation, not a complete primary-direction system. The report now also includes ASC, DSC, MC and IC as zodiacal promissors to the ASC/DSC horizon significators; these are ecliptic projections through the same OA/OD formulas, not mundane directions of the angles. For angle/cusp promissors to planetary significators, the separate Placidus pair adapter can enumerate all 12 cusps when its explicit opt-in is enabled. Aspect projections to ASC/DSC, mundane/under-the-pole angle directions, and independent numerical parity against GERMES 2.43 remain unimplemented or unverified.

The directions report now displays these ASC/DSC OA/OD results in a dedicated table beside the separate MC/IC meridian results. The table shows signed arc, motion, AD, selected age key and date; it does not imply that ASC/DSC are available as promissors.

### Age and calendar-date conversion for OA/OD

The OA/OD module converts the absolute signed arc to a conventional age using 1.000000°/year for the Ptolemy key or 0.98564736°/year for the Naibod key. It then adds that age as a fraction of a 365.2422-day tropical year to the UTC birth instant. The returned ISO date is therefore a **symbolic key-date estimate**, not an ephemeris event, a guaranteed life event, or a date independently validated against GERMES 2.43. The key choice and calendar conversion must be shown with the result. Calendar arithmetic is performed in UTC; it does not apply a location-specific civil timezone or DST a second time. Independent GERMES comparison remains pending.


### Tangent boundary in aspect-ray diagnostics

The aspect-ray semi-arc diagnostic uses the same explicit distinction as the pair kernel: a product within 1e-12 of |tan(latitude) × tan(declination)| = 1 is reported as `unsupported-grazing-promissor`; a product strictly beyond that boundary is `unsupported-circumpolar-promissor`. Equatorial declinations outside [−90°, +90°] are rejected rather than passed through trigonometric functions. Neither boundary case returns a semi-arc.


### House-cusp and angle targets in aspect directions

`calculatePtolemyNatalAspectDirections` accepts the same opt-in `includeHouseCusps: true` flag as the pair enumerator. When enabled, all 12 Placidus cusps are inserted into the aspect-ray source/target set at their supplied ecliptic longitudes with zero ecliptic latitude. ASC, IC, DSC and MC are explicitly named; their quadrant assignment uses the documented following-house convention. The UI checkbox controls both the ordinary pair list and the aspect-direction list, and the report states how many cusps were included.

This extends zodiacal aspect rays to the four angles and intermediate house cusps, but it does not implement mundane or Under-the-Pole angle directions. The option remains off by default, and all outputs remain research results pending independent worked-chart and GERMES 2.43 comparisons.


### Regression coverage for cusp roles

The regression suite now verifies each of the 12 Placidus cusps in both roles, not merely that cusp labels appear in the returned list. For ordinary Ptolemy pairs, every cusp must occur as a promissor and as a significator in the direct/converse result set. The aspect-direction suite likewise checks every cusp as a natal aspect-ray source and as the other natal moving point. The expected enumeration totals are asserted for the full 12-cusp set, and the same-point exclusions are counted separately.

These tests establish software enumeration and role wiring only. They do not validate the astrological convention for mundane or Under-the-Pole directions, nor numerical agreement with GERMES 2.43.


## Symbolic key-date conversion for Placidus pair and aspect arcs

`src/primary-direction-key-date.js` provides a separate conversion step for a caller-supplied signed arc. It supports the same explicitly named Ptolemy (1°/year) and Naibod (0.98564736°/year) keys, uses a 365.2422-day tropical year, normalizes offset birth instants to UTC, and returns the age, ISO date, motion label and a warning that the result is a symbolic estimate.

The Placidus pair and aspect-direction tables now display an additional signed arc, key age and symbolic date using the key selected in the directions panel. Because the underlying pair kernel currently returns a normalized [0°, 360°) value, the UI converts it to the shortest signed representation [−180°, +180°) before date conversion. **This is a provisional display convention, not a validated historical rule for every Ptolemy / Placidus-classic direction.** A long arc, alternative converse convention, or tradition-specific arc selection may produce a different age/date. The full arc remains visible on the polar chart; the report labels the converted date as symbolic and explicitly requires comparison against a worked method table and GERMES 2.43.

Tests cover both keys, direct/converse signs, wraparound, UTC offset normalization, and invalid inputs. Passing these tests validates the conversion code only; it does not establish the correct signed arc convention or event-date accuracy.


## Local-sphere quadrant regression controls

The exported `placidianRayQuadrant` helper is tested independently of ecliptic house assignment. At geographic latitude 0° and declination 0°, the spherical horizon equation gives altitude = asin(cos(RA − RAMC)); the four non-boundary test points therefore have exact altitudes −30°, −30°, +30° and +30° and classify to quadrants I, II, III and IV respectively. A separate non-zero latitude/declination test compares the returned altitude directly with the spherical altitude equation. Horizon crossings and both meridian branches must return an explicit boundary status, and RA values crossing 0°/360° must retain the correct signed meridian offset.

These controls validate the local-sphere classification helper only. They do not prove that the separate ecliptic-cusp-to-quadrant assignment, the historical Ptolemy converse convention, or the complete primary-direction engine matches GERMES 2.43.


### Exact half-circle boundary in OA/OD angle directions

The signed OA/OD helper necessarily maps an exact 180° separation to one numeric representative (−180°) because the two shortest directions are equally long. The calculation now detects this boundary explicitly: it keeps the 180° magnitude for age conversion, marks the sign as ambiguous, and labels the motion as direct/converse instead of incorrectly claiming a converse direction. Exact conjunctions are likewise labeled separately. These are boundary-labeling safeguards; they do not resolve tradition-specific event selection.


### Explicit meridian arc boundary metadata

The MC/IC meridian arc builder now returns machine-readable boundary flags alongside its display label: exact conjunctions use `arcBoundary: "conjunction"`, exact half-circles use `arcBoundary: "half-circle"` and `arcSignAmbiguous: true`. Ordinary direct and converse arcs explicitly carry an unambiguous sign. This prevents downstream tables, maps and interpretation panels from having to infer mathematical ambiguity from localized display text. It does not choose a tradition-specific direction at the 180° boundary.


### Boundary semantics in symbolic key-date conversion

The symbolic key-date helper now treats both signed representations of an exact 180° arc as direction-ambiguous ("Прямая/обратная"), with `arcBoundary: "half-circle"` and `arcSignAmbiguous: true`. It does not silently turn the conventional `-180°` representation into a converse direction. Exact 0° is separately marked as a conjunction. Meridian direction records preserve these boundary fields for downstream rendering and interpretation. The symbolic age remains an absolute magnitude and does not resolve the traditional direction convention.


## Pair-addressed reading output

The directions report now adds a separate reading for each supported ordinary pair and each supported zodiacal aspect-direction pair shown in the result table. The reading is generated from the row returned by the calculation kernel, not from a generic planet-only template. It names the actual fixed and moving points (including the classical-converse role exchange), prints their equatorial coordinates, the fixed point's quadrant and horizon side, the moving point's AD, the fixed significator's selected semi-arc, the fixed point's meridian distance, SRC/SOR, proportional ratio, proportional part and final geometric arc. Aspect rows additionally identify the exact aspect side and the calculated aspect-ray longitude and altitude.

The pair table and its reading list are limited to the first 100 supported rows in the interface to keep the report usable; the total count remains visible. Unsupported rows remain in their own diagnostic table and are not given invented numerical interpretations. This improves traceability from calculation to interpretation, but it does not establish numerical parity with GERMES 2.43 or validate the provisional symbolic key-date convention.

## Independent formula audit — resolved semi-arc identity (29 Dec 2026)

The published Regulus *Technical Notes on Primary Directions*, p. 4, print:
- `DSA = 90 + AD`
- `NSA = 180 - AD`

Taken literally, the printed expressions sum to `270°`, not `180°`, and therefore cannot both describe the complementary diurnal and nocturnal semi-arcs. An independent primary-directions reference gives the standard definitions `DSA = 90° + AD` and `NSA = 90° - AD`; these also follow from the geometry of the diurnal circle. The Regulus NSA line is consequently treated as a likely typographical error, not as a separate convention. The kernel retains the complementary formula, and a regression test now asserts both formulas and `DSA + NSA = 180°`.

This resolves the semi-arc identity only. It does not validate the full SRC/SOR proportional worksheet, aspect-ray conventions, converse choices, symbolic key dates, or numerical parity with GERMES 2.43. A complete independent Ptolemy worked example and a GERMES control chart are still required.


## Semi-arc identity regression (29.12.2026)

The non-zero-declination Ptolemy control now explicitly asserts `DSA = 90° + AD`, `NSA = 90° − AD`, and `DSA + NSA = 180°`, and rejects the literal `180° − AD` reading as the nocturnal semi-arc. This prevents the documented Regulus p. 4 typographical inconsistency from being reintroduced. The independent source supports the standard complementary definitions. The published Zoller/Kolev worked pair is now reproduced by a separate regression; a complete chart-level workbook or GERMES 2.43 comparison has not yet been reproduced.


## Published Ptolemy control — Robert Zoller / Rumen Kolev (29.12.2026)

A worked Ptolemy / Placidus semi-arc example is published by Rumen Kolev in *Zoller and the Alcabitius Primary Direction Method* (2003), pp. 8–9, and reproduced in the Regulus Technical Notes, p. 14. The control is the direct zodiacal trine of Jupiter to the Sun in Robert Zoller's nativity. Published intermediate values:

- RAMC = 259.94481°; fixed Sun RA = 307.1138°, AD = −17.4412°, DSA = 72.5588°, UMD = 47.169°.
- Moving Jupiter trine RA = 354.6761°, AD = −1.99861°, DSA = 88.00138°.
- SRC = 47.5623°; SOR = 32.11972°; |SRC − SOR| = 15.44258°.
- Proportional part = 15.44258 × 47.169 / 72.5588 = 10.0389°.
- Published directional-arc magnitude = 37.523°.

This example establishes that the proportional denominator is the **fixed Sun's** DSA (72.5588°), not the moving aspect promissor's DSA (88.00138°). The kernel was corrected accordingly. The regression reconstructs the declinations from the published AD values at latitude 40°54′45″ and checks the ADs, fixed semi-arc, meridian distance, SRC/SOR difference, ratio, proportional part and arc magnitude. The kernel's normalized [0°, 360°) directional-arc sign convention is retained separately; the regression compares the published magnitude and does not claim to resolve every historical sign/date convention.

Reference: https://babylonianastrology.com/downloads/Zoller_and_the_alcabitius_method.pdf (Rumen Kolev, 2003), pp. 8–9. Regulus reproduction: https://regulus-astrology.com/pdf/PD%20-%20Technical%20Notes%20on%20Primary%20Directions.pdf, p. 14.



## Method nomenclature and formula-family boundary (29.12.2026)

The kernel `calculatePtolemySemiArcDirection` is currently documented in the source as “Ptolemy / Placidus-classic proportional semi-arc”. That combined label must be treated as provisional, not as proof that the Ptolemaic proportional construction and every Placidian semi-arc construction are numerically interchangeable.

The published Rumen Kolev / Robert Zoller control validates one specific proportional calculation: the fixed significator supplies the denominator `MD_sig / SA_sig`, and the published arc magnitude is 37.523°. It validates that worked pair and those intermediate values only.

A separate published explanation of the semi-arc method attributed to Ptolemy and later developed by Placidus describes the promissor's temporal hour (`SA_prom / 6`) as its speed and calculates the arc by the promissor's hourly distance and the significator's hourly distance, with separate same-quadrant and cross-quadrant cases. See Margherita Fiorello, “A short guide to Ptolemaic primary directions”, especially the method description and worked Morinus example: https://heavenastrolabe.wordpress.com/2009/10/30/a-short-guide-to-ptolemaic-primary-directions/ .

Modern technical descriptions also distinguish Placidus semi-arc from Ptolemy's Horimaea / zodiacal proportional method, while noting historical and terminological overlap. See https://moira-astro.com/lexicon/arc-of-direction (method comparison and cited primary works).

Therefore:
- Do not infer that the Kolev fixed-significator denominator control proves the full Placidus temporal-hour method.
- Do not replace the current kernel with the alternative promissor-temporal-hour formula without a method-specific worked control.
- Treat the current kernel as the explicitly tested Kolev Ptolemy proportional variant until additional quadrant-specific examples and a GERMES 2.43 control establish the exact target convention.
- Keep classical converse (role exchange), modern regressive converse, zodiacal directions and in-mundo directions as separately named conventions.
- The symbolic-key helper's shortest-signed conversion remains a provisional display convention; it cannot choose a traditional direct/converse arc or prove event-date parity.

The next validation gate is four independent quadrant fixtures (I–IV), each with non-zero declination and at least one RA wraparound case, followed by a method-matched published example for the alternative Placidian temporal-hour construction. Full GERMES 2.43 parity remains unverified.


## Four-quadrant synthetic regression fixtures (29.12.2026)

A new regression covers all four significator quadrants with non-zero declinations (fixed point +10°, moving point +5°) at geographic latitude +40° and RAMC 130°. The fixed-point RA fixtures are 250° (QI), 5° (QII), 80° (QIII), and 170° (QIV). The QII pair deliberately crosses the 0°/360° RA boundary: fixed RA 5°, moving RA 355°.

The regression independently pins the expected fixed-point meridian distances (60°, 55°, 50°, 40°), selected semi-arcs (81.491513° nocturnal for QI/QII; 98.508487° diurnal for QIII/QIV), proportional ratios, SRC/SOR values, proportional parts and final normalized arcs. This exercises both horizon-side branches, all four quadrant add/subtract branches, non-zero AD, and RA wraparound.

These are synthetic spherical regression fixtures derived from the documented equations, not published historical chart examples and not an external GERMES 2.43 comparison. They establish deterministic behavior of the current implementation only. The direct/converse arc-sign convention and alternative Placidian temporal-hour formula remain separate unresolved validation gates.


## Key-date safety gate (29.12.2026)

The UI no longer converts every normalized [0°, 360°) pair arc to its shortest signed representative before calculating a Ptolemy/Naibod age and date. That conversion could silently turn, for example, a 340° arc into −20°, changing the implied age by 320 years under a 1°/year key. The existing shortest-signed helper remains available as a mathematical representation helper, but it is not used to date the experimental Ptolemy / Placidus-classic pair or aspect-direction rows.

Those rows now show the original normalized arc and explicitly leave age/date blank until the tradition-specific direct/converse and long/short arc selection is established from a method-matched source and GERMES 2.43. The key selector is labeled for the meridian and horizon-angle methods where the application already has separate date-conversion rules. This is an intentional accuracy safeguard, not a missing calculation.


## Separate Placidian temporal-hour control — Fiorello / Morinus (29.12.2026)

The cross-horizon temporal-hour construction is now isolated in `src/placidian-temporal-hour.js`; it is not merged into the Ptolemy proportional semi-arc pair kernel. The module accepts explicit speculum semi-arcs, meridian distances and horizon sides, computes the promissor temporal hour and hourly distance, switches to the complementary temporal hour after horizon crossing, and returns the unsigned arc magnitude. It intentionally does not infer direct/converse sign or a key date.

A published worked example by Margherita Fiorello (30 Oct 2009), using Morinus for the chart of Piero Marrazzo, gives:
- Saturn sextile promissor semi-arc 83°03′57″ and meridian distance 56°19′31″;
- Sun significator semi-arc 72°17′39″ and meridian distance 54°07′41″;
- promissor temporal hour 13.8443 and hourly distance 4.06848;
- after crossing the Descendant, complementary temporal hour 16.1557;
- significator hourly distance 4.49232;
- resulting arc magnitude 51.098217°, matching the published Morinus result 51.098°.

The regression transcribes the article's displayed DMS values and independently reconstructs all intermediate quantities. It also checks the reverse horizon-side arrangement as a mathematical symmetry case, but does not claim a second historical worked example. This validates one cross-horizon temporal-hour example only; it does not establish all Placidian quadrants, all direction signs, or GERMES 2.43 parity.

Reference: https://heavenastrolabe.wordpress.com/2009/10/30/a-short-guide-to-ptolemaic-primary-directions/ (Margherita Fiorello, 30 Oct 2009). A Russian transcription is available at https://arimoya.ru/Astrology/primary_directions.html.



### Расшифровка по фактическим числам
`src/placidian-temporal-hour-interpretation.js` экспортирует `explainPlacidianTemporalHourResult(result)`. Она формирует семь отдельных строк из результата расчёта: временной час промиссора, его часовую дистанцию, дополнительный временной час, часовую дистанцию сигнификатора, две части дуги и итоговую величину. Каждая строка содержит точное числовое значение, формулу и объяснение. Итог прямо сообщает, что знак direct/converse и дата не вычислены. Пустые или неподдерживаемые расчёты отклоняются; текст не генерирует значения и не заменяет расчётную карту.


### Подключение адресных расшифровок в интерфейсе
В режиме первичных дирекций при системе домов Placidus ранее формировались массивы `placidianReadings` и `aspectReadings`, но интерфейс не выводил их пользователю. Это исправлено: после каждой карты теперь показывается отдельный раздел адресной расшифровки для обычных пар и отдельный раздел для аспектных лучей. Текст включает реальные RA/declination, AD, сторону горизонта, выбранную полу́дугу, MD, отношение MD/SA, SRC/SOR, пропорциональную часть и итоговую дугу. Неподдержанные пары остаются в отдельной таблице. Возраст и дата по-прежнему не выдумываются.


### Интеграция классического пересечения горизонта по временным часам
В режиме домов Placidus подключён отдельный адаптер `src/placidian-temporal-hour-adapter.js`. Он не подставляет демонстрационный speculum: для каждого натального объекта переводит фактические эклиптические координаты в RA/declination с истинным наклонением Swiss Ephemeris, рассчитывает высоту над горизонтом по географической широте и RAMC, определяет дневную/ночную сторону, соответствующую полу́дугу и MD до ближайшего меридиана. Режим широты уважает выбранную настройку zodiacal/ecliptic.

Для каждой пары по разные стороны горизонта вызывается самостоятельный temporal-hour kernel. Интерфейс показывает отдельную SVG-схему двух частей дуги, координаты обеих точек, их высоту, полу́дугу, MD и семь строк числовой расшифровки. Пары без допустимой геометрии не маскируются. Отображаются первые 24 схемы и до 100 строк числовой таблицы, чтобы большой список не перегружал страницу.

Ограничение остаётся принципиальным: модуль возвращает unsigned magnitude. Direct/converse sign, ключ возраста и календарная дата не вычисляются. Опубликованный контроль Fiorello/Morinus подтверждает арифметику временных часов на одном speculum, но не доказывает chart-wide parity с GERMES 2.43.


## Direct/converse terminology and symbolic dating boundary (29 Dec 2026)

The term *converse* is historically ambiguous and must never be inferred from the sign of a normalized arc alone:

- **Classical/traditional converse** keeps the ordinary primary motion of the celestial sphere (east to west) but exchanges the roles of promissor and significator. The pair engine implements this as a role exchange and labels it explicitly. It is not equivalent to a negative signed arc.
- **Modern/neo-converse** reverses the direction of motion/time relative to the modern direct calculation. Some modern software represents this with a negative arc and then dates the contact forward from birth using the absolute arc.
- These conventions are not interchangeable. Martin Gansten describes the historical role-exchange definition and its later change; Regulus explicitly distinguishes the older role-exchange usage from the modern backward-time convention. Aquila's settings likewise expose classical and modern converse as separate options.

Accordingly, `convertPrimaryDirectionArcToKeyDate` now requires an explicit `directionConvention`:
- `direct`: a nonnegative method-approved signed arc;
- `modern-converse`: a nonpositive method-approved signed arc;
- `classical-converse`: deliberately rejected by this generic converter. It must first be calculated by exchanging roles in the selected direction engine, and its method-specific arc/date rule must be independently validated. It must not be represented by simply negating a direct arc.

The converter does not call `shortestSignedPrimaryArc` and does not transform a normalized 340° result into −20°. It accepts only an already method-approved signed arc within [−180°, +180°]. This is a guardrail, not a claim that every primary-direction method naturally produces shortest arcs. The current Placidus proportional pair and temporal-hour modules still do not produce a validated signed arc for symbolic dating, so their age/date fields remain unavailable.

References:
- Martin Gansten, *Primary Directions*, “The Basics: What are Primary Directions?”, section “Direct and converse”: https://www.martingansten.com/pdf/PrimaryDirectionsChapter.pdf
- Regulus Astrology, *Primary Directions Notation*, p. 4, note on the historical and modern definitions of converse: https://www.regulus-astrology.com/pdf/Primary%20Directions%20Notation.pdf
- Aquila, *Primary Direction Settings*, separate definitions for Classical and Modern converse: https://docs.rhythmseven.com/aquila/direction-profection-studies/primary-direction-settings

This terminology correction does not validate a date key for every method and does not establish GERMES 2.43 parity.

## Retained-latitude quadrant classification

When latitude mode is `ecliptic`, a significator's actual ecliptic latitude changes its equatorial RA/declination and can move the body across the local horizon relative to its zero-latitude zodiacal degree. The pair and aspect adapters therefore classify that body's fixed-point quadrant from its actual equatorial position, geographic latitude and RAMC. Exact horizon/meridian boundary cases are excluded rather than assigned a guessed quadrant. In `zodiacal` (zero-latitude) mode, the supplied Placidus zodiacal house continues to determine the quadrant. This distinction applies when latitude is retained for a significator; it does not convert the zodiacal method into a mundane direction.


## Placidus Under the Pole: significator-pole geometry (research module)

A separate helper, `src/placidus-under-pole.js`, now calculates the pole of one fixed significator from its equatorial coordinates, geographic latitude and RAMC. It derives the actual horizon side from spherical altitude, selects the significator's own diurnal or nocturnal semi-arc, and evaluates the published proportional pole formula:

- Above horizon: `Pole = atan(sin(UMD × AD / DSA) / tan(declination))`.
- Below horizon: `Pole = atan(sin(LMD × AD / NSA) / tan(declination))`.

Here UMD/LMD are the absolute distances to the upper/lower meridian, AD is signed ascensional difference, and DSA/NSA are complementary semi-arcs. The implementation returns explicit unsupported statuses for horizon boundaries, grazing/circumpolar geometry and zero-declination singularities rather than fabricating a pole.

Independent controls check zero pole on the upper meridian, the limiting pole at the horizon (equal to geographic latitude), lower-meridian/nocturnal selection, signed southern-latitude behavior and unsupported geometry.

**Scope boundary:** this is only the fixed-significator pole calculation. It does not yet calculate the promissor's oblique ascension under that pole, the final directional arc, converse directions, mundane directions or event dates. It must not be exposed as a completed Placidus Under the Pole direction method until those pieces are implemented and independently validated.

Reference: Regulus Astrology, *Technical Notes on Primary Directions*, section “Interplanetary Directions – Placidus Under the Pole”, p. 10: https://regulus-astrology.com/pdf/PD%20-%20Technical%20Notes%20on%20Primary%20Directions.pdf. Astro Gold separately identifies Placidus semi-arc, Regiomontanus and Placidus-under-the-pole as distinct primary-direction methods: https://www.astrogold.io/AG-MacOS-Help/primary_directions_options.html.


## Placidus Under the Pole: zodiacal OA/OD pair kernel (research module)

`src/placidus-under-pole-direction.js` adds the next isolated layer: for one fixed significator and one zodiacal promissor, it calculates both oblique coordinates under the fixed significator's pole and returns the selected direct arc. The pole must come from `calculatePlacidusUnderPoleSignificator`; the two points must be supplied as equatorial coordinates for the zodiacal positions used by the caller (normally zero ecliptic latitude).

For a point with right ascension RA, declination δ and fixed pole p:

- `ADp = asin(tan(p) × tan(δ))`.
- `OA = RA − ADp`.
- `OD = RA + ADp`.

The caller must explicitly select `ascension` or `descension`. The engine deliberately does not infer the historical OA/OD branch from zodiac signs, Whole-Sign houses or an assumed quadrant. The returned arc is the forward difference (significator coordinate minus promissor coordinate, normalized to 0°–360°); this is a direct zodiacal pair only. No converse convention, chart-wide enumeration, aspect generation, temporal key or event date is claimed.

**Independent historical control:** the test reproduces Sepharial's published zodiacal Sun-to-Venus example under the Sun's pole (51°13′): OA of the Venus zodiacal point 308°48′, OA of the Sun 340°59′, arc 32°11′, within rounding tolerance. Additional tests cover the OD branch, circumpolar rejection and explicit branch/pole validation.

**Important limitation:** choosing OA versus OD is still an explicit caller responsibility. Before this kernel is wired into the app's chart-wide report, the adapter must establish the correct branch from the actual directional hemisphere, add classical converse as a separately specified convention, and validate a complete chart against an independent worksheet / GERMES 2.43 export. It remains a research calculation, not a finished primary-directions feature.

References:
- Sepharial, *Directional Astrology* (1921), ch. XI, “Directions under Poles”, pp. 73–74: https://iapsop.com/ssoc/1921__sepharial___directional_astrology.pdf#page=81. The text gives the under-pole ascensional-difference formula, distinguishes OA/OD, and supplies the Sun-to-Venus worked example.
- Astro Gold, *Primary Directions Options*: Placidus-under-the-pole is a zodiacal-only method, distinct from Placidus semi-arc and Regiomontanus: https://www.astrogold.io/AG-MacOS-Help/primary_directions_options.html.


## Placidus Under the Pole: automatic OA/OD branch selection

The zodiacal under-pole pair kernel now derives the branch from the fixed significator's actual right-ascension distance from natal RAMC:

- Eastern half of the chart (houses 10–12 and 1–3): use oblique ascension, `OA = RA − AD_under_pole`.
- Western half (houses 4–9): use oblique descension, `OD = RA + AD_under_pole`.
- Exact upper/lower meridian positions are explicit unsupported boundaries; the engine does not guess a side.

This uses the celestial meridian, not zodiac signs and not Whole-Sign houses. The signed difference `RA(significator) − RAMC`, normalized to (−180°, +180°], establishes the east/west half. The selected coordinate is then applied consistently to both the fixed significator and the moving zodiacal promissor under the same significator pole.

**Source basis and scope:** Regulus Astrology's *Technical Notes on Primary Directions*, p. 9, states that under-pole OA/OD selection depends on whether the significator is in the eastern or western half and warns against using Whole-Sign houses; p. 10 states that Placidus Under the Pole retains the under-pole worksheet algorithm while changing the significator-pole formula. Sepharial's worked Sun–Venus example remains an independent numerical control. These sources support the branch convention, but an independent complete-chart comparison with GERMES 2.43 is still required before presenting this as a finished user-facing method.

Tests cover both hemispheres, RA wraparound, both meridian boundaries, automatic selection in the direction kernel, the Sepharial worked example, and circumpolar rejection. Converse directions, aspect promissors, chart-wide pairing and date conversion remain outside this module.


## Placidus Under the Pole: classical converse pair

`src/placidus-under-pole-classical-converse.js` adds the **classical role-exchange** converse for one zodiacal pair. It does not negate the direct arc and does not run the celestial sphere backward:

1. Exchange the original promissor and significator.
2. Treat the original promissor as the new fixed significator.
3. Recalculate that point's own Placidus-under-the-pole from its equatorial coordinates, geographic latitude and natal RAMC.
4. Reuse the direct OA/OD pair kernel with the exchanged roles and the newly calculated pole.

This follows Sepharial's explanation that in his converse system the natal significator remains fixed under its own pole and the other point is brought to it; the historical meaning of converse is therefore distinct from the later modern/neo-converse convention that reverses the direction of motion. The method returns the exchanged roles, new pole calculation, selected OA/OD branch and resulting arc. If the new fixed significator has unsupported geometry, the result is explicitly unsupported and no arc is returned.

**Scope and validation:** tests compare the wrapper with an independently assembled role-exchanged call to the lower-level pole and pair kernels, verify that the pole is recomputed for the new significator, and ensure unsupported geometry does not create a number. This is a software regression control, not a published PUP converse worked-example validation or a GERMES 2.43 comparison. It is only one classical converse zodiacal pair; chart-wide enumeration, aspect promissors, date conversion and modern/neo-converse remain separate.

References:
- Sepharial, *Primary Directions in Astrology*, “Converse Directions”: https://cupolakalasa.center/pdf/esoteric-la/pq/Primary%20Directions%20in%20Astrology.pdf#page=8 — defines converse through the opposite direction convention and explicitly describes the role/pole treatment.
- Sepharial, *Directional Astrology* (1921), ch. XI, “Directions under Poles”: https://iapsop.com/ssoc/1921__sepharial___directional_astrology.pdf#page=79 — under-pole method and OA/OD construction.
- Regulus Astrology, *Technical Notes on Primary Directions*, pp. 9–10: https://regulus-astrology.com/pdf/PD%20-%20Technical%20Notes%20on%20Primary%20Directions.pdf — PUP pole and eastern/western OA/OD branch.
- Aquila, *Primary Direction Settings*: https://docs.rhythmseven.com/aquila/direction-profection-studies/primary-direction-settings — distinguishes classical role-exchange from modern backward-motion converse.


## Placidus Under the Pole: zodiacal aspect promissors

The isolated pair module `src/placidus-under-pole-aspect-promissors.js` now supports one zodiacal aspect point as the moving promissor for both direct and classical role-exchange converse PUP calculations.

- The aspect point is formed by adding/subtracting the aspect angle from the natal promissor longitude, with ecliptic latitude fixed at zero as required for zodiacal (not in-mundo) primaries.
- Dexter is the clockwise / against-zodiac-order ray (longitude minus the aspect angle); sinister is the counter-clockwise / with-zodiac-order ray (longitude plus the angle). The caller must name the side explicitly for non-conjunction, non-opposition aspects.
- The aspect point is converted to equatorial RA/declination using the supplied true obliquity. The direct method calculates the pole of the fixed natal significator; classical converse exchanges roles and recalculates the pole for the aspect point, now the fixed significator.
- Conjunction and opposition have a single unique ray; no artificial dexter/sinister duplicate is generated.
- Unsupported pole, meridian, horizon, grazing or circumpolar geometry returns a null arc and an explicit status.

The module is deliberately pair-level only. It does not enumerate all natal planets/aspects, create chart graphics, calculate key dates, or claim complete-chart / GERMES 2.43 parity. A chart adapter and its visible chart-plus-addressed-interpretation output remain separate integration work.

Research basis:
- Sepharial, *Directional Astrology* (1921), ch. IV, pp. 25–30, defines zodiacal directions to the ecliptic longitude and its aspects, keeps the aspect longitude fixed, and calculates the aspect point from the zodiacal longitude; ch. XI, pp. 73–74, gives the under-pole OA/OD pair rule and worked example: https://iapsop.com/ssoc/1921__sepharial___directional_astrology.pdf#page=81.
- Martin Gansten, *Primary Directions*, “The Basics: What are Primary Directions?”, distinguishes dexter aspects formed against zodiacal order from sinister aspects formed in the opposite direction: https://www.martingansten.com/pdf/PrimaryDirectionsChapter.pdf.
- Regulus Astrology, *Review of Primary Directions*, p. 10, describes dexter as clockwise and sinister as counter-clockwise: https://regulus-astrology.com/pdf/Review_of_Primary_Directions_-_Astrologys_Old_Master_Technique_6_Oct_2009.pdf.
- Solar Fire 9 User Guide, “Primary Zodiacal”, confirms that zodiacal aspect promissors are generated by adding or subtracting the aspect angle from the promissor's longitude: https://alabe.com/uh75b/SolarFire9.pdf#page=180.


## Batch enumeration of PUP zodiacal aspect pairs

`src/placidus-under-pole-aspect-batch.js` adds a deterministic batch layer over the single-pair kernels. It accepts explicitly supplied natal promissors (ecliptic longitudes) and fixed significators (equatorial RA/declination), then enumerates each selected major aspect ray against each significator.

Default aspect set: conjunction 0°, sextile 60°, square 90°, trine 120°, opposition 180°. Conjunction and opposition produce one ray; sextile, square and trine produce separate dexter and sinister rays. The batch can include direct directions, classical role-exchange converse directions, or both.

Every output record preserves:
- source promissor and longitude;
- aspect name, exact angle and dexter/sinister/single ray;
- fixed significator;
- direct or classical-converse convention;
- aspect point coordinates, selected branch/hemisphere and pole when supported;
- explicit status and arc (null when unsupported);
- a pair-specific Russian interpretation which states the exact inputs and method.

The result also reports successful and unsupported totals. Unsupported geometry is not silently omitted and never receives a fabricated arc. The module is intentionally not a date calculator: no Naibod/Ptolemy time key, event date, chart-wide planetary extraction, chart drawing, or PDF report is implied. Chart/UI integration must consume these explicit records and draw/interpret each supported or unsupported row faithfully.


## Интеграция аспектных дирекций Placidus Under the Pole в натальную карту

`src/placidus-under-pole-chart-adapter.js` связывает рассчитанные натальные положения Swiss Ephemeris с пакетным PUP-движком:
- промиссоры берутся из долгот реальных объектов натальной карты;
- фиксированные сигнификаторы получают RA/склонение из истинного наклонения эклиптики даты; проекция широты выбирается в интерфейсе;
- RAMC берётся из той же натальной геометрии, что и углы/куспиды;
- при включённом параметре куспидов двенадцать Placidus-куспидов добавляются в список точек;
- режим «Прямые / классические обратные / оба» управляет набором расчётов, а не меняет знак готовой дуги.

В разделе «Первичные дирекции» при выбранной системе домов Placidus выводятся отдельная полярная диаграмма направленных дуг, таблица поддержанных пар, таблица геометрически неподдержанных пар и адресная расшифровка. На диаграмме угол луча кодирует дугу; радиус условный. Это диагностическая карта дуг, а не зодиакальный круг и не карта событий.

Интерфейс ограничивает видимую таблицу первыми 100 поддержанными парами и диаграмму первыми 36, чтобы большой пакет не блокировал страницу; полный массив остаётся в результате расчёта. Неподдержанные пары не получают числовой дуги. Возраст и даты событий не выводятся: для этой PUP-конвенции ещё не подтверждён отдельный временной ключ и полная независимая сверка с GERMES 2.43. Этот раздел не следует трактовать как профессионально верифицированный полный движок первичных дирекций.


## PUP numerical verification: independent formula oracle (30 Dec 2026)

A separate test module, `tests/placidus-under-pole-independent-oracle.test.js`, checks the PUP implementation against a reference calculation written independently of the production helpers. The test oracle directly evaluates the spherical altitude, signed ascensional difference, selected diurnal/nocturnal semi-arc, meridian distance, proportional pole formula, under-pole OA/OD, and forward arc.

The controlled cases cover:
- north and south geographic latitudes;
- positive and negative declinations;
- significators above and below the horizon;
- east/west branch choice and right-ascension wraparound;
- direct pair arcs and classical role-exchange converse with a newly calculated pole;
- dexter, sinister and single aspect rays, with an independent zero-ecliptic-latitude ecliptic-to-equatorial transform;
- unsupported zero-declination geometry, which must not expose a numeric pole or arc.

The oracle is an independent implementation of the documented equations, not an independent historical source or a comparison with another astrology program. Agreement establishes numerical consistency with these equations for the tested geometries; it does **not** establish complete-chart parity with GERMES 2.43, prove that every historical convention is interpreted identically, validate event dating, or turn this research module into a finished professional direction engine.

Reference formula: Regulus Astrology, *Technical Notes on Primary Directions*, “Interplanetary Directions – Placidus Under the Pole”, p. 10: https://regulus-astrology.com/pdf/PD%20-%20Technical%20Notes%20on%20Primary%20Directions.pdf.


## Сверка контрольных результатов PUP и план GERMES 2.43

### Публичный числовой контроль

В `tests/fixtures/pup-reference-controls.json` сохранён машиночитаемый контроль Sepharial, *Directional Astrology* (1921), глава XI, печатная страница 74. В нём опубликованы:
- полюс Солнца 51°13′;
- склонение зодиакальной точки Венеры −23°20′;
- модуль AD точки под полюсом 32°28′ (для южного склонения знаковая AD отрицательна, а OA = RA − AD);
- RA точки 276°20′;
- OA точки Венеры 308°48′;
- OA Солнца под собственным полюсом 340°59′;
- итоговая дуга 32°11′.

Новый тест `tests/placidus-under-pole-reference-controls.test.js` сверяет обе OA-координаты и дугу с печатным примером, а AD повторно вычисляет прямой тригонометрической формулой, не вызывая производственные функции. Допуск учитывает округление исходной книги до целых минут. Это независимый исторический контроль одного зодиакального PUP-примера, но не полный эталон натальной карты.

### Что известно о GERMES 2.43

Официальная страница GERMES подтверждает, что полная версия умеет строить прогностические карты и пользовательские методы прогноза, а таблицы можно сохранять в CSV и HTML. Там же прямо указано, что бесплатная Lite-редакция отключает прогностические карты, включая дирекции; полная версия требует лицензии, а пробная полная версия выдаётся автором по запросу. Публичная документация не описывает готовый профиль PUP с нужными промежуточными значениями, поэтому нельзя объявлять метод совпадающим с GERMES только по названию «Плацидус».

### Контракт настоящей сравнительной проверки

Для сравнения одного и того же набора необходимо получить из полной/пробной GERMES 2.43 экспорт таблицы дирекций (CSV/HTML) или снимки экрана с параметрами метода. До сравнения должны быть зафиксированы одинаковые:
1. точный момент рождения и исторический часовой пояс, координаты места;
2. тропический/сидерический зодиак и наклонение эклиптики;
3. система домов и именно метод дирекции (PUP, а не обычная Placidus semi-arc);
4. зодиакальная/мунданная проекция, учёт эклиптической широты;
5. фиксированный сигнификатор, промиссор, аспект и dexter/sinister луч;
6. прямой либо классический converse режим и его историческое определение.

Для каждой пары нужно сопоставить не только конечную дугу, но и, если GERMES показывает их, RA/declination, полюс сигнификатора, AD под полюсом, выбранные OA/OD и знак/направление дуги. Сравнивать округлённые даты событий до проверки сырых дуг нельзя.

**Текущее состояние:** опубликованный контроль Sepharial проходит отдельный тест; независимая сверка с исполняемой GERMES 2.43 пока не выполнена. В этой среде нет доступа к установленной у пользователя Windows-программе или её лицензионному прогностическому модулю. Официальные сведения о версиях и ограничениях: https://germes.astrologer.ru/ ; краткое руководство (пользовательские методы, CSV/HTML-экспорт): https://germes.astrologer.ru/tips.shtml.

Для настоящей межпрограммной сверки нужен экспорт или скриншоты из GERMES с указанными настройками. Пока такой файл не предоставлен, отчёт намеренно не содержит вымышленных значений GERMES и не ставит отметку «совпадает».

## PUP symbolic key dates (restricted)

`src/placidus-under-pole-key-date.js` projects an already calculated PUP arc to a symbolic age/date using the existing Ptolemy (1°/year) or Naibod key. It accepts both direct PUP and classical converse, where converse is calculated by exchanging promissor and significator roles. It does **not** encode classical converse as a negative modern-converse arc.

The PUP kernel normalizes arcs to 0–360°. A normalized value at or beyond 180° does not, by itself, identify the intended direction or shortest/longest arc convention. The adapter therefore dates only values in [0°, 180°); it explicitly rejects 180° and larger values rather than guessing. This is a conservative subset, not a complete event timeline.

The resulting date is a symbolic key estimate, not an ephemeris event. Ptolemy and Naibod are the only keys exposed here; other keys require independently specified rates and validation. The Regulus PUP worksheet notes that its default date-projection key is Ptolemy and permits alternative numeric keys, while Astro Gold documents Ptolemy and Naibod among its primary keys:
- https://regulus-astrology.com/pdf/PD%20-%20Technical%20Notes%20on%20Primary%20Directions.pdf
- https://www.astrogold.io/AG-MacOS-Help/primary_directions_options.html

Tests cover the conversion boundary and ensure classical converse is not confused with modern negative-arc converse. The natal chart adapter now attaches a symbolic projection to each supported PUP batch row using the selected Ptolemy or Naibod key. The report displays age and calendar date beside the exact geometric arc and direction. Unsupported geometry and arcs at or above 180° remain undated. This is a display projection only: it does not solve an ephemeris event, certify an event time, or establish parity with GERMES 2.43. The chart-wide batch still remains a research calculation rather than a complete professional direction engine.


## Independent numerical control for the Placidus semi-arc mundane kernel

The test tests/placidian-mundo-reference-controls.test.js reproduces the worked Robert Zoller example recalculated by Rumen Kolev in “Zoller and the Alcabitius Primary Direction Method”, pp. 8–9. It supplies the published RA, RAMC, AD and semi-arc values for the Sun significator and Jupiter-trine promissor, reconstructs declinations independently from the printed AD values, then checks the production Placidian Mundo forward/inverse transformations and the final direct arc. The reference proportional-point meridian distance is DSA(promissor) × MD(significator) / DSA(significator) = 57.2079°; the published directional arc is 94.7313° − 57.2079° = 37.523°.

This is one published worked pair and validates this specific direct mundane conjunction branch. It does not validate every quadrant, converse convention, aspect ray, event key, or complete natal-chart output, and does not establish GERMES 2.43 parity.

Source: https://babylonianastrology.com/downloads/Zoller_and_the_alcabitius_method.pdf (Rumen Kolev, June 2003).


## Published control through chart-wide Ptolemy pair enumeration

The chart-wide `calculatePtolemyDirectionSet` wrapper is now checked against the same published Zoller/Kolev direct Jupiter-trine-to-Sun numerical control used by the single-pair kernel. The regression verifies the selected fixed/moving point roles, successful status, 37.523° direct arc, and that `directionMode: both` preserves the direct result while adding a separately labelled classical-converse swapped-role candidate. This validates the wrapper's hand-off for one published direct pair; it does not independently validate the converse value or prove completeness of the chart-wide catalogue.


## Independent PUP aspect-direction oracle across latitudes

`tests/placidus-under-pole-aspect-independent-oracle.test.js` evaluates four synthetic geometries spanning northern and southern geographic latitudes, eastern and western fixed-significator hemispheres, dexter and sinister aspect rays, and a longitude wraparound. Its reference path independently converts zero-ecliptic-latitude aspect rays to RA/declination, calculates the fixed point's altitude, ascensional difference, semi-arc and pole, then derives the under-pole OA/OD coordinates and directional arc using direct spherical formulas. It checks both direct directions and classical converse with exchanged roles and a newly calculated pole.

These are independent formula-level regression cases, not published worked examples. They broaden numerical regression coverage across latitude and hemisphere; they do not establish a complete PUP aspect-direction method, published converse validation, event-date accuracy, or parity with GERMES 2.43. Unsupported horizon/circumpolar edge cases and independently sourced complete-chart controls remain separate requirements.


## Placidus Under the Pole boundary geometry regressions

`tests/placidus-under-pole-boundary-geometry.test.js` protects the unsupported boundaries instead of allowing a fabricated finite pole or arc. It checks an independently constructed exact horizon crossing, exact circumpolar grazing, a genuinely circumpolar fixed point, both meridian endpoints where OA/OD selection is undefined, and a moving point exactly at / immediately on either side of the under-pole grazing threshold. It also verifies that the aspect-direction wrapper propagates an unsupported significator result with a null arc.

The tests intentionally preserve the current policy: exact horizon, meridian-boundary, grazing and circumpolar geometries are reported as unsupported; they are not silently assigned to a neighboring quadrant and are not converted into numeric event arcs.

### Published-control scope

Sepharial's *Directional Astrology* (1921), chapter XI, pp. 73–74, gives the numerical Sun-to-Venus under-pole worked pair already represented by `tests/fixtures/pup-reference-controls.json`. On p. 75 the same chapter gives a second Sun-to-opposition-of-Uranus example through tabulated rising sidereal times (69°30′). That is a useful external comparison, but it is a table-derived rounded result rather than a complete printed RA/OA worksheet; it is not yet treated as an independent exact numerical fixture. The exact worked pair remains the only currently encoded published PUP pair control. The Regulus technical note independently states the PUP significator-pole formula and explicitly cautions that the method is approximate.

Sources:
- Sepharial, *Directional Astrology* (1921), ch. XI, pp. 73–75: https://iapsop.com/ssoc/1921__sepharial___directional_astrology.pdf
- Regulus Astrology, *Technical Notes on Primary Directions*, p. 10: https://regulus-astrology.com/pdf/PD%20-%20Technical%20Notes%20on%20Primary%20Directions.pdf


## Second published PUP numerical control: Sun to opposition of Uranus

Sepharial, *Directional Astrology* (1921), chapter XI, p. 75, explicitly directs the Sun under its own pole to the zodiacal opposition of Uranus. The printed inputs are the Sun's RA 321°12′, declination 15°13′ south, and own pole 51°13′; the target is Gemini 23°25′. The book gives rising sidereal times 21:21 and 16:43, whose difference is 4h38m = 69°30′. The natal lower-meridian distance of the Sun (108°44′) and its RA imply a rounded RAMC of 249°56′ for selecting the eastern OA branch.

The test independently converts Gemini 23°25′ to RA/declination using the book's stated 23°27′ obliquity, evaluates both under-pole OAs from the spherical AD equation, and compares their positive circular separation with the printed 69°30′ (±0.05° because source coordinates and sidereal times are rounded). The computed values are approximately Sun OA 340°59′, target OA 50°27′, separation 69.46°. This is an independent published control, not a synthetic fixture.

This control exposed a normalization defect: the pair kernel previously returned 290.54° (the complementary 360°−69.46° separation) whenever fixed-minus-moving crossed zero. It now retains the orientation in `signedDifference` but reports the positive angular separation `abs(signedDifference)`, consistent with the source's 69°30′ result. The independent aspect oracle now checks the same mathematical definition independently. This change does not infer an event date or a time key.

Source: Sepharial, *Directional Astrology* (1921), ch. XI, pp. 72–75: https://iapsop.com/ssoc/1921__sepharial___directional_astrology.pdf (especially printed pp. 72 and 75; PDF pages 80 and 83).


## PUP published-control report consistency

The report builder in `src/placidus-under-pole-report.js` now creates the polar arc chart, numeric table rows and addressed interpretation from the same calculated PUP direction records. The browser UI consumes this shared report output instead of independently rebuilding each representation.

A regression in `tests/placidus-under-pole-report-consistency.test.js` follows Sepharial's Ruskin example through the PUP batch and all three report views:
- Sun RA 321°12′, declination 15°13′ south; London latitude 51°30′ N.
- Sun's lower-meridian distance 108°44′ and nocturnal semi-arc 110°01′; RAMC reconstructed as 249°56′.
- Published Sun pole 51°13′.
- Uranus' opposition target Gemini 23°25′; source obliquity 23°27′.
- The batch independently recomputes the Sun pole from the rounded speculum values (about 51°11′) and returns an arc about 69°31′, within 0.05° of the printed 69°30′.

The same computed value is asserted in the rendered chart, table row and addressed interpretation at their respective display precisions. Unsupported geometries remain outside the numeric chart/table and retain their explicit status. This verifies report consistency for this published control; it does not establish complete PUP chart parity with GERMES 2.43 or validate symbolic key dates as ephemeris events.

Source: Sepharial, *Directional Astrology* (1921), chapter II (Ruskin birth data/speculum) and chapter XI, pp. 72–75: https://iapsop.com/ssoc/1921__sepharial___directional_astrology.pdf (printed pp. 72, 75; PDF pages 80, 83).


The same regression also verifies that an opposition is represented by the unique zodiacal point exactly 180° from the natal promissor (Uranus at Sagittarius 23°25′ produces the target Gemini 23°25′). The earlier ray builder treated the unique `single` side as a zero offset for every axial aspect, accidentally leaving opposition at the natal longitude. It now applies a 180° offset for opposition while conjunction remains at 0°. The published control would fail if the opposition target were not constructed correctly.

## Classical converse under the pole: source check

Sepharial's *Directional Astrology* (1921), Chapter XI, distinguishes the fixed significator from the moving promissor. The general rule on pp. 73–74 takes the promissor's OA/OD under the **pole of the fixed significator**. The direct worked examples on pp. 74–75 demonstrate that rule numerically.

The converse discussion on pp. 79–80 is explicit about role reversal: Sepharial says that directing the Sun to Saturn under the Sun's pole would be prenatal; instead Saturn is brought to the Sun's place, and this requires Saturn's pole. For a conjunction to a natal planet, the new fixed point is therefore the **natal promissor itself**, with its actual equatorial coordinates (including non-zero ecliptic latitude), not merely its zero-latitude zodiacal longitude. For other aspect rays, the fixed point is the constructed zodiacal aspect degree. In both cases the new fixed point's pole is recalculated and the original significator becomes the moving promissor. The converse is **not** a negative direct arc and must not reuse the original significator's pole.

Important evidence limit: Chapter XI gives no complete numerical converse PUP worksheet for the Sun–Saturn example. The role rule is source-supported, while the implementation's converse numerical values remain guarded by independent formula-level regression tests rather than a published numeric control. The source's direct Sun-to-Venus and Sun-to-opposition-of-Uranus examples are not converse controls. Do not describe this as published numerical validation or GERMES parity.

Primary source: Sepharial, *Directional Astrology* (1921), Chapter XI, especially pp. 73–75 and 79–80: https://iapsop.com/ssoc/1921__sepharial___directional_astrology.pdf. The source states that the converse case must bring Saturn to the Sun's place and calculate Saturn's pole; the implementation's test independently verifies the role exchange and recomputation of the new fixed point's pole.


## Source-derived PUP converse conjunction control: Ruskin Sun–Saturn

Sepharial's Ruskin horoscope speculum (Chapter II, printed p. 12) supplies Saturn's actual ecliptic latitude 1°56′ S, declination 6°54′ S, RA 348°54′, lower-meridian distance 81°02′ and nocturnal semi-arc 98°45′. It supplies the Sun's RA 321°12′ and declination 15°13′ S, with RAMC 249°56′ reconstructed from the printed meridian distance and the Sun's RA. The geographic latitude is London 51°30′ N. In Chapter XI, printed p. 80, Sepharial says that the converse Sun/Saturn case must bring Saturn to the Sun's place and requires Saturn's own pole; he explicitly rejects using the Sun's pole for that converse.

The new regression `tests/placidus-under-pole-aspect-promissors.test.js` independently reconstructs Saturn's pole from those rounded speculum values using the Chapter XI PUP pole rule, then computes Saturn and Sun OA under that pole. It obtains a derived pole of about 45°56′ and a converse arc of about 18°34′. **The book does not print this final converse pole or arc**; these are independently reconstructed values from the source's rounded data and stated method, not a quoted published numerical result. A tolerance is used for the rounded source values.

This exposed a data-path defect: the chart adapter previously discarded the natal promissor's RA/declination and the converse wrapper used the zero-ecliptic-latitude aspect degree as the new fixed point even for a conjunction to a planet with non-zero latitude. The adapter now preserves actual natal equatorial coordinates separately from the selected display/significator projection and passes them into the converse conjunction. For this Ruskin control, using the actual Saturn latitude changes the derived arc by more than 2.5° compared with the incorrect zero-latitude fallback. A chart-adapter regression verifies that this actual-coordinate path remains active even when the selected display mode is zodiacal.

Scope: this is a source-derived reconstruction for the converse conjunction case, not a printed final numerical control. For non-conjunction zodiacal aspect rays, the converse role exchange fixes the constructed zero-latitude aspect point and makes the original significator the moving point. The convention that zodiacal aspect points are constructed by adding/subtracting the aspect angle from the promissor longitude is described in the Solar Fire X guide (https://alabe.com/SFXManual/primary_directions_in_solar_fi.html, "Mundane or Zodiacal?"); the classical historical role reversal is distinguished from modern reverse-time converse in Regulus Astrology's notation paper (https://www.regulus-astrology.com/pdf/Primary%20Directions%20Notation.pdf, pp. 3–4). The independent oracle test now checks both dexter and sinister sextile, square and trine rays, plus the unique opposition ray, with an independently recomputed pole, OA/OD branch and arc. These are formula-level controls, not published numerical converse PUP examples. Complete chart enumeration, event dating, and GERMES 2.43 parity remain separate requirements.
