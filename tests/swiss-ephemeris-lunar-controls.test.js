import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateSwissGeocentricPositionsSync,
  calculateSwissTrueObliquity
} from "../src/swiss-ephemeris.js";

function eclipticToEquatorial(longitudeDeg, latitudeDeg, obliquityDeg) {
  const rad = Math.PI / 180;
  const longitude = longitudeDeg * rad;
  const latitude = latitudeDeg * rad;
  const obliquity = obliquityDeg * rad;
  const x = Math.cos(latitude) * Math.cos(longitude);
  const y = Math.cos(latitude) * Math.sin(longitude) * Math.cos(obliquity)
    - Math.sin(latitude) * Math.sin(obliquity);
  const z = Math.cos(latitude) * Math.sin(longitude) * Math.sin(obliquity)
    + Math.sin(latitude) * Math.cos(obliquity);
  return {
    rightAscension: (Math.atan2(y, x) / rad + 360) % 360,
    declination: Math.asin(z) / rad
  };
}

function angularDifferenceArcsec(actualDeg, expectedDeg) {
  const difference = ((actualDeg - expectedDeg + 540) % 360) - 180;
  return Math.abs(difference) * 3600;
}

// Independent published daily geocentric lunar ephemeris generated from
// JPL DE405. Its apparent RA/Dec are tabulated at 00:00 UTC and rounded to
// 0.01 seconds of time / 0.1 arcsecond. This is a cross-ephemeris control,
// not a JPL Horizons data point and not a sub-arcsecond accuracy claim.
test("Swiss production adapter Moon agrees with independent JPL DE405 geocentric control", () => {
  const instant = "2016-10-25T00:00:00.000Z";
  const result = calculateSwissGeocentricPositionsSync(instant);
  const moon = result.positions["Луна"];
  const obliquity = calculateSwissTrueObliquity(instant);
  const equatorial = eclipticToEquatorial(
    moon.longitude,
    moon.latitude,
    obliquity
  );

  // AstroPixels, Geocentric Ephemeris for the Moon: 25 Oct 2016, 00:00 UTC.
  // Apparent RA 10h 00m 06.91s; apparent Dec +10° 56′ 56.9″.
  const expectedRaDeg = 15 * (10 + 6.91 / 3600);
  const expectedDecDeg = 10 + 56 / 60 + 56.9 / 3600;
  const toleranceArcsec = 3;

  assert.ok(Number.isFinite(moon.longitude));
  assert.ok(Number.isFinite(moon.latitude));
  assert.ok(Number.isFinite(moon.distance));
  assert.ok(Math.abs(result.julianDayTT - 2457686.500787) < 0.00002,
    "UTC instant must map to the expected TT epoch for 2016-10-25 00:00 UTC");
  assert.ok(angularDifferenceArcsec(equatorial.rightAscension, expectedRaDeg) <= toleranceArcsec,
    "Moon apparent RA differs from independent JPL DE405 control by more than "
      + toleranceArcsec + " arcsec: "
      + angularDifferenceArcsec(equatorial.rightAscension, expectedRaDeg));
  assert.ok(Math.abs(equatorial.declination - expectedDecDeg) * 3600 <= toleranceArcsec,
    "Moon apparent declination differs from independent JPL DE405 control by more than "
      + toleranceArcsec + " arcsec: "
      + Math.abs(equatorial.declination - expectedDecDeg) * 3600);
});
