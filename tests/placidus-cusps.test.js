import test from "node:test";
import assert from "node:assert/strict";
import { calculatePlacidusIntermediateCusps } from "../src/placidus-cusps.js";

const base = { localSiderealTime: 0, geographicLatitude: 0, obliquity: 23.4392911, samples: 2880 };

test("solves four intermediate cusps on the equator", () => {
  const result = calculatePlacidusIntermediateCusps(base);
  assert.equal(result.status, "solved");
  for (const house of [2, 3, 5, 6, 8, 9, 11, 12]) {
    assert.ok(Number.isFinite(result.cusps[house]), `house ${house}`);
    assert.ok(result.cusps[house] >= 0 && result.cusps[house] < 360);
  }
  for (const [a, b] of [[2, 8], [3, 9], [5, 11], [6, 12]]) {
    if (a === 5 || a === 6) continue;
  }
  assert.ok(Math.abs(((result.cusps[8] - result.cusps[5] + 540) % 360) - 180) < 1e-10);
  assert.ok(Math.abs(((result.cusps[9] - result.cusps[6] + 540) % 360) - 180) < 1e-10);
  assert.ok(Math.abs(((result.cusps[2] - result.cusps[11] + 540) % 360) - 180) < 1e-10);
  assert.ok(Math.abs(((result.cusps[3] - result.cusps[12] + 540) % 360) - 180) < 1e-10);
});

test("reports target temporal fractions for intermediate cusps", () => {
  const result = calculatePlacidusIntermediateCusps({ ...base, geographicLatitude: 35 });
  for (const house of [5, 6, 11, 12]) assert.equal(result.diagnostics[house].status, "solved");
  assert.equal(result.diagnostics[5].targetTemporalFraction, 1 / 3);
  assert.equal(result.diagnostics[6].targetTemporalFraction, 2 / 3);
  assert.equal(result.diagnostics[11].targetTemporalFraction, 1 / 3);
  assert.equal(result.diagnostics[12].targetTemporalFraction, 1 / 6);
});

test("rejects unsupported latitude and invalid search resolution", () => {
  assert.throws(() => calculatePlacidusIntermediateCusps({ ...base, geographicLatitude: 66 }), /широтами/);
  assert.throws(() => calculatePlacidusIntermediateCusps({ ...base, samples: 100 }), /шагов/);
});

test("never fabricates cusps when a unique root is unavailable", () => {
  const result = calculatePlacidusIntermediateCusps({ ...base, geographicLatitude: 65.9, samples: 360 });
  assert.ok(["solved", "incomplete"].includes(result.status));
  if (result.status === "incomplete") assert.equal(result.cusps, null);
});
