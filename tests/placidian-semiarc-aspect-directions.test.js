import test from "node:test";
import assert from "node:assert/strict";
import { enumeratePlacidianSemiArcMundaneAspects } from "../src/placidian-semiarc-aspect-directions.js";

const chart = {
  A: { rightAscension: 0, declination: 0 },
  B: { rightAscension: 45, declination: 0 }
};

test("enumerates forward and backward mundane branches for each pair", () => {
  const result = enumeratePlacidianSemiArcMundaneAspects({
    points: chart,
    ramc: 0,
    geographicLatitude: 0,
    aspects: [{ name: "square", angle: 90 }]
  });
  assert.equal(result.status, "solved");
  assert.equal(result.pairCount, 1);
  assert.equal(result.candidates.length, 4);
  assert.deepEqual(
    result.candidates.map(({ promissor, significator, aspectOrientation, motion }) =>
      [promissor, significator, aspectOrientation, motion]),
    [
      ["A", "B", "forward", "direct"],
      ["B", "A", "forward", "classical-converse"],
      ["A", "B", "backward", "direct"],
      ["B", "A", "backward", "classical-converse"]
    ]
  );
  assert.deepEqual(result.candidates.map(item => item.directionalArc), [-135, -45, 45, 135]);
});

test("classical converse is recalculated with swapped roles, not negated", () => {
  const result = enumeratePlacidianSemiArcMundaneAspects({
    points: chart,
    ramc: 0,
    geographicLatitude: 0,
    aspects: [{ name: "trine", angle: 120 }],
    orientations: ["forward"]
  });
  const [direct, converse] = result.candidates;
  assert.equal(converse.promissor, direct.significator);
  assert.equal(converse.significator, direct.promissor);
  assert.notEqual(converse.directionalArc, -direct.directionalArc);
});

test("supports several aspects and omitting classical converse", () => {
  const result = enumeratePlacidianSemiArcMundaneAspects({
    points: chart,
    ramc: 0,
    geographicLatitude: 0,
    aspects: [
      { name: "sextile", angle: 60 },
      { name: "opposition", angle: 180 }
    ],
    orientations: ["backward"],
    includeClassicalConverse: false
  });
  assert.equal(result.candidates.length, 2);
  assert.ok(result.candidates.every(item => item.motion === "direct"));
});

test("preserves unsupported geometry for circumpolar points", () => {
  const result = enumeratePlacidianSemiArcMundaneAspects({
    points: {
      Regular: { rightAscension: 45, declination: 0 },
      Circumpolar: { rightAscension: 45, declination: 30 }
    },
    ramc: 0,
    geographicLatitude: 70,
    aspects: [{ name: "trine", angle: 120 }]
  });
  assert.equal(result.status, "unsupported");
  assert.ok(result.candidates.every(item => item.directionalArc === null));
});

test("validates chart, aspect and branch inputs", () => {
  assert.throws(() => enumeratePlacidianSemiArcMundaneAspects({
    points: { A: chart.A }, ramc: 0, geographicLatitude: 0,
    aspects: [{ name: "square", angle: 90 }]
  }), /минимум с двумя/);
  assert.throws(() => enumeratePlacidianSemiArcMundaneAspects({
    points: chart, ramc: 0, geographicLatitude: 0,
    aspects: [{ name: "conjunction", angle: 0 }]
  }), /угол больше 0°/);
  assert.throws(() => enumeratePlacidianSemiArcMundaneAspects({
    points: chart, ramc: 0, geographicLatitude: 0,
    aspects: [{ name: "square", angle: 90 }, { name: "square", angle: 45 }]
  }), /уникальными/);
  assert.throws(() => enumeratePlacidianSemiArcMundaneAspects({
    points: chart, ramc: 0, geographicLatitude: 0,
    aspects: [{ name: "square", angle: 90 }],
    orientations: ["dexter"]
  }), /forward и\/или backward/);
});
