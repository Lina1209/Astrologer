import test from "node:test";
import assert from "node:assert/strict";
import {
  calculatePlacidusUnderPoleAspectBatch,
  PUP_BATCH_DEFAULT_ASPECTS
} from "../src/placidus-under-pole-aspect-batch.js";

const base = {
  promissors: [
    { name: "Mars", longitude: 40 },
    { name: "Venus", longitude: 220 }
  ],
  significators: [
    { name: "ASC", rightAscension: 100, declination: 10 },
    { name: "MC", rightAscension: 190, declination: 5 }
  ],
  obliquity: 23.4392911,
  geographicLatitude: 35,
  rightAscensionMC: 130
};

test("enumerates every selected promissor, major aspect ray, significator and direction", () => {
  const result = calculatePlacidusUnderPoleAspectBatch(base);
  // 2 promissors × (1 conjunction + 2×3 two-sided aspects + 1 opposition)
  // × 2 significators × 2 direction conventions = 64 records.
  assert.equal(result.promissorCount, 2);
  assert.equal(result.significatorCount, 2);
  assert.equal(result.directionCount, 64);
  assert.equal(result.directions.length, 64);
  assert.equal(result.directions.filter(x => x.direction === "direct").length, 32);
  assert.equal(result.directions.filter(x => x.direction === "classical-converse").length, 32);
  assert.ok(result.directions.every(x => typeof x.interpretation === "string" && x.interpretation.length > 20));
});

test("records each aspect side explicitly and does not duplicate conjunction/opposition", () => {
  const result = calculatePlacidusUnderPoleAspectBatch({
    ...base,
    promissors: [base.promissors[0]],
    significators: [base.significators[0]]
  });
  const conjunction = result.directions.filter(x => x.aspect === "conjunction");
  const opposition = result.directions.filter(x => x.aspect === "opposition");
  const sextile = result.directions.filter(x => x.aspect === "sextile");
  assert.equal(conjunction.length, 2);
  assert.equal(opposition.length, 2);
  assert.ok(conjunction.every(x => x.aspectSide === "single"));
  assert.ok(opposition.every(x => x.aspectSide === "single"));
  assert.deepEqual(new Set(sextile.map(x => x.aspectSide)), new Set(["dexter", "sinister"]));
});

test("can calculate only direct or only classical converse pairs", () => {
  const direct = calculatePlacidusUnderPoleAspectBatch({
    ...base, includeClassicalConverse: false
  });
  assert.ok(direct.directions.every(x => x.direction === "direct"));
  const converse = calculatePlacidusUnderPoleAspectBatch({
    ...base, includeDirect: false
  });
  assert.ok(converse.directions.every(x => x.direction === "classical-converse"));
});

test("unsupported pairs keep a reason and null arc instead of a fabricated value", () => {
  const result = calculatePlacidusUnderPoleAspectBatch({
    promissors: [{ name: "Sun", longitude: 90 }],
    significators: [{ name: "Boundary", rightAscension: 0, declination: 10 }],
    aspects: [{ name: "conjunction", angle: 0 }],
    obliquity: 23.4,
    geographicLatitude: 89,
    rightAscensionMC: 0
  });
  assert.equal(result.directionCount, 2);
  assert.ok(result.directions.every(x => x.status !== "ok"));
  assert.ok(result.directions.every(x => x.arc === null));
  assert.ok(result.directions.every(x => x.interpretation.includes("не рассчитана")));
  assert.equal(result.unsupportedCount, 2);
});

test("rejects duplicate point names, invalid longitudes and invalid switches", () => {
  assert.throws(() => calculatePlacidusUnderPoleAspectBatch({
    ...base,
    promissors: [{ name: "Sun", longitude: 10 }, { name: "Sun", longitude: 20 }]
  }), /повторяется имя/);
  assert.throws(() => calculatePlacidusUnderPoleAspectBatch({
    ...base, promissors: [{ name: "Sun", longitude: 360 }]
  }), /долгота/i);
  assert.throws(() => calculatePlacidusUnderPoleAspectBatch({
    ...base, includeDirect: false, includeClassicalConverse: false
  }), /включить/);
  assert.throws(() => calculatePlacidusUnderPoleAspectBatch({
    ...base, aspects: [{ name: "bad", angle: 200 }]
  }), /аспект/);
});

test("supports explicit subset of aspects and preserves source names", () => {
  const result = calculatePlacidusUnderPoleAspectBatch({
    ...base,
    promissors: [{ name: "Jupiter", longitude: 359 }],
    significators: [{ name: "DSC", rightAscension: 170, declination: -8 }],
    aspects: [{ name: "trine", angle: 120 }]
  });
  // One trine has two rays; each ray is calculated in both direction modes.
  assert.equal(result.directionCount, 4);
  assert.ok(result.directions.every(x => x.promissor === "Jupiter" && x.significator === "DSC"));
  assert.deepEqual(new Set(result.directions.map(x => x.aspectSide)), new Set(["dexter", "sinister"]));
  assert.ok(result.directions.every(x => x.aspectPoint.eclipticLatitude === 0));
});


test("treats near-exact conjunction and opposition as single rays using kernel tolerance", () => {
  for (const angle of [5e-11, 180 - 5e-11]) {
    const result = calculatePlacidusUnderPoleAspectBatch({
      ...base,
      promissors: [base.promissors[0]],
      significators: [base.significators[0]],
      aspects: [{ name: angle < 90 ? "near-conjunction" : "near-opposition", angle }]
    });
    assert.equal(result.directionCount, 2);
    assert.ok(result.directions.every(item => item.aspectSide === "single"));
  }
});

test("reports aggregate success and unsupported counts consistently", () => {
  const result = calculatePlacidusUnderPoleAspectBatch(base);
  assert.equal(result.successfulCount + result.unsupportedCount, result.directionCount);
  assert.equal(result.directions.filter(x => x.status === "ok").length, result.successfulCount);
  assert.equal(result.directions.filter(x => x.status !== "ok").length, result.unsupportedCount);
});

test("default aspects match the five major traditional aspect angles", () => {
  assert.deepEqual(PUP_BATCH_DEFAULT_ASPECTS.map(x => [x.name, x.angle]), [
    ["conjunction", 0], ["sextile", 60], ["square", 90],
    ["trine", 120], ["opposition", 180]
  ]);
});


test("research profile explicitly adds four minor aspect angles without changing major defaults", () => {
  assert.deepEqual(PUP_BATCH_DEFAULT_ASPECTS.map(item => item.angle), [0, 60, 90, 120, 180]);
  const researchAngles = [30, 45, 135, 150];
  const research = [
    ...PUP_BATCH_DEFAULT_ASPECTS,
    ...researchAngles.map((angle, index) => ({ name: "research-" + index, angle }))
  ];
  const result = calculatePlacidusUnderPoleAspectBatch({
    ...base,
    promissors: [base.promissors[0]],
    significators: [base.significators[0]],
    aspects: research
  });
  assert.deepEqual(result.aspects.map(item => item.angle), [0, 60, 90, 120, 180, 30, 45, 135, 150]);
  assert.equal(result.directionCount, 32);
  for (const angle of researchAngles) {
    const rows = result.directions.filter(item => item.aspectAngle === angle);
    assert.equal(rows.length, 4);
    assert.deepEqual(new Set(rows.map(item => item.aspectSide)), new Set(["dexter", "sinister"]));
  }
});
