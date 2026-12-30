import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calculateSwissGeocentricCartesianIcrfSync } from "../src/swiss-ephemeris.js";

const fixture = JSON.parse(readFileSync(
  new URL("./fixtures/jpl-horizons-minor-body-controls.json", import.meta.url),
  "utf8"
));

const BODY_NAMES = Object.freeze({
  chiron: "Хирон",
  pholus: "Фол",
  ceres: "Церера",
  pallas: "Паллада",
  juno: "Юнона",
  vesta: "Веста"
});

test("Swiss Ephemeris exposes geometric Cartesian ICRS states for all JPL control epochs", async t => {
  assert.equal(fixture.bodies.length, 6);
  assert.equal(fixture.epochs.length, 9);
  const summaries = [];

  for (const body of fixture.bodies) {
    const bodyName = BODY_NAMES[body.key];
    assert.ok(bodyName, "unknown fixture body " + body.key);
    assert.equal(body.vectors.length, fixture.epochs.length);
    const positionResiduals = [];
    const velocityResiduals = [];

    for (const reference of body.vectors) {
      const actual = calculateSwissGeocentricCartesianIcrfSync(reference.utc, bodyName);
      const expected = reference.state;
      const positionResidual = Math.hypot(
        actual.x - expected.x, actual.y - expected.y, actual.z - expected.z
      );
      const velocityResidual = Math.hypot(
        actual.vx - expected.vx, actual.vy - expected.vy, actual.vz - expected.vz
      );
      assert.ok(Number.isFinite(positionResidual), bodyName + " position residual");
      assert.ok(Number.isFinite(velocityResidual), bodyName + " velocity residual");
      assert.ok(Math.abs(actual.jdTT - reference.jdTT) < 1e-8, bodyName + " TT epoch");
      positionResiduals.push(positionResidual);
      velocityResiduals.push(velocityResidual);
      if (body.key === "pholus") {
        t.diagnostic(JSON.stringify({
          body: bodyName,
          utc: reference.utc,
          positionResidualAU: positionResidual,
          velocityResidualAUPerDay: velocityResidual
        }));
      }
    }

    summaries.push({
      body: bodyName,
      positionMaxAU: Math.max(...positionResiduals),
      positionMeanAU: positionResiduals.reduce((a, b) => a + b, 0) / positionResiduals.length,
      velocityMaxAUPerDay: Math.max(...velocityResiduals),
      velocityMeanAUPerDay: velocityResiduals.reduce((a, b) => a + b, 0) / velocityResiduals.length
    });
  }

  t.diagnostic("Observed JPL–Swiss residuals (measurement only; no accuracy threshold is asserted):");
  for (const summary of summaries) t.diagnostic(JSON.stringify(summary));
});
