import test from "node:test";
import assert from "node:assert/strict";
import { circularDifferenceDegrees, compareReferenceCharts } from "../src/reference-comparison.js";

test("circular differences use the shortest path across 0/360", () => {
  assert.ok(Math.abs(circularDifferenceDegrees(359.9, 0.1) - 0.2) < 1e-10);
  assert.equal(circularDifferenceDegrees(0, 180), 180);
});

test("reference comparison reports grouped residual statistics and ignores missing values", () => {
  const reference = {
    positions: {
      Sun: { longitudeDeg: 359.9, latitudeDeg: 0.1, longitudeSpeedDegPerDay: 1 },
      Moon: { longitudeDeg: 20, latitudeDeg: null, longitudeSpeedDegPerDay: -12 }
    },
    angles: { ascendantDeg: 10, midheavenDeg: 100, vertexDeg: null, armcDeg: 90, houseCuspsDeg: [10, 40] }
  };
  const observed = {
    positions: {
      Sun: { longitudeDeg: 0.1, latitudeDeg: 0.2, longitudeSpeedDegPerDay: 1.1 },
      Moon: { longitudeDeg: 20.5, latitudeDeg: 0, longitudeSpeedDegPerDay: -12 }
    },
    angles: { ascendantDeg: 10.01, midheavenDeg: 100, vertexDeg: null, armcDeg: 90, houseCuspsDeg: [10.02, 39.98] }
  };
  const result = compareReferenceCharts(reference, observed);
  assert.equal(result.longitude.count, 2);
  assert.ok(Math.abs(result.longitude.residuals[0].residual - 0.2) < 1e-9);
  assert.equal(result.latitude.count, 1);
  assert.ok(Math.abs(result.speed.maximum - 0.1) < 1e-9);
  assert.equal(result.angles.count, 5);
  assert.ok(result.angles.maximum > 0.019 && result.angles.maximum < 0.021);
});

test("comparison rejects malformed numeric values rather than silently hiding them", () => {
  assert.throws(() => compareReferenceCharts(
    { positions: { Sun: { longitudeDeg: "bad" } } },
    { positions: { Sun: { longitudeDeg: 1 } } }
  ), /Некорректное числовое значение/);
});

test("empty comparisons return explicit null statistics", () => {
  const result = compareReferenceCharts({}, {});
  assert.deepEqual(
    { count: result.longitude.count, median: result.longitude.median, p95: result.longitude.p95, maximum: result.longitude.maximum },
    { count: 0, median: null, p95: null, maximum: null }
  );
});

test("compares all twelve house cusps with circular residuals", () => {
  const reference = { angles: { houseCuspsDeg: Array.from({ length: 12 }, (_, i) => i * 30) } };
  const observed = { angles: { houseCuspsDeg: Array.from({ length: 12 }, (_, i) => (i * 30 + 0.01) % 360) } };
  const result = compareReferenceCharts(reference, observed);
  assert.equal(result.angles.count, 12);
  assert.ok(result.angles.residuals.every(item => Math.abs(item.residual - 0.01) < 1e-9));
});

test("rejects mismatched cusp counts instead of silently comparing only a subset", () => {
  assert.throws(() => compareReferenceCharts(
    { angles: { houseCuspsDeg: Array(12).fill(0) } },
    { angles: { houseCuspsDeg: Array(11).fill(0) } }
  ), /Число куспидов/);
});

test("rejects non-array cusp data", () => {
  assert.throws(() => compareReferenceCharts(
    { angles: { houseCuspsDeg: "invalid" } },
    { angles: { houseCuspsDeg: [] } }
  ), /массивами/);
});
