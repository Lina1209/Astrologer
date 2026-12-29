import test from "node:test";
import assert from "node:assert/strict";
import {
  convertPrimaryDirectionArcToKeyDate,
  shortestSignedPrimaryArc
} from "../src/primary-direction-key-date.js";

test("converts signed arcs to Ptolemy symbolic key dates", () => {
  const direct = convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00Z", signedArc: 15.7, key: "ptolemy"
  });
  assert.equal(direct.ageYears, 15.7);
  assert.equal(direct.motion, "Прямая");
  assert.equal(direct.key, "Ptolemy");
  assert.equal(direct.date, "2015-09-14T10:31:24.480Z");
  assert.equal(direct.dateType, "symbolic-key estimate");
});

test("converts converse arcs with absolute age and retains negative direction", () => {
  const converse = convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00Z", signedArc: -20, key: "naibod"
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

test("normalizes offset instants to UTC and rejects invalid input", () => {
  const utc = convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00Z", signedArc: 1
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
  }), /знаковая дуга/);
  assert.throws(() => convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00Z", signedArc: 1, key: "unknown"
  }), /ключи/);
});
