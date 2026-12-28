# Import real GERMES 2.43 control data

src/germes-reference-import.js validates a populated JSON snapshot using the project's reference schema. It records source filename, capture timestamp, version, settings, epochs, positions, angles and house cusps. Blank templates and malformed values are rejected.

## Preparing a control snapshot
1. In GERMES 2.43, open a chart and record exact local date/time, time zone/UTC offset, coordinates, zodiac, center, house system, node and apogee settings.
2. Copy position and house data from GERMES tables. The official feature list documents copying tables in tabular form and saving CSV/HTML.
3. Fill tests/fixtures/germes-2.43-reference.template.json only with values actually displayed by GERMES. Record source filename and capture time.
4. Do not round values beyond the precision displayed by GERMES.

The parser deliberately does not guess proprietary .gdb/.dat formats. A real sample export is required before implementing a direct CSV/HTML parser. The official site states that GERMES Lite excludes forecast charts (progressions, directions, returns), while other basic functions correspond to the full edition.

No real GERMES reference chart is committed yet. The checked-in JSON file is a blank template, not reference data.
