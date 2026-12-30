import test from "node:test";
import assert from "node:assert/strict";
import { calculatePtolemySemiArcDirection } from "../src/placidian-primary-directions.js";

const DEG = Math.PI / 180;

// Reconstruct declination from the published ascensional difference:
// AD = asin(tan(latitude) * tan(declination)).
function declinationFromPublishedAD(adDeg, latitudeDeg) {
  return Math.atan(
    Math.sin(adDeg * DEG) / Math.tan(latitudeDeg * DEG)
  ) / DEG;
}

test("reproduces the published Zoller–Kolev Jupiter-trine-Sun proportional direction", () => {
  const latitude = 40 + 54 / 60 + 45 / 3600;
  const fixedSun = {
    rightAscension: 307.1138,
    declination: declinationFromPublishedAD(-17.4412, latitude)
  };
  const movingJupiterTrine = {
    rightAscension: 354.6761,
    declination: declinationFromPublishedAD(-1.99861, latitude)
  };

  const result = calculatePtolemySemiArcDirection({
    significator: fixedSun,
    promissor: movingJupiterTrine,
    geographicLatitude: latitude,
    rightAscensionMC: 259.94481,
    quadrant: 4,
    regionMode: "quadrant-table"
  });

  assert.equal(result.status, "ok");
  assert.ok(Math.abs(result.significatorAscensionalDifference - (-17.4412)) < 1e-10);
  assert.ok(Math.abs(result.promissorAscensionalDifference - (-1.99861)) < 1e-10);
  assert.ok(Math.abs(result.diurnalSemiArc - 72.5588) < 1e-10);
  assert.ok(Math.abs(result.meridianDistance - 47.16899) < 1e-10);
  assert.ok(Math.abs(result.src - (360 - 47.5623)) < 1e-10);
  assert.ok(Math.abs(result.sor - (360 - 32.11971)) < 1e-10);
  assert.ok(Math.abs(result.srcSorDifference - 15.44259) < 1e-10);
  assert.ok(Math.abs(result.proportionalRatio - (47.16899 / 72.5588)) < 1e-10);
  assert.ok(Math.abs(result.proportionalPart - 10.0389115212) < 1e-8);

  // The engine retains a normalized [0, 360) arc. The published source
  // reports its positive magnitude, so compare the equivalent short arc.
  const publishedMagnitude = Math.min(
    result.directionalArc,
    360 - result.directionalArc
  );
  assert.ok(Math.abs(publishedMagnitude - 37.523) < 0.001);
});
