import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { calculatePlacidusUnderPoleZodiacalDirection } from "../src/placidus-under-pole-direction.js";

const fixtureUrl = new URL("./fixtures/pup-reference-controls.json", import.meta.url);
const fixture = JSON.parse(readFileSync(fileURLToPath(fixtureUrl), "utf8"));
const toPoint = ({ rightAscensionDeg, declinationDeg }) => ({
  rightAscension: rightAscensionDeg,
  declination: declinationDeg
});
const close = (actual, expected, tolerance, label) => {
  assert.ok(Number.isFinite(actual), label + " must be finite");
  assert.ok(Math.abs(actual - expected) <= tolerance,
    label + ": got " + actual + "°, expected " + expected + "° ± " + tolerance + "°");
};

test("published Sepharial 1921 PUP Sun–Venus control reproduces printed OA values and arc", () => {
  assert.equal(fixture.schemaVersion, 1);
  const control = fixture.controls.find(item =>
    item.id === "sepharial-1921-ch11-sun-to-venus");
  assert.ok(control, "published control fixture exists");
  const { inputs, expected, toleranceDeg } = control;
  const result = calculatePlacidusUnderPoleZodiacalDirection({
    significator: toPoint(inputs.significator),
    promissor: toPoint(inputs.promissor),
    significatorPole: inputs.significatorPoleDeg,
    rightAscensionMC: inputs.rightAscensionMCDeg
  });
  assert.equal(result.status, "ok", JSON.stringify(result));
  assert.equal(result.coordinate, "obliqueAscension");
  close(result.promissor.obliqueAscensionUnderPole,
    expected.promissorObliqueAscensionDeg, toleranceDeg.coordinates,
    "Venus OA under Sun pole");
  close(result.significator.obliqueAscensionUnderPole,
    expected.significatorObliqueAscensionDeg, toleranceDeg.coordinates,
    "Sun OA under its own pole");
  close(result.arc, expected.arcDeg, toleranceDeg.arc, "Sun–Venus arc");

  // Independent direct evaluation of the published under-pole AD equation.
  const radians = Math.PI / 180;
  const ad = Math.asin(
    Math.tan(inputs.significatorPoleDeg * radians) *
    Math.tan(inputs.promissor.declinationDeg * radians)
  ) / radians;
  // Sepharial prints the magnitude (32°28′); with south declination the
  // signed spherical AD is negative and OA = RA - AD adds that magnitude.
  close(Math.abs(ad), expected.publishedAbsoluteAscensionalDifferenceDeg,
    toleranceDeg.ascensionalDifference, "absolute Venus under-pole ascensional difference");
  assert.equal(control.source.page, 74);
  assert.match(control.source.url, /page=82$/);
});
