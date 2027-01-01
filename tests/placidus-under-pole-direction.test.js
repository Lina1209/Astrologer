import test from "node:test";
import assert from "node:assert/strict";
import { calculatePlacidusUnderPoleZodiacalDirection, resolvePlacidusUnderPoleBranch } from "../src/placidus-under-pole-direction.js";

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
    rightAscensionMC: 300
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
    rightAscensionMC: 120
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
    rightAscensionMC: 110
  });
  assert.equal(result.status, "unsupported-circumpolar");
  assert.equal(result.affectedPoint, "promissor");
  assert.equal(result.arc, null);
});


test("selects OA on the eastern half and OD on the western half", () => {
  const east = resolvePlacidusUnderPoleBranch({
    significatorRightAscension: 359,
    rightAscensionMC: 350
  });
  assert.equal(east.status, "ok");
  assert.equal(east.hemisphere, "eastern");
  assert.equal(east.branch, "ascension");

  const west = resolvePlacidusUnderPoleBranch({
    significatorRightAscension: 340,
    rightAscensionMC: 350
  });
  assert.equal(west.status, "ok");
  assert.equal(west.hemisphere, "western");
  assert.equal(west.branch, "descension");
});

test("does not guess OA or OD on either meridian", () => {
  for (const delta of [0, 180, -180]) {
    const result = resolvePlacidusUnderPoleBranch({
      significatorRightAscension: (100 + delta + 360) % 360,
      rightAscensionMC: 100
    });
    assert.equal(result.status, "unsupported-meridian-boundary");
    assert.equal(result.branch, null);
  }
});

test("direction kernel chooses branch automatically and exposes meridian evidence", () => {
  const east = calculatePlacidusUnderPoleZodiacalDirection({
    significator: { rightAscension: 100, declination: 12 },
    promissor: { rightAscension: 80, declination: -8 },
    significatorPole: 30,
    rightAscensionMC: 90
  });
  assert.equal(east.status, "ok");
  assert.equal(east.hemisphere, "eastern");
  assert.equal(east.coordinate, "obliqueAscension");

  const west = calculatePlacidusUnderPoleZodiacalDirection({
    significator: { rightAscension: 100, declination: 12 },
    promissor: { rightAscension: 80, declination: -8 },
    significatorPole: 30,
    rightAscensionMC: 120
  });
  assert.equal(west.status, "ok");
  assert.equal(west.hemisphere, "western");
  assert.equal(west.coordinate, "obliqueDescension");
});

test("rejects missing RAMC instead of accepting a guessed branch", () => {
  assert.throws(() => calculatePlacidusUnderPoleZodiacalDirection({
    significator: { rightAscension: 100, declination: 12 },
    promissor: { rightAscension: 80, declination: -8 },
    significatorPole: 30
  }), /RA сигнификатора и RAMC/);
});

test("reproduces Sepharial's published Sun-to-opposition-of-Uranus 69°30′ control", () => {
  // Sepharial, Directional Astrology (1921), ch. XI, p. 75:
  // Sun RA 321°12′, declination 15°13′ S, own pole 51°13′ N.
  // Opposition of Uranus is Gemini 23°25′. The natal lower-meridian
  // distance is 108°44′, giving RAMC = 249°56′ (rounded source inputs).
  // The source's rising sidereal times are 21:21 and 16:43, a 4h38m
  // interval = 69°30′. Ecliptic coordinates below are independently
  // reconstructed from the book's 23°27′ obliquity.
  const DEG = Math.PI / 180;
  const longitude = (60 + 23 + 25 / 60) * DEG;
  const obliquity = (23 + 27 / 60) * DEG;
  const x = Math.cos(longitude);
  const y = Math.sin(longitude) * Math.cos(obliquity);
  const z = Math.sin(longitude) * Math.sin(obliquity);
  const promissor = {
    rightAscension: (Math.atan2(y, x) * 180 / Math.PI + 360) % 360,
    declination: Math.asin(z) * 180 / Math.PI
  };
  const result = calculatePlacidusUnderPoleZodiacalDirection({
    significator: {
      rightAscension: 321 + 12 / 60,
      declination: -(15 + 13 / 60)
    },
    promissor,
    significatorPole: 51 + 13 / 60,
    rightAscensionMC: 249 + 56 / 60
  });
  assert.equal(result.status, "ok", JSON.stringify(result));
  assert.equal(result.coordinate, "obliqueAscension");
  close(result.significator.obliqueAscensionUnderPole,
    340 + 59 / 60, 0.08);
  close(result.promissor.obliqueAscensionUnderPole,
    50 + 27 / 60, 0.08);
  close(result.arc, 69 + 30 / 60, 0.05);
  assert.ok(result.arc < 180,
    "the positive arc must not be reported as its 290° complementary separation");
});
