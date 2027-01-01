import test from "node:test";
import assert from "node:assert/strict";
import { scaleMundoCuspalDistance, calculatePlacidianMundoDirection, calculatePlacidianMundoPlanetPair } from "../src/placidus-mundo.js";
import { calculatePlanetSpecificMundoCusps } from "../src/placidus-mundo-cusps.js";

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


test("reproduces the published King Edward VII direct Venus-to-Moon Mundo arc", () => {
  // Regulus Astrology, Technical Notes on Primary Directions, p. 12.
  // Published spreadsheet values are rounded/truncated at intermediate steps:
  // Venus cusp anchor 155.47 RA°, Venus RA 198.39°, final arc 19.42867°.
  const result = calculatePlacidianMundoDirection({
    significatorCuspalDistance: 24.34,
    significatorSemiArc: 85.45,
    promissorSemiArc: 82.45,
    promissorCuspalAnchorRightAscension: 155.47,
    promissorRightAscension: 198.39,
    semiArcType: "diurnal",
    cuspDistanceDirection: "forward",
    direction: "direct"
  });
  assert.equal(result.status, "ok");
  assert.equal(result.semiArcType, "diurnal");
  assert.ok(Math.abs(result.promissorTargetCuspalDistance - 23.48546518431831) < 1e-10);
  assert.ok(Math.abs(result.promissorTargetRightAscension - 178.9554651843183) < 1e-10);
  // The published worksheet reports 19.42867° after its displayed
  // intermediate rounding; the unrounded inputs yield 19.43453°.
  assert.ok(Math.abs(result.directionalArc - 19.42867) < 0.01);
});

test("converse reverses the measured RA arc without changing the proportional target", () => {
  const input = {
    significatorCuspalDistance: 24.34,
    significatorSemiArc: 85.45,
    promissorSemiArc: 82.45,
    promissorCuspalAnchorRightAscension: 155.47,
    promissorRightAscension: 198.39,
    semiArcType: "diurnal",
    cuspDistanceDirection: "forward"
  };
  const direct = calculatePlacidianMundoDirection({ ...input, direction: "direct" });
  const converse = calculatePlacidianMundoDirection({ ...input, direction: "converse" });
  assert.equal(converse.promissorTargetRightAscension, direct.promissorTargetRightAscension);
  assert.ok(Math.abs(direct.directionalArc + converse.directionalArc - 360) < 1e-10);
});

test("rejects a significator distance outside its selected semi-arc", () => {
  assert.throws(() => calculatePlacidianMundoDirection({
    significatorCuspalDistance: 90,
    significatorSemiArc: 85,
    promissorSemiArc: 82,
    promissorCuspalAnchorRightAscension: 155,
    promissorRightAscension: 198,
    semiArcType: "diurnal"
  }));
});


import { calculatePlacidianMundoPlanetPair } from "../src/placidus-mundo.js";

test("planet-pair wrapper derives each body's own cusp anchor before scaling", () => {
  const common = {
    rightAscensionOfMC: 155.47,
    geographicLatitude: 51.533333,
    cuspNumber: 11,
    semiArcType: "diurnal",
    cuspDistanceDirection: "forward",
    direction: "direct"
  };
  const sigCusps = calculatePlanetSpecificMundoCusps({
    rightAscensionOfMC: common.rightAscensionOfMC,
    declination: 18.25,
    geographicLatitude: common.geographicLatitude
  });
  const promCusps = calculatePlanetSpecificMundoCusps({
    rightAscensionOfMC: common.rightAscensionOfMC,
    declination: 18.25,
    geographicLatitude: common.geographicLatitude
  });
  const result = calculatePlacidianMundoPlanetPair({
    ...common,
    significatorRightAscension: (sigCusps.cusps[11] + 12) % 360,
    significatorDeclination: 18.25,
    promissorRightAscension: (promCusps.cusps[11] + 20) % 360,
    promissorDeclination: 18.25
  });
  assert.equal(result.status, "ok");
  assert.equal(result.cuspNumber, 11);
  assert.ok(Math.abs(result.significatorCuspalDistance - 12) < 1e-9);
  assert.ok(Math.abs(result.promissorTargetCuspalDistance - 12) < 1e-9);
  assert.ok(Math.abs(result.directionalArc - 8) < 1e-9);
  assert.equal(result.significatorCuspalAnchorRightAscension, result.promissorCuspalAnchorRightAscension);
});

test("planet-pair wrapper uses different individual anchors for different declinations", () => {
  const result = calculatePlacidianMundoPlanetPair({
    rightAscensionOfMC: 155.47,
    geographicLatitude: 51.533333,
    significatorRightAscension: 220,
    significatorDeclination: 18.25,
    promissorRightAscension: 240,
    promissorDeclination: -5.75,
    cuspNumber: 11,
    semiArcType: "diurnal",
    cuspDistanceDirection: "forward"
  });
  assert.equal(result.status, "ok");
  assert.notEqual(
    result.significatorCuspalAnchorRightAscension,
    result.promissorCuspalAnchorRightAscension
  );
  assert.notDeepEqual(result.significatorCuspSet, result.promissorCuspSet);
});

test("planet-pair wrapper refuses circumpolar geometry and invalid cusp numbers", () => {
  const common = {
    rightAscensionOfMC: 20,
    geographicLatitude: 60,
    significatorRightAscension: 30,
    significatorDeclination: 70,
    promissorRightAscension: 40,
    promissorDeclination: 10,
    cuspNumber: 11,
    semiArcType: "diurnal"
  };
  const unsupported = calculatePlacidianMundoPlanetPair(common);
  assert.equal(unsupported.status, "unsupported-cusp-geometry");
  assert.equal(unsupported.directionalArc, null);
  assert.throws(() => calculatePlacidianMundoPlanetPair({ ...common, cuspNumber: 13 }), /от 1 до 12/);
});
