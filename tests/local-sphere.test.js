import test from "node:test";
import assert from "node:assert/strict";
import { calculateLocalSphericalPosition } from "../src/local-sphere.js";

const base = {
  longitude: 0,
  eclipticLatitude: 0,
  obliquity: 23.4392911,
  localSiderealTime: 0,
  geographicLatitude: 45
};

test("local coordinates identify the upper meridian and southern azimuth", () => {
  const result = calculateLocalSphericalPosition(base);
  assert.ok(Math.abs(result.hourAngle) < 1e-10);
  assert.ok(Math.abs(result.altitude - 45) < 1e-8);
  assert.ok(Math.abs(result.azimuth - 180) < 1e-8);
  assert.equal(result.horizonStatus, "above");
  assert.equal(result.semiArcType, "diurnal");
});

test("hour angle signs distinguish east and west", () => {
  const east = calculateLocalSphericalPosition({ ...base, localSiderealTime: 270 });
  const west = calculateLocalSphericalPosition({ ...base, localSiderealTime: 90 });
  assert.ok(east.hourAngle < 0);
  assert.ok(west.hourAngle > 0);
  assert.ok(Math.abs(east.azimuth - 90) < 1e-8);
  assert.ok(Math.abs(west.azimuth - 270) < 1e-8);
});

test("lower meridian is below horizon and has nocturnal temporal position", () => {
  const result = calculateLocalSphericalPosition({ ...base, localSiderealTime: 180 });
  assert.ok(Math.abs(result.altitude + 45) < 1e-8);
  assert.equal(result.horizonStatus, "below");
  assert.equal(result.semiArcType, "nocturnal");
});

test("ecliptic conversion supports non-zero ecliptic latitude", () => {
  const result = calculateLocalSphericalPosition({ ...base, eclipticLatitude: 5 });
  assert.notEqual(result.equatorial.declination, 0);
  assert.equal(result.positionCircle.type, "hour-circle");
});

test("zenith has undefined azimuth rather than an invented direction", () => {
  const result = calculateLocalSphericalPosition({
    longitude: 0,
    eclipticLatitude: 0,
    obliquity: 23.4392911,
    localSiderealTime: 0,
    geographicLatitude: 0
  });
  assert.ok(Math.abs(result.altitude - 90) < 1e-8);
  assert.equal(result.azimuth, null);
});

test("rejects invalid local-sphere inputs", () => {
  assert.throws(() => calculateLocalSphericalPosition({ ...base, geographicLatitude: 90 }), /широта/);
  assert.throws(() => calculateLocalSphericalPosition({ ...base, obliquity: 0 }), /Наклон/);
  assert.throws(() => calculateLocalSphericalPosition({ ...base, longitude: NaN }), /числа/);
});


test("equatorial coordinates match an independent closed-form control grid", () => {
  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;
  const obliquities = [22.9, 23.4392911, 23.7];
  const longitudes = [0, 1, 45, 89.9, 90, 135, 179.9, 180, 225, 270, 315, 359.9];
  const latitudes = [-10, -2.5, 0, 3.75, 10];
  for (const epsilonDeg of obliquities) {
    const epsilon = epsilonDeg * DEG;
    for (const lambdaDeg of longitudes) {
      for (const betaDeg of latitudes) {
        const lambda = lambdaDeg * DEG;
        const beta = betaDeg * DEG;
        const expectedRa = ((Math.atan2(
          Math.sin(lambda) * Math.cos(epsilon) - Math.tan(beta) * Math.sin(epsilon),
          Math.cos(lambda)
        ) * RAD) % 360 + 360) % 360;
        const expectedDec = Math.asin(
          Math.sin(beta) * Math.cos(epsilon) +
          Math.cos(beta) * Math.sin(epsilon) * Math.sin(lambda)
        ) * RAD;
        const result = calculateLocalSphericalPosition({
          longitude: lambdaDeg,
          eclipticLatitude: betaDeg,
          obliquity: epsilonDeg,
          localSiderealTime: expectedRa,
          geographicLatitude: 0
        });
        const raError = Math.abs(((result.equatorial.rightAscension - expectedRa + 540) % 360) - 180);
        assert.ok(raError < 1e-9, "RA mismatch at lambda=" + lambdaDeg + ", beta=" + betaDeg);
        assert.ok(Math.abs(result.equatorial.declination - expectedDec) < 1e-9,
          "declination mismatch at lambda=" + lambdaDeg + ", beta=" + betaDeg);
        assert.ok(Math.abs(result.hourAngle) < 1e-8,
          "hour angle should be zero at the control meridian");
      }
    }
  }
});

test("local horizon coordinates match independent spherical control equations", () => {
  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;
  const cases = [
    { ra: 0, dec: 0, lst: 0, phi: 0 },
    { ra: 45, dec: 20, lst: 10, phi: 35 },
    { ra: 210, dec: -35, lst: 290, phi: -42 },
    { ra: 359, dec: 12, lst: 1, phi: 60 },
    { ra: 120, dec: 70, lst: 300, phi: -20 },
    { ra: 280, dec: -65, lst: 100, phi: 15 }
  ];
  for (const item of cases) {
    // Construct ecliptic longitude/latitude from the control RA/declination.
    const epsilon = 23.4392911 * DEG;
    const alpha = item.ra * DEG;
    const delta = item.dec * DEG;
    const x = Math.cos(delta) * Math.cos(alpha);
    const y = Math.cos(delta) * Math.sin(alpha) * Math.cos(epsilon) + Math.sin(delta) * Math.sin(epsilon);
    const z = -Math.cos(delta) * Math.sin(alpha) * Math.sin(epsilon) + Math.sin(delta) * Math.cos(epsilon);
    const lambda = Math.atan2(y, x);
    const beta = Math.asin(Math.max(-1, Math.min(1, z)));
    const longitude = ((lambda * RAD) % 360 + 360) % 360;
    const latitude = beta * RAD;
    const result = calculateLocalSphericalPosition({
      longitude,
      eclipticLatitude: latitude,
      obliquity: 23.4392911,
      localSiderealTime: item.lst,
      geographicLatitude: item.phi
    });
    const H = (((item.lst - item.ra + 540) % 360) - 180) * DEG;
    const phi = item.phi * DEG;
    const expectedUp = Math.sin(delta) * Math.sin(phi) +
      Math.cos(delta) * Math.cos(H) * Math.cos(phi);
    const expectedAltitude = Math.asin(expectedUp) * RAD;
    assert.ok(Math.abs(result.altitude - expectedAltitude) < 1e-7,
      "altitude mismatch for " + JSON.stringify(item));
    assert.equal(result.horizonStatus, expectedAltitude > 1e-10 ? "above" : expectedAltitude < -1e-10 ? "below" : "on-horizon");
  }
});

test("exact lower-meridian hour angle follows the documented positive-180 convention", () => {
  const result = calculateLocalSphericalPosition({
    longitude: 0, eclipticLatitude: 0, obliquity: 23.4392911,
    localSiderealTime: 180, geographicLatitude: 0
  });
  assert.equal(result.hourAngle, 180);
});
