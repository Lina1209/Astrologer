import test from "node:test";
import assert from "node:assert/strict";
import { convertPlacidusUnderPoleArcToKeyDate } from "../src/placidus-under-pole-key-date.js";

const birth = "2000-01-01T12:00:00Z";

test("projects an unambiguous direct PUP arc with the Ptolemy key", () => {
  const result = convertPlacidusUnderPoleArcToKeyDate({
    natalInstant: birth, arc: 32.11, direction: "direct", key: "ptolemy"
  });
  assert.equal(result.direction, "direct");
  assert.equal(result.key, "Ptolemy");
  assert.equal(result.ageYears, 32.11);
  assert.equal(result.dateType, "symbolic-key estimate");
  assert.match(result.warning, /не эфемеридное событие/);
});

test("projects classical-converse role-exchange arcs without treating them as negative modern converse", () => {
  const result = convertPlacidusUnderPoleArcToKeyDate({
    natalInstant: birth, arc: 32.11, direction: "classical-converse", key: "naibod"
  });
  assert.equal(result.direction, "classical-converse");
  assert.equal(result.directionLabel, "Классическая converse (перестановка ролей)");
  assert.equal(result.motion, "Классическая converse");
  assert.ok(result.ageYears > 32.5 && result.ageYears < 32.6);
  assert.match(result.warning, /не равна отрицательной дуге/);
});

test("refuses half-circle and longer normalized arcs because direction is ambiguous", () => {
  for (const arc of [180, 180.0001, 270, 359.9, -1]) {
    assert.throws(() => convertPlacidusUnderPoleArcToKeyDate({
      natalInstant: birth, arc, direction: "direct"
    }), /однозначная положительная дуга/);
  }
});

test("requires explicit PUP direction and supported key", () => {
  assert.throws(() => convertPlacidusUnderPoleArcToKeyDate({
    natalInstant: birth, arc: 20
  }), /укажите direct или classical-converse/);
  assert.throws(() => convertPlacidusUnderPoleArcToKeyDate({
    natalInstant: birth, arc: 20, direction: "modern-converse"
  }), /укажите direct или classical-converse/);
  assert.throws(() => convertPlacidusUnderPoleArcToKeyDate({
    natalInstant: birth, arc: 20, direction: "direct", key: "unknown"
  }), /Поддерживаемые ключи/);
});

test("validates the exact natal instant with timezone", () => {
  assert.throws(() => convertPlacidusUnderPoleArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00", arc: 20, direction: "direct"
  }), /ISO-момент рождения с часовым поясом/);
});
