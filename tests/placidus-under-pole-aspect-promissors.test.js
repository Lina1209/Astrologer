import test from "node:test";
import assert from "node:assert/strict";
import {
  calculatePlacidusUnderPoleAspectDirection,
  calculatePlacidusUnderPoleAspectClassicalConverse
} from "../src/placidus-under-pole-aspect-promissors.js";
import { calculatePlacidusUnderPoleSignificator } from "../src/placidus-under-pole.js";
import { calculatePlacidusUnderPoleZodiacalDirection } from "../src/placidus-under-pole-direction.js";

const close = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);
const base = {
  significator: { rightAscension: 100, declination: 10 },
  promissorLongitude: 40,
  aspectAngle: 60,
  aspectSide: "dexter",
  obliquity: 23.4392911,
  geographicLatitude: 35,
  rightAscensionMC: 130
};

function independentEquatorial(longitude, epsilon) {
  const l = longitude * Math.PI / 180, e = epsilon * Math.PI / 180;
  const x = Math.cos(l);
  const y = Math.sin(l) * Math.cos(e);
  const z = Math.sin(l) * Math.sin(e);
  return {
    rightAscension: (Math.atan2(y, x) * 180 / Math.PI + 360) % 360,
    declination: Math.asin(z) * 180 / Math.PI
  };
}

test("dexter is the clockwise (minus-longitude) zodiacal ray; conversion is independently checked", () => {
  const result = calculatePlacidusUnderPoleAspectDirection(base);
  assert.equal(result.status, "ok");
  assert.equal(result.aspectPoint.aspectSide, "dexter");
  assert.equal(result.aspectPoint.eclipticLongitude, 340);
  const independent = independentEquatorial(340, base.obliquity);
  close(result.aspectPoint.rightAscension, independent.rightAscension);
  close(result.aspectPoint.declination, independent.declination);
  assert.equal(result.aspectPoint.eclipticLatitude, 0);
  assert.equal(result.direction, "direct");
  assert.ok(Number.isFinite(result.arc));
});

test("sinister is the counter-clockwise (plus-longitude) zodiacal ray", () => {
  const result = calculatePlacidusUnderPoleAspectDirection({
    ...base, aspectSide: "sinister"
  });
  assert.equal(result.status, "ok");
  assert.equal(result.aspectPoint.eclipticLongitude, 100);
});

test("all five classical major aspect angles are accepted with correct ray multiplicity", () => {
  for (const angle of [0, 60, 90, 120, 180]) {
    const sides = angle === 0 || angle === 180 ? ["single"] : ["dexter", "sinister"];
    for (const side of sides) {
      const result = calculatePlacidusUnderPoleAspectDirection({
        ...base, aspectAngle: angle, aspectSide: side
      });
      assert.ok(["ok", "unsupported-circumpolar", "unsupported-grazing",
        "unsupported-horizon-boundary", "unsupported-meridian-boundary"].includes(result.status));
      assert.ok(result.aspectPoint);
      if (result.status !== "ok") assert.equal(result.arc, null);
    }
  }
});

test("opposition's unique ray is 180 degrees from the natal promissor", () => {
  const result = calculatePlacidusUnderPoleAspectDirection({
    ...base, promissorLongitude: 263 + 25 / 60,
    aspectAngle: 180, aspectSide: "single"
  });
  close(result.aspectPoint.eclipticLongitude, 83 + 25 / 60, 1e-10);
  assert.equal(result.aspectPoint.signedLongitudeOffset, 180);
  const independent = independentEquatorial(83 + 25 / 60, base.obliquity);
  close(result.aspectPoint.rightAscension, independent.rightAscension);
  close(result.aspectPoint.declination, independent.declination);
});

test("direct aspect wrapper equals independently assembled pole plus pair-kernel calls", () => {
  const result = calculatePlacidusUnderPoleAspectDirection(base);
  const pole = calculatePlacidusUnderPoleSignificator({
    significator: base.significator,
    geographicLatitude: base.geographicLatitude,
    rightAscensionMC: base.rightAscensionMC
  });
  const pair = calculatePlacidusUnderPoleZodiacalDirection({
    significator: base.significator,
    promissor: result.aspectPoint,
    significatorPole: pole.pole,
    rightAscensionMC: base.rightAscensionMC
  });
  assert.equal(result.status, pair.status);
  assert.equal(result.arc, pair.arc);
  assert.equal(result.significatorPole, pole.pole);
});

test("classical converse fixes the aspect point and recalculates its own pole", () => {
  const result = calculatePlacidusUnderPoleAspectClassicalConverse(base);
  assert.equal(result.direction, "classical-converse");
  assert.equal(result.converseConvention, "classical-role-exchange");
  assert.deepEqual(result.exchangedRoles.significator, result.aspectPoint);
  assert.deepEqual(result.exchangedRoles.promissor, base.significator);
  const pole = calculatePlacidusUnderPoleSignificator({
    significator: result.aspectPoint,
    geographicLatitude: base.geographicLatitude,
    rightAscensionMC: base.rightAscensionMC
  });
  assert.equal(result.significatorPole, pole.pole);
  const pair = calculatePlacidusUnderPoleZodiacalDirection({
    significator: result.aspectPoint,
    promissor: base.significator,
    significatorPole: pole.pole,
    rightAscensionMC: base.rightAscensionMC
  });
  assert.equal(result.arc, pair.arc);
});

test("converse is not represented as a negated direct arc", () => {
  const direct = calculatePlacidusUnderPoleAspectDirection(base);
  const converse = calculatePlacidusUnderPoleAspectClassicalConverse(base);
  assert.equal(direct.status, "ok");
  assert.equal(converse.status, "ok");
  assert.notEqual(converse.arc, (360 - direct.arc) % 360);
});

test("aspect point at meridian boundary or unsupported geometry yields no fabricated arc", () => {
  const boundary = calculatePlacidusUnderPoleAspectDirection({
    ...base,
    significator: { rightAscension: 130, declination: 10 },
    rightAscensionMC: 130
  });
  assert.equal(boundary.status, "unsupported-meridian-boundary");
  assert.equal(boundary.arc, null);

  const converseUnsupported = calculatePlacidusUnderPoleAspectClassicalConverse({
    ...base,
    aspectAngle: 0,
    aspectSide: "single",
    promissorLongitude: 90,
    geographicLatitude: 70,
    rightAscensionMC: 0,
    significator: { rightAscension: 20, declination: 10 }
  });
  assert.notEqual(converseUnsupported.status, "ok");
  assert.equal(converseUnsupported.arc, null);
});

test("requires an explicit dexter/sinister side and unique conjunction/opposition ray", () => {
  assert.throws(() => calculatePlacidusUnderPoleAspectDirection({
    ...base, aspectSide: "minus"
  }), /dexter или sinister/);
  assert.throws(() => calculatePlacidusUnderPoleAspectDirection({
    ...base, aspectAngle: 0, aspectSide: "dexter"
  }), /единственный луч/);
  assert.throws(() => calculatePlacidusUnderPoleAspectDirection({
    ...base, aspectAngle: 180, aspectSide: "sinister"
  }), /единственный луч/);
});


test("handles southern latitude, negative declination and RA wraparound without sign loss", () => {
  const result = calculatePlacidusUnderPoleAspectDirection({
    significator: { rightAscension: 355, declination: -12 },
    promissorLongitude: 5,
    aspectAngle: 60,
    aspectSide: "sinister",
    obliquity: 23.4392911,
    geographicLatitude: -32,
    rightAscensionMC: 345
  });
  assert.ok(["ok", "unsupported-circumpolar", "unsupported-grazing",
    "unsupported-horizon-boundary", "unsupported-meridian-boundary"].includes(result.status));
  assert.equal(result.aspectPoint.eclipticLongitude, 65);
  assert.ok(Number.isFinite(result.aspectPoint.rightAscension));
  assert.ok(Number.isFinite(result.aspectPoint.declination));
  if (result.status !== "ok") assert.equal(result.arc, null);
});



test("Sepharial Ruskin converse conjunction uses Saturn's actual natal latitude and independently recomputes Saturn's pole", () => {
  // Source inputs: Sepharial, Directional Astrology (1921), ch. II, p. 12
  // and ch. XI, p. 80. The book prints Saturn's actual RA/declination and
  // ecliptic latitude, and says the converse Sun/Saturn direction requires
  // Saturn's own pole. It does not print the final PUP converse arc.
  const sun = { rightAscension: 321 + 12 / 60, declination: -(15 + 13 / 60) };
  const saturn = { rightAscension: 348 + 54 / 60, declination: -(6 + 54 / 60) };
  const input = {
    significator: sun,
    promissorLongitude: 347 + 6 / 60,
    promissorCoordinates: saturn,
    aspectAngle: 0,
    aspectSide: "single",
    obliquity: 23 + 27 / 60,
    geographicLatitude: 51.5,
    rightAscensionMC: 249 + 56 / 60
  };

  const D = Math.PI / 180, R = 180 / Math.PI;
  const norm = x => ((x % 360) + 360) % 360;
  const signed = x => ((x + 540) % 360) - 180;
  const phi = input.geographicLatitude * D;
  const delta = saturn.declination * D;
  const hourAngle = signed(saturn.rightAscension - input.rightAscensionMC);
  const sinAltitude = Math.sin(phi) * Math.sin(delta) +
    Math.cos(phi) * Math.cos(delta) * Math.cos(hourAngle * D);
  const altitude = Math.asin(sinAltitude) * R;
  const ad = Math.asin(Math.tan(phi) * Math.tan(delta)) * R;
  const semiArc = altitude > 0 ? 90 + ad : 90 - ad;
  const meridianDistance = altitude > 0
    ? Math.abs(hourAngle)
    : Math.abs(signed(saturn.rightAscension - norm(input.rightAscensionMC + 180)));
  const proportionalAD = meridianDistance * ad / semiArc;
  const independentPole = Math.atan(
    Math.sin(proportionalAD * D) / Math.tan(delta)
  ) * R;
  const underPoleAD = point => Math.asin(
    Math.tan(independentPole * D) * Math.tan(point.declination * D)
  ) * R;
  const saturnOA = norm(saturn.rightAscension - underPoleAD(saturn));
  const sunOA = norm(sun.rightAscension - underPoleAD(sun));
  const independentArc = Math.abs(signed(saturnOA - sunOA));

  const result = calculatePlacidusUnderPoleAspectClassicalConverse(input);
  assert.equal(result.status, "ok");
  assert.equal(result.conversePoleBasis, "natal-promissor-actual-coordinates");
  assert.deepEqual(result.exchangedRoles.significator, {
    ...saturn, projection: "natal-planet-actual-coordinates"
  });
  close(result.significatorPole, independentPole, 1e-9);
  close(result.arc, independentArc, 1e-9);
  close(result.significatorPole, 45.93, 0.02);
  close(result.arc, 18.56, 0.03);

  // If the natal planet's latitude is discarded and the zodiacal degree
  // is used as the new fixed point, the result materially changes.
  const zeroLatitudeFallback = calculatePlacidusUnderPoleAspectClassicalConverse({
    ...input, promissorCoordinates: undefined
  });
  assert.equal(zeroLatitudeFallback.status, "ok");
  assert.ok(Math.abs(result.arc - zeroLatitudeFallback.arc) > 2.5);
});
