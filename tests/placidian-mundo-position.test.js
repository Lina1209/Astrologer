import test from "node:test";
import assert from "node:assert/strict";
import {
  calculatePlacidianMundoPosition,
  calculatePlacidianMundoInverse,
  calculatePlacidianMundoConjunction
} from "../src/placidian-mundo-position.js";

const angleError = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

test("equatorial zero-declination points preserve RA on the mundane equator", () => {
  for (const rightAscension of [0, 35, 100, 179, 220, 315]) {
    const result = calculatePlacidianMundoPosition({
      rightAscension, declination: 0, ramc: 100, geographicLatitude: 0
    });
    assert.equal(result.status, "solved");
    assert.ok(angleError(result.mundaneRightAscension, rightAscension) < 1e-9);
    const inverse = calculatePlacidianMundoInverse({
      mundaneRightAscension: result.mundaneRightAscension,
      declination: 0, ramc: 100, geographicLatitude: 0
    });
    assert.equal(inverse.status, "solved");
    assert.ok(angleError(inverse.rightAscension, rightAscension) < 1e-9);
  }
});

test("forward and inverse transformations round-trip above and below the horizon", () => {
  const cases = [
    { rightAscension: 130, declination: 20, ramc: 100, geographicLatitude: 51.5 },
    { rightAscension: 170, declination: 20, ramc: 100, geographicLatitude: 51.5 },
    { rightAscension: 250, declination: 20, ramc: 100, geographicLatitude: 51.5 },
    { rightAscension: 300, declination: -12, ramc: 100, geographicLatitude: 51.5 },
    { rightAscension: 25, declination: 12, ramc: 350, geographicLatitude: -33.9 },
    { rightAscension: 210, declination: -12, ramc: 350, geographicLatitude: -33.9 }
  ];
  for (const input of cases) {
    const forward = calculatePlacidianMundoPosition(input);
    assert.equal(forward.status, "solved", JSON.stringify(input));
    const inverse = calculatePlacidianMundoInverse({
      mundaneRightAscension: forward.mundaneRightAscension,
      declination: input.declination,
      ramc: input.ramc,
      geographicLatitude: input.geographicLatitude
    });
    assert.equal(inverse.status, "solved", JSON.stringify(input));
    assert.ok(angleError(inverse.rightAscension, input.rightAscension) < 1e-8,
      JSON.stringify({ input, forward, inverse }));
  }
});

test("mundane conjunction returns zero arc for coincident identical equatorial points", () => {
  const result = calculatePlacidianMundoConjunction({
    significatorRightAscension: 220,
    significatorDeclination: 0,
    promissorRightAscension: 220,
    promissorDeclination: 0,
    ramc: 100,
    geographicLatitude: 0
  });
  assert.equal(result.status, "solved");
  assert.ok(Math.abs(result.directionalArc) < 1e-9);
});

test("circumpolar geometry is explicit and never produces a fabricated position", () => {
  const result = calculatePlacidianMundoPosition({
    rightAscension: 10,
    declination: 75,
    ramc: 100,
    geographicLatitude: 60
  });
  assert.equal(result.status, "circumpolar-above");
  assert.equal(result.mundaneRightAscension, null);
});

test("invalid direction convention is rejected", () => {
  assert.throws(() => calculatePlacidianMundoConjunction({
    significatorRightAscension: 10,
    significatorDeclination: 0,
    promissorRightAscension: 20,
    promissorDeclination: 0,
    ramc: 0,
    geographicLatitude: 0,
    direction: "sideways"
  }), /direct или converse/);
});

test("mundane aspect direction uses the significator's mundane position and both aspect branches", async () => {
  const { calculatePlacidianMundoAspectDirection } = await import("../src/placidian-mundo-position.js");
  const common = {
    significatorRightAscension: 220,
    significatorDeclination: 0,
    promissorRightAscension: 20,
    promissorDeclination: 0,
    ramc: 100,
    geographicLatitude: 0,
    aspectAngle: 90
  };
  const forward = calculatePlacidianMundoAspectDirection({
    ...common, aspectOrientation: "forward", direction: "direct"
  });
  const backward = calculatePlacidianMundoAspectDirection({
    ...common, aspectOrientation: "backward", direction: "direct"
  });
  const converse = calculatePlacidianMundoAspectDirection({
    ...common, aspectOrientation: "forward", direction: "converse"
  });
  assert.equal(forward.status, "solved");
  assert.equal(backward.status, "solved");
  assert.equal(forward.aspectPointMundaneRightAscension, 310);
  assert.equal(backward.aspectPointMundaneRightAscension, 130);
  assert.ok(Math.abs(forward.promissorEndpointRightAscension - 310) < 1e-9);
  assert.ok(Math.abs(backward.promissorEndpointRightAscension - 130) < 1e-9);
  assert.ok(Math.abs(forward.directionalArc - 70) < 1e-9);
  assert.ok(Math.abs(backward.directionalArc + 110) < 1e-9);
  assert.ok(Math.abs(converse.directionalArc + forward.directionalArc) < 1e-9);
});

test("mundane aspect endpoint is inverse-transformed on the promissor's own declination", async () => {
  const { calculatePlacidianMundoAspectDirection } = await import("../src/placidian-mundo-position.js");
  const input = {
    significatorRightAscension: 145,
    significatorDeclination: 18,
    promissorRightAscension: 210,
    promissorDeclination: -7,
    ramc: 100,
    geographicLatitude: 51.5,
    aspectAngle: 60,
    aspectOrientation: "forward",
    direction: "direct"
  };
  const result = calculatePlacidianMundoAspectDirection(input);
  assert.equal(result.status, "solved");
  assert.equal(result.endpoint.declination, input.promissorDeclination);
  assert.equal(result.aspectPointMundaneRightAscension,
    (result.significator.mundaneRightAscension + 60) % 360);
  assert.ok(Number.isFinite(result.promissorEndpointRightAscension));
  assert.ok(Number.isFinite(result.directionalArc));
});

test("mundane aspect direction rejects invalid angles and branches", async () => {
  const { calculatePlacidianMundoAspectDirection } = await import("../src/placidian-mundo-position.js");
  const common = {
    significatorRightAscension: 220,
    significatorDeclination: 0,
    promissorRightAscension: 20,
    promissorDeclination: 0,
    ramc: 100,
    geographicLatitude: 0,
    aspectAngle: 90
  };
  assert.throws(() => calculatePlacidianMundoAspectDirection({ ...common, aspectAngle: 181 }), /от 0° до 180°/);
  assert.throws(() => calculatePlacidianMundoAspectDirection({ ...common, aspectOrientation: "dexter" }), /forward или backward/);
});

