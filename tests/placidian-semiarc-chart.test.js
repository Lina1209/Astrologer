import test from "node:test";
import assert from "node:assert/strict";
import { calculatePlacidianSemiArcChartPositions } from "../src/placidian-semiarc-chart.js";

test("classifies all four sky quadrants from RA, RAMC and altitude", () => {
  const result = calculatePlacidianSemiArcChartPositions({
    ramc: 0,
    geographicLatitude: 0,
    points: {
      "upper-east": { rightAscension: 45, declination: 0 },
      "upper-west": { rightAscension: 315, declination: 0 },
      "lower-east": { rightAscension: 135, declination: 0 },
      "lower-west": { rightAscension: 225, declination: 0 }
    }
  });
  assert.equal(result.status, "solved");
  assert.equal(result.solvedCount, 4);
  assert.equal(result.positions["upper-east"].quadrant, "upper-east");
  assert.equal(result.positions["upper-west"].quadrant, "upper-west");
  assert.equal(result.positions["lower-east"].quadrant, "lower-east");
  assert.equal(result.positions["lower-west"].quadrant, "lower-west");
  for (const item of Object.values(result.positions)) {
    assert.equal(item.semiArcType, "diurnal" === item.semiArcType ? "diurnal" : "nocturnal");
    assert.ok(item.proportion >= 0 && item.proportion <= 1);
  }
});

test("uses each point's own declination and semi-arc", () => {
  const result = calculatePlacidianSemiArcChartPositions({
    ramc: 120,
    geographicLatitude: 45,
    points: {
      equatorial: { rightAscension: 150, declination: 0 },
      northern: { rightAscension: 150, declination: 20 },
      southern: { rightAscension: 150, declination: -20 }
    }
  });
  assert.equal(result.status, "solved");
  assert.notEqual(result.positions.equatorial.semiArc, result.positions.northern.semiArc);
  assert.notEqual(result.positions.northern.semiArc, result.positions.southern.semiArc);
});

test("preserves circumpolar and grazing points as unsupported in a partial chart", () => {
  const result = calculatePlacidianSemiArcChartPositions({
    ramc: 0,
    geographicLatitude: 70,
    points: {
      regular: { rightAscension: 45, declination: 0 },
      circumpolar: { rightAscension: 45, declination: 30 },
      grazing: { rightAscension: 45, declination: 20 }
    }
  });
  assert.equal(result.status, "partial");
  assert.equal(result.positions.regular.status, "solved");
  assert.equal(result.positions.circumpolar.status, "circumpolar-above");
  assert.equal(result.positions.grazing.status, "grazing");
  assert.equal(result.positions.circumpolar.proportion, null);
  assert.equal(result.positions.grazing.mundaneRightAscension, null);
});

test("marks horizon and meridian boundaries without forcing a quadrant", () => {
  const result = calculatePlacidianSemiArcChartPositions({
    ramc: 0,
    geographicLatitude: 0,
    points: {
      horizon: { rightAscension: 90, declination: 0 },
      meridian: { rightAscension: 0, declination: 0 },
      ic: { rightAscension: 180, declination: 0 }
    }
  });
  assert.equal(result.positions.horizon.quadrant, "horizon-boundary");
  assert.equal(result.positions.meridian.quadrant, "meridian-boundary");
  assert.equal(result.positions.ic.quadrant, "meridian-boundary");
});

test("rejects malformed chart input and invalid point coordinates", () => {
  assert.throws(() => calculatePlacidianSemiArcChartPositions({
    points: [], ramc: 0, geographicLatitude: 0
  }), /непустой объект/);
  assert.throws(() => calculatePlacidianSemiArcChartPositions({
    points: { Sun: { rightAscension: 360, declination: 0 } },
    ramc: 0, geographicLatitude: 0
  }), /диапазоне/);
  assert.throws(() => calculatePlacidianSemiArcChartPositions({
    points: { Sun: { rightAscension: 20 } },
    ramc: 0, geographicLatitude: 0
  }), /нужны числовые RA и склонение/);
});
