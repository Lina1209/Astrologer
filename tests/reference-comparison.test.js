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
  assert.deepEqual(result.missingNumericValues.map(item => item.key), [
    "Луна.latitudeDeg", "Vertex"
  ]);
  assert.equal(result.numericCoverage.complete, false);
  assert.equal(result.numericCoverage.missing, 2);
});

test("matches common English GERMES planet labels to Russian application names", () => {
  const result = compareReferenceCharts(
    { positions: { Sun: { longitudeDeg: 280, latitudeDeg: 0, longitudeSpeedDegPerDay: 1.01 } } },
    { positions: { "Солнце": { longitudeDeg: 280.1, latitudeDeg: 0.01, longitudeSpeedDegPerDay: 1 } } }
  );
  assert.equal(result.longitude.count, 1);
  assert.equal(result.latitude.count, 1);
  assert.equal(result.speed.count, 1);
  assert.deepEqual(result.unmatchedPositions, []);
  assert.equal(result.longitude.residuals[0].key, "Солнце.longitudeDeg");
});

test("rejects duplicate aliases for the same body instead of double-counting", () => {
  assert.throws(() => compareReferenceCharts(
    { positions: { Sun: { longitudeDeg: 1 }, "Солнце": { longitudeDeg: 1 } } },
    { positions: {} }
  ), /Два названия одного объекта/);
});

test("comparison rejects malformed numeric values rather than silently hiding them", () => {
  assert.throws(() => compareReferenceCharts(
    { positions: { Sun: { longitudeDeg: "bad" } } },
    { positions: { Sun: { longitudeDeg: 1 } } }
  ), /Некорректное числовое значение/);
});

test("reports omitted numeric fields instead of silently dropping them", () => {
  const result = compareReferenceCharts(
    {
      positions: { Sun: { longitudeDeg: 10 }, Moon: { longitudeDeg: 20, latitudeDeg: 1, longitudeSpeedDegPerDay: 12 } },
      angles: { ascendantDeg: 30, midheavenDeg: 60, houseCuspsDeg: [0, 30] }
    },
    {
      positions: { Sun: { longitudeDeg: 10, latitudeDeg: 0, longitudeSpeedDegPerDay: 1 }, Moon: { longitudeDeg: 20, latitudeDeg: 1, longitudeSpeedDegPerDay: 12 } },
      angles: { ascendantDeg: 30, midheavenDeg: 60, houseCuspsDeg: [0, 30] }
    }
  );
  assert.deepEqual(result.missingNumericValues, [
    { key: "Солнце.latitudeDeg", missingFrom: "reference" },
    { key: "Солнце.longitudeSpeedDegPerDay", missingFrom: "reference" },
    { key: "Vertex", missingFrom: "both" },
    { key: "ARMC", missingFrom: "both" }
  ]);
  assert.equal(result.numericCoverage.complete, false);
});

test("empty comparisons return explicit null statistics", () => {
  const result = compareReferenceCharts({}, {});
  assert.deepEqual(
    { count: result.longitude.count, median: result.longitude.median, p95: result.longitude.p95, maximum: result.longitude.maximum },
    { count: 0, median: null, p95: null, maximum: null }
  );
  assert.equal(result.compatibility.comparable, false);
});

test("marks a chart comparable only when every required setting and both epochs match", () => {
  const settings = {
    dateLocal: "2000-01-01", timeLocal: "12:00:00", timeZone: "Europe/Zurich",
    utcOffset: "+01:00", daylightSaving: false, latitudeDeg: 47.38,
    longitudeDeg: 8.55, zodiac: "tropical", ayanamsha: null, center: "geocentric",
    houseSystem: "P", nodeType: "true", apogeeType: "mean", deltaTSource: "Swiss Ephemeris"
  };
  const chart = {
    settings, epochs: { jdUT: 2451545, jdTT: 2451545.0007 },
    positions: { Sun: { longitudeDeg: 280, latitudeDeg: 0, longitudeSpeedDegPerDay: 1 } },
    angles: { ascendantDeg: 36, midheavenDeg: 279, vertexDeg: null, armcDeg: 280, houseCuspsDeg: Array(12).fill(0) }
  };
  const result = compareReferenceCharts(chart, structuredClone(chart));
  assert.equal(result.compatibility.comparable, true);
  assert.deepEqual(result.compatibility.missing, []);
});

test("accepts a reference node/apogee selection when the app calculated both variants", () => {
  const referenceSettings = {
    dateLocal: "2000-01-01", timeLocal: "12:00", timeZone: "Europe/Zurich",
    utcOffset: "+01:00", daylightSaving: false, latitudeDeg: 47.38,
    longitudeDeg: 8.55, zodiac: "tropical", ayanamsha: null, center: "geocentric",
    houseSystem: "P", nodeType: "true", apogeeType: "mean",
    deltaTSource: "Swiss Ephemeris 3.02.00"
  };
  const observedSettings = { ...referenceSettings, nodeType: "both", apogeeType: "both" };
  const base = {
    epochs: { jdUT: 2451545, jdTT: 2451545.0007 },
    positions: { "Солнце": { longitudeDeg: 280, latitudeDeg: 0, longitudeSpeedDegPerDay: 1 } },
    angles: { ascendantDeg: 36, midheavenDeg: 279, vertexDeg: 120, armcDeg: 280, houseCuspsDeg: Array(12).fill(0) }
  };
  const result = compareReferenceCharts(
    { ...base, settings: referenceSettings },
    { ...base, settings: observedSettings }
  );
  assert.equal(result.compatibility.comparable, true);
  assert.deepEqual(result.compatibility.mismatches, []);
});

test("treats ayanamsha as not applicable when both charts use the tropical zodiac", () => {
  const baseSettings = {
    dateLocal: "2000-01-01", timeLocal: "12:00:00", timeZone: "Europe/Zurich",
    utcOffset: "+01:00", daylightSaving: false, latitudeDeg: 47.38,
    longitudeDeg: 8.55, zodiac: "tropical", center: "geocentric",
    houseSystem: "P", nodeType: "true", apogeeType: "mean",
    deltaTSource: "Swiss Ephemeris"
  };
  const base = {
    epochs: { jdUT: 2451545, jdTT: 2451545.0007 },
    positions: { Sun: { longitudeDeg: 280, latitudeDeg: 0, longitudeSpeedDegPerDay: 1 } },
    angles: { ascendantDeg: 36, midheavenDeg: 279, vertexDeg: 120, armcDeg: 280, houseCuspsDeg: Array(12).fill(0) }
  };
  const result = compareReferenceCharts(
    { ...base, settings: { ...baseSettings, ayanamsha: "none" } },
    { ...base, settings: { ...baseSettings, ayanamsha: null } }
  );
  assert.equal(result.compatibility.comparable, true);
});

test("compares all twelve house cusps with circular residuals", () => {
  const reference = { angles: { houseCuspsDeg: Array.from({ length: 12 }, (_, i) => i * 30) } };
  const observed = { angles: { houseCuspsDeg: Array.from({ length: 12 }, (_, i) => (i * 30 + 0.01) % 360) } };
  const result = compareReferenceCharts(reference, observed);
  assert.equal(result.angles.count, 12);
  assert.ok(result.angles.residuals.every(item => Math.abs(item.residual - 0.01) < 1e-9));
});

test("reports an empty reference cusp list as missing values instead of crashing", () => {
  const result = compareReferenceCharts(
    { angles: { houseCuspsDeg: [] } },
    { angles: { houseCuspsDeg: Array(12).fill(0) } }
  );
  assert.equal(result.angles.count, 0);
  assert.equal(result.numericCoverage.complete, false);
  assert.equal(result.missingNumericValues.filter(item => item.key.startsWith("house ")).length, 12);
  assert.ok(result.missingNumericValues.filter(item => item.key.startsWith("house ")).every(item => item.missingFrom === "reference"));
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

test("reports incompatible chart settings and epochs instead of presenting misleading residuals", () => {
  const result = compareReferenceCharts(
    { settings: { houseSystem: "P", zodiac: "tropical", latitudeDeg: 47.38 }, epochs: { jdUT: 2451545 } },
    { settings: { houseSystem: "K", zodiac: "tropical", latitudeDeg: 47.38 }, epochs: { jdUT: 2451546 } }
  );
  assert.equal(result.compatibility.comparable, false);
  assert.deepEqual(result.compatibility.mismatches.map(item => item.field), ["settings.houseSystem", "epochs.jdUT"]);
});

test("reports positions present in only one export", () => {
  const result = compareReferenceCharts(
    { positions: { Sun: { longitudeDeg: 1 }, Moon: { longitudeDeg: 2 } } },
    { positions: { Sun: { longitudeDeg: 1 }, Mars: { longitudeDeg: 3 } } }
  );
  assert.deepEqual(result.unmatchedPositions, [
    { name: "Moon", missingFrom: "observed" },
    { name: "Mars", missingFrom: "reference" }
  ]);
});

test("reports metadata fields that cannot be checked because one side is missing", () => {
  const result = compareReferenceCharts(
    { settings: { houseSystem: "P" } },
    { settings: {} }
  );
  assert.equal(result.compatibility.comparable, false);
  assert.ok(result.compatibility.missing.includes("settings.houseSystem"));
  assert.ok(result.compatibility.missing.includes("settings.dateLocal"));
  assert.ok(result.compatibility.missing.includes("epochs.jdUT"));
});

test("rejects non-object planet collections", () => {
  assert.throws(() => compareReferenceCharts(
    { positions: [] }, { positions: {} }
  ), /объектами/);
});
