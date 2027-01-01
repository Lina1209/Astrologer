import test from "node:test";
import assert from "node:assert/strict";
import { calculatePtolemySemiArcDirection } from "../src/placidian-primary-directions.js";

const DEG = Math.PI / 180;

// Published intermediate AD values are converted back to declinations with
// the inverse of AD = asin(tan(phi) * tan(delta)). This keeps the fixture's
// inputs tied to the printed numerical control without calling production code.
function declinationFromPublishedAD(ad, latitude) {
  return Math.atan(Math.sin(ad * DEG) / Math.tan(latitude * DEG)) / DEG;
}

test("reproduces Kolev's published Zoller direct Jupiter-trine-to-Sun Ptolemy control", () => {
  // Rumen Kolev, "Zoller and the Alcabitius Primary Direction Method",
  // recomputation of Robert Zoller's example; published intermediate values.
  const latitude = 40 + 54 / 60 + 45 / 3600;
  const result = calculatePtolemySemiArcDirection({
    significator: {
      rightAscension: 307.1138,
      declination: declinationFromPublishedAD(-17.4412, latitude)
    },
    promissor: {
      rightAscension: 354.6761,
      declination: declinationFromPublishedAD(-1.99861, latitude)
    },
    geographicLatitude: latitude,
    rightAscensionMC: 259.94481,
    quadrant: 4
  });

  assert.equal(result.status, "ok");
  assert.equal(result.selectedSemiArc, "diurnal");
  assert.ok(Math.abs(result.significatorAscensionalDifference - (-17.4412)) < 1e-8);
  assert.ok(Math.abs(result.promissorAscensionalDifference - (-1.99861)) < 1e-8);
  assert.ok(Math.abs(result.diurnalSemiArc - 72.5588) < 1e-8);
  assert.ok(Math.abs(result.meridianDistance - 47.169) < 1e-5);
  assert.ok(Math.abs(result.obliqueAscensionSignificator - 324.555) < 1e-5);
  assert.ok(Math.abs(result.obliqueAscensionPromissor - 356.67471) < 1e-5);

  // Published: ΔRA=47.5623, ΔOA=32.11972, proportional part=10.0389,
  // directional arc=37.523° (Kolev's Ptolemy/Alcabitius recomputation).
  assert.ok(Math.abs(result.src - 47.5623) < 1e-5);
  assert.ok(Math.abs(result.sor - 32.11972) < 2e-5);
  assert.ok(Math.abs(result.srcSorDifference - 15.44258) < 2e-5);
  assert.ok(Math.abs(result.proportionalPart - 10.0389) < 2e-4);
  assert.ok(Math.abs(result.directionalArc - 37.523) < 0.001);
});
