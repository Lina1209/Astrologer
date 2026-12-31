import test from "node:test";
import assert from "node:assert/strict";
import { localTimeToUtc } from "../src/timezone.js";
import { calculateGeocentricPositions } from "../src/ephemeris.js";
import { calculateAnglesAndHouses } from "../src/houses.js";
import { calculateSynastry } from "../src/synastry.js";
import { calculateTransits } from "../src/transits.js";
import { calculateSecondaryProgressions } from "../src/progressions.js";
import { calculateSolarReturn, calculateLunarReturn, calculateSolarArcDirections } from "../src/returns-directions.js";
import { interpretDetailedPlacements, interpretHouseRulers } from "../src/detailed-interpretations.js";
import { houseOf } from "../src/interpretations.js";

const SYSTEMS = ["whole-sign", "equal", "placidus", "koch", "regiomontanus"];
const natalA = localTimeToUtc({ date: "2000-01-15", time: "12:00", timeZone: "Asia/Almaty" });
const natalB = localTimeToUtc({ date: "1985-06-20", time: "08:30", timeZone: "Europe/Moscow" });
const target = localTimeToUtc({ date: "2026-06-20", time: "12:00", timeZone: "Asia/Almaty" });
const coordsA = { latitude: 50.41, longitude: 80.23 };
const coordsB = { latitude: 55.75, longitude: 37.62 };
const chartA = calculateGeocentricPositions(natalA).positions;
const chartB = calculateGeocentricPositions(natalB).positions;
const house = (instant, coords, houseSystem) =>
  calculateAnglesAndHouses({ instant, ...coords, houseSystem });

function assertPlacementsMatchCusps(positions, cusps, label) {
  const details = interpretDetailedPlacements({ positions, cusps });
  assert.ok(details.length > 0, label + ": подробные положения должны быть сформированы");
  for (const item of details) {
    assert.equal(item.house, houseOf(positions[item.planet].longitude, cusps),
      label + ": " + item.planet + " должен использовать текущие куспиды");
  }
  const rulers = interpretHouseRulers({ positions, cusps });
  assert.equal(rulers.length, 12, label + ": должны быть расшифрованы управители всех 12 домов");
}

test("synastry overlays and both detailed chart readings follow each selected house system", () => {
  const assignmentsA = [];
  const assignmentsB = [];
  for (const system of SYSTEMS) {
    const housesA = house(natalA, coordsA, system);
    const housesB = house(natalB, coordsB, system);
    assert.equal(housesA.houseSystem, system);
    assert.equal(housesB.houseSystem, system);
    assertPlacementsMatchCusps(chartA, housesA.cusps, "Синастрия A / " + system);
    assertPlacementsMatchCusps(chartB, housesB.cusps, "Синастрия B / " + system);

    const synastry = calculateSynastry({
      personA: chartA, personB: chartB,
      cuspsA: housesA.cusps, cuspsB: housesB.cusps
    });
    for (const item of synastry.aInB) {
      assert.equal(item.house, houseOf(item.longitude, housesB.cusps), system + ": A в домах B");
    }
    for (const item of synastry.bInA) {
      assert.equal(item.house, houseOf(item.longitude, housesA.cusps), system + ": B в домах A");
    }
    assignmentsA.push(synastry.bInA.map(item => item.house));
    assignmentsB.push(synastry.aInB.map(item => item.house));
  }
  assert.ok(assignmentsA.some((value, i) => i > 0 && value.some((houseNumber, j) => houseNumber !== assignmentsA[0][j])),
    "смена системы должна реально менять хотя бы одно наложение B в дома A");
  assert.ok(assignmentsB.some((value, i) => i > 0 && value.some((houseNumber, j) => houseNumber !== assignmentsB[0][j])),
    "смена системы должна реально менять хотя бы одно наложение A в дома B");
});

test("transit houses and detailed transit placements use the selected natal cusps", () => {
  const transitInstant = localTimeToUtc({ date: "2026-12-28", time: "09:00", timeZone: "Asia/Almaty" });
  const assignments = [];
  for (const system of SYSTEMS) {
    const natalHouses = house(natalA, coordsA, system);
    const transits = calculateTransits({
      natalPositions: chartA, transitInstant, cusps: natalHouses.cusps
    });
    for (const item of Object.values(transits.positions)) {
      assert.equal(item.house, houseOf(item.longitude, natalHouses.cusps),
        system + ": дом транзитной планеты должен определяться по выбранным натальным куспидам");
    }
    assertPlacementsMatchCusps(transits.positions, natalHouses.cusps, "Транзиты / " + system);
    assignments.push(Object.values(transits.positions).map(item => item.house));
  }
  assert.ok(assignments.some((value, i) => i > 0 && value.some((houseNumber, j) => houseNumber !== assignments[0][j])),
    "смена системы должна менять хотя бы одно положение транзитной планеты в доме");
});

test("progressions, solar return, lunar return and solar arc reports stay aligned with selected cusps", () => {
  const progression = calculateSecondaryProgressions({
    natalInstant: natalA, targetInstant: target, natalPositions: chartA
  });
  const solar = calculateSolarReturn({ natalInstant: natalA, targetYear: 2026 });
  const lunar = calculateLunarReturn({ natalInstant: natalA, targetInstant: target });
  const assignments = [];

  for (const system of SYSTEMS) {
    const progressedHouses = house(progression.progressedInstant, coordsA, system);
    assertPlacementsMatchCusps(progression.positions, progressedHouses.cusps, "Прогрессии / " + system);

    const solarHouses = house(new Date(solar.instant), coordsA, system);
    const lunarHouses = house(new Date(lunar.instant), coordsA, system);
    assertPlacementsMatchCusps(solar.positions, solarHouses.cusps, "Соляр / " + system);
    assertPlacementsMatchCusps(lunar.positions, lunarHouses.cusps, "Лунар / " + system);

    const natalHouses = house(natalA, coordsA, system);
    const solarArc = calculateSolarArcDirections({
      natalInstant: natalA, targetInstant: target, natalPositions: chartA,
      natalAngles: {
        Asc: natalHouses.ascendant, Desc: natalHouses.descendant,
        MC: natalHouses.midheaven, IC: natalHouses.imumCoeli
      }
    });
    const directedCusps = natalHouses.cusps
      .map(cusp => ((cusp + solarArc.arc) % 360 + 360) % 360);
    assertPlacementsMatchCusps(solarArc.positions, directedCusps, "Солнечная дуга / " + system);
    assignments.push(progressedHouses.cusps);
  }
  assert.ok(assignments.some((value, i) => i > 0 && value.some((cusp, j) =>
    Math.abs((((cusp - assignments[0][j]) + 540) % 360) - 180) > 1e-5)),
    "прогрессивные куспиды должны отражать выбранную систему домов");
});

test("unknown birth time never manufactures house overlays in synastry", () => {
  const unknownA = calculateSynastry({ personA: chartA, personB: chartB, cuspsA: [], cuspsB: [] });
  assert.ok(unknownA.aInB.every(item => item.house === null));
  assert.ok(unknownA.bInA.every(item => item.house === null));
});
