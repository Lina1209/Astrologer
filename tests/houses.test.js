import test from "node:test";
import assert from "node:assert/strict";
import { calculateAnglesAndHouses } from "../src/houses.js";
import { calculateSwissHousesSync } from "../src/swiss-ephemeris.js";

test("calculates angles and twelve equal house cusps with Swiss Ephemeris", () => {
  const result = calculateAnglesAndHouses({
    instant: "2000-01-01T12:00:00Z",
    latitude: 50.41,
    longitude: 80.23,
    houseSystem: "equal"
  });
  for (const value of [result.ramc, result.ascendant, result.descendant, result.midheaven, result.imumCoeli, ...result.cusps]) {
    assert.ok(Number.isFinite(value) && value >= 0 && value < 360);
  }
  assert.equal(result.cusps.length, 12);
  assert.ok(Math.abs(result.cusps[0] - result.ascendant) < 1e-9);
  assert.ok(Math.abs(result.cusps[1] - ((result.cusps[0] + 30) % 360)) < 1e-9);
  assert.ok(Math.abs(result.descendant - ((result.ascendant + 180) % 360)) < 1e-9);
  assert.match(result.source, /Swiss Ephemeris 3.02.00/);
});

test("whole-sign houses begin at the start of the Ascendant sign", () => {
  const result = calculateAnglesAndHouses({
    instant: "2024-04-08T18:00:00Z",
    latitude: 40.7,
    longitude: -74,
    houseSystem: "whole-sign"
  });
  assert.equal(result.cusps[0] % 30, 0);
  assert.equal(result.cusps[1], (result.cusps[0] + 30) % 360);
});

test("rejects house systems not yet enabled in the interface", () => {
  assert.throws(() => calculateAnglesAndHouses({
    instant: "2000-01-01T12:00:00Z",
    latitude: 50,
    longitude: 80,
    houseSystem: "placidus"
  }), /Пока.*поддерживаются/);
});

test("rejects timezone-less date-time strings for chart angles", () => {
  assert.throws(() => calculateAnglesAndHouses({
    instant:"2000-01-01T12:00:00",latitude:50,longitude:80
  }),/часовой пояс/);
});

test("validates coordinates and absolute moment", () => {
  assert.throws(() => calculateAnglesAndHouses({
    instant: "invalid", latitude: 50, longitude: 80
  }), /корректную дату/);
  assert.throws(() => calculateAnglesAndHouses({
    instant: "2000-01-01T12:00:00Z", latitude: 90, longitude: 80
  }), /широта/);
});

test("Swiss Ephemeris supports equal and whole-sign houses at high non-polar latitudes", () => {
  const instant = "2000-01-01T12:00:00Z";
  for (const latitude of [-89.9, -80, -70, 70, 80, 89.9]) {
    for (const houseSystem of ["equal", "whole-sign"]) {
      const result = calculateAnglesAndHouses({ instant, latitude, longitude: 0, houseSystem });
      assert.ok(Number.isFinite(result.ascendant), "Asc at latitude " + latitude);
      assert.ok(Number.isFinite(result.midheaven), "MC at latitude " + latitude);
      assert.equal(result.cusps.length, 12);
    }
  }
});

test("returns Swiss Ephemeris house angles and Vertex from the native API", () => {
  const result = calculateSwissHousesSync("2000-01-01T12:00:00Z", 47.37, 8.55, "P");
  assert.equal(result.systemName, "Placidus");
  assert.ok(Math.abs(result.angles.ascendant - 36.79866705655397) < 0.02);
  assert.ok(Math.abs(result.angles.midheaven - 287.53887794453635) < 0.02);
  assert.ok(Math.abs(result.angles.vertex - 194.78924063273465) < 0.02);
});

test("exposes consistent opposite angles", () => {
  const result = calculateAnglesAndHouses({
    instant: "2026-06-15T12:00:00Z", latitude: 51.5, longitude: 0
  });
  assert.ok(Math.abs(((result.descendant - result.ascendant + 540) % 360) - 180) < 1e-9);
  assert.ok(Math.abs(((result.imumCoeli - result.midheaven + 540) % 360) - 180) < 1e-9);
});
