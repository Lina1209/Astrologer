import test from "node:test";
import assert from "node:assert/strict";
import { calculateMeridianPrimaryDirections, rightAscensionFromEcliptic } from "../src/primary-directions.js";

test("converts cardinal ecliptic longitudes to right ascension", () => {
  assert.ok(Math.abs(rightAscensionFromEcliptic(0)) < 1e-10);
  assert.ok(Math.abs(rightAscensionFromEcliptic(90) - 90) < 1e-10);
  assert.ok(Math.abs(rightAscensionFromEcliptic(180) - 180) < 1e-10);
  assert.ok(Math.abs(rightAscensionFromEcliptic(270) - 270) < 1e-10);
});

test("calculates direct and converse meridian directions to MC and IC", () => {
  const result = calculateMeridianPrimaryDirections({
    natalInstant: "2000-01-01T12:00:00Z",
    natalPositions: { "Солнце": { longitude: 90 } },
    natalAngles: { mc: 0 },
    key: "ptolemy",
    maxYears: 100
  });
  assert.equal(result.key, "Ptolemy");
  assert.ok(result.directions.some(d => d.promissor === "Солнце" && d.significator === "MC" && d.motion === "Прямая" && Math.abs(d.arc - 90) < 1e-7 && Math.abs(d.ageYears - 90) < 1e-7));
  assert.ok(result.directions.some(d => d.promissor === "Солнце" && d.significator === "IC" && d.motion === "Обратная" && Math.abs(d.arc - 90) < 1e-7));
  assert.ok(result.limitations.some(x => x.includes("не полный набор первичных дирекций")));
});

test("supports Naibod key and limits returned directions to selected age window", () => {
  const result = calculateMeridianPrimaryDirections({
    natalInstant: "1990-01-01T00:00:00Z",
    natalPositions: { "Марс": { longitude: 180 }, "Венера": { longitude: 1 } },
    natalAngles: { mc: 0 },
    key: "naibod",
    maxYears: 10,
    includeConverse: false
  });
  assert.equal(result.key, "Naibod");
  assert.ok(result.directions.every(d => d.ageYears <= 10));
  assert.ok(result.directions.every(d => d.motion === "Прямая"));
});

test("rejects missing birth time, MC, invalid key and invalid age window", () => {
  assert.throws(() => calculateMeridianPrimaryDirections({ natalInstant: "bad", natalPositions: {}, natalAngles: { mc: 0 } }), /момент рождения/);
  assert.throws(() => calculateMeridianPrimaryDirections({ natalInstant: "2000-01-01T00:00:00Z", natalPositions: {}, natalAngles: {} }), /натального MC/);
  assert.throws(() => calculateMeridianPrimaryDirections({ natalInstant: "2000-01-01T00:00:00Z", natalPositions: {}, natalAngles: { mc: 0 }, key: "unknown" }), /ключи/);
  assert.throws(() => calculateMeridianPrimaryDirections({ natalInstant: "2000-01-01T00:00:00Z", natalPositions: {}, natalAngles: { mc: 0 }, maxYears: 0 }), /Максимальный возраст/);
});
