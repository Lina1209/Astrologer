# Ptolemy / Placidus-classic primary-direction kernel

The module src/placidian-primary-directions.js implements the published proportional semi-arc construction for one supplied promissor/significator pair.

## Implemented
- Equatorial coordinates are supplied explicitly (RA and declination).
- Ascensional difference and the significator's diurnal/nocturnal semi-arcs are calculated for the birth latitude.
- The significator's quadrant selects lower-meridian-distance/nocturnal-semi-arc or upper-meridian-distance/diurnal-semi-arc proportion.
- SRC, SOR, proportional part and directional arc are returned as inspectable diagnostics.
- Both published regional conventions are explicit: eight quadrant-table permutations, or oblique descensions in quadrants 2 and 3 with the uniform adjustment.
- Circumpolar or inconsistent semi-arc positions return explicit unsupported statuses.

## Not yet a complete chart-wide engine
The kernel does not yet enumerate all planets and aspect promissors, calculate chart positions from natal input, derive significator quadrants from verified quadrant cusps, implement mundane/Placidus position-circle directions, filter direct/converse events, or convert arcs to dates with Ptolemy/Naibod/solar-RA keys. The caller must not infer a significator quadrant from Whole Sign houses. This kernel is not exposed as a production UI mode.

## Validation status
Unit tests cover geometry branches and diagnostics; they are not independent published chart controls. Before professional validation, compare a complete natal input and worked direction against an independent implementation and record the exact convention. No GERMES 2.43 export has been supplied or run.

## References
- Regulus Astrology, Technical Notes on Primary Directions, pp. 4–5: SRC/SOR proportional-part construction and quadrant-specific adjustment: https://regulus-astrology.com/pdf/PD%20-%20Technical%20Notes%20on%20Primary%20Directions.pdf
- Astro Gold, Primary Directions Options: distinctions between semi-arc, Regiomontanus, Placidus-under-the-pole and zodiacal/mundo methods: https://www.astrogold.io/AG-MacOS-Help/primary_directions_options.html
