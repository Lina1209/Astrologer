import test from "node:test";
import assert from "node:assert/strict";
import { calculateSensitivePoints } from "../src/houses.js";
import { AstroTime, e_tilt } from "astronomy-engine";

const input = {
  instant: "2000-01-01T06:00:00Z",
  latitude: 50.41,
  longitude: 80.23,
  ascendant: 212.5,
  sunLongitude: 280.0,
  moonLongitude: 15.0
};

test("calculates a finite Vertex on the western prime-vertical intersection", () => {
  const result = calculateSensitivePoints(input);
  assert.ok(Number.isFinite(result.vertex));
  assert.ok(result.vertex >= 0 && result.vertex < 360);
  assert.ok(Number.isFinite(result.ramc));
  assert.match(result.method, /западной половиной/);
});

test("uses the day formula for Part of Fortune when the Sun is above the horizon", () => {
  const result = calculateSensitivePoints(input);
  assert.equal(result.sect, "day");
  assert.ok(Math.abs(result.partOfFortune - ((input.ascendant + input.moonLongitude - input.sunLongitude + 720) % 360)) < 1e-9);
});

test("uses the night formula when the Sun is below the horizon", () => {
  const result = calculateSensitivePoints({
    ...input,
    instant: "2000-01-01T18:00:00Z"
  });
  assert.equal(result.sect, "night");
  assert.ok(Math.abs(result.partOfFortune - ((input.ascendant + input.sunLongitude - input.moonLongitude + 720) % 360)) < 1e-9);
});

test("rejects missing or invalid coordinates and longitudes", () => {
  assert.throws(() => calculateSensitivePoints({ ...input, latitude: 91 }), /Широта/);
  assert.throws(() => calculateSensitivePoints({ ...input, sunLongitude: NaN }), /Солнце/);
  assert.throws(() => calculateSensitivePoints({ ...input, instant: "not a date" }), /момент UTC/);
});


test("Vertex is on the ecliptic and western prime vertical across latitudes", () => {
  const cases = [
    { instant: "1900-01-01T00:00:00Z", latitude: -70, longitude: -120 },
    { instant: "2000-01-01T06:00:00Z", latitude: -30, longitude: 80.23 },
    { instant: "2024-04-08T18:00:00Z", latitude: 0, longitude: 0 },
    { instant: "2026-06-21T12:00:00Z", latitude: 30, longitude: 151.2 },
    { instant: "2100-06-15T03:27:00Z", latitude: 70, longitude: 20 }
  ];
  const toRad = Math.PI / 180;
  for (const item of cases) {
    const result = calculateSensitivePoints({
      ...input,
      ...item
    });
    const epsilon = e_tilt(new AstroTime(new Date(item.instant))).tobl * toRad;
    const theta = result.ramc * toRad;
    const phi = item.latitude * toRad;
    const lambda = result.vertex * toRad;
    const vector = [
      Math.cos(lambda),
      Math.sin(lambda) * Math.cos(epsilon),
      Math.sin(lambda) * Math.sin(epsilon)
    ];
    const primeVerticalNormal = [
      -Math.sin(phi) * Math.cos(theta),
      -Math.sin(phi) * Math.sin(theta),
      Math.cos(phi)
    ];
    const east = [-Math.sin(theta), Math.cos(theta), 0];
    const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
    assert.ok(Math.abs(dot(vector, [0, -Math.sin(epsilon), Math.cos(epsilon)])) < 1e-10,
      "Vertex must lie on the ecliptic");
    assert.ok(Math.abs(dot(vector, primeVerticalNormal)) < 1e-10,
      "Vertex must lie on the prime vertical");
    assert.ok(dot(vector, east) < 0, "Vertex must be the western intersection");
  }
});

test("Vertex antipode is the eastern prime-vertical intersection", () => {
  const result = calculateSensitivePoints(input);
  const toRad = Math.PI / 180;
  const theta = result.ramc * toRad;
  const lambda = (result.vertex + 180) * toRad;
  const epsilon = e_tilt(new AstroTime(new Date(input.instant))).tobl * toRad;
  const east = [-Math.sin(theta), Math.cos(theta), 0];
  const antipode = [
    Math.cos(lambda),
    Math.sin(lambda) * Math.cos(epsilon),
    Math.sin(lambda) * Math.sin(epsilon)
  ];
  const projection = antipode.reduce((sum, value, i) => sum + value * east[i], 0);
  assert.ok(projection > 0);
});

test("does not silently treat an invalid supplied Ascendant as a valid angle", () => {
  assert.throws(() => calculateSensitivePoints({ ...input, ascendant: Infinity }), /Ascendant/);
  assert.throws(() => calculateSensitivePoints({ ...input, ascendant: 360 }), /Ascendant/);
});
