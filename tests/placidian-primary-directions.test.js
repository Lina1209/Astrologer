import test from "node:test";
import assert from "node:assert/strict";
import { calculatePtolemySemiArcDirection } from "../src/placidian-primary-directions.js";

const base = {
  significator: { rightAscension: 100, declination: 10 },
  promissor: { rightAscension: 80, declination: 5 },
  geographicLatitude: 40,
  rightAscensionMC: 130
};

test("calculates Ptolemy semi-arc diagnostics above the horizon", () => {
  const result = calculatePtolemySemiArcDirection({ ...base, quadrant: 4 });
  assert.equal(result.status, "ok");
  assert.equal(result.method, "Ptolemy / Placidus-classic proportional semi-arc");
  assert.ok(result.diurnalSemiArc > 90 && result.diurnalSemiArc < 110);
  assert.equal(result.semiArcPoint, "significator");
  assert.ok(Math.abs(result.diurnalSemiArc - (90 + result.significatorAscensionalDifference)) < 1e-10);
  assert.ok(result.proportionalRatio > 0 && result.proportionalRatio < 1);
  assert.ok(result.directionalArc >= 0 && result.directionalArc < 360);
  assert.ok(Math.abs(result.src - 20) < 1e-10);
  assert.ok(Number.isFinite(result.sor));
});

test("uses nocturnal semi-arc and lower meridian distance below horizon", () => {
  const result = calculatePtolemySemiArcDirection({
    significator: { rightAscension: 250, declination: 10 },
    promissor: { rightAscension: 230, declination: 5 },
    geographicLatitude: 40, rightAscensionMC: 130, quadrant: 1
  });
  assert.equal(result.status, "ok");
  assert.equal(result.semiArc, result.nocturnalSemiArc);
  assert.ok(Math.abs(result.nocturnalSemiArc -
    (90 - result.significatorAscensionalDifference)) < 1e-10);
  assert.ok(result.nocturnalSemiArc < 90);
  assert.ok(result.meridianDistance < result.semiArc);
});

test("oblique-descension convention changes the region construction in quadrant 2", () => {
  const westBelow = { ...base, significator: { rightAscension: 250, declination: 10 }, promissor: { rightAscension: 230, declination: 5 } };
  const standard = calculatePtolemySemiArcDirection({ ...westBelow, quadrant: 2 });
  const alternate = calculatePtolemySemiArcDirection({ ...westBelow, quadrant: 2, regionMode: "oblique-descension" });
  assert.equal(alternate.convention, "oblique-descension");
  assert.ok(Math.abs(alternate.sor - alternate.obliqueDescensionSignificator +
    alternate.obliqueDescensionPromissor) < 1e-8 ||
    Math.abs(alternate.sor - (alternate.obliqueDescensionSignificator -
      alternate.obliqueDescensionPromissor + 360)) < 1e-8);
  assert.notEqual(standard.sor, alternate.sor);
});

test("returns explicit unsupported status for circumpolar points", () => {
  const result = calculatePtolemySemiArcDirection({
    significator: { rightAscension: 10, declination: 80 },
    promissor: { rightAscension: 20, declination: 5 },
    geographicLatitude: 60, rightAscensionMC: 0, quadrant: 4
  });
  assert.equal(result.status, "unsupported-circumpolar");
  assert.equal(result.arc, null);
});

test("rejects invalid quadrant and region convention", () => {
  assert.throws(() => calculatePtolemySemiArcDirection({ ...base, quadrant: 0 }), /Квадрант/);
  assert.throws(() => calculatePtolemySemiArcDirection({ ...base, quadrant: 1, regionMode: "guess" }), /конвенция/);
});

test("uses the fixed significator semi-arc, not the moving promissor semi-arc", () => {
  const result = calculatePtolemySemiArcDirection({
    significator: { rightAscension: 100, declination: 20 },
    promissor: { rightAscension: 80, declination: 5 },
    geographicLatitude: 40,
    rightAscensionMC: 130,
    quadrant: 4
  });
  assert.equal(result.status, "ok");
  assert.ok(Math.abs(result.diurnalSemiArc - (90 + result.significatorAscensionalDifference)) < 1e-10);
  assert.equal(result.diurnalSemiArc, 90 + result.significatorAscensionalDifference);
});


test("diurnal and nocturnal semi-arcs are complementary and each is 90 degrees at zero AD", () => {
  const result = calculatePtolemySemiArcDirection({
    significator: { rightAscension: 100, declination: 0 },
    promissor: { rightAscension: 80, declination: 0 },
    geographicLatitude: 0, rightAscensionMC: 130, quadrant: 4
  });
  assert.equal(result.status, "ok");
  assert.equal(result.diurnalSemiArc, 90);
  assert.equal(result.nocturnalSemiArc, 90);
  assert.equal(result.diurnalSemiArc + result.nocturnalSemiArc, 180);
});


test("distinguishes a grazing horizon tangent from a genuinely circumpolar point", () => {
  const grazingSignificator = calculatePtolemySemiArcDirection({
    significator: { rightAscension: 0, declination: 45 },
    promissor: { rightAscension: 20, declination: 5 },
    geographicLatitude: 45, rightAscensionMC: 0, quadrant: 4
  });
  assert.equal(grazingSignificator.status, "unsupported-grazing");
  assert.equal(grazingSignificator.geometryStatus, "grazing");
  assert.equal(grazingSignificator.affectedPoint, "Сигнификатор");
  assert.equal(grazingSignificator.arc, null);

  const grazingPromissor = calculatePtolemySemiArcDirection({
    significator: { rightAscension: 10, declination: 5 },
    promissor: { rightAscension: 20, declination: 45 },
    geographicLatitude: 45, rightAscensionMC: 0, quadrant: 4
  });
  assert.equal(grazingPromissor.status, "unsupported-grazing");
  assert.equal(grazingPromissor.affectedPoint, "Промиссор");
  assert.equal(grazingPromissor.arc, null);

  const circumpolar = calculatePtolemySemiArcDirection({
    significator: { rightAscension: 10, declination: 70 },
    promissor: { rightAscension: 20, declination: 5 },
    geographicLatitude: 60, rightAscensionMC: 0, quadrant: 4
  });
  assert.equal(circumpolar.status, "unsupported-circumpolar");
  assert.equal(circumpolar.geometryStatus, "circumpolar");
  assert.equal(circumpolar.arc, null);
});


test("classical converse exchanges the fixed point and moving promissor with independent zero-AD controls", () => {
  const direct = calculatePtolemySemiArcDirection({
    significator: { rightAscension: 100, declination: 0 },
    promissor: { rightAscension: 80, declination: 0 },
    geographicLatitude: 40,
    rightAscensionMC: 130,
    quadrant: 4
  });
  // Classical converse: the original promissor is fixed (Q3),
  // and the original significator becomes the moving promissor.
  const converse = calculatePtolemySemiArcDirection({
    significator: { rightAscension: 80, declination: 0 },
    promissor: { rightAscension: 100, declination: 0 },
    geographicLatitude: 40,
    rightAscensionMC: 130,
    quadrant: 3
  });
  assert.equal(direct.status, "ok");
  assert.equal(converse.status, "ok");
  assert.equal(direct.semiArc, 90);
  assert.equal(converse.semiArc, 90);
  assert.equal(direct.meridianDistance, 30);
  assert.equal(converse.meridianDistance, 50);
  assert.equal(direct.proportionalRatio, 1 / 3);
  assert.ok(Math.abs(converse.proportionalRatio - (50 / 90)) < 1e-12);
  assert.equal(direct.src, 20);
  assert.equal(direct.sor, 20);
  assert.equal(direct.directionalArc, 20);
  assert.equal(converse.src, 340);
  assert.equal(converse.sor, 340);
  assert.equal(converse.directionalArc, 340);
  assert.notEqual(direct.directionalArc, converse.directionalArc);
});
