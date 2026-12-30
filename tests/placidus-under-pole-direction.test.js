import test from "node:test";
import assert from "node:assert/strict";
import { calculatePlacidusUnderPoleZodiacalDirection } from "../src/placidus-under-pole-direction.js";

const close = (actual, expected, tolerance = 0.03) =>
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`);

test("reproduces Sepharial's published zodiacal Sun-to-Venus under-pole example", () => {
  const result = calculatePlacidusUnderPoleZodiacalDirection({
    significator: {
      rightAscension: 321 + 12 / 60,
      declination: -(15 + 13 / 60)
    },
    promissor: {
      rightAscension: 276 + 20 / 60,
      declination: -(23 + 20 / 60)
    },
    significatorPole: 51 + 13 / 60,
    branch: "ascension"
  });
  assert.equal(result.status, "ok");
  assert.equal(result.coordinate, "obliqueAscension");
  close(result.significator.obliqueAscensionUnderPole, 340 + 59 / 60, 0.08);
  close(result.promissor.obliqueAscensionUnderPole, 308 + 48 / 60, 0.08);
  close(result.arc, 32 + 11 / 60, 0.12);
});

test("descension branch uses the corresponding plus-AD coordinates", () => {
  const result = calculatePlacidusUnderPoleZodiacalDirection({
    significator: { rightAscension: 100, declination: 12 },
    promissor: { rightAscension: 80, declination: -8 },
    significatorPole: 30,
    branch: "descension"
  });
  assert.equal(result.status, "ok");
  assert.equal(result.coordinate, "obliqueDescension");
  assert.ok(Math.abs(result.significator.obliqueDescensionUnderPole - 107.05) < 0.02);
  assert.ok(Math.abs(result.promissor.obliqueDescensionUnderPole - 75.35) < 0.02);
});

test("reports a grazing or circumpolar promissor without inventing an arc", () => {
  const result = calculatePlacidusUnderPoleZodiacalDirection({
    significator: { rightAscension: 100, declination: 10 },
    promissor: { rightAscension: 80, declination: 70 },
    significatorPole: 40,
    branch: "ascension"
  });
  assert.equal(result.status, "unsupported-circumpolar");
  assert.equal(result.affectedPoint, "promissor");
  assert.equal(result.arc, null);
});

test("requires an explicit OA or OD branch and valid pole", () => {
  const args = {
    significator: { rightAscension: 100, declination: 10 },
    promissor: { rightAscension: 80, declination: 5 },
    significatorPole: 30
  };
  assert.throws(() => calculatePlacidusUnderPoleZodiacalDirection(args), /Ветвь/);
  assert.throws(() => calculatePlacidusUnderPoleZodiacalDirection({ ...args, branch: "ascension", significatorPole: 90 }), /Полюс/);
});
