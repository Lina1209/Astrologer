import test from "node:test";
import assert from "node:assert/strict";
import { calculateNatalPlacidusUnderPoleAspectBatch } from "../src/placidus-under-pole-chart-adapter.js";
import { calculateGeocentricPositions } from "../src/ephemeris.js";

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


test("integrates the complete 26-point Swiss Ephemeris catalogue into all 38 PUP chart points", () => {
  const natalInstant = "2000-01-01T12:00:00.000Z";
  const { positions } = calculateGeocentricPositions(natalInstant);
  const expectedEphemerisNames = [
    "Солнце", "Луна", "Меркурий", "Венера", "Марс", "Юпитер", "Сатурн",
    "Уран", "Нептун", "Плутон",
    "Северный узел", "Истинный Северный узел",
    "Лилит (средний апогей)", "Лилит (истинный апогей)",
    "Лилит (интерполированный естественный апогей)",
    "Приап (интерполированный лунный перигей)",
    "Хирон", "Фол", "Церера", "Паллада", "Юнона", "Веста",
    "Южный узел", "Истинный Южный узел",
    "Средний лунный перигей", "Селена (гипотетическая h56)"
  ];
  assert.deepEqual(Object.keys(positions), expectedEphemerisNames);
  assert.equal(Object.keys(positions).length, 26);

  const cuspNames = [
    "ASC", "Куспид 2", "Куспид 3", "IC", "Куспид 5", "Куспид 6",
    "DSC", "Куспид 8", "Куспид 9", "MC", "Куспид 11", "Куспид 12"
  ];
  const cusps = Array.from({ length: 12 }, (_, index) => index * 30);
  const result = calculateNatalPlacidusUnderPoleAspectBatch({
    natalInstant,
    positions,
    cusps,
    geographicLatitude: 35,
    rightAscensionMC: 100,
    includeHouseCusps: true,
    directionMode: "both"
  });
  const allNames = [...expectedEphemerisNames, ...cuspNames];

  assert.equal(result.promissorCount, 38);
  assert.equal(result.significatorCount, 38);
  assert.deepEqual(result.includedPoints, allNames);
  assert.deepEqual(new Set(result.directions.map(item => item.promissor)), new Set(allNames));
  assert.deepEqual(new Set(result.directions.map(item => item.significator)), new Set(allNames));
  // The current five major aspects produce eight rays and both direction modes.
  assert.equal(result.directionCount, 38 * 38 * 8 * 2);
  assert.equal(new Set(result.directions.map(item => item.id)).size, result.directionCount);
  const pairCounts = new Map();
  for (const item of result.directions) {
    const pair = item.promissor + "→" + item.significator;
    pairCounts.set(pair, (pairCounts.get(pair) || 0) + 1);
  }
  assert.equal(pairCounts.size, 38 * 38);
  assert.ok([...pairCounts.values()].every(count => count === 16));
  assert.deepEqual(result.aspects.map(item => item.angle), [0, 60, 90, 120, 180]);
});


test("exposes a labeled research minor-aspect profile while preserving major default", () => {
  const major = calculateNatalPlacidusUnderPoleAspectBatch({
    ...base, directionMode: "both"
  });
  assert.equal(major.aspectProfile, "major");
  assert.equal(major.aspectProfileLabel, "Пять основных аспектов");
  assert.deepEqual(major.aspects.map(item => item.angle), [0, 60, 90, 120, 180]);

  const research = calculateNatalPlacidusUnderPoleAspectBatch({
    ...base, directionMode: "both", aspectProfile: "major-plus-minor-research"
  });
  assert.equal(research.aspectProfile, "major-plus-minor-research");
  assert.match(research.aspectProfileLabel, /исследовательский/);
  assert.deepEqual(research.aspects.map(item => item.angle), [0, 60, 90, 120, 180, 30, 45, 135, 150]);
  assert.equal(research.directionCount, 2 * 16 * 2 * 2);
  assert.ok(research.limitations.some(item => item.includes("историческая и методическая валидность")));
  assert.throws(() => calculateNatalPlacidusUnderPoleAspectBatch({
    ...base, aspectProfile: "unknown"
  }), /профиль аспектов/);
});

test("enumerates the complete 38-point Swiss Ephemeris catalogue in both directions with the research minor-aspect profile", () => {
  const natalInstant = "2000-01-01T12:00:00.000Z";
  const { positions } = calculateGeocentricPositions(natalInstant);
  const cusps = Array.from({ length: 12 }, (_, index) => index * 30);
  const result = calculateNatalPlacidusUnderPoleAspectBatch({
    natalInstant,
    positions,
    cusps,
    geographicLatitude: 35,
    rightAscensionMC: 100,
    includeHouseCusps: true,
    directionMode: "both",
    aspectProfile: "major-plus-minor-research"
  });
  const pointCount = 38;
  const raysPerPairAndDirection = 16;
  const pairCount = pointCount * pointCount;

  assert.equal(result.promissorCount, pointCount);
  assert.equal(result.significatorCount, pointCount);
  assert.equal(result.directionCount, pairCount * raysPerPairAndDirection * 2);
  assert.equal(result.directions.length, result.directionCount);
  assert.equal(new Set(result.directions.map(item => item.id)).size, result.directionCount);
  assert.deepEqual(result.aspects.map(item => item.angle),
    [0, 60, 90, 120, 180, 30, 45, 135, 150]);
  assert.deepEqual(new Set(result.directions.map(item => item.direction)),
    new Set(["direct", "classical-converse"]));

  const perPair = new Map();
  const perAspectSideDirection = new Set();
  for (const item of result.directions) {
    const pair = item.promissor + "→" + item.significator;
    perPair.set(pair, (perPair.get(pair) || 0) + 1);
    perAspectSideDirection.add([
      item.promissor, item.significator, item.aspectAngle,
      item.aspectSide, item.direction
    ].join("|"));
  }
  assert.equal(perPair.size, pairCount);
  assert.ok([...perPair.values()].every(count => count === raysPerPairAndDirection * 2));
  assert.equal(perAspectSideDirection.size, pairCount * raysPerPairAndDirection * 2);
  assert.ok(result.limitations.some(item => item.includes("историческая и методическая валидность")));
});
