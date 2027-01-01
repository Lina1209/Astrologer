import test from "node:test";
import assert from "node:assert/strict";
import { enumeratePlacidianSemiArcConjunctions } from "../src/placidian-semiarc-directions.js";

test("enumerates each unordered pair once with direct and classical-converse roles", () => {
  const result = enumeratePlacidianSemiArcConjunctions({
    points: {
      Sun: { rightAscension: 30, declination: 0 },
      Moon: { rightAscension: 45, declination: 0 },
      Mars: { rightAscension: 60, declination: 0 }
    },
    ramc: 0,
    geographicLatitude: 0
  });
  assert.equal(result.status, "solved");
  assert.equal(result.pairCount, 3);
  assert.equal(result.candidates.length, 6);
  assert.deepEqual(
    result.candidates.slice(0, 2).map(({ promissor, significator, motion }) =>
      [promissor, significator, motion]),
    [
      ["Sun", "Moon", "direct"],
      ["Moon", "Sun", "classical-converse"]
    ]
  );
  assert.ok(result.candidates.every(item => item.status === "solved"));
});

test("classical converse swaps roles and recalculates rather than negating", () => {
  const result = enumeratePlacidianSemiArcConjunctions({
    points: {
      A: { rightAscension: 30, declination: 0 },
      B: { rightAscension: 45, declination: 0 }
    },
    ramc: 0,
    geographicLatitude: 0
  });
  const [direct, converse] = result.candidates;
  assert.equal(direct.promissor, "A");
  assert.equal(direct.significator, "B");
  assert.equal(converse.promissor, "B");
  assert.equal(converse.significator, "A");
  assert.equal(direct.directionalArc, -15);
  assert.equal(converse.directionalArc, 15);
  assert.notEqual(converse.motion, "modern-converse");
});

test("can omit classical-converse candidates", () => {
  const result = enumeratePlacidianSemiArcConjunctions({
    points: {
      Sun: { rightAscension: 10, declination: 0 },
      Moon: { rightAscension: 20, declination: 0 }
    },
    ramc: 0,
    geographicLatitude: 0,
    includeClassicalConverse: false
  });
  assert.equal(result.candidates.length, 1);
  assert.equal(result.candidates[0].motion, "direct");
});

test("preserves unsupported circumpolar pair results", () => {
  const result = enumeratePlacidianSemiArcConjunctions({
    points: {
      Regular: { rightAscension: 45, declination: 0 },
      Circumpolar: { rightAscension: 45, declination: 30 }
    },
    ramc: 0,
    geographicLatitude: 70
  });
  assert.equal(result.status, "unsupported");
  assert.equal(result.unsupportedCount, 2);
  assert.ok(result.candidates.every(item => item.directionalArc === null));
});

test("rejects invalid chart and option inputs", () => {
  assert.throws(() => enumeratePlacidianSemiArcConjunctions({
    points: { Sun: { rightAscension: 10, declination: 0 } },
    ramc: 0, geographicLatitude: 0
  }), /минимум с двумя/);
  assert.throws(() => enumeratePlacidianSemiArcConjunctions({
    points: {
      Sun: { rightAscension: 360, declination: 0 },
      Moon: { rightAscension: 20, declination: 0 }
    },
    ramc: 0, geographicLatitude: 0
  }), /вне допустимого диапазона/);
  assert.throws(() => enumeratePlacidianSemiArcConjunctions({
    points: {
      Sun: { rightAscension: 10, declination: 0 },
      Moon: { rightAscension: 20, declination: 0 }
    },
    ramc: 0, geographicLatitude: 0, includeClassicalConverse: "yes"
  }), /логическим значением/);
});
