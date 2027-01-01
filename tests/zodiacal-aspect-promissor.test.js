import test from "node:test";
import assert from "node:assert/strict";
import { calculateZodiacalAspectPromissor } from "../src/zodiacal-aspect-promissor.js";

test("constructs dexter and sinister aspect points on opposite longitude branches", () => {
  const base = { promissorLongitude: 10, aspect: "sextile" };
  const dexter = calculateZodiacalAspectPromissor({ ...base, orientation: "dexter" });
  const sinister = calculateZodiacalAspectPromissor({ ...base, orientation: "sinister" });
  assert.equal(dexter.aspectPointLongitude, 310);
  assert.equal(sinister.aspectPointLongitude, 70);
  assert.equal(dexter.aspectPointLatitude, 0);
  assert.equal(sinister.aspectPointLatitude, 0);
});

test("wraps aspect longitudes at 0/360 and treats opposition as a single point", () => {
  const wrapped = calculateZodiacalAspectPromissor({
    promissorLongitude: 350, aspect: "trine", orientation: "sinister"
  });
  assert.equal(wrapped.aspectPointLongitude, 110);
  const opposition = calculateZodiacalAspectPromissor({
    promissorLongitude: 350, aspect: "opposition"
  });
  assert.equal(opposition.aspectPointLongitude, 170);
  assert.equal(opposition.orientation, "none");
});

test("zero and promissor latitude modes produce distinct equatorial coordinates", () => {
  const input = {
    promissorLongitude: 72.5, promissorLatitude: -7.25,
    aspect: "square", orientation: "dexter", obliquity: 23.4
  };
  const zero = calculateZodiacalAspectPromissor({ ...input, latitudeMode: "zero" });
  const full = calculateZodiacalAspectPromissor({ ...input, latitudeMode: "promissor" });
  assert.equal(zero.aspectPointLatitude, 0);
  assert.equal(full.aspectPointLatitude, -7.25);
  assert.notEqual(zero.rightAscension, full.rightAscension);
  assert.notEqual(zero.declination, full.declination);
});

test("equatorial conversion is consistent with the shared ecliptic conversion helper", () => {
  const result = calculateZodiacalAspectPromissor({
    promissorLongitude: 40, aspect: "sextile", orientation: "sinister",
    latitudeMode: "promissor", promissorLatitude: 4.5, obliquity: 23.4
  });
  const lambda = 100 * Math.PI / 180;
  const beta = 4.5 * Math.PI / 180;
  const epsilon = 23.4 * Math.PI / 180;
  const x = Math.cos(beta) * Math.cos(lambda);
  const y = Math.cos(beta) * Math.sin(lambda) * Math.cos(epsilon) -
    Math.sin(beta) * Math.sin(epsilon);
  const z = Math.sin(beta) * Math.cos(epsilon) +
    Math.cos(beta) * Math.sin(lambda) * Math.sin(epsilon);
  const ra = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  const dec = Math.asin(z) * 180 / Math.PI;
  assert.ok(Math.abs(result.rightAscension - ra) < 1e-10);
  assert.ok(Math.abs(result.declination - dec) < 1e-10);
});

test("rejects ambiguous orientation, invalid geometry and unsupported latitude modes", () => {
  assert.throws(() => calculateZodiacalAspectPromissor({
    promissorLongitude: 10, aspect: "square"
  }), /dexter или sinister/);
  assert.throws(() => calculateZodiacalAspectPromissor({
    promissorLongitude: 10, aspect: "opposition", orientation: "dexter"
  }), /none/);
  assert.throws(() => calculateZodiacalAspectPromissor({
    promissorLongitude: 360, aspect: "conjunction"
  }), /диапазоне/);
  assert.throws(() => calculateZodiacalAspectPromissor({
    promissorLongitude: 10, aspect: "unknown"
  }), /угол аспекта/);
  assert.throws(() => calculateZodiacalAspectPromissor({
    promissorLongitude: 10, aspect: "trine", orientation: "sinister", latitudeMode: "morinus"
  }), /широты луча/);
});
