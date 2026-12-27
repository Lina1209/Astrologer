import test from "node:test";
import assert from "node:assert/strict";
import { calculateGeocentricPositions } from "../src/ephemeris.js";

test("calculates finite geocentric ecliptic positions for all classical planets", () => {
  const result = calculateGeocentricPositions("2000-01-01T12:00:00Z");
  assert.equal(Object.keys(result.positions).length, 10);
  for (const [name, item] of Object.entries(result.positions)) {
    assert.ok(Number.isFinite(item.longitude), name + " longitude");
    assert.ok(item.longitude >= 0 && item.longitude < 360, name + " range");
    assert.ok(Number.isFinite(item.speed), name + " speed");
    assert.equal(typeof item.retrograde, "boolean");
  }
  assert.equal(result.instant, "2000-01-01T12:00:00.000Z");
});

test("rejects invalid date input instead of returning placeholder coordinates", () => {
  assert.throws(() => calculateGeocentricPositions("not-a-date"), /корректную дату/);
});

test("accepts Date objects and reports calculation limitations", () => {
  const result = calculateGeocentricPositions(new Date("2024-04-08T18:00:00Z"));
  assert.ok(result.limitations.some(item => item.includes("Дома")));
});
