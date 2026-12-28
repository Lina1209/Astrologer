import test from "node:test";
import assert from "node:assert/strict";
import { calculatePtolemyNatalDirectionPairs } from "../src/placidian-chart-adapter.js";

const cusps = Array.from({ length: 12 }, (_, i) => i * 30);
const positions = {
  "Солнце": { longitude: 10, latitude: 0 },
  "Луна": { longitude: 100, latitude: 2 },
  "Марс": { longitude: 190, latitude: -1 },
  "Венера": { longitude: 280, latitude: 3 }
};
const base = {
  natalInstant: "2000-01-01T12:00:00Z",
  positions,
  cusps,
  houseSystem: "placidus",
  geographicLatitude: 40,
  midheaven: 280
};

test("adapts a Placidus natal chart into all four significator quadrants", () => {
  const result = calculatePtolemyNatalDirectionPairs(base);
  assert.equal(result.houseSystem, "Placidus");
  assert.equal(result.includedObjects.length, 4);
  assert.equal(result.count, 12);
  assert.deepEqual(result.excludedObjects, []);
  assert.ok(result.directions.some(item => item.significator === "Солнце" && item.quadrant === 1));
  assert.ok(result.directions.some(item => item.significator === "Луна" && item.quadrant === 2));
  assert.ok(result.directions.some(item => item.significator === "Марс" && item.quadrant === 3));
  assert.ok(result.directions.some(item => item.significator === "Венера" && item.quadrant === 4));
  assert.ok(result.limitations.some(item => item.includes("No key-based age/date conversion")));
});

test("requires Placidus rather than deriving quadrants from Whole Sign or equal houses", () => {
  assert.throws(() => calculatePtolemyNatalDirectionPairs({
    ...base, houseSystem: "whole-sign"
  }), /Placidus/);
  assert.throws(() => calculatePtolemyNatalDirectionPairs({
    ...base, houseSystem: "equal"
  }), /Placidus/);
});

test("ecliptic latitude mode excludes objects without actual latitude", () => {
  const result = calculatePtolemyNatalDirectionPairs({
    ...base,
    positions: {
      "Солнце": { longitude: 10, latitude: 0 },
      "Луна": { longitude: 100 }
    },
    latitudeMode: "ecliptic"
  });
  assert.deepEqual(result.includedObjects, ["Солнце"]);
  assert.deepEqual(result.excludedObjects, [{
    name: "Луна", reason: "missing-ecliptic-latitude"
  }]);
});

test("rejects unordered/duplicate cusps and a mismatched MC", () => {
  assert.throws(() => calculatePtolemyNatalDirectionPairs({
    ...base, cusps: [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 270, 330]
  }), /уникальными/);
  assert.throws(() => calculatePtolemyNatalDirectionPairs({
    ...base, midheaven: 250
  }), /10-м куспидом/);
});

test("rejects malformed cusps and missing chart geometry", () => {
  assert.throws(() => calculatePtolemyNatalDirectionPairs({
    ...base, cusps: [0, 30, 60]
  }), /12 корректных куспидов/);
  assert.throws(() => calculatePtolemyNatalDirectionPairs({
    ...base, geographicLatitude: 90
  }), /широта/);
  assert.throws(() => calculatePtolemyNatalDirectionPairs({
    ...base, midheaven: 360
  }), /MC/);
});
