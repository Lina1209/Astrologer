import test from "node:test";
import assert from "node:assert/strict";
import { calculateNatalPlacidusUnderPoleAspectBatch } from "../src/placidus-under-pole-chart-adapter.js";

const base = {
  natalInstant: "2000-01-01T12:00:00.000Z",
  positions: {
    Sun: { longitude: 280, latitude: 0.0001 },
    Moon: { longitude: 120, latitude: -1.2 }
  },
  geographicLatitude: 35,
  rightAscensionMC: 100
};

test("adapts calculated natal positions into chart-wide direct PUP aspect pairs", () => {
  const result = calculateNatalPlacidusUnderPoleAspectBatch(base);
  assert.equal(result.promissorCount, 2);
  assert.equal(result.significatorCount, 2);
  assert.equal(result.directionCount, 2 * 8 * 2);
  assert.equal(result.directionCount, result.directions.length);
  assert.equal(result.natalInstant, base.natalInstant);
  assert.equal(result.source, "Swiss Ephemeris natal positions + true obliquity");
  assert.ok(result.obliquity > 23 && result.obliquity < 24);
  assert.ok(result.directions.every(item => item.direction === "direct"));
  assert.ok(result.directions.every(item => item.aspectPoint.eclipticLatitude === 0));
  assert.ok(result.directions.every(item => item.interpretation.length > 20));
  assert.ok(result.directions.filter(item => item.status === "ok" && item.arc < 180)
    .every(item => item.symbolicKeyDate?.date && item.symbolicKeyDate.dateType === "symbolic-key estimate"));
  assert.ok(result.directions.filter(item => item.status !== "ok" || item.arc >= 180)
    .every(item => item.symbolicKeyDate === null));
});

test("supports actual ecliptic latitude for fixed significators and both direction conventions", () => {
  const result = calculateNatalPlacidusUnderPoleAspectBatch({
    ...base, latitudeMode: "ecliptic", directionMode: "both"
  });
  assert.equal(result.latitudeMode, "ecliptic");
  assert.equal(result.directionCount, 2 * 8 * 2 * 2);
  assert.ok(result.directions.some(item => item.direction === "direct"));
  assert.ok(result.directions.some(item => item.direction === "classical-converse"));
  assert.ok(result.directions.filter(item => item.status === "ok" && item.arc < 180)
    .every(item => item.symbolicKeyDate.direction === item.direction));
});

test("includes all twelve cusps and enumerates every 14-point pair in both directions", () => {
  const cusps = Array.from({ length: 12 }, (_, index) => index * 30);
  const result = calculateNatalPlacidusUnderPoleAspectBatch({
    ...base, cusps, includeHouseCusps: true, directionMode: "both"
  });
  const expectedNames = [
    "Sun", "Moon", "ASC", "Куспид 2", "Куспид 3", "IC",
    "Куспид 5", "Куспид 6", "DSC", "Куспид 8",
    "Куспид 9", "MC", "Куспид 11", "Куспид 12"
  ];
  assert.equal(result.promissorCount, 14);
  assert.equal(result.significatorCount, 14);
  assert.equal(result.includedHouseCusps.length, 12);
  assert.deepEqual(result.includedPoints, expectedNames);
  assert.deepEqual(result.includedHouseCusps, expectedNames.slice(2));
  // Five major aspects produce 8 rays; each of 14×14 point pairs gets
  // all rays in direct and classical-converse modes.
  assert.equal(result.directionCount, 14 * 14 * 8 * 2);
  assert.equal(result.directions.length, result.directionCount);
  assert.equal(new Set(result.directions.map(item => item.id)).size, result.directionCount);
  assert.deepEqual(new Set(result.directions.map(item => item.direction)),
    new Set(["direct", "classical-converse"]));
  assert.deepEqual(new Set(result.directions.map(item => item.promissor)), new Set(expectedNames));
  assert.deepEqual(new Set(result.directions.map(item => item.significator)), new Set(expectedNames));
  const pairCounts = new Map();
  for (const item of result.directions) {
    const key = item.promissor + "→" + item.significator;
    pairCounts.set(key, (pairCounts.get(key) || 0) + 1);
  }
  assert.equal(pairCounts.size, 14 * 14);
  assert.ok([...pairCounts.values()].every(count => count === 16));
});

test("rejects missing true latitude in actual-latitude mode and invalid direction mode", () => {
  assert.throws(() => calculateNatalPlacidusUnderPoleAspectBatch({
    ...base,
    positions: { Sun: { longitude: 280 } },
    latitudeMode: "ecliptic"
  }), /широт/);
  assert.throws(() => calculateNatalPlacidusUnderPoleAspectBatch({
    ...base, directionMode: "reverse"
  }), /режим/i);
});

test("uses the selected symbolic key and rejects unsupported key names", () => {
  const result = calculateNatalPlacidusUnderPoleAspectBatch({ ...base, key: "naibod" });
  const projected = result.directions.find(item => item.symbolicKeyDate);
  assert.ok(projected);
  assert.equal(projected.symbolicKeyDate.key, "Naibod");
  assert.throws(() => calculateNatalPlacidusUnderPoleAspectBatch({ ...base, key: "custom" }), /ключи/i);
});



test("passes actual natal planetary latitude into converse conjunctions even in zodiacal display mode", () => {
  const result = calculateNatalPlacidusUnderPoleAspectBatch({
    natalInstant: "1819-02-08T07:30:00.000Z",
    positions: {
      Sun: { longitude: 318.75, latitude: 0 },
      Saturn: { longitude: 347.1, latitude: -1 - 56 / 60 }
    },
    geographicLatitude: 51.5,
    rightAscensionMC: 249 + 56 / 60,
    latitudeMode: "zodiacal",
    directionMode: "converse"
  });
  const pair = result.directions.find(item =>
    item.promissor === "Saturn" && item.significator === "Sun" &&
    item.aspectAngle === 0 && item.aspectSide === "single"
  );
  assert.ok(pair);
  assert.equal(pair.direction, "classical-converse");
  assert.equal(pair.status, "ok");
  assert.equal(pair.result.conversePoleBasis, "natal-promissor-actual-coordinates");
  assert.ok(Math.abs(pair.result.converseFixedPoint.declination -
    pair.result.aspectPoint.declination) > 1);
  assert.ok(pair.interpretation.includes("натальный промиссор"));
});
