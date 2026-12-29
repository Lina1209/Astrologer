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


test("classical converse exchanges fixed and moving points; both mode returns both", () => {
  const fixedPromissors = proms.map((point, index) => ({
    ...point, quadrant: index === 0 ? 4 : 2
  }));
  const args = {
    significators: sigs,
    promissors: fixedPromissors,
    geographicLatitude: 40,
    rightAscensionMC: 130
  };
  const direct = calculatePtolemyDirectionSet({ ...args, directionMode: "direct" });
  const converse = calculatePtolemyDirectionSet({ ...args, directionMode: "converse" });
  const both = calculatePtolemyDirectionSet({ ...args, directionMode: "both" });
  assert.equal(direct.count, 3);
  assert.equal(converse.count, 3);
  assert.equal(both.count, 6);
  const directMarsSun = direct.directions.find(item =>
    item.promissor === "Mars" && item.significator === "Sun"
  );
  const converseMarsSun = converse.directions.find(item =>
    item.promissor === "Mars" && item.significator === "Sun"
  );
  assert.equal(directMarsSun.direction, "direct");
  assert.equal(converseMarsSun.direction, "converse");
  assert.equal(converseMarsSun.isConverse, true);
  assert.equal(converseMarsSun.quadrant, 2);
  assert.equal(both.directions.filter(item => item.isConverse).length, 3);
});

test("converse requires a quadrant for the point that becomes fixed", () => {
  assert.throws(() => calculatePtolemyDirectionSet({
    significators: sigs,
    promissors: [{ name: "Mars", rightAscension: 80, declination: 5 }],
    geographicLatitude: 40,
    rightAscensionMC: 130,
    directionMode: "converse"
  }), /квадрант/);
});
