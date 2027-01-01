import test from "node:test";
import assert from "node:assert/strict";
import { buildPlacidianSemiArcAspectReport } from "../src/placidian-semiarc-aspect-report.js";

test("keeps each solved direct/converse aspect arc aligned with its chart ray and addressed interpretation", () => {
  const report = buildPlacidianSemiArcAspectReport({
    points: {
      A: { rightAscension: 0, declination: 0 },
      B: { rightAscension: 45, declination: 0 }
    },
    ramc: 0,
    geographicLatitude: 0,
    aspects: [{ name: "square", angle: 90 }],
    natalInstant: "2000-01-01T12:00:00Z",
    orientations: ["forward"],
    includeClassicalConverse: true,
    keys: ["ptolemy"]
  });

  const direct = report.candidates.find(item => item.motion === "direct");
  const converse = report.candidates.find(item => item.motion === "classical-converse");
  assert.ok(direct);
  assert.ok(converse);
  assert.equal(direct.promissor, "A");
  assert.equal(direct.significator, "B");
  assert.equal(converse.promissor, "B");
  assert.equal(converse.significator, "A");
  assert.ok(Math.abs(direct.directionalArc - (-135)) < 1e-10);
  assert.ok(Math.abs(converse.directionalArc - (-45)) < 1e-10);

  for (const candidate of [direct, converse]) {
    const arcLabel = candidate.directionalArc.toFixed(5) + "°";
    assert.ok(report.chartHtml.includes(arcLabel),
      "the diagnostic chart must render the candidate's exact arc");
    assert.ok(report.chartHtml.includes(candidate.promissor));
    assert.ok(report.chartHtml.includes(candidate.significator));
    assert.ok(report.chartHtml.includes("Движение: " + candidate.motion));
    assert.equal(candidate.interpretation.title,
      candidate.promissor + " → " + candidate.significator);
    assert.equal(candidate.interpretation.arc, arcLabel);
    assert.equal(candidate.interpretation.motion, candidate.motion);
    assert.equal(candidate.interpretation.branch, candidate.aspectOrientation);
  }
  assert.match(direct.interpretation.explanation, /дата не назначена/);
  assert.match(direct.dateProjection.reason, /negative-arc-is-not-assumed-to-be-direct/);
  assert.match(converse.interpretation.explanation, /перестановкой промиссора и сигнификатора/);
});
