import test from "node:test";
import assert from "node:assert/strict";
import { calculateSemiArcs, semiArcFraction } from "../src/placidus-semi-arc.js";

test("equator and zero declination produce equal 90 degree semi-arcs", () => {
  const result = calculateSemiArcs({ declination: 0, geographicLatitude: 0 });
  assert.equal(result.status, "regular");
  assert.equal(result.diurnal, 90);
  assert.equal(result.nocturnal, 90);
  assert.equal(result.hourAngleAtRise, -90);
  assert.equal(result.hourAngleAtSet, 90);
});

test("semi-arcs respond correctly to northern declination", () => {
  const result = calculateSemiArcs({ declination: 30, geographicLatitude: 45 });
  assert.ok(Math.abs(result.ascensionalDifference - 35.26438968) < 1e-7);
  assert.ok(Math.abs(result.diurnal - 125.26438968) < 1e-7);
  assert.ok(Math.abs(result.nocturnal - 54.73561032) < 1e-7);
  assert.ok(Math.abs(result.diurnal + result.nocturnal - 180) < 1e-12);
});

test("southern declination reverses the long and short semi-arcs", () => {
  const result = calculateSemiArcs({ declination: -30, geographicLatitude: 45 });
  assert.ok(result.diurnal < 90);
  assert.ok(result.nocturnal > 90);
  assert.ok(Math.abs(result.diurnal + result.nocturnal - 180) < 1e-12);
});

test("circumpolar and never-rising cases are explicit", () => {
  assert.equal(calculateSemiArcs({ declination: 70, geographicLatitude: 60 }).status, "circumpolar-above");
  assert.equal(calculateSemiArcs({ declination: -70, geographicLatitude: 60 }).status, "circumpolar-below");
  assert.equal(calculateSemiArcs({ declination: 0, geographicLatitude: 60 }).status, "regular");
});

test("temporal fraction maps rising, culmination and setting consistently", () => {
  const input = { declination: 30, geographicLatitude: 45 };
  const arcs = calculateSemiArcs(input);
  const rising = semiArcFraction({ ...input, hourAngle: -arcs.diurnal });
  const meridian = semiArcFraction({ ...input, hourAngle: 0 });
  const setting = semiArcFraction({ ...input, hourAngle: arcs.diurnal });
  assert.equal(rising.fraction, 0);
  assert.equal(meridian.fraction, 0.5);
  assert.equal(setting.fraction, 1);
  assert.equal(meridian.hemisphere, "diurnal");
});

test("rejects invalid coordinates and hour angles", () => {
  assert.throws(() => calculateSemiArcs({ declination: 91, geographicLatitude: 0 }), /Склонение/);
  assert.throws(() => calculateSemiArcs({ declination: 0, geographicLatitude: 90 }), /широта/);
  assert.throws(() => semiArcFraction({ hourAngle: 181, declination: 0, geographicLatitude: 0 }), /Часовой угол/);
});


test("nocturnal temporal fraction is continuous through lower culmination", () => {
  const input = { declination: 30, geographicLatitude: 45 };
  const arcs = calculateSemiArcs(input);
  const west = semiArcFraction({ ...input, hourAngle: 150 });
  const lowerWest = semiArcFraction({ ...input, hourAngle: 180 });
  const lowerEast = semiArcFraction({ ...input, hourAngle: -180 });
  const east = semiArcFraction({ ...input, hourAngle: -150 });
  assert.equal(west.hemisphere, "nocturnal");
  assert.equal(east.hemisphere, "nocturnal");
  assert.ok(Math.abs(lowerWest.fraction - 0.5) < 1e-12);
  assert.ok(Math.abs(lowerEast.fraction - 0.5) < 1e-12);
  assert.ok(Math.abs(west.fraction + east.fraction - 1) < 1e-12);
  assert.ok(west.fraction > 0 && west.fraction < 0.5);
  assert.ok(east.fraction > 0.5 && east.fraction < 1);
  assert.ok(Math.abs(arcs.diurnal + arcs.nocturnal - 180) < 1e-12);
});

test("grazing horizon contacts have explicit status and never produce NaN fractions", () => {
  const alwaysAboveBoundary = { declination: 45, geographicLatitude: 45 };
  const alwaysBelowBoundary = { declination: -45, geographicLatitude: 45 };
  const above = calculateSemiArcs(alwaysAboveBoundary);
  const below = calculateSemiArcs(alwaysBelowBoundary);
  assert.equal(above.status, "grazing");
  assert.equal(above.diurnal, 180);
  assert.equal(above.nocturnal, 0);
  assert.equal(below.status, "grazing");
  assert.equal(below.diurnal, 0);
  assert.equal(below.nocturnal, 180);
  for (const [input, hourAngle] of [[alwaysAboveBoundary, 180], [alwaysBelowBoundary, 0]]) {
    const result = semiArcFraction({ ...input, hourAngle });
    assert.equal(result.status, "grazing");
    assert.equal(result.fraction, null);
    assert.equal(result.hemisphere, null);
    assert.equal(Number.isNaN(result.fraction), false);
  }
});


test("classifies floating-point tangent fixtures with a stable geometric tolerance", () => {
  const north = calculateSemiArcs({ declination: 45, geographicLatitude: 45 });
  const south = calculateSemiArcs({ declination: -45, geographicLatitude: 45 });
  assert.equal(north.status, "grazing");
  assert.equal(north.diurnal, 180);
  assert.equal(north.nocturnal, 0);
  assert.equal(south.status, "grazing");
  assert.equal(south.diurnal, 0);
  assert.equal(south.nocturnal, 180);
});
