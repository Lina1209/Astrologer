import test from "node:test";
import assert from "node:assert/strict";
import { calculatePlacidusUnderPoleSignificator } from "../src/placidus-under-pole.js";
import {
  calculatePlacidusUnderPoleZodiacalDirection,
  resolvePlacidusUnderPoleBranch
} from "../src/placidus-under-pole-direction.js";
import { calculatePlacidusUnderPoleAspectDirection } from "../src/placidus-under-pole-aspect-promissors.js";

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const close = (actual, expected, tolerance = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tolerance,
    "actual " + actual + "; expected " + expected + "; tolerance " + tolerance);

test("significator exactly on the astronomical horizon is explicitly unsupported", () => {
  const latitude = 35;
  const declination = 10;
  const ramc = 123;
  const hourAngle = Math.acos(
    -Math.tan(latitude * DEG) * Math.tan(declination * DEG)
  ) * RAD;
  const result = calculatePlacidusUnderPoleSignificator({
    significator: { rightAscension: (ramc + hourAngle) % 360, declination },
    geographicLatitude: latitude,
    rightAscensionMC: ramc
  });
  assert.equal(result.status, "unsupported-horizon-boundary");
  assert.ok(Math.abs(result.altitude) <= 1e-10);
  assert.equal("pole" in result, false);
});

test("significator at exact circumpolar grazing is not assigned a finite pole", () => {
  const result = calculatePlacidusUnderPoleSignificator({
    significator: { rightAscension: 100, declination: 30 },
    geographicLatitude: 60,
    rightAscensionMC: 100
  });
  assert.equal(result.status, "unsupported-grazing");
  assert.equal("pole" in result, false);
});

test("circumpolar significator geometry is distinguished from exact grazing", () => {
  const result = calculatePlacidusUnderPoleSignificator({
    significator: { rightAscension: 100, declination: 35 },
    geographicLatitude: 60,
    rightAscensionMC: 100
  });
  assert.equal(result.status, "unsupported-circumpolar");
  assert.equal("pole" in result, false);
});

test("OA/OD selection refuses both exact meridian boundaries", () => {
  const upper = resolvePlacidusUnderPoleBranch({
    significatorRightAscension: 0,
    rightAscensionMC: 360
  });
  const lower = resolvePlacidusUnderPoleBranch({
    significatorRightAscension: 180,
    rightAscensionMC: 0
  });
  for (const result of [upper, lower]) {
    assert.equal(result.status, "unsupported-meridian-boundary");
    assert.equal(result.branch, null);
    assert.equal(result.hemisphere, null);
  }
});

test("under-pole moving point at exact grazing returns no numeric arc", () => {
  const result = calculatePlacidusUnderPoleZodiacalDirection({
    significator: { rightAscension: 100, declination: 10 },
    promissor: { rightAscension: 90, declination: 60 },
    significatorPole: 30,
    rightAscensionMC: 80
  });
  assert.equal(result.status, "unsupported-grazing");
  assert.equal(result.affectedPoint, "promissor");
  assert.equal(result.arc, null);
});

test("under-pole moving point just inside grazing remains finite", () => {
  const result = calculatePlacidusUnderPoleZodiacalDirection({
    significator: { rightAscension: 100, declination: 10 },
    promissor: { rightAscension: 90, declination: 60 - 1e-8 },
    significatorPole: 30,
    rightAscensionMC: 80
  });
  assert.equal(result.status, "ok", JSON.stringify(result));
  assert.ok(Number.isFinite(result.arc));
  assert.ok(result.arc >= 0 && result.arc < 360);
  close(Math.tan(30 * DEG) * Math.tan((60 - 1e-8) * DEG),
    1 - 4.03067e-10, 1e-12);
});

test("under-pole moving point just outside grazing is circumpolar, not NaN", () => {
  const result = calculatePlacidusUnderPoleZodiacalDirection({
    significator: { rightAscension: 100, declination: 10 },
    promissor: { rightAscension: 90, declination: 60 + 1e-8 },
    significatorPole: 30,
    rightAscensionMC: 80
  });
  assert.equal(result.status, "unsupported-circumpolar");
  assert.equal(result.affectedPoint, "promissor");
  assert.equal(result.arc, null);
});

test("aspect wrapper propagates unsupported horizon geometry without fabricating an arc", () => {
  const latitude = 35;
  const declination = 10;
  const ramc = 123;
  const hourAngle = Math.acos(
    -Math.tan(latitude * DEG) * Math.tan(declination * DEG)
  ) * RAD;
  const result = calculatePlacidusUnderPoleAspectDirection({
    significator: {
      rightAscension: (ramc + hourAngle) % 360,
      declination
    },
    promissorLongitude: 120,
    aspectAngle: 60,
    aspectSide: "dexter",
    obliquity: 23.4367,
    geographicLatitude: latitude,
    rightAscensionMC: ramc
  });
  assert.equal(result.status, "unsupported-horizon-boundary");
  assert.equal(result.arc, null);
  assert.equal(result.direction, "direct");
  assert.equal(result.significatorPoleResult.status,
    "unsupported-horizon-boundary");
});
