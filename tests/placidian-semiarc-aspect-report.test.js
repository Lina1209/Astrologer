import test from "node:test";
import assert from "node:assert/strict";
import { buildPlacidianSemiArcAspectReport } from "../src/placidian-semiarc-aspect-report.js";

const natalInstant = "2000-01-01T12:00:00Z";
const equatorialChart = {
  A: { rightAscension: 0, declination: 0 },
  B: { rightAscension: 45, declination: 0 }
};

test("integrates mundane aspect geometry, symbolic key dates and chart", () => {
  const report = buildPlacidianSemiArcAspectReport({
    points: equatorialChart,
    ramc: 0,
    geographicLatitude: 0,
    aspects: [{ name: "square", angle: 90 }],
    natalInstant,
    orientations: ["backward"],
    includeClassicalConverse: false
  });

  assert.equal(report.status, "solved");
  assert.equal(report.counts.total, 1);
  assert.equal(report.counts.solvedGeometry, 1);
  assert.equal(report.counts.projected, 1);
  assert.equal(report.candidates[0].motion, "direct");
  assert.equal(report.candidates[0].dateProjection.status, "projected");
  assert.deepEqual(
    report.candidates[0].dateProjection.dates.map(item => item.key),
    ["ptolemy", "naibod"]
  );
  assert.match(report.chartHtml, /<svg/);
  assert.match(report.chartHtml, /A/);
  assert.match(report.chartHtml, /B/);
  assert.match(report.candidates[0].interpretation.explanation, /символические оценки даты/);
});

test("keeps classical converse geometric results separate from key-date projection", () => {
  const report = buildPlacidianSemiArcAspectReport({
    points: equatorialChart,
    ramc: 0,
    geographicLatitude: 0,
    aspects: [{ name: "trine", angle: 120 }],
    natalInstant,
    orientations: ["forward"],
    includeClassicalConverse: true
  });

  assert.equal(report.counts.total, 2);
  const converse = report.candidates.find(item => item.motion === "classical-converse");
  assert.ok(converse);
  assert.equal(converse.status, "solved");
  assert.equal(converse.dateProjection.status, "not-projected");
  assert.match(converse.interpretation.explanation, /перестановкой промиссора и сигнификатора/);
  assert.ok(report.chartHtml.includes("classical-converse"));
});

test("modern converse estimates require explicit opt-in and remain labelled", () => {
  const report = buildPlacidianSemiArcAspectReport({
    points: equatorialChart,
    ramc: 0,
    geographicLatitude: 0,
    aspects: [{ name: "square", angle: 90 }],
    natalInstant,
    orientations: ["forward", "backward"],
    includeClassicalConverse: false,
    includeModernConverse: true,
    keys: ["naibod"]
  });

  const negative = report.candidates.find(item => item.directionalArc < 0);
  assert.equal(negative.dateProjection.status, "projected");
  assert.equal(negative.dateProjection.dates[0].convention, "modern-converse");
  const positive = report.candidates.find(item => item.directionalArc > 0);
  assert.deepEqual(
    positive.dateProjection.dates.map(item => item.convention),
    ["direct", "modern-converse"]
  );
});

test("retains unsupported geometry without manufacturing arcs or dates", () => {
  const report = buildPlacidianSemiArcAspectReport({
    points: {
      Regular: { rightAscension: 45, declination: 0 },
      Circumpolar: { rightAscension: 45, declination: 30 }
    },
    ramc: 0,
    geographicLatitude: 70,
    aspects: [{ name: "trine", angle: 120 }],
    natalInstant
  });

  assert.equal(report.status, "unsupported");
  assert.equal(report.counts.unsupportedGeometry, report.counts.total);
  assert.equal(report.counts.projected, 0);
  assert.ok(report.candidates.every(item => item.directionalArc === null));
  assert.ok(report.candidates.every(item => item.dateProjection.status === "not-projected"));
  assert.match(report.chartHtml, /Нет поддержанных числовых дуг/);
});

test("rejects invalid natal instant and propagates key validation", () => {
  assert.throws(() => buildPlacidianSemiArcAspectReport({
    points: equatorialChart,
    ramc: 0,
    geographicLatitude: 0,
    aspects: [{ name: "square", angle: 90 }],
    natalInstant: "2000-01-01T12:00:00"
  }), /часовым поясом/);

  assert.throws(() => buildPlacidianSemiArcAspectReport({
    points: equatorialChart,
    ramc: 0,
    geographicLatitude: 0,
    aspects: [{ name: "square", angle: 90 }],
    natalInstant,
    keys: ["unknown"]
  }), /Ключи/);
});
