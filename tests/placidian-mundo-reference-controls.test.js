import test from "node:test";
import assert from "node:assert/strict";
import { calculatePlacidianMundoConjunction } from "../src/placidian-mundo-position.js";

const DEG = Math.PI / 180;

// Invert the published AD relation AD = asin(tan(phi) * tan(delta))
// without importing any production astronomy helper.
function declinationFromPublishedAD(ad, latitude) {
  return Math.atan(Math.sin(ad * DEG) / Math.tan(latitude * DEG)) / DEG;
}

test("reproduces Kolev's published Zoller Jupiter-trine-to-Sun Placidus semi-arc control", () => {
  // Rumen Kolev, "Zoller and the Alcabitius Primary Direction Method",
  // pp. 8-9, recomputation of Robert Zoller's chart.
  // The Jupiter trine is the promissor point; the Sun is the significator.
  // Published intermediate values: RAMC 259.94481, Sun RA 307.1138,
  // MD 47.169, AD -17.4412, DSA 72.5588; promissor RA 354.6761,
  // MD 94.7313, AD -1.99861, DSA 88.00138.
  const latitude = 40 + 54 / 60 + 45 / 3600;
  const ramc = 259.94481;
  const significator = {
    rightAscension: 307.1138,
    declination: declinationFromPublishedAD(-17.4412, latitude)
  };
  const promissor = {
    rightAscension: 354.6761,
    declination: declinationFromPublishedAD(-1.99861, latitude)
  };

  const result = calculatePlacidianMundoConjunction({
    significatorRightAscension: significator.rightAscension,
    significatorDeclination: significator.declination,
    promissorRightAscension: promissor.rightAscension,
    promissorDeclination: promissor.declination,
    ramc,
    geographicLatitude: latitude,
    direction: "direct"
  });

  assert.equal(result.status, "solved");
  assert.equal(result.direction, "direct");
  assert.ok(Math.abs(result.significator.hourAngle - 47.169) < 1e-5);
  assert.ok(Math.abs(result.significator.semiArc - 72.5588) < 1e-5);
  assert.ok(Math.abs(result.significator.proportion - (47.169 / 72.5588)) < 2e-7);
  assert.ok(Math.abs(result.significator.mundaneRightAscension - 318.45196695) < 2e-5);

  // The proportional point has MD = DSA_promissor * MD_significator / DSA_significator.
  const proportionalPointMD = ((result.promissorEndpointRightAscension - ramc + 540) % 360) - 180;
  const expectedProportionalPointMD = 88.00138 * 47.169 / 72.5588;
  assert.ok(Math.abs(proportionalPointMD - expectedProportionalPointMD) < 2e-5);
  assert.ok(Math.abs(proportionalPointMD - 57.2079) < 2e-4);

  // Published Placidus semi-arc result: MD_promissor - MD_proportional_point = 37.523°.
  assert.ok(Math.abs(result.directionalArc - 37.523) < 0.001);
});
