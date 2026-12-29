import test from "node:test";
import assert from "node:assert/strict";
import {
  convertPrimaryDirectionArcToKeyDate,
  shortestSignedPrimaryArc
} from "../src/primary-direction-key-date.js";

test("converts signed arcs to Ptolemy symbolic key dates", () => {
  const direct = convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00Z", signedArc: 15.7, key: "ptolemy", directionConvention: "direct"
  });
  assert.equal(direct.ageYears, 15.7);
  assert.equal(direct.motion, "Прямая");
  assert.equal(direct.key, "Ptolemy");
  assert.equal(direct.date, "2015-09-13T19:15:39.456Z");
  assert.equal(direct.dateType, "symbolic-key estimate");
});

test("converts converse arcs with absolute age and retains negative direction", () => {
  const converse = convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00Z", signedArc: -20, key: "naibod", directionConvention: "modern-converse"
  });
  assert.equal(converse.motion, "Обратная");
  assert.ok(Math.abs(converse.ageYears - (20 / 0.98564736)) < 1e-6);
  assert.ok(Date.parse(converse.date) > Date.parse("2020-01-01T00:00:00Z"));
});

test("normalizes only shortest signed arc representation and handles wraparound", () => {
  assert.equal(shortestSignedPrimaryArc(20), 20);
  assert.equal(shortestSignedPrimaryArc(340), -20);
  assert.equal(shortestSignedPrimaryArc(180), -180);
  assert.equal(shortestSignedPrimaryArc(0), 0);
});


test("keeps exact half-circle key dates direction-ambiguous instead of labeling them converse", () => {
  for (const signedArc of [-180, 180]) {
    const result = convertPrimaryDirectionArcToKeyDate({
      natalInstant: "2000-01-01T12:00:00Z", signedArc, key: "ptolemy"
    });
    assert.equal(result.motion, "Прямая/обратная");
    assert.equal(result.arcBoundary, "half-circle");
    assert.equal(result.arcSignAmbiguous, true);
    assert.equal(result.ageYears, 180);
  }
});

test("marks exact conjunction key dates separately from ordinary direct arcs", () => {
  const result = convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00Z", signedArc: 0, directionConvention: "direct"
  });
  assert.equal(result.motion, "Совпадение");
  assert.equal(result.arcBoundary, "conjunction");
  assert.equal(result.arcSignAmbiguous, false);
});

test("normalizes offset instants to UTC and rejects invalid input", () => {
  const utc = convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00Z", signedArc: 1, directionConvention: "direct"
  });
  const offset = convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T15:00:00+03:00", signedArc: 1
  });
  assert.equal(offset.date, utc.date);
  assert.throws(() => convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00", signedArc: 1
  }), /часовым поясом/);
  assert.throws(() => convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00Z", signedArc: 181
  }), /Знаковая дуга/);
  assert.throws(() => convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00Z", signedArc: 1, key: "unknown"
  }), /ключи/);
});

test("requires an explicit motion convention and refuses to encode classical converse as a negative arc", () => {
  const base = { natalInstant: "2000-01-01T12:00:00Z", signedArc: -20 };
  assert.throws(() => convertPrimaryDirectionArcToKeyDate(base), /Укажите direct или modern-converse/);
  assert.throws(() => convertPrimaryDirectionArcToKeyDate({
    ...base, directionConvention: "classical-converse"
  }), /Классическая converse требует перестановки ролей/);
  assert.throws(() => convertPrimaryDirectionArcToKeyDate({
    ...base, directionConvention: "direct"
  }), /Для direct нужна неотрицательная дуга/);
  assert.throws(() => convertPrimaryDirectionArcToKeyDate({
    ...base, signedArc: 20, directionConvention: "modern-converse"
  }), /Для modern-converse нужна неположительная дуга/);
});
