import test from "node:test";
import assert from "node:assert/strict";
import { buildPlacidianSemiArcAspectReport } from "../src/placidian-semiarc-aspect-report.js";

test("renders every solved semi-arc candidate in the diagnostic chart and report interpretations", () => {
  const points = Object.fromEntries(
    ["A", "B", "C", "D", "E", "F"].map((name, index) => [
      name,
      { rightAscension: index * 37, declination: 0 }
    ])
  );
  const report = buildPlacidianSemiArcAspectReport({
    points,
    ramc: 0,
    geographicLatitude: 0,
    aspects: [
      { name: "Секстиль", angle: 60 },
      { name: "Квадрат", angle: 90 },
      { name: "Тригон", angle: 120 },
      { name: "Оппозиция", angle: 180 }
    ],
    natalInstant: "2000-01-01T12:00:00Z",
    orientations: ["forward", "backward"],
    includeClassicalConverse: true,
    keys: ["ptolemy"]
  });

  const solved = report.candidates.filter(item =>
    Number.isFinite(item.directionalArc)
  );
  const chartRays = report.chartHtml.match(/<g>/g) ?? [];

  assert.ok(report.counts.total > 120, "fixture must exceed the former table limit");
  assert.ok(solved.length > 72, "fixture must exceed the former chart limit");
  assert.equal(chartRays.length, solved.length,
    "every solved candidate must have exactly one diagnostic chart ray");
  assert.equal(report.candidates.length, report.counts.total,
    "the report must retain every geometric candidate");
  assert.ok(report.candidates.every(item =>
    item.interpretation &&
    item.interpretation.title === item.promissor + " → " + item.significator &&
    item.interpretation.aspect === item.aspect.name + " (" + item.aspect.angle + "°)"
  ), "every candidate must retain its own addressed interpretation");
});
