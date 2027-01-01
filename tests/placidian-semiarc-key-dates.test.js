import test from "node:test";
import assert from "node:assert/strict";
import { projectPlacidianSemiArcKeyDates } from "../src/placidian-semiarc-key-dates.js";

const natalInstant = "2000-01-01T12:00:00Z";

test("projects direct solved candidates with both Ptolemy and Naibod keys", () => {
  const result = projectPlacidianSemiArcKeyDates({
    natalInstant,
    candidates: [{ id: "sun-moon", motion: "direct", status: "solved", directionalArc: 20 }]
  });
  assert.equal(result.status, "completed");
  assert.equal(result.results[0].status, "projected");
  assert.deepEqual(result.results[0].dates.map(item => item.convention), ["direct", "direct"]);
  assert.deepEqual(result.results[0].dates.map(item => item.key), ["ptolemy", "naibod"]);
  assert.equal(result.results[0].dates[0].result.ageYears, 20);
  assert.equal(result.results[0].dates[1].result.date, "2020-04-16T17:08:52.246Z");
  assert.equal(result.dateType, "symbolic-key estimate");
});

test("does not turn classical converse into a negative direct arc", () => {
  const result = projectPlacidianSemiArcKeyDates({
    natalInstant,
    candidates: [{ id: "moon-sun", motion: "classical-converse", status: "solved", directionalArc: 20 }]
  });
  assert.equal(result.results[0].status, "not-projected");
  assert.equal(result.results[0].reason, "classical-converse-requires-role-swapped-geometric-calculation");
  assert.equal(result.results[0].dates.length, 0);
});

test("modern converse is opt-in and uses a separately labelled negative arc", () => {
  const result = projectPlacidianSemiArcKeyDates({
    natalInstant,
    includeModernConverse: true,
    keys: ["naibod"],
    candidates: [{ motion: "direct", status: "solved", directionalArc: 20 }]
  });
  assert.equal(result.results[0].dates.length, 2);
  assert.deepEqual(result.results[0].dates.map(item => item.convention), ["direct", "modern-converse"]);
  assert.equal(result.results[0].dates[1].result.directionConvention, "modern-converse");
  assert.equal(result.results[0].dates[1].result.signedArc, -20);
});

test("negative geometric arc is not silently classified as direct", () => {
  const result = projectPlacidianSemiArcKeyDates({
    natalInstant,
    candidates: [{ motion: "direct", status: "solved", directionalArc: -12 }]
  });
  assert.equal(result.results[0].status, "not-projected");
  assert.equal(result.results[0].reason, "negative-arc-is-not-assumed-to-be-direct");
});

test("negative arc can be explicitly projected under modern converse convention", () => {
  const result = projectPlacidianSemiArcKeyDates({
    natalInstant,
    includeModernConverse: true,
    keys: ["ptolemy"],
    candidates: [{ motion: "direct", status: "solved", directionalArc: -12 }]
  });
  assert.equal(result.results[0].status, "projected");
  assert.equal(result.results[0].motion, "modern-converse");
  assert.equal(result.results[0].dates[0].result.signedArc, -12);
});

test("does not project unsupported candidates or ambiguous half-circle arcs", () => {
  const result = projectPlacidianSemiArcKeyDates({
    natalInstant,
    candidates: [
      { motion: "direct", status: "unsupported", directionalArc: null },
      { motion: "direct", status: "solved", directionalArc: 180 }
    ]
  });
  assert.equal(result.results[0].reason, "unsupported-geometric-candidate");
  assert.equal(result.results[1].status, "ambiguous");
  assert.equal(result.results[1].dates.length, 0);
});

test("validates key options, candidate shape, and natal time zone", () => {
  assert.throws(() => projectPlacidianSemiArcKeyDates({
    natalInstant, candidates: [], keys: ["unknown"]
  }), /Ключи/);
  assert.throws(() => projectPlacidianSemiArcKeyDates({
    natalInstant, candidates: {}, keys: ["ptolemy"]
  }), /массив/);
  assert.throws(() => projectPlacidianSemiArcKeyDates({
    natalInstant: "2000-01-01T12:00:00", candidates: [
      { motion: "direct", status: "solved", directionalArc: 10 }
    ], keys: ["ptolemy"]
  }), /часовым поясом/);
  assert.throws(() => projectPlacidianSemiArcKeyDates({
    natalInstant, candidates: [], includeModernConverse: "yes"
  }), /логическим значением/);
});
