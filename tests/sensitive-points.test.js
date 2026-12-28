import test from "node:test";
import assert from "node:assert/strict";
import { calculateSensitivePoints } from "../src/houses.js";
import { calculateSwissHousesSync } from "../src/swiss-ephemeris.js";

const input = {
  instant: "2000-01-01T06:00:00Z",
  latitude: 50.41,
  longitude: 80.23,
  ascendant: 212.5,
  sunLongitude: 280.0,
  moonLongitude: 15.0
};

test("calculates a finite Swiss Ephemeris Vertex", () => {
  const result = calculateSensitivePoints(input);
  assert.ok(Number.isFinite(result.vertex));
  assert.ok(result.vertex >= 0 && result.vertex < 360);
  assert.ok(Number.isFinite(result.ramc));
  assert.match(result.method, /Swiss Ephemeris/);
});

test("uses the day formula for Part of Fortune when the Sun is above the horizon", () => {
  const result = calculateSensitivePoints(input);
  assert.equal(result.sect, "day");
  assert.ok(Math.abs(result.partOfFortune - ((input.ascendant + input.moonLongitude - input.sunLongitude + 720) % 360)) < 1e-9);
});

test("uses the night formula when the Sun is below the horizon", () => {
  const result = calculateSensitivePoints({ ...input, instant: "2000-01-01T18:00:00Z" });
  assert.equal(result.sect, "night");
  assert.ok(Math.abs(result.partOfFortune - ((input.ascendant + input.sunLongitude - input.moonLongitude + 720) % 360)) < 1e-9);
});

test("rejects missing or invalid coordinates and longitudes", () => {
  assert.throws(() => calculateSensitivePoints({ ...input, latitude: 91 }), /Широта/);
  assert.throws(() => calculateSensitivePoints({ ...input, sunLongitude: NaN }), /Солнце/);
  assert.throws(() => calculateSensitivePoints({ ...input, instant: "not a date" }), /корректный момент UTC/);
});

test("Vertex agrees with the Swiss Ephemeris native-C control", () => {
  const result = calculateSwissHousesSync("2000-01-01T12:00:00Z", 47.37, 8.55, "P");
  assert.ok(Math.abs(result.angles.vertex - 194.78924063273465) < 0.02);
});

test("does not silently treat an invalid supplied Ascendant as a valid angle", () => {
  assert.throws(() => calculateSensitivePoints({ ...input, ascendant: Infinity }), /Ascendant/);
  assert.throws(() => calculateSensitivePoints({ ...input, ascendant: 360 }), /Ascendant/);
});
