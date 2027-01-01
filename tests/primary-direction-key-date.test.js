import test from "node:test";
import assert from "node:assert/strict";
import { convertPrimaryDirectionArcToKeyDate } from "../src/primary-direction-key-date.js";

test("converts a direct arc to a Ptolemy symbolic key date", () => {
  const direct = convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00Z",
    signedArc: 15.7,
    key: "ptolemy",
    directionConvention: "direct"
  });
  assert.equal(direct.ageYears, 15.7);
  assert.equal(direct.motion, "Прямая");
  assert.equal(direct.directionConvention, "direct");
  assert.equal(direct.key, "Ptolemy");
  assert.equal(direct.date, "2015-09-13T19:15:39.456Z");
  assert.equal(direct.dateType, "symbolic-key estimate");
});

test("matches an independently calculated Naibod key-date control", () => {
  // Control calculated outside the production function:
  // 20° / 0.98564736° per tropical year = 20.29123275894535 years.
  // Add that many 365.2422-day tropical years to 2000-01-01T12:00:00Z.
  const result = convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00Z",
    signedArc: -20,
    key: "naibod",
    directionConvention: "modern-converse"
  });
  assert.ok(Math.abs(result.ageYears - 20.29123275894535) < 1e-6);
  assert.equal(result.date, "2020-04-16T17:08:52.246Z");
  assert.equal(result.degreesPerYear, 0.98564736);
  assert.equal(result.dateType, "symbolic-key estimate");
});

test("dates modern converse by absolute arc while retaining its convention label", () => {
  const converse = convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00Z",
    signedArc: -20,
    key: "naibod",
    directionConvention: "modern-converse"
  });
  assert.equal(converse.motion, "Обратная (современная конвенция)");
  assert.equal(converse.directionConvention, "modern-converse");
  assert.ok(Math.abs(converse.ageYears - (20 / 0.98564736)) < 1e-6);
  assert.ok(Date.parse(converse.date) > Date.parse("2020-01-01T00:00:00Z"));
});

test("keeps exact half-circle key dates direction-ambiguous", () => {
  for (const [signedArc, directionConvention] of [
    [-180, "modern-converse"], [180, "direct"]
  ]) {
    const result = convertPrimaryDirectionArcToKeyDate({
      natalInstant: "2000-01-01T12:00:00Z",
      signedArc,
      directionConvention
    });
    assert.equal(result.motion, "Прямая/обратная (граница 180°)");
    assert.equal(result.arcBoundary, "half-circle");
    assert.equal(result.arcSignAmbiguous, true);
    assert.equal(result.ageYears, 180);
  }
});

test("marks exact conjunction separately from ordinary direct arcs", () => {
  const result = convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00Z",
    signedArc: 0,
    directionConvention: "direct"
  });
  assert.equal(result.motion, "Совпадение");
  assert.equal(result.arcBoundary, "conjunction");
  assert.equal(result.arcSignAmbiguous, false);
});

test("normalizes offset instants to UTC and rejects malformed input", () => {
  const utc = convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00Z",
    signedArc: 1,
    directionConvention: "direct"
  });
  const offset = convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T15:00:00+03:00",
    signedArc: 1,
    directionConvention: "direct"
  });
  assert.equal(offset.date, utc.date);
  assert.throws(() => convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00",
    signedArc: 1,
    directionConvention: "direct"
  }), /часовым поясом/);
  assert.throws(() => convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00Z",
    signedArc: 181,
    directionConvention: "direct"
  }), /Знаковая дуга/);
  assert.throws(() => convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2000-01-01T12:00:00Z",
    signedArc: 1,
    key: "unknown",
    directionConvention: "direct"
  }), /ключи/);
});

test("accepts ISO fractional seconds from one to nine digits at millisecond precision", () => {
  const cases = [
    ["1", "100"], ["12", "120"], ["123", "123"],
    ["1234", "123"], ["123456", "123"], ["123456789", "123"]
  ];
  for (const [fraction, milliseconds] of cases) {
    const result = convertPrimaryDirectionArcToKeyDate({
      natalInstant: `2000-01-01T12:00:00.${fraction}Z`, signedArc: 1, directionConvention: "direct"
    });
    const expected = convertPrimaryDirectionArcToKeyDate({
      natalInstant: `2000-01-01T12:00:00.${milliseconds}Z`, signedArc: 1, directionConvention: "direct"
    });
    assert.equal(result.date, expected.date, `fraction ${fraction}`);
  }
});

test("requires explicit convention and refuses to encode classical converse as a negative arc", () => {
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

test("rejects impossible calendar dates, invalid clock values and out-of-range UTC offsets", () => {
  for (const natalInstant of [
    "2025-02-29T12:00:00Z",
    "2024-04-31T12:00:00Z",
    "2024-01-01T24:00:00Z",
    "2024-01-01T12:60:00Z",
    "2024-01-01T12:00:00+14:01",
    "2024-01-01T12:00:00+15:00"
  ]) {
    assert.throws(() => convertPrimaryDirectionArcToKeyDate({
      natalInstant, signedArc: 1, directionConvention: "direct"
    }));
  }
  assert.doesNotThrow(() => convertPrimaryDirectionArcToKeyDate({
    natalInstant: "2024-02-29T12:00:00+14:00",
    signedArc: 1,
    directionConvention: "direct"
  }));
});
