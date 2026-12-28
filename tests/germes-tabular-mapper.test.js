import test from "node:test";
import assert from "node:assert/strict";
import { mapGermesPositionTable } from "../src/germes-tabular-mapper.js";

test("maps explicitly selected columns and routes angle/cusp rows", () => {
  const rows = [
    ["Object", "Ecliptic longitude", "Latitude", "Speed"],
    ["Sun", "280.125", "0.001", "1.019"],
    ["Moon", "12.5", "4.2", "13.1"],
    ["ASC", "36.75", "", ""],
    ["MC", "279.5", "", ""],
    ["Vertex", "120.25", "", ""],
    ["ARMC", "280", "", ""],
    ["House 1", "36.75", "", ""],
    ["House 2", "68.5", "", ""]
  ];
  const result = mapGermesPositionTable(rows, {
    objectColumn: 0, longitudeColumn: 1, latitudeColumn: 2, speedColumn: 3
  });
  assert.equal(result.positionRows, 2);
  assert.equal(result.angleRows, 6);
  assert.equal(result.positions.Sun.longitudeDeg, 280.125);
  assert.equal(result.positions.Sun.latitudeDeg, 0.001);
  assert.equal(result.positions.Sun.longitudeSpeedDegPerDay, 1.019);
  assert.equal(result.angles.ascendantDeg, 36.75);
  assert.equal(result.angles.midheavenDeg, 279.5);
  assert.equal(result.angles.houseCuspsDeg.length, 12);
  assert.equal(result.angles.houseCuspsDeg[1], 68.5);
  assert.equal(result.missingCusps, 10);
});

test("converts explicitly selected DMS notation and decimal commas", () => {
  const result = mapGermesPositionTable([
    ["Body", "Longitude", "Latitude", "Speed"],
    ["Sun", "12° 30' 15\"", "0,25", "1,01"]
  ], { objectColumn: 0, longitudeColumn: 1, latitudeColumn: 2, speedColumn: 3 }, { angleFormat: "dms" });
  assert.ok(Math.abs(result.positions.Sun.longitudeDeg - 12.5041666667) < 1e-9);
  assert.equal(result.positions.Sun.latitudeDeg, 0.25);
  assert.equal(result.positions.Sun.longitudeSpeedDegPerDay, 1.01);
});

test("preserves a negative DMS sign when the degree component is zero", () => {
  const result = mapGermesPositionTable([
    ["Body", "Longitude"], ["Test body", "-0° 30'"]
  ], { objectColumn: 0, longitudeColumn: 1 }, { angleFormat: "dms" });
  assert.ok(Math.abs(result.positions["Test body"].longitudeDeg - 359.5) < 1e-10);
});

test("does not infer columns, zodiac sign labels, or duplicate bodies", () => {
  assert.throws(() => mapGermesPositionTable([["Sun", "12"], ["Moon", "13"]], { longitudeColumn: 1 }), /названия объекта/);
  assert.throws(() => mapGermesPositionTable([
    ["Body", "Longitude"], ["Sun", "12° Aries"]
  ], { objectColumn: 0, longitudeColumn: 1 }), /абсолютные градусы/);
  assert.throws(() => mapGermesPositionTable([
    ["Body", "Longitude"], ["Sun", "12"], ["Sun", "13"]
  ], { objectColumn: 0, longitudeColumn: 1 }), /встречается.*несколько раз/);
});

test("accepts tables without a header when explicitly requested", () => {
  const result = mapGermesPositionTable(
    [["Солнце", "280.5"], ["Луна", "14.2"]],
    { objectColumn: 0, longitudeColumn: 1, headerRow: false }
  );
  assert.equal(result.positionRows, 2);
  assert.equal(result.positions["Солнце"].longitudeDeg, 280.5);
  assert.equal(result.positions["Солнце"].latitudeDeg, null);
});
