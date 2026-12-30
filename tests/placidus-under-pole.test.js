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

test("pole reaches geographic latitude at the eastern or western horizon", () => {
  for (const latitude of [40, -40]) {
    for (const declination of [15, -15]) {
      const ad = ascensionalDifference(latitude, declination);
      const dsa = 90 + ad;
      for (const side of [-1, 1]) {
        const result = calculatePlacidusUnderPoleSignificator({
          significator: {
            rightAscension: norm(120 + side * dsa),
            declination
          },
          geographicLatitude: latitude,
          rightAscensionMC: 120
        });
        assert.equal(result.status, "ok");
        assert.ok(Math.abs(result.altitude) < 1e-8);
        assert.ok(Math.abs(result.pole - latitude) < 1e-8,
          `latitude=${latitude}, declination=${declination}, side=${side}`);
      }
    }
  }
});

test("uses nocturnal semi-arc and lower meridian distance below horizon", () => {
  const latitude = 40;
  const declination = 15;
  const ad = ascensionalDifference(latitude, declination);
  const nsa = 90 - ad;
  const result = calculatePlacidusUnderPoleSignificator({
    significator: {
      rightAscension: norm(120 + 180 + nsa / 2),
      declination
    },
    geographicLatitude: latitude,
    rightAscensionMC: 120
  });
  assert.equal(result.status, "ok");
  assert.equal(result.horizonSide, "below-horizon");
  assert.equal(result.selectedSemiArc, "nocturnal");
  assert.ok(Math.abs(result.meridianDistance - nsa / 2) < 1e-10);
  const expectedPole = Math.atan(
    Math.sin((result.meridianDistance * ad / nsa) * DEG) /
    Math.tan(declination * DEG)
  ) / DEG;
  assert.ok(Math.abs(result.pole - expectedPole) < 1e-10);
});

test("uses the diurnal semi-arc above horizon and preserves signed latitude", () => {
  const latitude = -35;
  const declination = 12;
  const ad = ascensionalDifference(latitude, declination);
  const dsa = 90 + ad;
  const result = calculatePlacidusUnderPoleSignificator({
    significator: {
      rightAscension: norm(300 + dsa / 2),
      declination
    },
    geographicLatitude: latitude,
    rightAscensionMC: 300
  });
  assert.equal(result.status, "ok");
  assert.equal(result.horizonSide, "above-horizon");
  assert.equal(result.selectedSemiArc, "diurnal");
  assert.ok(Math.abs(result.pole) > 0);
  assert.ok(result.pole < 0);
});

test("reports horizon boundary, circumpolar, grazing and equatorial singularities explicitly", () => {
  const boundary = calculatePlacidusUnderPoleSignificator({
    significator: { rightAscension: 120 + 90, declination: 0 },
    geographicLatitude: 0,
    rightAscensionMC: 120
  });
  assert.equal(boundary.status, "unsupported-horizon-boundary");

  const circumpolar = calculatePlacidusUnderPoleSignificator({
    significator: { rightAscension: 0, declination: 80 },
    geographicLatitude: 60,
    rightAscensionMC: 0
  });
  assert.equal(circumpolar.status, "unsupported-circumpolar");

  const grazing = calculatePlacidusUnderPoleSignificator({
    significator: { rightAscension: 0, declination: 45 },
    geographicLatitude: 45,
    rightAscensionMC: 0
  });
  assert.equal(grazing.status, "unsupported-grazing");

  const equatorial = calculatePlacidusUnderPoleSignificator({
    significator: { rightAscension: 120, declination: 0 },
    geographicLatitude: 40,
    rightAscensionMC: 120
  });
  assert.equal(equatorial.status, "unsupported-equatorial-declination");
});

test("rejects invalid coordinates and latitude", () => {
  assert.throws(() => calculatePlacidusUnderPoleSignificator({
    significator: { rightAscension: 360, declination: 10 },
    geographicLatitude: 40,
    rightAscensionMC: 120
  }), /RA/);
  assert.throws(() => calculatePlacidusUnderPoleSignificator({
    significator: { rightAscension: 120, declination: 10 },
    geographicLatitude: 90,
    rightAscensionMC: 120
  }), /широта/);
});
