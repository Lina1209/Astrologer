import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AstroTime } from "astronomy-engine";
import { calculateGeocentricPositions } from "../src/ephemeris.js";

const fixture = JSON.parse(readFileSync(
  new URL("./fixtures/horizons-planet-controls.json", import.meta.url),
  "utf8"
));
const BODY_NAMES = Object.freeze({
  Mercury: "Меркурий",
  Jupiter: "Юпитер",
  Saturn: "Сатурн",
  Uranus: "Уран",
  Neptune: "Нептун",
  Pluto: "Плутон"
});
const TOLERANCE_DEG = fixture.maximumResidualToleranceDegrees;
const signedDifference = (actual, expected) =>
  ((actual - expected + 540) % 360) - 180;

test("matches independent JPL Horizons DE441 controls for six planets across 24 TT epochs", () => {
  assert.equal(fixture.vectors.length, 144);
  assert.equal(fixture.epochCount, 24);
  const stats = Object.fromEntries(Object.keys(BODY_NAMES).map(body => [
    body, { count: 0, maxLongitudeDeg: 0, maxLatitudeDeg: 0 }
  ]));

  for (const sample of fixture.vectors) {
    const instant = AstroTime.FromTerrestrialTime(sample.jdTT - 2451545.0).date;
    const actual = calculateGeocentricPositions(instant).positions[BODY_NAMES[sample.body]];
    assert.ok(actual, "missing position for " + sample.body);
    const longitudeResidual = Math.abs(signedDifference(actual.longitude, sample.longitude));
    const latitudeResidual = Math.abs(actual.latitude - sample.latitude);
    const stat = stats[sample.body];
    stat.count++;
    stat.maxLongitudeDeg = Math.max(stat.maxLongitudeDeg, longitudeResidual);
    stat.maxLatitudeDeg = Math.max(stat.maxLatitudeDeg, latitudeResidual);
    assert.ok(longitudeResidual < TOLERANCE_DEG,
      sample.sourceId + " " + sample.body + " longitude residual " + longitudeResidual + "°");
    assert.ok(latitudeResidual < TOLERANCE_DEG,
      sample.sourceId + " " + sample.body + " latitude residual " + latitudeResidual + "°");
  }

  console.log("JPL Horizons DE441 maximum absolute residuals (degrees):",
    JSON.stringify(stats));
  for (const [body, stat] of Object.entries(stats)) {
    assert.equal(stat.count, 24, body + " must have 24 independent epochs");
  }
});
