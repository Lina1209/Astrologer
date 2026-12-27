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
