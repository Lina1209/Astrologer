import test from "node:test";
import assert from "node:assert/strict";
import { calculatePlacidusUnderPoleSignificator } from "../src/placidus-under-pole.js";

const DEG = Math.PI / 180;
const norm = value => ((value % 360) + 360) % 360;

function ascensionalDifference(latitude, declination) {
  return Math.asin(Math.tan(latitude * DEG) * Math.tan(declination * DEG)) / DEG;
}

test("pole is zero when the significator is on the upper meridian", () => {
  const result = calculatePlacidusUnderPoleSignificator({
    significator: { rightAscension: 120, declination: 15 },
    geographicLatitude: 40,
    rightAscensionMC: 120
  });
  assert.equal(result.status, "ok");
  assert.equal(result.horizonSide, "above-horizon");
  assert.equal(result.meridianDistance, 0);
  assert.ok(Math.abs(result.pole) < 1e-12);
});

test("pole approaches geographic latitude at both horizon crossings", () => {
  for (const latitude of [40, -40]) {
    for (const declination of [15, -15]) {
      const ad = ascensionalDifference(latitude, declination);
      const dsa = 90 + ad;
      for (const side of [-1, 1]) {
        for (const offsetFromHorizon of [-1e-5, 1e-5]) {
          const result = calculatePlacidusUnderPoleSignificator({
            significator: {
              rightAscension: norm(120 + side * (dsa + offsetFromHorizon)),
              declination
            },
            geographicLatitude: latitude,
            rightAscensionMC: 120
          });
          assert.equal(result.status, "ok");
          assert.ok(Math.abs(result.altitude) > 1e-10);
          assert.ok(Math.abs(result.pole - latitude) < 1e-5,
            `latitude=${latitude}, declination=${declination}, side=${side}, offset=${offsetFromHorizon}`);
        }
      }
    }
  }
});

