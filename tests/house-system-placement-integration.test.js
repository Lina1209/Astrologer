import test from "node:test";
import assert from "node:assert/strict";
import { calculateGeocentricPositions } from "../src/ephemeris.js";
import { calculateAnglesAndHouses } from "../src/houses.js";
import {
  interpretDetailedPlacements,
  interpretHouseRulers,
  interpretChartRuler
} from "../src/detailed-interpretations.js";
import { interpretNatalChart } from "../src/interpretations.js";

test("all supported house systems feed the same current cusps into planetary placements, house rulers and chart interpretation", () => {
  const instant = "2000-01-01T12:00:00Z";
  const latitude = 50.41;
  const longitude = 80.23;
  const positions = calculateGeocentricPositions(instant).positions;
  const systems = ["whole-sign", "equal", "placidus", "koch", "regiomontanus"];
  const assignments = new Map();

  for (const houseSystem of systems) {
    const houses = calculateAnglesAndHouses({ instant, latitude, longitude, houseSystem });
    const placements = interpretDetailedPlacements({ positions, cusps: houses.cusps });
    const placementByPlanet = new Map(placements.map(item => [item.planet, item]));
    assert.ok(placements.length > 0, houseSystem + " must produce detailed planet readings");

    for (const item of placements) {
      assert.ok(Number.isInteger(item.house) && item.house >= 1 && item.house <= 12,
        houseSystem + " must assign " + item.planet + " to one of its twelve houses");
      assert.match(item.text, new RegExp("В " + item.house + "-м доме"));
    }

    const rulers = interpretHouseRulers({ positions, cusps: houses.cusps });
    assert.equal(rulers.length, 12);
    for (const ruler of rulers) {
      const rulerPlacement = placementByPlanet.get(ruler.ruler);
      if (rulerPlacement) assert.equal(ruler.rulerHouse, rulerPlacement.house,
        houseSystem + " house " + ruler.house + " ruler placement must use the same cusps");
    }

    const chartRuler = interpretChartRuler({
      ascendant: houses.ascendant, positions, cusps: houses.cusps
    });
    if (chartRuler) {
      const rulerPlacement = placementByPlanet.get(chartRuler.ruler);
      if (rulerPlacement) assert.equal(chartRuler.house, rulerPlacement.house,
        houseSystem + " Ascendant ruler must use the same cusps");
    }

    const reading = interpretNatalChart({ positions, cusps: houses.cusps });
    const readingByPlanet = new Map(reading.placements.map(item => [item.planet, item]));
    for (const item of placements) {
      assert.equal(readingByPlanet.get(item.planet)?.house, item.house,
        houseSystem + " general and detailed interpretations must agree for " + item.planet);
    }

    assignments.set(houseSystem, placements.map(item => item.house));
  }

  const distinct = new Set([...assignments.values()].map(values => values.join(",")));
  assert.ok(distinct.size > 1, "changing the house system must change at least one actual planetary house assignment");
});
