import test from "node:test";
import assert from "node:assert/strict";
import {
  calculatePlacidusUnderPoleAspectDirection,
  calculatePlacidusUnderPoleAspectClassicalConverse
} from "../src/placidus-under-pole-aspect-promissors.js";

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const norm = value => ((value % 360) + 360) % 360;
const signed = value => ((value + 540) % 360) - 180;
const close = (actual, expected, tolerance = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `actual ${actual}; expected ${expected}; tolerance ${tolerance}`);

// Independent reference: intentionally does not import production geometry helpers.
function eclipticPoint(longitude, obliquity) {
  const l = longitude * DEG, e = obliquity * DEG;
  const x = Math.cos(l), y = Math.sin(l) * Math.cos(e);
  const z = Math.sin(l) * Math.sin(e);
  return { rightAscension: norm(Math.atan2(y, x) * RAD), declination: Math.asin(z) * RAD };
}
function pole(point, latitude, ramc) {
  const phi = latitude * DEG, delta = point.declination * DEG;
  const hourAngle = signed(point.rightAscension - ramc);
  const altitude = Math.asin(Math.sin(phi) * Math.sin(delta) +
    Math.cos(phi) * Math.cos(delta) * Math.cos(hourAngle * DEG)) * RAD;
  const ad = Math.asin(Math.tan(phi) * Math.tan(delta)) * RAD;
  const above = altitude > 0;
  const md = above ? Math.abs(hourAngle) :
    Math.abs(signed(point.rightAscension - norm(ramc + 180)));
  const semiArc = above ? 90 + ad : 90 - ad;
  return Math.atan(Math.sin((md * ad / semiArc) * DEG) / Math.tan(delta)) * RAD;
}
function underPole(point, p) {
  const ad = Math.asin(Math.tan(p * DEG) * Math.tan(point.declination * DEG)) * RAD;
  return { oa: norm(point.rightAscension - ad), od: norm(point.rightAscension + ad) };
}
function arc(fixed, moving, latitude, ramc) {
  const p = pole(fixed, latitude, ramc);
  const east = signed(fixed.rightAscension - ramc) > 0;
  const f = underPole(fixed, p), m = underPole(moving, p);
  return Math.abs(signed((east ? f.oa : f.od) - (east ? m.oa : m.od)));
}

const fixture = {
  significator: { rightAscension: 250, declination: 15 },
  promissorLongitude: 120,
  obliquity: 23.4367,
  geographicLatitude: 35,
  rightAscensionMC: 200
};
const minor = [
  { name: "semisextile", angle: 30 },
  { name: "semisquare", angle: 45 },
  { name: "sesquiquadrate", angle: 135 },
  { name: "quincunx", angle: 150 }
];

for (const aspect of minor) for (const side of ["dexter", "sinister"]) {
  test(`${aspect.name} ${side} ray matches independent PUP geometry`, () => {
    const offset = side === "dexter" ? -aspect.angle : aspect.angle;
    const longitude = norm(fixture.promissorLongitude + offset);
    const moving = eclipticPoint(longitude, fixture.obliquity);
    const expectedDirect = arc(fixture.significator, moving, fixture.geographicLatitude, fixture.rightAscensionMC);
    const expectedConverse = arc(moving, fixture.significator, fixture.geographicLatitude, fixture.rightAscensionMC);
    const input = { ...fixture, aspectAngle: aspect.angle, aspectSide: side };
    const direct = calculatePlacidusUnderPoleAspectDirection(input);
    const converse = calculatePlacidusUnderPoleAspectClassicalConverse(input);
    assert.equal(direct.status, "ok", JSON.stringify(direct));
    assert.equal(converse.status, "ok", JSON.stringify(converse));
    assert.equal(direct.aspectPoint.eclipticLongitude, longitude);
    assert.equal(converse.aspectPoint.eclipticLongitude, longitude);
    close(direct.aspectPoint.rightAscension, moving.rightAscension, 1e-10);
    close(direct.aspectPoint.declination, moving.declination, 1e-10);
    close(direct.arc, expectedDirect);
    close(converse.arc, expectedConverse);
    assert.equal(direct.aspectPoint.eclipticLatitude, 0);
    assert.equal(converse.conversePoleBasis, "zodiacal-aspect-point");
  });
}

test("minor rays remain two-sided around nominal angles", () => {
  for (const { name, angle } of minor) for (const delta of [-1e-6, 0, 1e-6]) {
    const a = angle + delta;
    const d = calculatePlacidusUnderPoleAspectDirection({ ...fixture, aspectAngle: a, aspectSide: "dexter" });
    const s = calculatePlacidusUnderPoleAspectDirection({ ...fixture, aspectAngle: a, aspectSide: "sinister" });
    assert.equal(d.aspectPoint.aspectSide, "dexter", name);
    assert.equal(s.aspectPoint.aspectSide, "sinister", name);
    assert.equal(d.aspectPoint.signedLongitudeOffset, -a, name);
    assert.equal(s.aspectPoint.signedLongitudeOffset, a, name);
    close(norm(d.aspectPoint.eclipticLongitude + a), fixture.promissorLongitude);
    close(norm(s.aspectPoint.eclipticLongitude - a), fixture.promissorLongitude);
  }
});

test("orb is not silently applied to exact PUP aspect-ray construction", () => {
  const exact = calculatePlacidusUnderPoleAspectDirection({ ...fixture, aspectAngle: 45, aspectSide: "dexter" });
  const displaced = calculatePlacidusUnderPoleAspectDirection({ ...fixture, aspectAngle: 45.25, aspectSide: "dexter" });
  assert.equal(exact.aspectPoint.eclipticLongitude, 75);
  assert.equal(displaced.aspectPoint.eclipticLongitude, 74.75);
  assert.equal(exact.aspectPoint.aspectAngle, 45);
  assert.equal(displaced.aspectPoint.aspectAngle, 45.25);
  assert.equal("orb" in exact.aspectPoint, false);
  assert.equal("orb" in displaced.aspectPoint, false);
});
