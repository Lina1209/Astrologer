import test from "node:test";
import assert from "node:assert/strict";
import { calculateAnglesAndHouses } from "../src/houses.js";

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
