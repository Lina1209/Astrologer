import test from "node:test";
import assert from "node:assert/strict";
import {
  angularDistance,
  createGreatCircleArc,
  intersectArcWithGreatCircle,
  pointOnGreatCircleArc,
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
  assert.equal(intersectGreatCircles(first, same).status, "coincident");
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


test("short and long directed arcs reach the same endpoint by different routes", () => {
  const start = { rightAscension: 0, declination: 0 };
  const end = { rightAscension: 90, declination: 0 };
  const shortArc = createGreatCircleArc(start, end);
  const longArc = createGreatCircleArc(start, end, { direction: "long" });
  close(shortArc.sweepDegrees, 90);
  close(longArc.sweepDegrees, 270);
  close(angularDistance(pointOnGreatCircleArc(shortArc, 1), end), 0);
  close(angularDistance(pointOnGreatCircleArc(longArc, 1), end), 0);
  close(pointOnGreatCircleArc(shortArc, 0.5).rightAscension, 45);
});

test("directed arc selects only intersections lying on its path", () => {
  const arc = createGreatCircleArc(
    { rightAscension: 0, declination: 0 },
    { rightAscension: 90, declination: 0 }
  );
  const meridian = createGreatCircle(
    { rightAscension: 45, declination: -45 },
    { rightAscension: 45, declination: 45 }
  );
  const result = intersectArcWithGreatCircle(arc, meridian);
  assert.equal(result.status, "intersecting");
  assert.equal(result.intersections.length, 1);
  close(result.intersections[0].rightAscension, 45);
});

test("long arc selects the complementary intersection", () => {
  const arc = createGreatCircleArc(
    { rightAscension: 0, declination: 0 },
    { rightAscension: 90, declination: 0 },
    { direction: "long" }
  );
  const meridian = createGreatCircle(
    { rightAscension: 45, declination: -45 },
    { rightAscension: 45, declination: 45 }
  );
  const result = intersectArcWithGreatCircle(arc, meridian);
  assert.equal(result.intersections.length, 1);
  close(result.intersections[0].rightAscension, 225);
});

test("arc endpoints are rejected when they do not define a unique circle", () => {
  assert.throws(() => createGreatCircleArc(
    { rightAscension: 0, declination: 0 },
    { rightAscension: 180, declination: 0 }
  ), /не задают единственную дугу/);
});

test("invalid arc fractions and direction labels are rejected", () => {
  const arc = createGreatCircleArc(
    { rightAscension: 0, declination: 0 },
    { rightAscension: 90, declination: 0 }
  );
  assert.throws(() => pointOnGreatCircleArc(arc, 1.1), /дол[яю] от 0 до 1/);
  assert.throws(() => createGreatCircleArc(arc.start, arc.end, { direction: "sideways" }), /Направление дуги/);
});
