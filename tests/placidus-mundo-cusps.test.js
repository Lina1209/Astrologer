import test from "node:test";
import assert from "node:assert/strict";
import { calculatePlanetSpecificMundoCusps } from "../src/placidus-mundo-cusps.js";

const circularError = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const base = { rightAscensionOfMC: 155.47, declination: 18.25, geographicLatitude: 51.533333 };

test("returns twelve finite RA cusp anchors for a regular planet path", () => {
  const result = calculatePlanetSpecificMundoCusps(base);
  assert.equal(result.status, "solved");
  assert.equal(Object.keys(result.cusps).length, 12);
  for (const value of Object.values(result.cusps)) {
    assert.ok(Number.isFinite(value) && value >= 0 && value < 360);
  }
  assert.equal(result.cusps[10], base.rightAscensionOfMC);
  assert.equal(result.cusps[4], (base.rightAscensionOfMC + 180) % 360);
});

test("individual cusp anchors follow one-third and two-thirds of the body's own semi-arcs", () => {
  const result = calculatePlanetSpecificMundoCusps(base);
  const { diurnalSemiArc: dsa, nocturnalSemiArc: nsa } = result;
  const mc = base.rightAscensionOfMC;
  const ic = (mc + 180) % 360;
  for (const [house, expected] of [
    [11, mc + dsa / 3], [12, mc + 2 * dsa / 3], [1, mc + dsa],
    [9, mc - dsa / 3], [8, mc - 2 * dsa / 3], [7, mc - dsa],
    [5, ic + nsa / 3], [6, ic + 2 * nsa / 3],
    [3, ic - nsa / 3], [2, ic - 2 * nsa / 3]
  ]) {
    assert.ok(circularError(result.cusps[house], (expected + 360) % 360) < 1e-10, "house " + house);
  }
});

test("MC and IC anchors are common while intermediate anchors vary with declination", () => {
  const venus = calculatePlanetSpecificMundoCusps({ ...base, declination: 18.25 });
  const moon = calculatePlanetSpecificMundoCusps({ ...base, declination: -5.75 });
  assert.equal(venus.cusps[10], moon.cusps[10]);
  assert.equal(venus.cusps[4], moon.cusps[4]);
  assert.ok(circularError(venus.cusps[11], moon.cusps[11]) > 1e-4);
});

test("ascendant and descendant anchors agree from diurnal and nocturnal sides", () => {
  const result = calculatePlanetSpecificMundoCusps(base);
  assert.equal(result.status, "solved");
  assert.ok(result.horizonConsistency.ascendant < 1e-9);
  assert.ok(result.horizonConsistency.descendant < 1e-9);
});

test("circumpolar and grazing bodies return no fabricated cusp set", () => {
  const circumpolar = calculatePlanetSpecificMundoCusps({
    rightAscensionOfMC: 20, declination: 70, geographicLatitude: 60
  });
  assert.equal(circumpolar.status, "circumpolar-above");
  assert.equal(circumpolar.cusps, null);
  const grazing = calculatePlanetSpecificMundoCusps({
    rightAscensionOfMC: 20, declination: 45, geographicLatitude: 45
  });
  assert.equal(grazing.status, "grazing");
  assert.equal(grazing.cusps, null);
});

test("rejects invalid RA, declination and geographic latitude", () => {
  assert.throws(() => calculatePlanetSpecificMundoCusps({ ...base, rightAscensionOfMC: 360 }), /Прямое восхождение MC/);
  assert.throws(() => calculatePlanetSpecificMundoCusps({ ...base, declination: 91 }), /Склонение/);
  assert.throws(() => calculatePlanetSpecificMundoCusps({ ...base, geographicLatitude: 90 }), /широта/);
});
