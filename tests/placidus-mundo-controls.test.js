import test from "node:test";
import assert from "node:assert/strict";
import { scaleMundoCuspalDistance } from "../src/placidus-mundo.js";

test("reproduces the published King Edward VII Venus–Moon Mundo proportional-distance control", () => {
  // Regulus Astrology, Technical Notes on Primary Directions, pp. 11–12.
  // Published inputs: Moon cuspal distance 24.34 RA°, Moon DSA 85.45°,
  // Venus DSA 82.45°. The source reports 23.48 RA° (two significant digits).
  // This expected value is transcribed from the publication, not generated
  // by the production helper.
  const result = scaleMundoCuspalDistance({
    significatorCuspalDistance: 24.34,
    significatorSemiArc: 85.45,
    promissorSemiArc: 82.45
  });
  assert.ok(Math.abs(result - 23.48) < 0.01);
});

test("scales proportionally and preserves zero cuspal distance", () => {
  assert.equal(scaleMundoCuspalDistance({
    significatorCuspalDistance: 0,
    significatorSemiArc: 85,
    promissorSemiArc: 80
  }), 0);
  assert.equal(scaleMundoCuspalDistance({
    significatorCuspalDistance: 10,
    significatorSemiArc: 80,
    promissorSemiArc: 80
  }), 10);
});

test("rejects invalid or zero semi-arcs rather than dividing by zero", () => {
  for (const input of [
    { significatorCuspalDistance: 1, significatorSemiArc: 0, promissorSemiArc: 80 },
    { significatorCuspalDistance: -1, significatorSemiArc: 80, promissorSemiArc: 80 },
    { significatorCuspalDistance: 1, significatorSemiArc: 80, promissorSemiArc: 0 },
    { significatorCuspalDistance: NaN, significatorSemiArc: 80, promissorSemiArc: 80 }
  ]) {
    assert.throws(() => scaleMundoCuspalDistance(input));
  }
});
