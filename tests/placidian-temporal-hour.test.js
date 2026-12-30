import test from "node:test";
import assert from "node:assert/strict";
import { calculatePlacidianCrossHorizonTemporalHourArc } from "../src/placidian-temporal-hour.js";

const morinusControl = {
  // Fiorello (2009), Marrazzo chart: Saturn sextile as promissor,
  // Sun as significator; speculum values transcribed from the article.
  promissorSemiArcDeg: 83 + 3 / 60 + 57 / 3600,
  promissorMeridianDistanceDeg: 56 + 19 / 60 + 31 / 3600,
  promissorSide: "day",
  significatorSemiArcDeg: 72 + 17 / 60 + 39 / 3600,
  significatorMeridianDistanceDeg: 54 + 7 / 60 + 41 / 3600,
  significatorSide: "night"
};

test("reproduces Fiorello/Morinus cross-horizon temporal-hour control", () => {
  const result = calculatePlacidianCrossHorizonTemporalHourArc(morinusControl);
  assert.equal(result.status, "ok");
  assert.ok(Math.abs(result.promissorTemporalHour - 13.844305555555556) < 1e-12);
  assert.ok(Math.abs(result.promissorHourlyDistance - 4.068479820222915) < 1e-12);
  assert.ok(Math.abs(result.oppositeTemporalHour - 16.155694444444444) < 1e-12);
  assert.ok(Math.abs(result.significatorTemporalHour - 12.049027777777777) < 1e-12);
  assert.ok(Math.abs(result.significatorHourlyDistance - 4.49231726856708) < 1e-12);
  assert.ok(Math.abs(result.arcToHorizon - 26.74055555555556) < 1e-9);
  assert.ok(Math.abs(result.arcFromHorizon - 24.357661528195656) < 1e-9);
  assert.ok(Math.abs(result.directionalArcMagnitude - 51.0982170837512) < 1e-9);
  assert.equal(result.arcSign, null);
  assert.equal(result.date, null);
});

test("supports the reverse horizon-side crossing without assigning a direction sign", () => {
  const result = calculatePlacidianCrossHorizonTemporalHourArc({
    ...morinusControl,
    promissorSide: "night",
    significatorSide: "day"
  });
  assert.equal(result.status, "ok");
  assert.equal(result.promissorSide, "night");
  assert.equal(result.significatorSide, "day");
  assert.ok(result.directionalArcMagnitude > 0);
  assert.equal(result.arcSign, null);
});

test("rejects missing side, same-side points, and invalid speculum geometry", () => {
  assert.throws(() => calculatePlacidianCrossHorizonTemporalHourArc({
    ...morinusControl, promissorSide: "unknown"
  }), /сторону/);
  assert.throws(() => calculatePlacidianCrossHorizonTemporalHourArc({
    ...morinusControl, significatorSide: "day"
  }), /разные стороны/);
  assert.throws(() => calculatePlacidianCrossHorizonTemporalHourArc({
    ...morinusControl, promissorSemiArcDeg: 0
  }), /Полу́дуга промиссора/);
  assert.throws(() => calculatePlacidianCrossHorizonTemporalHourArc({
    ...morinusControl, significatorMeridianDistanceDeg: 80
  }), /Меридианное расстояние сигнификатора/);
});
