import test from "node:test";
import assert from "node:assert/strict";
import {
  angularDistance,
  createGreatCircle,
  equatorialToUnitVector,
  greatCircleResidual,
  intersectGreatCircles,
  unitVectorToEquatorial
} from "../src/spherical-geometry.js";

const close = (actual, expected, tolerance = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);

test("equatorial coordinates round-trip, including polar points", () => {
  const point = { rightAscension: 123.4, declination: -45.6 };
  const result = unitVectorToEquatorial(equatorialToUnitVector(point));
  close(result.rightAscension, point.rightAscension);
  close(result.declination, point.declination);
  const pole = unitVectorToEquatorial(equatorialToUnitVector({ rightAscension: 30, declination: 90 }));
  assert.equal(pole.rightAscension, null);
  close(pole.declination, 90);
});

test("great circle contains both defining points", () => {
  const a = { rightAscension: 10, declination: 20 };
  const b = { rightAscension: 130, declination: -15 };
  const circle = createGreatCircle(a, b);
  close(greatCircleResidual(circle, a), 0);
  close(greatCircleResidual(circle, b), 0);
});

test("two non-coincident great circles intersect at antipodal points", () => {
  const equator = createGreatCircle(
    { rightAscension: 0, declination: 0 },
    { rightAscension: 90, declination: 0 }
  );
  const meridian = createGreatCircle(
    { rightAscension: 0, declination: 0 },
    { rightAscension: 0, declination: 90 }
  );
  const result = intersectGreatCircles(equator, meridian);
  assert.equal(result.status, "intersecting");
  assert.equal(result.intersections.length, 2);
  close(result.intersections[0].declination, 0);
  close(result.intersections[1].declination, 0);
  close(angularDistance(result.intersections[0], result.intersections[1]), 180);
});

test("coincident great circles report no unique intersection pair", () => {
  const first = createGreatCircle(
    { rightAscension: 0, declination: 0 },
    { rightAscension: 90, declination: 0 }
  );
  const same = createGreatCircle(
    { rightAscension: 180, declination: 0 },
    { rightAscension: 270, declination: 0 }
  );
  assert.equal(intersectGreatCircles(first, same).status, "coincident-or-parallel");
});

test("angular distance handles coincidence and antipodes stably", () => {
  close(angularDistance({ rightAscension: 12, declination: 34 }, { rightAscension: 12, declination: 34 }), 0);
  close(angularDistance({ rightAscension: 0, declination: 0 }, { rightAscension: 180, declination: 0 }), 180);
});

test("rejects degenerate circles and invalid coordinates", () => {
  assert.throws(() => createGreatCircle(
    { rightAscension: 0, declination: 0 },
    { rightAscension: 180, declination: 0 }
  ), /не задают единственную/);
  assert.throws(() => equatorialToUnitVector({ rightAscension: 0, declination: 91 }), /склонение/);
});
