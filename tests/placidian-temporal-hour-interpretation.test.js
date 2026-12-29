import test from "node:test";
import assert from "node:assert/strict";
import { calculatePlacidianCrossHorizonTemporalHourArc } from "../src/placidian-temporal-hour.js";
import { explainPlacidianTemporalHourResult } from "../src/placidian-temporal-hour-interpretation.js";

const input = {
  promissorSemiArcDeg: 83 + 3 / 60 + 57 / 3600,
  promissorMeridianDistanceDeg: 56 + 19 / 60 + 31 / 3600,
  promissorSide: "day",
  significatorSemiArcDeg: 72 + 17 / 60 + 39 / 3600,
  significatorMeridianDistanceDeg: 54 + 7 / 60 + 41 / 3600,
  significatorSide: "night"
};

test("explanation is tied to exact temporal-hour calculation values", () => {
  const calculation = calculatePlacidianCrossHorizonTemporalHourArc(input);
  const explanation = explainPlacidianTemporalHourResult(calculation);
  assert.equal(explanation.rows.length, 7);
  assert.equal(explanation.rows[0].value, calculation.promissorTemporalHour);
  assert.equal(explanation.rows[3].value, calculation.significatorHourlyDistance);
  assert.equal(explanation.rows[6].value, calculation.directionalArcMagnitude);
  assert.match(explanation.conclusion, /51,098217°/);
  assert.match(explanation.conclusion, /дата не определены/);
});

test("does not invent an interpretation for unsupported or missing calculations", () => {
  assert.throws(() => explainPlacidianTemporalHourResult(null), /успешный расчёт/);
  assert.throws(() => explainPlacidianTemporalHourResult({status:"unsupported"}), /успешный расчёт/);
});
