import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateSwissGeocentricPositionsSync,
  calculateSwissTrueObliquity
} from "../src/swiss-ephemeris.js";

// Independent printed Astronomical Almanac 2016 apparent geocentric RA/Dec
// controls, reproduced in the official Swiss Ephemeris 3.02.00 documentation.
// Inputs are UTC instants corresponding to the source's stated TT epochs.
// Convert the production adapter's ecliptic-of-date coordinates back to
// equatorial-of-date using the Swiss true obliquity before comparing.
function equatorialFromEcliptic(longitudeDeg, latitudeDeg, obliquityDeg) {
  const radians = Math.PI / 180;
  const lambda = longitudeDeg * radians;
  const beta = latitudeDeg * radians;
  const epsilon = obliquityDeg * radians;
  const x = Math.cos(beta) * Math.cos(lambda);
  const y = Math.cos(beta) * Math.sin(lambda) * Math.cos(epsilon)
    - Math.sin(beta) * Math.sin(epsilon);
  const z = Math.cos(beta) * Math.sin(lambda) * Math.sin(epsilon)
    + Math.sin(beta) * Math.cos(epsilon);
  return {
    rightAscension: (Math.atan2(y, x) / radians + 360) % 360,
    declination: Math.asin(z) / radians
  };
}

const hmsToDegrees = (h, m, s) => 15 * (h + m / 60 + s / 3600);
const dmsToDegrees = (sign, d, m, s) => sign * (d + m / 60 + s / 3600);

const controls = [
  {
    name: "Mars",
    instant: "2016-10-24T23:58:51.493Z",
    expectedTT: 2457686.5,
    rightAscension: hmsToDegrees(19, 23, 24.488),
    declination: dmsToDegrees(-1, 24, 7, 29.03)
  },
  {
    name: "Venus",
    instant: "2016-04-17T11:59:59.746Z",
    expectedTT: 2457496.000787,
    rightAscension: hmsToDegrees(0, 55, 53.8912),
    declination: dmsToDegrees(1, 4, 23, 25.333)
  }
];

for (const control of controls) {
  test("matches published Astronomical Almanac apparent coordinates: " + control.name, () => {
    const result = calculateSwissGeocentricPositionsSync(control.instant);
    assert.ok(Math.abs(result.julianDayTT - control.expectedTT) < 1e-7,
      "TT epoch must match the published reference");
    const obliquity = calculateSwissTrueObliquity(control.instant);
    const point = result.positions[control.name];
    const equatorial = equatorialFromEcliptic(point.longitude, point.latitude, obliquity);
    const angularDifference = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
    const toleranceDeg = 0.15 / 3600; // 0.15 arcsec, allowing printed-source rounding.
    assert.ok(angularDifference(equatorial.rightAscension, control.rightAscension) < toleranceDeg,
      "RA differs from the published Almanac value");
    assert.ok(Math.abs(equatorial.declination - control.declination) < toleranceDeg,
      "Dec differs from the published Almanac value");
  });
}
