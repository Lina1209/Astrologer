import test from "node:test";
import assert from "node:assert/strict";
import { calculateAnglesAndHouses } from "../src/houses.js";
import { AstroTime, SiderealTime, e_tilt } from "astronomy-engine";

test("calculates angles and twelve equal house cusps", () => {
  const result = calculateAnglesAndHouses({
    instant: "2000-01-01T12:00:00Z",
    latitude: 50.41,
    longitude: 80.23,
    houseSystem: "equal"
  });
  for (const value of [result.ramc, result.ascendant, result.descendant, result.midheaven, result.imumCoeli, ...result.cusps]) {
    assert.ok(Number.isFinite(value) && value >= 0 && value < 360);
  }
  assert.equal(result.cusps.length, 12);
  assert.ok(Math.abs(result.cusps[0] - result.ascendant) < 1e-9);
  assert.ok(Math.abs(result.cusps[1] - ((result.cusps[0] + 30) % 360)) < 1e-9);
  assert.ok(Math.abs(result.descendant - ((result.ascendant + 180) % 360)) < 1e-9);
});

test("whole-sign houses begin at the start of the Ascendant sign", () => {
  const result = calculateAnglesAndHouses({
    instant: "2024-04-08T18:00:00Z",
    latitude: 40.7,
    longitude: -74,
    houseSystem: "whole-sign"
  });
  assert.equal(result.cusps[0] % 30, 0);
  assert.equal(result.cusps[1], (result.cusps[0] + 30) % 360);
});

test("rejects unsupported house systems instead of silently approximating", () => {
  assert.throws(() => calculateAnglesAndHouses({
    instant: "2000-01-01T12:00:00Z",
    latitude: 50,
    longitude: 80,
    houseSystem: "placidus"
  }), /[Пп]ока поддерживаются/);
});

test("rejects timezone-less date-time strings for chart angles", () => {
  assert.throws(() => calculateAnglesAndHouses({
    instant:"2000-01-01T12:00:00",latitude:50,longitude:80
  }),/часовой пояс/);
});

test("validates coordinates and absolute moment", () => {
  assert.throws(() => calculateAnglesAndHouses({
    instant: "invalid",
    latitude: 50,
    longitude: 80
  }), /момент UTC/);
  assert.throws(() => calculateAnglesAndHouses({
    instant: "2000-01-01T12:00:00Z",
    latitude: 90,
    longitude: 80
  }), /широта/);
});

test("supports equal and whole-sign angles at high non-polar latitudes", () => {
  const instant = "2000-01-01T12:00:00Z";
  const toRad = Math.PI / 180;
  for (const latitude of [-89.9, -80, -70, 70, 80, 89.9]) {
    for (const houseSystem of ["equal", "whole-sign"]) {
      const result = calculateAnglesAndHouses({
        instant,
        latitude,
        longitude: 0,
        houseSystem
      });
      assert.ok(Number.isFinite(result.ascendant), "Asc at latitude " + latitude);
      assert.ok(Number.isFinite(result.midheaven), "MC at latitude " + latitude);
      const epsilon = e_tilt(new AstroTime(new Date(instant))).tobl * toRad;
      const theta = result.ramc * toRad;
      const phi = latitude * toRad;
      const lambda = result.ascendant * toRad;
      const x = Math.cos(lambda);
      const y = Math.sin(lambda) * Math.cos(epsilon);
      const z = Math.sin(lambda) * Math.sin(epsilon);
      const zenithDot = Math.cos(phi) * (Math.cos(theta) * x + Math.sin(theta) * y)
        + Math.sin(phi) * z;
      const eastDot = -Math.sin(theta) * x + Math.cos(theta) * y;
      assert.ok(Math.abs(zenithDot) < 1e-9, "Asc not on horizon at latitude " + latitude);
      assert.ok(eastDot > 0, "Asc is not eastern at latitude " + latitude);
      assert.equal(result.cusps.length, 12);
    }
  }
});

test("Ascendant is the eastern, not western, ecliptic-horizon intersection", () => {
  const toRad = Math.PI / 180;
  const cases = [];
  const instant = "2000-01-01T12:00:00Z";
  const baseRamc = calculateAnglesAndHouses({ instant, latitude: 0, longitude: 0 }).ramc;
  for (const latitude of [-66, -55, -30, 0, 30, 55, 66]) {
    for (const ramc of [0, 0.01, 45, 89.99, 90, 135, 179.99, 180, 225, 270, 315, 359.99]) {
      const longitude = ((ramc - baseRamc + 540) % 360) - 180;
      cases.push({ latitude, ramc, longitude });
    }
  }
  for (const { latitude, ramc, longitude } of cases) {
    const result = calculateAnglesAndHouses({ instant, latitude, longitude });
    const expectedRamc = ((SiderealTime(new AstroTime(new Date(instant))) * 15 + longitude) % 360 + 360) % 360;
    assert.ok(Math.abs(((result.ramc - expectedRamc + 540) % 360) - 180) < 1e-10);
    const epsilon = e_tilt(new AstroTime(new Date(instant))).tobl * toRad;
    const theta = result.ramc * toRad;
    const phi = latitude * toRad;
    const lambda = result.ascendant * toRad;
    const x = Math.cos(lambda);
    const y = Math.sin(lambda) * Math.cos(epsilon);
    const z = Math.sin(lambda) * Math.sin(epsilon);
    const zenithDot = Math.cos(phi) * (Math.cos(theta) * x + Math.sin(theta) * y)
      + Math.sin(phi) * z;
    const eastDot = -Math.sin(theta) * x + Math.cos(theta) * y;
    assert.ok(Math.abs(zenithDot) < 1e-10, `not on horizon: lat=${latitude}, RAMC=${result.ramc}`);
    assert.ok(eastDot > 0, `not eastern: lat=${latitude}, RAMC=${result.ramc}`);
    assert.ok(Math.abs(((result.descendant - result.ascendant + 360) % 360) - 180) < 1e-9);
  }
});


test("rejects the singular geometry where the ecliptic coincides with the horizon", () => {
  const instant = "2000-01-01T12:00:00Z";
  const time = new AstroTime(new Date(instant));
  const latitude = 90 - e_tilt(time).tobl;
  const longitude = ((270 - SiderealTime(time) * 15 + 540) % 360) - 180;
  assert.throws(() => calculateAnglesAndHouses({
    instant, latitude, longitude
  }), /эклиптика совпадает с местным горизонтом/);
});

test("Midheaven has right ascension equal to RAMC", () => {
  const toRad = Math.PI / 180;
  for (const instant of ["1900-01-01T12:00:00Z", "2000-01-01T12:00:00Z", "2024-04-08T18:00:00Z", "2100-06-15T03:27:00Z"]) {
    const result = calculateAnglesAndHouses({ instant, latitude: 51.5, longitude: 0 });
    const epsilon = e_tilt(new AstroTime(new Date(instant))).tobl * toRad;
    const lambda = result.midheaven * toRad;
    const ra = Math.atan2(Math.cos(epsilon) * Math.sin(lambda), Math.cos(lambda)) / toRad;
    const angularError = ((ra - result.ramc + 540) % 360) - 180;
    assert.ok(Math.abs(angularError) < 1e-9);
  }
});
