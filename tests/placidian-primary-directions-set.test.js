import test from "node:test";
import assert from "node:assert/strict";
import { calculatePtolemyDirectionSet } from "../src/placidian-primary-directions-set.js";

const sigs = [
  { name: "Sun", rightAscension: 100, declination: 10, quadrant: 4 },
  { name: "Moon", rightAscension: 250, declination: 10, quadrant: 1 }
];
const proms = [
  { name: "Sun", rightAscension: 100, declination: 10 },
  { name: "Mars", rightAscension: 80, declination: 5 }
];

test("enumerates chart-wide significator/promissor pairs and skips self-pairs", () => {
  const result = calculatePtolemyDirectionSet({
    significators: sigs,
    promissors: proms,
    geographicLatitude: 40,
    rightAscensionMC: 130
  });
  assert.equal(result.count, 3);
  assert.equal(result.skippedCount, 1);
  assert.equal(result.directions.length, 3);
  assert.equal(result.directions[0].status, "ok");
  assert.equal(result.directions[0].method, "Ptolemy / Placidus-classic proportional semi-arc");
  assert.ok(result.directions.every(item => item.promissor && item.significator));
});

test("retains unsupported geometry rather than fabricating an arc", () => {
  const result = calculatePtolemyDirectionSet({
    significators: [{ name: "Circumpolar", rightAscension: 10, declination: 80, quadrant: 4 }],
    promissors: [{ name: "Mars", rightAscension: 20, declination: 5 }],
    geographicLatitude: 60,
    rightAscensionMC: 0
  });
  assert.equal(result.unsupportedCount, 1);
  assert.equal(result.directions[0].status, "unsupported-circumpolar");
  assert.equal(result.directions[0].arc, null);
});

test("requires a quadrant for every significator", () => {
  assert.throws(() => calculatePtolemyDirectionSet({
    significators: [{ name: "Moon", rightAscension: 100, declination: 5 }],
    promissors: [{ name: "Mars", rightAscension: 80, declination: 2 }],
    geographicLatitude: 40,
    rightAscensionMC: 130
  }), /квадрант/);
});

test("rejects duplicate point names and oversized inputs", () => {
  assert.throws(() => calculatePtolemyDirectionSet({
    significators: [
      { name: "Moon", rightAscension: 100, declination: 5, quadrant: 4 },
      { name: "Moon", rightAscension: 110, declination: 6, quadrant: 4 }
    ],
    promissors: [{ name: "Mars", rightAscension: 80, declination: 2 }],
    geographicLatitude: 40,
    rightAscensionMC: 130
  }), /повторяется имя/);
  assert.throws(() => calculatePtolemyDirectionSet({
    significators: Array.from({ length: 101 }, (_, i) => ({
      name: "S" + i, rightAscension: 10, declination: 2, quadrant: 4
    })),
    promissors: [{ name: "Mars", rightAscension: 80, declination: 2 }],
    geographicLatitude: 40,
    rightAscensionMC: 130
  }), /100 точек/);
});
