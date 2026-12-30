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

import { placidianAspectRaySemiArc } from "../src/primary-direction-aspect-promissors.js";

test("selects the fixed aspect-ray diurnal semi-arc when it is above horizon", () => {
  const result = placidianAspectRaySemiArc({
    aspectRay: { rightAscension: 0, declination: 10 },
    promissorEquatorial: { declination: 0 },
    geographicLatitude: 40,
    rightAscensionMC: 0
  });
  assert.equal(result.status, "ok");
  assert.equal(result.aspectRaySide, "above-horizon");
  assert.equal(result.selectedSemiArc, "diurnal");
  assert.ok(result.semiArc > 90);
  assert.equal(result.semiArcPoint, "aspect-ray");
  assert.ok(Math.abs(result.promissorAscensionalDifference) < 1e-10);
});

test("selects the fixed aspect-ray nocturnal semi-arc when it is below horizon", () => {
  const result = placidianAspectRaySemiArc({
    aspectRay: { rightAscension: 180, declination: 10 },
    promissorEquatorial: { declination: 0 },
    geographicLatitude: 40,
    rightAscensionMC: 0
  });
  assert.equal(result.status, "ok");
  assert.equal(result.aspectRaySide, "below-horizon");
  assert.equal(result.selectedSemiArc, "nocturnal");
  assert.ok(Math.abs(result.semiArc - (90 - result.ascensionalDifference)) < 1e-10);
  assert.ok(result.semiArc < 90);
});

test("rejects a circumpolar or grazing fixed aspect ray", () => {
  const grazing = placidianAspectRaySemiArc({
    aspectRay: { rightAscension: 0, declination: 45 },
    promissorEquatorial: { declination: 0 },
    geographicLatitude: 45,
    rightAscensionMC: 0
  });
  assert.equal(grazing.status, "unsupported-grazing-aspect-ray");
  assert.equal(grazing.semiArc, null);

  const circumpolar = placidianAspectRaySemiArc({
    aspectRay: { rightAscension: 0, declination: 80 },
    promissorEquatorial: { declination: 0 },
    geographicLatitude: 60,
    rightAscensionMC: 0
  });
  assert.equal(circumpolar.status, "unsupported-circumpolar-aspect-ray");
  assert.equal(circumpolar.semiArc, null);
});

test("does not guess the semi-arc at the horizon or for a circumpolar promissor", () => {
  const boundary = placidianAspectRaySemiArc({
    aspectRay: { rightAscension: 90, declination: 0 },
    promissorEquatorial: { declination: 10 },
    geographicLatitude: 0,
    rightAscensionMC: 0
  });
  assert.equal(boundary.status, "horizon-boundary");
  assert.equal(boundary.semiArc, null);

  const circumpolar = placidianAspectRaySemiArc({
    aspectRay: { rightAscension: 0, declination: 0 },
    promissorEquatorial: { declination: 80 },
    geographicLatitude: 60,
    rightAscensionMC: 0
  });
  assert.equal(circumpolar.status, "unsupported-circumpolar-promissor");
  assert.equal(circumpolar.semiArc, null);
});


test("nocturnal semi-arc is complementary to diurnal semi-arc at zero latitude", () => {
  const result = placidianAspectRaySemiArc({
    aspectRay: { rightAscension: 180, declination: 0 },
    promissorEquatorial: { declination: 0 },
    geographicLatitude: 0, rightAscensionMC: 0
  });
  assert.equal(result.status, "ok");
  assert.equal(result.diurnalSemiArc, 90);
  assert.equal(result.nocturnalSemiArc, 90);
  assert.equal(result.diurnalSemiArc + result.nocturnalSemiArc, 180);
});

test("reports the signed RA offset from MC explicitly, with normalized wraparound", () => {
  const east = placidianAspectRaySemiArc({
    aspectRay: { rightAscension: 350, declination: 0 },
    promissorEquatorial: { declination: 0 },
    geographicLatitude: 40,
    rightAscensionMC: 10
  });
  const west = placidianAspectRaySemiArc({
    aspectRay: { rightAscension: 10, declination: 0 },
    promissorEquatorial: { declination: 0 },
    geographicLatitude: 40,
    rightAscensionMC: 350
  });
  assert.equal(east.rightAscensionOffsetFromMC, -20);
  assert.equal(west.rightAscensionOffsetFromMC, 20);
  assert.equal(east.hourAngle, east.rightAscensionOffsetFromMC);
  assert.equal(west.hourAngle, west.rightAscensionOffsetFromMC);
});


test("distinguishes exact horizon tangency from genuine circumpolarity", () => {
  const grazing = placidianAspectRaySemiArc({
    aspectRay: { rightAscension: 0, declination: 0 },
    promissorEquatorial: { declination: 45 },
    geographicLatitude: 45,
    rightAscensionMC: 0
  });
  assert.equal(grazing.status, "unsupported-grazing-promissor");
  assert.equal(grazing.geometryStatus, "grazing");
  assert.equal(grazing.semiArc, null);

  const circumpolar = placidianAspectRaySemiArc({
    aspectRay: { rightAscension: 0, declination: 0 },
    promissorEquatorial: { declination: 46 },
    geographicLatitude: 45,
    rightAscensionMC: 0
  });
  assert.equal(circumpolar.status, "unsupported-circumpolar-promissor");
  assert.equal(circumpolar.geometryStatus, "circumpolar");
  assert.equal(circumpolar.semiArc, null);
});

test("rejects declinations outside the physical equatorial range", () => {
  assert.throws(() => placidianAspectRaySemiArc({
    aspectRay: { rightAscension: 0, declination: 91 },
    promissorEquatorial: { declination: 10 },
    geographicLatitude: 40, rightAscensionMC: 0
  }), /экваториальные координаты/);
  assert.throws(() => placidianAspectRaySemiArc({
    aspectRay: { rightAscension: 0, declination: 0 },
    promissorEquatorial: { declination: -91 },
    geographicLatitude: 40, rightAscensionMC: 0
  }), /экваториальные координаты/);
});

test("matches an independent equatorial-vector horizon oracle in both hemispheres and all hour-angle quadrants", () => {
  const normalize = value => ((value % 360) + 360) % 360;
  const radians = Math.PI / 180;
  const latitudeCases = [52, -52];
  const declinationCases = [15, -15];
  const hourAngleOffsets = [-135, -45, 45, 135];

  for (const latitude of latitudeCases) {
    for (const declination of declinationCases) {
      for (const offset of hourAngleOffsets) {
        const ramc = 350;
        const ra = normalize(ramc + offset);
        const phi = latitude * radians;
        const delta = declination * radians;
        const alpha = ra * radians;
        const zenithRa = ramc * radians;

        // Independent vector-dot-product oracle: object direction · local zenith.
        const objectVector = [
          Math.cos(delta) * Math.cos(alpha),
          Math.cos(delta) * Math.sin(alpha),
          Math.sin(delta)
        ];
        const zenithVector = [
          Math.cos(phi) * Math.cos(zenithRa),
          Math.cos(phi) * Math.sin(zenithRa),
          Math.sin(phi)
        ];
        const sinAltitude = objectVector.reduce(
          (sum, value, index) => sum + value * zenithVector[index], 0
        );
        const expectedAltitude = Math.asin(
          Math.max(-1, Math.min(1, sinAltitude))
        ) / radians;

        const result = placidianAspectRaySemiArc({
          aspectRay: { rightAscension: ra, declination },
          promissorEquatorial: { declination: 0 },
          geographicLatitude: latitude,
          rightAscensionMC: ramc
        });

        assert.equal(result.status, "ok",
          `latitude=${latitude}, declination=${declination}, offset=${offset}`);
        assert.ok(Math.abs(result.altitude - expectedAltitude) < 1e-9,
          "altitude must match independent vector oracle");
        assert.equal(result.aspectRaySide,
          expectedAltitude > 0 ? "above-horizon" : "below-horizon");
        assert.equal(result.selectedSemiArc,
          expectedAltitude > 0 ? "diurnal" : "nocturnal");
        const expectedAD = Math.asin(
          Math.tan(phi) * Math.tan(delta)
        ) / radians;
        assert.ok(Math.abs(result.ascensionalDifference - expectedAD) < 1e-10);
        const expectedSemiArc = expectedAltitude > 0
          ? 90 + expectedAD : 90 - expectedAD;
        assert.ok(Math.abs(result.semiArc - expectedSemiArc) < 1e-10);
        assert.equal(result.rightAscensionOffsetFromMC, offset);
      }
    }
  }
});
