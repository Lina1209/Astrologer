# Import real GERMES 2.43 control data

src/germes-reference-import.js validates a populated JSON snapshot using the project's reference schema. It records source filename, capture timestamp, version, settings, epochs, positions, angles and house cusps. Blank templates and malformed values are rejected.

## Preparing a control snapshot
1. In GERMES 2.43, open a chart and record exact local date/time, time zone/UTC offset, coordinates, zodiac, center, house system, node and apogee settings.
2. Copy position and house data from GERMES tables. The official feature list documents copying tables in tabular form and saving CSV/HTML.
3. Fill tests/fixtures/germes-2.43-reference.template.json only with values actually displayed by GERMES. Record source filename and capture time.
4. Do not round values beyond the precision displayed by GERMES.

The browser now includes a conservative tabular preview for CSV, TSV and HTML exports. It preserves cell text, supports quoted delimited fields and multiple HTML tables, and deliberately does not guess column meaning, units, zodiac sign encoding, or angle notation. The preview is not yet a normalized GERMES chart importer and cannot be used for numeric comparison by itself. A real sample export is still required to establish the exact GERMES 2.43 column conventions and safely add column mapping/conversion. The parser deliberately does not guess proprietary .gdb/.dat formats. The official site states that GERMES Lite excludes forecast charts (progressions, directions, returns), while other basic functions correspond to the full edition.

No real GERMES reference chart is committed yet. The checked-in JSON file is a blank template, not reference data.


## Numeric comparison coverage

The comparison module reports missing numeric fields explicitly in `missingNumericValues`, including whether a value is absent from the reference, the observed chart, or both. `numericCoverage.complete` is false when any numeric field or whole object is missing. A missing latitude, speed, angle or cusp is never treated as zero and is not silently included in residual statistics. `unmatchedPositions` separately identifies objects present in only one dataset. A chart must also pass the settings and UT/TT metadata compatibility gate before its residuals can be interpreted as a like-for-like comparison.
