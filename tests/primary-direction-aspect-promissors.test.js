import test from "node:test";
import assert from "node:assert/strict";
import { buildZodiacalAspectPromissors } from "../src/primary-direction-aspect-promissors.js";

const promissor = { name: "Mars", longitude: 350, latitude: 1.5 };

test("builds both zodiacal aspect rays and wraps longitude at 0 degrees", () => {
  const result = buildZodiacalAspectPromissors({
    promissor, obliquity: 23.4,
    aspects: [{ name: "sextile", angle: 60 }]
  });
  assert.equal(result.length, 2);
  assert.deepEqual(result.map(item => item.eclipticLongitude), [290, 50]);
  assert.deepEqual(result.map(item => item.side), ["minus", "plus"]);
  assert.ok(result.every(item => Number.isFinite(item.rightAscension)));
});

test("conjunction and opposition produce one point, not duplicate rays", () => {
  const result = buildZodiacalAspectPromissors({
    promissor, obliquity: 23.4,
    aspects: [{ name: "conjunction", angle: 0 }, { name: "opposition", angle: 180 }]
  });
  assert.equal(result.length, 2);
  assert.deepEqual(result.map(item => item.eclipticLongitude), [350, 170]);
  assert.ok(result.every(item => item.side === "single"));
});

test("supports zero latitude and explicitly retained promissor latitude", () => {
  const zero = buildZodiacalAspectPromissors({
    promissor, obliquity: 23.4, aspects: [{ name: "square", angle: 90 }]
  });
  const retained = buildZodiacalAspectPromissors({
    promissor, obliquity: 23.4, latitudeMode: "promissor",
    aspects: [{ name: "square", angle: 90 }]
  });
  assert.ok(zero.every(item => item.eclipticLatitude === 0));
  assert.ok(retained.every(item => item.eclipticLatitude === 1.5));
  assert.notEqual(zero[0].declination, retained[0].declination);
});

test("rejects malformed aspect definitions and missing retained latitude", () => {
  assert.throws(() => buildZodiacalAspectPromissors({
    promissor, obliquity: 23.4, aspects: [{ name: "bad", angle: 200 }]
  }), /аспект/);
  assert.throws(() => buildZodiacalAspectPromissors({
    promissor: { name: "Mars", longitude: 10 }, obliquity: 23.4,
    latitudeMode: "promissor", aspects: [{ name: "square", angle: 90 }]
  }), /широт/);
});
