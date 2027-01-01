import test from "node:test";
import assert from "node:assert/strict";
import { calculatePlacidusUnderPoleSignificator } from "../src/placidus-under-pole.js";
import { calculatePlacidusUnderPoleZodiacalDirection } from "../src/placidus-under-pole-direction.js";
import { calculatePlacidusUnderPoleClassicalConverse } from "../src/placidus-under-pole-classical-converse.js";
import {
  calculatePlacidusUnderPoleAspectDirection
} from "../src/placidus-under-pole-aspect-promissors.js";

const D = Math.PI / 180;
const R = 180 / Math.PI;
const norm = x => ((x % 360) + 360) % 360;
const signed = x => ((x + 540) % 360) - 180;
const close = (actual, expected, tolerance = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `actual ${actual}; expected ${expected}; tolerance ${tolerance}`);

/*
 * Independent reference implementation.
 * Deliberately does not import or call any production geometry helper.
 * Coordinates and formula are evaluated directly from the published
 * spherical-trigonometry relations documented in docs/placidian-primary-directions.md.
 */
function referencePole({ point, latitude, ramc }) {
  const phi = latitude * D;
  const delta = point.declination * D;
  const hourAngle = signed(point.rightAscension - ramc);
  const sinAltitude = Math.sin(phi) * Math.sin(delta) +
    Math.cos(phi) * Math.cos(delta) * Math.cos(hourAngle * D);
  const altitude = Math.asin(Math.max(-1, Math.min(1, sinAltitude))) * R;
  const ad = Math.asin(Math.tan(phi) * Math.tan(delta)) * R;
  const upper = altitude > 0;
  const distance = upper
    ? Math.abs(hourAngle)
    : Math.abs(signed(point.rightAscension - norm(ramc + 180)));
  const semiArc = upper ? 90 + ad : 90 - ad;
  const pole = Math.atan(
    Math.sin((distance * ad / semiArc) * D) / Math.tan(delta)
  ) * R;
  return { altitude, ad, distance, semiArc, pole, upper };
}

function referenceUnderPoleCoordinate(point, pole, branch) {
  const ad = Math.asin(
    Math.tan(pole * D) * Math.tan(point.declination * D)
  ) * R;
  return norm(point.rightAscension + (branch === "OA" ? -ad : ad));
}

function referencePair({ fixed, moving, pole, ramc }) {
  const east = signed(fixed.rightAscension - ramc) > 0;
  const branch = east ? "OA" : "OD";
  return {
    branch,
    fixedCoordinate: referenceUnderPoleCoordinate(fixed, pole, branch),
    movingCoordinate: referenceUnderPoleCoordinate(moving, pole, branch),
    arc: Math.abs(signed(
      referenceUnderPoleCoordinate(fixed, pole, branch) -
      referenceUnderPoleCoordinate(moving, pole, branch)
    ))
  };
}

function referenceEcliptic(longitude, obliquity) {
  const l = longitude * D;
  const e = obliquity * D;
  const x = Math.cos(l);
  const y = Math.sin(l) * Math.cos(e);
  const z = Math.sin(l) * Math.sin(e);
  return {
    rightAscension: norm(Math.atan2(y, x) * R),
    declination: Math.asin(z) * R
  };
}

test("PUP pole matches independent spherical-trigonometry oracle across hemispheres and horizon sides", () => {
  const cases = [
    { latitude: 35, declination: 16, hourAngle: 25 },
    { latitude: 35, declination: 16, hourAngle: 145 },
    { latitude: 35, declination: -16, hourAngle: 25 },
    { latitude: 35, declination: -16, hourAngle: 145 },
    { latitude: -35, declination: 16, hourAngle: 25 },
    { latitude: -35, declination: 16, hourAngle: 145 },
    { latitude: -35, declination: -16, hourAngle: 25 },
    { latitude: -35, declination: -16, hourAngle: 145 }
  ];
  for (const [i, item] of cases.entries()) {
    const ramc = 347;
    const point = {
      rightAscension: norm(ramc + item.hourAngle),
      declination: item.declination
    };
    const expected = referencePole({ point, latitude: item.latitude, ramc });
    const actual = calculatePlacidusUnderPoleSignificator({
      significator: point,
      geographicLatitude: item.latitude,
      rightAscensionMC: ramc
    });
    assert.equal(actual.status, "ok", `case ${i}: ${JSON.stringify(actual)}`);
    assert.equal(actual.horizonSide, expected.upper ? "above-horizon" : "below-horizon");
    close(actual.altitude, expected.altitude, 1e-10);
    close(actual.ascensionalDifference, expected.ad, 1e-10);
    close(actual.meridianDistance, expected.distance, 1e-10);
    close(actual.semiArc, expected.semiArc, 1e-10);
    close(actual.pole, expected.pole, 1e-10);
  }
});

test("direct OA/OD arc matches independently calculated under-pole coordinates", () => {
  const cases = [
    {
      latitude: 35, ramc: 347,
      fixed: { rightAscension: 12, declination: 16 },
      moving: { rightAscension: 330, declination: -8 }
    },
    {
      latitude: -35, ramc: 100,
      fixed: { rightAscension: 70, declination: -16 },
      moving: { rightAscension: 55, declination: 9 }
    },
    {
      latitude: 42, ramc: 200,
      fixed: { rightAscension: 330, declination: 14 },
      moving: { rightAscension: 310, declination: -6 }
    },
    {
      latitude: -42, ramc: 20,
      fixed: { rightAscension: 55, declination: -14 },
      moving: { rightAscension: 40, declination: 7 }
    }
  ];
  for (const [i, item] of cases.entries()) {
    const pole = referencePole({
      point: item.fixed, latitude: item.latitude, ramc: item.ramc
    });
    const expected = referencePair({
      fixed: item.fixed, moving: item.moving, pole: pole.pole, ramc: item.ramc
    });
    const actual = calculatePlacidusUnderPoleZodiacalDirection({
      significator: item.fixed,
      promissor: item.moving,
      significatorPole: pole.pole,
      rightAscensionMC: item.ramc
    });
    assert.equal(actual.status, "ok", `case ${i}: ${JSON.stringify(actual)}`);
    assert.equal(actual.coordinate,
      expected.branch === "OA" ? "obliqueAscension" : "obliqueDescension");
    close(actual.significator.selectedCoordinate, expected.fixedCoordinate, 1e-9);
    close(actual.promissor.selectedCoordinate, expected.movingCoordinate, 1e-9);
    close(actual.arc, expected.arc, 1e-9);
  }
});

test("classical converse independently exchanges the fixed point and recomputes its pole", () => {
  const input = {
    significator: { rightAscension: 120, declination: 15 },
    promissor: { rightAscension: 80, declination: 7 },
    geographicLatitude: 38,
    rightAscensionMC: 105
  };
  const expectedPole = referencePole({
    point: input.promissor,
    latitude: input.geographicLatitude,
    ramc: input.rightAscensionMC
  });
  const expected = referencePair({
    fixed: input.promissor,
    moving: input.significator,
    pole: expectedPole.pole,
    ramc: input.rightAscensionMC
  });
  const actual = calculatePlacidusUnderPoleClassicalConverse(input);
  assert.equal(actual.status, "ok");
  assert.equal(actual.direction, "classical-converse");
  close(actual.significatorPole, expectedPole.pole, 1e-10);
  close(actual.arc, expected.arc, 1e-9);
  assert.equal(actual.coordinate,
    expected.branch === "OA" ? "obliqueAscension" : "obliqueDescension");
});

test("aspect-ray equatorial conversion matches an independent zero-latitude transform", () => {
  const cases = [
    { longitude: 2, angle: 60, side: "dexter" },
    { longitude: 355, angle: 120, side: "sinister" },
    { longitude: 180, angle: 90, side: "dexter" },
    { longitude: 1, angle: 180, side: "single" }
  ];
  for (const item of cases) {
    const obliquity = 23.4367;
    const longitude = norm(item.longitude +
      (item.side === "dexter" ? -item.angle :
        item.side === "sinister" ? item.angle :
          item.angle === 180 ? 180 : 0));
    const result = calculatePlacidusUnderPoleAspectDirection({
      significator: { rightAscension: 100, declination: 12 },
      promissorLongitude: item.longitude,
      aspectAngle: item.angle,
      aspectSide: item.side,
      obliquity,
      geographicLatitude: 32,
      rightAscensionMC: 130
    });
    assert.equal(result.aspectPoint.eclipticLongitude, longitude);
    const expected = referenceEcliptic(longitude, obliquity);
    close(result.aspectPoint.rightAscension, expected.rightAscension, 1e-10);
    close(result.aspectPoint.declination, expected.declination, 1e-10);
    assert.equal(result.aspectPoint.eclipticLatitude, 0);
  }
});

test("unsupported geometries never expose a numeric directional arc", () => {
  const result = calculatePlacidusUnderPoleSignificator({
    significator: { rightAscension: 0, declination: 0 },
    geographicLatitude: 35,
    rightAscensionMC: 0
  });
  assert.equal(result.status, "unsupported-equatorial-declination");
  assert.equal("pole" in result, false);
});
