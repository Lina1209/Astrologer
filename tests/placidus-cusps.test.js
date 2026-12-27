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
  assert.ok(Math.abs(((result.cusps[8] - result.cusps[5] + 360) % 360) - 180) < 1e-10);
  assert.ok(Math.abs(((result.cusps[9] - result.cusps[6] + 360) % 360) - 180) < 1e-10);
  assert.ok(Math.abs(((result.cusps[2] - result.cusps[11] + 360) % 360) - 180) < 1e-10);
  assert.ok(Math.abs(((result.cusps[3] - result.cusps[12] + 360) % 360) - 180) < 1e-10);
});

test("reports target temporal fractions for intermediate cusps", () => {
  const result = calculatePlacidusIntermediateCusps({ ...base, geographicLatitude: 35 });
  for (const house of [5, 6, 11, 12]) assert.equal(result.diagnostics[house].status, "solved");
  assert.equal(result.diagnostics[5].targetTemporalFraction, 1 / 3);
  assert.equal(result.diagnostics[6].targetTemporalFraction, 1 / 6);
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

test("Placidus opposite intermediate cusps are antipodal at several latitudes", () => {
  for (const geographicLatitude of [-55, -20, 0, 20, 55]) {
    const result = calculatePlacidusIntermediateCusps({ localSiderealTime: 73.25, geographicLatitude, obliquity: 23.4392911, samples: 2880 });
    assert.equal(result.status, "solved", "latitude " + geographicLatitude);
    for (const [a, b] of [[2, 11], [3, 12], [8, 5], [9, 6]]) {
      const difference = ((result.cusps[a] - result.cusps[b] + 360) % 360);
      assert.ok(Math.abs(difference - 180) < 1e-9, "houses " + a + "/" + b);
    }
  }
});
