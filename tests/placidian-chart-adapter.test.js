import test from "node:test";
import assert from "node:assert/strict";
import { calculatePtolemyNatalDirectionPairs, calculatePtolemyNatalAspectDirections } from "../src/placidian-chart-adapter.js";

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
  midheaven: 270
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

test("returns the actual fixed and moving coordinates for direct and classical-converse pairs", () => {
  const direct = calculatePtolemyNatalDirectionPairs({ ...base, directionMode: "direct" });
  const converse = calculatePtolemyNatalDirectionPairs({ ...base, directionMode: "converse" });
  const directPair = direct.directions.find(item =>
    item.promissor === "Марс" && item.significator === "Солнце" && item.status === "ok"
  );
  const conversePair = converse.directions.find(item =>
    item.promissor === "Марс" && item.significator === "Солнце" && item.status === "ok"
  );
  assert.ok(directPair);
  assert.ok(conversePair);
  assert.equal(directPair.fixedPointName, "Солнце");
  assert.equal(directPair.movingPointName, "Марс");
  assert.equal(conversePair.fixedPointName, "Марс");
  assert.equal(conversePair.movingPointName, "Солнце");
  assert.ok(Number.isFinite(directPair.fixedRightAscension));
  assert.ok(Number.isFinite(directPair.movingRightAscension));
  assert.ok(Number.isFinite(conversePair.fixedDeclination));
  assert.ok(Number.isFinite(conversePair.movingDeclination));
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


test("retained ecliptic latitude uses the body's actual local-sphere quadrant, not its zodiacal house", () => {
  const highLatitudeBase = {
    ...base,
    cusps: [0, 25, 50, 90, 120, 150, 180, 210, 240, 270, 300, 330],
    midheaven: 270,
    geographicLatitude: 40,
    positions: {
      "Высокая широта": { longitude: 51, latitude: 25 },
      "Вторая точка": { longitude: 20, latitude: 0 }
    },
    latitudeMode: "ecliptic"
  };
  const pairResult = calculatePtolemyNatalDirectionPairs(highLatitudeBase);
  const pair = pairResult.directions.find(item =>
    item.significator === "Высокая широта" && item.promissor === "Вторая точка"
  );
  assert.ok(pair);
  assert.equal(pair.quadrant, 4);
  assert.equal(pair.quadrantSource, "actual-equatorial-position");

  const aspectResult = calculatePtolemyNatalAspectDirections({
    ...highLatitudeBase,
    directionMode: "converse",
    aspects: [{ name: "conjunction", angle: 0 }]
  });
  const aspectRows = [...aspectResult.directions, ...aspectResult.unsupported];
  const converse = aspectRows.find(item =>
    item.direction === "converse" &&
    item.promissor === "Высокая широта" &&
    item.significator === "Вторая точка"
  );
  assert.ok(converse);
  assert.equal(converse.quadrant, 4);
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


test("passes direct, classical converse and both direction modes through the chart adapter", () => {
  const direct = calculatePtolemyNatalDirectionPairs({ ...base, directionMode: "direct" });
  const converse = calculatePtolemyNatalDirectionPairs({ ...base, directionMode: "converse" });
  const both = calculatePtolemyNatalDirectionPairs({ ...base, directionMode: "both" });
  assert.equal(direct.directionMode, "direct");
  assert.equal(converse.directionMode, "converse");
  assert.equal(both.directionMode, "both");
  assert.equal(direct.count, 12);
  assert.equal(converse.count, 12);
  assert.equal(both.count, 24);
  assert.ok(direct.directions.every(item => item.direction === "direct" && item.isConverse === false));
  assert.ok(converse.directions.every(item => item.direction === "converse" && item.isConverse === true));
  assert.equal(both.directions.filter(item => item.isConverse).length, 12);
});


import { calculatePtolemyNatalAspectPromissorGeometry } from "../src/placidian-chart-adapter.js";

test("builds natal aspect-ray horizon diagnostics without pretending to calculate direction arcs", () => {
  const result = calculatePtolemyNatalAspectPromissorGeometry(base);
  assert.equal(result.method, "Zodiacal aspect-ray horizon and semi-arc diagnostics");
  assert.equal(result.count, 32);
  assert.equal(result.candidates.length, 32);
  assert.ok(result.candidates.some(item =>
    item.sourcePromissor === "Солнце" && item.aspect === "sextile" && item.side === "minus"
  ));
  assert.ok(result.candidates.every(item =>
    ["ok", "horizon-boundary", "unsupported-circumpolar-promissor"].includes(item.status)
  ));
  assert.ok(result.candidates.every(item => !("directionalArc" in item)));
  assert.ok(result.limitations.some(item => item.includes("не рассчитанные первичные дирекции")));
});

test("aspect-ray geometry rejects non-Placidus houses and missing ecliptic latitude", () => {
  assert.throws(() => calculatePtolemyNatalAspectPromissorGeometry({
    ...base, houseSystem: "whole-sign"
  }), /Placidus/);
  const excluded = calculatePtolemyNatalAspectPromissorGeometry({
    ...base,
    latitudeMode: "ecliptic",
    positions: { "Луна": { longitude: 100 } }
  });
  assert.deepEqual(excluded.excludedObjects, [{
    name: "Луна", reason: "missing-ecliptic-latitude"
  }]);
  assert.equal(excluded.count, 0);
});

test("enumerates direct zodiacal aspect directions from natal significators", () => {
  const result = calculatePtolemyNatalAspectDirections(base);
  assert.equal(result.method, "Ptolemy / Placidus-classic zodiacal aspect directions");
  assert.equal(result.directionMode, "direct");
  assert.equal(result.includedObjects.length, 4);
  assert.equal(result.skippedCount, 4);
  assert.equal(result.count + result.unsupportedCount, 96);
  assert.ok(result.directions.every(item => item.direction === "direct"));
  assert.ok(result.directions.every(item => item.aspectSourceName === item.significator));
  assert.ok(result.directions.every(item => item.promissor !== item.significator));
  assert.ok(result.directions.every(item =>
    ["conjunction", "sextile", "square", "trine", "opposition"].includes(item.aspect)
  ));
  assert.ok(result.directions.every(item => item.semiArcPoint === "significator"));
  assert.ok(result.directions.every(item =>
    Math.abs(item.nocturnalSemiArc - (90 - item.significatorAscensionalDifference)) < 1e-10
  ));
  assert.ok(result.directions.every(item =>
    Math.abs(item.semiArc - (item.aspectRayAltitude > 0
      ? item.diurnalSemiArc : item.nocturnalSemiArc)) < 1e-10
  ));
  assert.ok(result.directions.every(item => {
    if (item.aspectRayAltitude > 0) {
      return item.quadrant === (item.aspectRayMeridianDelta < 0 ? 3 : 4);
    }
    return item.quadrant === (item.aspectRayMeridianDelta > 0 ? 1 : 2);
  }));
});

test("supports classical converse and both aspect direction modes", () => {
  const converse = calculatePtolemyNatalAspectDirections({ ...base, directionMode: "converse" });
  const both = calculatePtolemyNatalAspectDirections({ ...base, directionMode: "both" });
  assert.equal(converse.directionMode, "converse");
  assert.equal(both.directionMode, "both");
  assert.equal(converse.count + converse.unsupportedCount, 96);
  assert.equal(both.count + both.unsupportedCount, 192);
  assert.ok(converse.directions.every(item => item.direction === "converse"));
  // In classical converse the natal point is fixed: its quadrant and
  // AD select the semi-arc denominator. The aspect ray is moving, and its
  // own AD contributes to SRC/SOR; its horizon side does not select the branch.
  assert.ok(converse.directions.every(item => {
    const expectedSemiArc = item.quadrant === 1 || item.quadrant === 2
      ? 90 - item.significatorAscensionalDifference
      : 90 + item.significatorAscensionalDifference;
    return Math.abs(item.semiArc - expectedSemiArc) < 1e-10 &&
      item.semiArcPoint === "significator" &&
      item.semiArcSelectionBasis === "fixed-significator-quadrant" &&
      item.selectedSemiArc === (item.quadrant === 1 || item.quadrant === 2 ? "nocturnal" : "diurnal") &&
      item.fixedSignificatorSide === (item.quadrant === 1 || item.quadrant === 2 ? "below-horizon" : "above-horizon");
  }));
  assert.ok(both.directions.some(item => item.direction === "direct"));
  assert.ok(both.directions.some(item => item.direction === "converse"));
});


test("optionally includes all twelve Placidus cusps and four angles as zodiacal points", () => {
  const result = calculatePtolemyNatalDirectionPairs({
    ...base,
    includeHouseCusps: true
  });
  assert.equal(result.includedObjects.length, 4);
  assert.equal(result.includedHouseCusps.length, 12);
  assert.deepEqual(result.includedHouseCusps, [
    "Куспид 1 · ASC", "Куспид 2", "Куспид 3", "Куспид 4 · IC",
    "Куспид 5", "Куспид 6", "Куспид 7 · DSC", "Куспид 8",
    "Куспид 9", "Куспид 10 · MC", "Куспид 11", "Куспид 12"
  ]);
  assert.equal(result.count, 240);
  assert.ok(result.directions.some(item =>
    item.significator === "Куспид 1 · ASC" && item.quadrant === 1
  ));
  assert.ok(result.directions.some(item =>
    item.significator === "Куспид 4 · IC" && item.quadrant === 2
  ));
  assert.ok(result.directions.some(item =>
    item.significator === "Куспид 7 · DSC" && item.quadrant === 3
  ));
  assert.ok(result.directions.some(item =>
    item.significator === "Куспид 10 · MC" && item.quadrant === 4
  ));
  assert.ok(result.limitations.some(item => item.includes("following-house quadrant convention")));
});

test("cusp inclusion is opt-in and rejects non-boolean values", () => {
  const baseResult = calculatePtolemyNatalDirectionPairs(base);
  assert.equal(baseResult.includedHouseCusps.length, 0);
  assert.throws(() => calculatePtolemyNatalDirectionPairs({
    ...base, includeHouseCusps: "yes"
  }), /логическим значением/);
});


test("rejects unknown regional convention at the public aspect-direction adapter boundary", () => {
  assert.throws(() => calculatePtolemyNatalAspectDirections({
    ...base, regionMode: "guess"
  }), /конвенция региона/);
});

import { placidianRayQuadrant } from "../src/placidian-chart-adapter.js";

test("classifies all four local-sphere quadrants from independent equatorial fixtures", () => {
  const fixtures = [
    { rightAscension: 30, expectedQuadrant: 4, expectedAltitudeSign: 1 },
    { rightAscension: 330, expectedQuadrant: 3, expectedAltitudeSign: 1 },
    { rightAscension: 150, expectedQuadrant: 1, expectedAltitudeSign: -1 },
    { rightAscension: 210, expectedQuadrant: 2, expectedAltitudeSign: -1 }
  ];
  for (const fixture of fixtures) {
    const result = placidianRayQuadrant({
      rightAscension: fixture.rightAscension,
      declination: 0,
      geographicLatitude: 40,
      rightAscensionMC: 0
    });
    assert.equal(result.status, "ok");
    assert.equal(result.quadrant, fixture.expectedQuadrant);
    assert.equal(Math.sign(result.altitude), fixture.expectedAltitudeSign);
  }
});

test("normalizes RA across zero and leaves horizon/meridian boundaries unclassified", () => {
  const wrapped = placidianRayQuadrant({
    rightAscension: 350, declination: 0, geographicLatitude: 40, rightAscensionMC: 10
  });
  assert.equal(wrapped.quadrant, 3);
  assert.equal(wrapped.meridianDelta, -20);
  const horizon = placidianRayQuadrant({
    rightAscension: 90, declination: 0, geographicLatitude: 0, rightAscensionMC: 0
  });
  assert.equal(horizon.status, "boundary");
  assert.equal(horizon.quadrant, null);
  const meridian = placidianRayQuadrant({
    rightAscension: 0, declination: 0, geographicLatitude: 40, rightAscensionMC: 0
  });
  assert.equal(meridian.status, "boundary");
  assert.equal(meridian.quadrant, null);
});


import { calculatePtolemySemiArcDirection } from "../src/placidian-primary-directions.js";

test("hand-calculated zero-declination direct/converse control", () => {
  const direct = calculatePtolemySemiArcDirection({
    significator: { name: "Fixed", rightAscension: 100, declination: 0 },
    promissor: { name: "Moving", rightAscension: 80, declination: 0 },
    geographicLatitude: 0,
    rightAscensionMC: 130,
    quadrant: 3
  });
  assert.equal(direct.status, "ok");
  assert.equal(direct.meridianDistance, 30);
  assert.equal(direct.semiArc, 90);
  assert.equal(direct.src, 340);
  assert.equal(direct.sor, 340);
  assert.equal(direct.directionalArc, 340);

  const converse = calculatePtolemySemiArcDirection({
    significator: { name: "Original moving", rightAscension: 80, declination: 0 },
    promissor: { name: "Original fixed", rightAscension: 100, declination: 0 },
    geographicLatitude: 0,
    rightAscensionMC: 130,
    quadrant: 3
  });
  assert.equal(converse.status, "ok");
  assert.equal(converse.meridianDistance, 50);
  assert.equal(converse.semiArc, 90);
  assert.equal(converse.src, 20);
  assert.equal(converse.sor, 20);
  assert.equal(converse.directionalArc, 20);
});


test("non-zero declination control checks AD, SRC/SOR and proportional direct/converse arcs", () => {
  const direct = calculatePtolemySemiArcDirection({
    significator: { name: "Fixed", rightAscension: 100, declination: 10 },
    promissor: { name: "Moving", rightAscension: 80, declination: 5 },
    geographicLatitude: 30,
    rightAscensionMC: 130,
    quadrant: 3
  });
  assert.equal(direct.status, "ok");
  assert.ok(Math.abs(direct.significatorAscensionalDifference - 5.842971867) < 1e-8);
  assert.ok(Math.abs(direct.promissorAscensionalDifference - 2.895333788) < 1e-8);
  assert.ok(Math.abs(direct.meridianDistance - 30) < 1e-10);
  assert.ok(Math.abs(direct.semiArc - 95.842971867) < 1e-8);
  assert.ok(Math.abs(direct.diurnalSemiArc - (90 + direct.significatorAscensionalDifference)) < 1e-10);
  assert.ok(Math.abs(direct.nocturnalSemiArc - (90 - direct.significatorAscensionalDifference)) < 1e-10);
  assert.ok(Math.abs(direct.diurnalSemiArc + direct.nocturnalSemiArc - 180) < 1e-10);
  assert.ok(Math.abs(direct.nocturnalSemiArc - (180 - direct.significatorAscensionalDifference)) > 1);
  assert.ok(Math.abs(direct.src - 340) < 1e-10);
  assert.ok(Math.abs(direct.sor - 342.947638079) < 1e-8);
  assert.ok(Math.abs(direct.proportionalPart - 0.922646081) < 1e-8);
  assert.ok(Math.abs(direct.directionalArc - 339.077353919) < 1e-8);

  const converse = calculatePtolemySemiArcDirection({
    significator: { name: "Original moving", rightAscension: 80, declination: 5 },
    promissor: { name: "Original fixed", rightAscension: 100, declination: 10 },
    geographicLatitude: 30,
    rightAscensionMC: 130,
    quadrant: 3
  });
  assert.equal(converse.status, "ok");
  assert.ok(Math.abs(converse.meridianDistance - 50) < 1e-10);
  assert.ok(Math.abs(converse.semiArc - 92.895333788) < 1e-8);
  assert.ok(Math.abs(converse.src - 20) < 1e-10);
  assert.ok(Math.abs(converse.sor - 17.052361921) < 1e-8);
  assert.ok(Math.abs(converse.proportionalPart - 1.586537213) < 1e-8);
  assert.ok(Math.abs(converse.directionalArc - 21.586537213) < 1e-8);
});


test("reproduces Kolev's published Robert Zoller Ptolemy semi-arc control", () => {
  // Published intermediate values in Kolev (2003), pp. 8–9:
  // fixed Sun: RA 307.1138, AD -17.4412, DSA 72.5588, UMD 47.169;
  // moving Jupiter trine: RA 354.6761, AD -1.99861, DSA 88.00138;
  // expected proportional part 10.0389 and directional-arc magnitude 37.523.
  const latitude = 40 + 54 / 60 + 45 / 3600;
  const fixedDeclination = -19.078542098;
  const movingDeclination = -2.304530402;
  const result = calculatePtolemySemiArcDirection({
    significator: { name: "Sun", rightAscension: 307.1138, declination: fixedDeclination },
    promissor: { name: "Jupiter trine", rightAscension: 354.6761, declination: movingDeclination },
    geographicLatitude: latitude,
    rightAscensionMC: 259.94481,
    quadrant: 4
  });
  assert.equal(result.status, "ok");
  assert.ok(Math.abs(result.significatorAscensionalDifference - (-17.4412)) < 1e-6);
  assert.ok(Math.abs(result.promissorAscensionalDifference - (-1.99861)) < 1e-6);
  assert.ok(Math.abs(result.semiArc - 72.5588) < 1e-6);
  assert.equal(result.semiArcPoint, "significator");
  assert.ok(Math.abs(result.meridianDistance - 47.169) < 1e-3);
  assert.ok(Math.abs(result.srcSorDifference - 15.44258) < 1e-4);
  assert.ok(Math.abs(result.proportionalRatio - (47.169 / 72.5588)) < 1e-5);
  assert.ok(Math.abs(result.proportionalPart - 10.0389) < 1e-3);
  assert.ok(Math.abs(Math.min(result.directionalArc, 360 - result.directionalArc) - 37.523) < 1e-3);
});

test("aspect directions optionally include all Placidus cusps as ray sources and targets", () => {
  const result = calculatePtolemyNatalAspectDirections({
    ...base,
    includeHouseCusps: true
  });
  assert.equal(result.includedObjects.length, 4);
  assert.equal(result.includedHouseCusps.length, 12);
  assert.deepEqual(result.includedHouseCusps, [
    "Куспид 1 · ASC", "Куспид 2", "Куспид 3", "Куспид 4 · IC",
    "Куспид 5", "Куспид 6", "Куспид 7 · DSC", "Куспид 8",
    "Куспид 9", "Куспид 10 · MC", "Куспид 11", "Куспид 12"
  ]);
  assert.equal(result.count + result.unsupportedCount, 1920);
  assert.equal(result.skippedCount, 16);
  const allRows = [...result.directions, ...result.unsupported];
  assert.ok(allRows.some(item =>
    item.promissor === "Куспид 1 · ASC" || item.significator === "Куспид 1 · ASC"
  ));
  assert.ok(allRows.some(item =>
    item.promissor === "Куспид 10 · MC" || item.significator === "Куспид 10 · MC"
  ));
  assert.ok(result.limitations.some(item => item.toLowerCase().includes("все 12 куспидов")));
});

test("aspect direction cusp inclusion is opt-in and validates its flag", () => {
  const result = calculatePtolemyNatalAspectDirections(base);
  assert.deepEqual(result.includedHouseCusps, []);
  assert.throws(() => calculatePtolemyNatalAspectDirections({
    ...base, includeHouseCusps: "yes"
  }), /логическим значением/);
});


test("each Placidus cusp is independently enumerated in both promissor and significator roles", () => {
  const result = calculatePtolemyNatalDirectionPairs({
    ...base,
    includeHouseCusps: true,
    directionMode: "both"
  });
  const cuspNames = result.includedHouseCusps;
  assert.equal(cuspNames.length, 12);
  for (const cuspName of cuspNames) {
    assert.ok(result.directions.some(item => item.promissor === cuspName),
      cuspName + " must occur as a promissor");
    assert.ok(result.directions.some(item => item.significator === cuspName),
      cuspName + " must occur as a significator");
  }
  assert.equal(result.count, 480);
  assert.ok(result.directions.some(item =>
    item.promissor === "Куспид 1 · ASC" && item.direction === "direct"
  ));
  assert.ok(result.directions.some(item =>
    item.significator === "Куспид 10 · MC" && item.direction === "converse"
  ));
});

test("aspect directions enumerate cusp points in both fixed and moving roles", () => {
  const result = calculatePtolemyNatalAspectDirections({
    ...base,
    includeHouseCusps: true,
    directionMode: "both"
  });
  const allRows = [...result.directions, ...result.unsupported];
  for (const cuspName of result.includedHouseCusps) {
    assert.ok(allRows.some(item => item.promissor === cuspName),
      cuspName + " must occur as a natal promissor");
    assert.ok(allRows.some(item => item.significator === cuspName),
      cuspName + " must occur as an aspect-ray source/significator");
  }
  assert.equal(result.count + result.unsupportedCount, 3840);
  assert.equal(result.skippedCount, 16);
});


test("independently classifies all four local-sphere quadrants from RA, declination and latitude", () => {
  const cases = [
    { delta: 120, expected: 1, altitude: -30 },
    { delta: -120, expected: 2, altitude: -30 },
    { delta: -60, expected: 3, altitude: 30 },
    { delta: 60, expected: 4, altitude: 30 }
  ];
  for (const item of cases) {
    const result = placidianRayQuadrant({
      rightAscension: item.delta, declination: 0,
      geographicLatitude: 0, rightAscensionMC: 0
    });
    assert.equal(result.status, "ok");
    assert.equal(result.quadrant, item.expected);
    assert.ok(Math.abs(result.altitude - item.altitude) < 1e-10);
    assert.ok(Math.abs(result.meridianDelta - item.delta) < 1e-10);
  }
});

test("computes altitude with non-zero declination and geographic latitude", () => {
  const latitude = 30, declination = 20, delta = 60;
  const expectedAltitude = Math.asin(
    Math.sin(latitude * Math.PI / 180) * Math.sin(declination * Math.PI / 180) +
    Math.cos(latitude * Math.PI / 180) * Math.cos(declination * Math.PI / 180) *
      Math.cos(delta * Math.PI / 180)
  ) * 180 / Math.PI;
  const result = placidianRayQuadrant({
    rightAscension: 60, declination, geographicLatitude: latitude,
    rightAscensionMC: 0
  });
  assert.equal(result.status, "ok");
  assert.equal(result.quadrant, 4);
  assert.ok(Math.abs(result.altitude - expectedAltitude) < 1e-10);
});

test("marks horizon and both meridian boundaries explicitly", () => {
  const common = { declination: 0, geographicLatitude: 0, rightAscensionMC: 0 };
  for (const rightAscension of [90, 270]) {
    const result = placidianRayQuadrant({ ...common, rightAscension });
    assert.equal(result.status, "boundary");
    assert.equal(result.quadrant, null);
    assert.ok(Math.abs(result.altitude) < 1e-10);
  }
  for (const rightAscension of [0, 180, 360]) {
    const result = placidianRayQuadrant({ ...common, rightAscension });
    assert.equal(result.status, "boundary");
    assert.equal(result.quadrant, null);
  }
});

test("normalizes RA wraparound before local-sphere quadrant classification", () => {
  const east = placidianRayQuadrant({
    rightAscension: 5, declination: 0, geographicLatitude: 0,
    rightAscensionMC: 355
  });
  const west = placidianRayQuadrant({
    rightAscension: 355, declination: 0, geographicLatitude: 0,
    rightAscensionMC: 5
  });
  assert.equal(east.meridianDelta, 10);
  assert.equal(east.quadrant, 4);
  assert.equal(west.meridianDelta, -10);
  assert.equal(west.quadrant, 3);
});

test("rejects non-physical declination and invalid geographic latitude", () => {
  assert.throws(() => placidianRayQuadrant({
    rightAscension: 10, declination: 90.01, geographicLatitude: 40,
    rightAscensionMC: 0
  }), /корректные экваториальные координаты/);
  assert.throws(() => placidianRayQuadrant({
    rightAscension: 10, declination: 10, geographicLatitude: -90,
    rightAscensionMC: 0
  }), /корректные экваториальные координаты/);
});


test("aspect-ray fixed quadrant is independent of source planet house; converse uses the natal fixed point quadrant", () => {
  const direct = calculatePtolemyNatalAspectDirections({
    ...base, directionMode: "direct",
    aspects: [{ name: "square", angle: 90 }]
  });
  const converse = calculatePtolemyNatalAspectDirections({
    ...base, directionMode: "converse",
    aspects: [{ name: "square", angle: 90 }]
  });
  const independentRayQuadrant = (ra, dec, latitude, ramc) => {
    const radians = Math.PI / 180;
    const delta = ((ra - ramc + 540) % 360) - 180;
    const sinAltitude = Math.sin(latitude * radians) * Math.sin(dec * radians) +
      Math.cos(latitude * radians) * Math.cos(dec * radians) * Math.cos(delta * radians);
    const altitude = Math.asin(Math.max(-1, Math.min(1, sinAltitude))) / radians;
    if (Math.abs(altitude) < 1e-8 || Math.abs(delta) < 1e-8 ||
        Math.abs(Math.abs(delta) - 180) < 1e-8) return null;
    return altitude > 0 ? (delta < 0 ? 3 : 4) : (delta > 0 ? 1 : 2);
  };
  const directRows = [...direct.directions, ...direct.unsupported]
    .filter(item => item.direction === "direct" && item.quadrant);
  assert.ok(directRows.length > 0);
  for (const row of directRows) {
    const expected = independentRayQuadrant(
      row.fixedRightAscension, row.fixedDeclination,
      base.geographicLatitude,
      // RAMC is independently reconstructed from the chart's MC longitude.
      // The row exposes the aspect-ray offset from MC, so recover the same
      // normalized relationship without calling the production quadrant helper.
      row.fixedRightAscension - row.aspectRayMeridianDelta
    );
    assert.equal(row.quadrant, expected, row.aspect + " " + row.aspectSide);
  }

  const target = converse.directions.find(item =>
    item.promissor === "Марс" && item.significator === "Солнце" &&
    item.aspect === "square" && item.status === "ok"
  );
  assert.ok(target);
  assert.equal(target.fixedPointName, "Марс");
  assert.equal(target.movingPointName.startsWith("Солнце ·"), true);
  // Mars is at 190° in house 7 of these supplied cusps, hence quadrant III.
  assert.equal(target.quadrant, 3);
  assert.equal(target.quadrantSource, undefined);
});
