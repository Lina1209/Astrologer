import test from "node:test";
import assert from "node:assert/strict";
import {
  calculatePlacidusUnderPoleAspectDirection,
  calculatePlacidusUnderPoleAspectClassicalConverse
} from "../src/placidus-under-pole-aspect-promissors.js";

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const norm = value => ((value % 360) + 360) % 360;
const signed = value => ((value + 540) % 360) - 180;
const close = (actual, expected, tolerance, label) => {
  assert.ok(Number.isFinite(actual), label + " must be finite");
  assert.ok(Math.abs(actual - expected) <= tolerance,
    label + ": got " + actual + "°, expected " + expected + "° ± " + tolerance + "°");
};

/*
 * Independent spherical reference. This deliberately duplicates the
 * mathematical relations rather than importing production geometry helpers.
 */
function referenceEclipticPoint(longitude, obliquity) {
  const lambda = longitude * DEG;
  const epsilon = obliquity * DEG;
  const x = Math.cos(lambda);
  const y = Math.sin(lambda) * Math.cos(epsilon);
  const z = Math.sin(lambda) * Math.sin(epsilon);
  return {
    rightAscension: norm(Math.atan2(y, x) * RAD),
    declination: Math.asin(z) * RAD
  };
}

function referencePole(point, latitude, ramc) {
  const phi = latitude * DEG;
  const delta = point.declination * DEG;
  const hourAngle = signed(point.rightAscension - ramc);
  const sinAltitude = Math.sin(phi) * Math.sin(delta) +
    Math.cos(phi) * Math.cos(delta) * Math.cos(hourAngle * DEG);
  const altitude = Math.asin(Math.max(-1, Math.min(1, sinAltitude))) * RAD;
  const ascensionalDifference = Math.asin(
    Math.tan(phi) * Math.tan(delta)
  ) * RAD;
  const above = altitude > 0;
  const meridianDistance = above
    ? Math.abs(hourAngle)
    : Math.abs(signed(point.rightAscension - norm(ramc + 180)));
  const semiArc = above
    ? 90 + ascensionalDifference
    : 90 - ascensionalDifference;
  const pole = Math.atan(
    Math.sin((meridianDistance * ascensionalDifference / semiArc) * DEG) /
    Math.tan(delta)
  ) * RAD;
  return { altitude, ascensionalDifference, meridianDistance, semiArc, pole };
}

function referenceUnderPole(point, pole) {
  const ad = Math.asin(
    Math.tan(pole * DEG) * Math.tan(point.declination * DEG)
  ) * RAD;
  return {
    ad,
    oa: norm(point.rightAscension - ad),
    od: norm(point.rightAscension + ad)
  };
}

function referenceDirection(fixed, moving, latitude, ramc) {
  const poleData = referencePole(fixed, latitude, ramc);
  const eastern = signed(fixed.rightAscension - ramc) > 0;
  const fixedCoordinates = referenceUnderPole(fixed, poleData.pole);
  const movingCoordinates = referenceUnderPole(moving, poleData.pole);
  const branch = eastern ? "obliqueAscension" : "obliqueDescension";
  const fixedCoordinate = eastern ? fixedCoordinates.oa : fixedCoordinates.od;
  const movingCoordinate = eastern ? movingCoordinates.oa : movingCoordinates.od;
  return {
    pole: poleData.pole,
    branch,
    fixedCoordinate,
    movingCoordinate,
    fixedAD: fixedCoordinates.ad,
    movingAD: movingCoordinates.ad,
    arc: Math.abs(signed(fixedCoordinate - movingCoordinate))
  };
}

const cases = [
  {
    label: "northern latitude, eastern fixed point, dexter ray",
    latitude: 35, ramc: 200,
    significator: { rightAscension: 250, declination: 15 },
    promissorLongitude: 120, aspectAngle: 60, aspectSide: "dexter"
  },
  {
    label: "southern latitude, western fixed point, sinister ray",
    latitude: -35, ramc: 20,
    significator: { rightAscension: 350, declination: -12 },
    promissorLongitude: 250, aspectAngle: 90, aspectSide: "sinister"
  },
  {
    label: "northern latitude, western fixed point, wraparound ray",
    latitude: 42, ramc: 100,
    significator: { rightAscension: 300, declination: -18 },
    promissorLongitude: 20, aspectAngle: 45, aspectSide: "dexter"
  },
  {
    label: "southern latitude, eastern fixed point, high-latitude geometry",
    latitude: -42, ramc: 250,
    significator: { rightAscension: 40, declination: 14 },
    promissorLongitude: 200, aspectAngle: 120, aspectSide: "sinister"
  }
];

for (const item of cases) {
  test("direct and classical-converse aspect arcs match independent oracle: " + item.label, () => {
    const obliquity = 23.4367;
    const aspectLongitude = norm(item.promissorLongitude +
      (item.aspectSide === "dexter" ? -item.aspectAngle : item.aspectAngle));
    const aspectPoint = referenceEclipticPoint(aspectLongitude, obliquity);

    const expectedDirect = referenceDirection(
      item.significator, aspectPoint, item.latitude, item.ramc
    );
    const expectedConverse = referenceDirection(
      aspectPoint, item.significator, item.latitude, item.ramc
    );

    const input = {
      significator: item.significator,
      promissorLongitude: item.promissorLongitude,
      aspectAngle: item.aspectAngle,
      aspectSide: item.aspectSide,
      obliquity,
      geographicLatitude: item.latitude,
      rightAscensionMC: item.ramc
    };
    const direct = calculatePlacidusUnderPoleAspectDirection(input);
    const converse = calculatePlacidusUnderPoleAspectClassicalConverse(input);

    assert.equal(direct.status, "ok", JSON.stringify(direct));
    assert.equal(converse.status, "ok", JSON.stringify(converse));
    assert.equal(direct.direction, "direct");
    assert.equal(converse.direction, "classical-converse");
    assert.equal(converse.converseConvention, "classical-role-exchange");

    for (const [actual, expected, label] of [
      [direct, expectedDirect, "direct"],
      [converse, expectedConverse, "converse"]
    ]) {
      close(actual.significatorPole, expected.pole, 1e-9, label + " significator pole");
      close(actual.significator.selectedCoordinate, expected.fixedCoordinate,
        1e-9, label + " fixed under-pole coordinate");
      close(actual.promissor.selectedCoordinate, expected.movingCoordinate,
        1e-9, label + " moving under-pole coordinate");
      close(actual.arc, expected.arc, 1e-9, label + " directional arc");
      assert.equal(actual.coordinate, expected.branch,
        label + " OA/OD branch");
    }

    close(direct.aspectPoint.rightAscension, aspectPoint.rightAscension,
      1e-10, "aspect-ray right ascension");
    close(direct.aspectPoint.declination, aspectPoint.declination,
      1e-10, "aspect-ray declination");
    assert.equal(direct.aspectPoint.eclipticLongitude, aspectLongitude);
    assert.equal(converse.aspectPoint.eclipticLongitude, aspectLongitude);
    assert.notEqual(converse.significatorPole, direct.significatorPole,
      "role exchange must recalculate the pole for the aspect point");
  });
}


test("classical converse independently verifies every major non-conjunction aspect ray", () => {
  const obliquity = 23.4367;
  const latitude = 35;
  const ramc = 200;
  const significator = { rightAscension: 250, declination: 15 };
  const promissorLongitude = 83;
  const actualPlanetCoordinates = { rightAscension: 90, declination: 8 };
  const rays = [
    { angle: 60, sides: ["dexter", "sinister"] },
    { angle: 90, sides: ["dexter", "sinister"] },
    { angle: 120, sides: ["dexter", "sinister"] },
    { angle: 180, sides: ["single"] }
  ];

  for (const ray of rays) {
    for (const side of ray.sides) {
      const signedOffset = side === "dexter" ? -ray.angle
        : side === "sinister" ? ray.angle : 180;
      const longitude = norm(promissorLongitude + signedOffset);
      const aspectPoint = referenceEclipticPoint(longitude, obliquity);
      const expected = referenceDirection(
        aspectPoint, significator, latitude, ramc
      );
      const actual = calculatePlacidusUnderPoleAspectClassicalConverse({
        significator,
        promissorLongitude,
        promissorCoordinates: actualPlanetCoordinates,
        aspectAngle: ray.angle,
        aspectSide: side,
        obliquity,
        geographicLatitude: latitude,
        rightAscensionMC: ramc
      });

      assert.equal(actual.status, "ok",
        ray.angle + "° " + side + ": " + JSON.stringify(actual));
      assert.equal(actual.converseConvention, "classical-role-exchange");
      assert.equal(actual.conversePoleBasis, "zodiacal-aspect-point");
      assert.equal(actual.converseFixedPoint.eclipticLatitude, 0);
      assert.equal(actual.converseFixedPoint.eclipticLongitude, longitude);
      close(actual.significatorPole, expected.pole, 1e-9,
        ray.angle + "° " + side + " recomputed converse pole");
      close(actual.significator.selectedCoordinate, expected.fixedCoordinate,
        1e-9, ray.angle + "° " + side + " fixed OA/OD");
      close(actual.promissor.selectedCoordinate, expected.movingCoordinate,
        1e-9, ray.angle + "° " + side + " moving OA/OD");
      close(actual.arc, expected.arc, 1e-9,
        ray.angle + "° " + side + " converse arc");
      assert.equal(actual.coordinate, expected.branch);
    }
  }
});
