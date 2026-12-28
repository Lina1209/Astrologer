import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateSwissGeocentricPositionsSync,
  calculateSwissHousesSync,
  swissEphemeris
} from "../src/swiss-ephemeris.js";

// Independent published example from the Swiss Ephemeris 3 binding documentation:
// 2000-01-01 12:00 UT, geocentric tropical, Zurich-area Placidus houses.
// The reference values are published by the Dart Swiss Ephemeris 3 binding;
// this is a cross-binding smoke control, not a GERMES comparison.
test("Swiss Ephemeris 3 agrees with published cross-binding Sun and Placidus controls", () => {
  assert.equal(swissEphemeris.version(), "3.02.00");
  const instant = "2000-01-01T12:00:00Z";
  const positions = calculateSwissGeocentricPositionsSync(instant);
  const sun = positions.positions["Солнце"];
  assert.ok(sun, "Sun position must be present");
  assert.ok(Math.abs(sun.longitude - 280.3689185) < 0.00002,
    "Sun longitude differs from published Swiss Ephemeris 3 control: " + sun.longitude);
  assert.ok(Math.abs(sun.latitude) < 0.0003,
    "Sun latitude differs from the near-zero published control beyond the 1.08-arcsec tolerance: " + sun.latitude);

  const houses = calculateSwissHousesSync(
    instant, 47.38, 8.55, "P"
  );
  assert.ok(Math.abs(houses.angles.ascendant - 36.8082245) < 0.003,
    "Placidus Ascendant differs from published Swiss Ephemeris 3 control beyond the 10.8-arcsec tolerance: " + houses.angles.ascendant);
  assert.equal(houses.cusps.length, 12);
  assert.ok(houses.cusps.every(Number.isFinite));
});
