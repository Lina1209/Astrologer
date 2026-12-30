import test from "node:test";
import assert from "node:assert/strict";
import { calculatePlacidusUnderPoleSignificator } from "../src/placidus-under-pole.js";
import { calculatePlacidusUnderPoleZodiacalDirection } from "../src/placidus-under-pole-direction.js";
import { calculatePlacidusUnderPoleClassicalConverse } from "../src/placidus-under-pole-classical-converse.js";

const input = {
  significator: { rightAscension: 100, declination: 10 },
  promissor: { rightAscension: 80, declination: 5 },
  geographicLatitude: 40,
  rightAscensionMC: 130
};

test("classical converse exchanges roles and recalculates the pole for the new significator", () => {
  const result = calculatePlacidusUnderPoleClassicalConverse(input);
  assert.equal(result.status, "ok");
  assert.equal(result.direction, "classical-converse");
  assert.equal(result.converseConvention, "classical-role-exchange");
  assert.deepEqual(result.exchangedRoles.significator, input.promissor);
  assert.deepEqual(result.exchangedRoles.promissor, input.significator);

  const expectedPole = calculatePlacidusUnderPoleSignificator({
    significator: input.promissor,
    geographicLatitude: input.geographicLatitude,
    rightAscensionMC: input.rightAscensionMC
  });
  assert.equal(result.significatorPoleResult.pole, expectedPole.pole);
  assert.equal(result.significatorPole, expectedPole.pole);

  const roleExchangedDirectKernel = calculatePlacidusUnderPoleZodiacalDirection({
    significator: input.promissor,
    promissor: input.significator,
    significatorPole: expectedPole.pole,
    rightAscensionMC: input.rightAscensionMC
  });
  assert.equal(result.arc, roleExchangedDirectKernel.arc);
  assert.equal(result.coordinate, roleExchangedDirectKernel.coordinate);
  assert.notEqual(result.arc, null);
});

test("classical converse is not implemented by negating the direct arc", () => {
  const result = calculatePlacidusUnderPoleClassicalConverse(input);
  const directPole = calculatePlacidusUnderPoleSignificator({
    significator: input.significator,
    geographicLatitude: input.geographicLatitude,
    rightAscensionMC: input.rightAscensionMC
  });
  const direct = calculatePlacidusUnderPoleZodiacalDirection({
    significator: input.significator,
    promissor: input.promissor,
    significatorPole: directPole.pole,
    rightAscensionMC: input.rightAscensionMC
  });
  assert.equal(result.status, "ok");
  assert.notEqual(result.arc, (360 - direct.arc) % 360);
});

test("unsupported new significator geometry does not fabricate a converse arc", () => {
  const result = calculatePlacidusUnderPoleClassicalConverse({
    significator: { rightAscension: 100, declination: 10 },
    promissor: { rightAscension: 80, declination: 0 },
    geographicLatitude: 40,
    rightAscensionMC: 130
  });
  assert.equal(result.status, "unsupported-equatorial-declination");
  assert.equal(result.arc, null);
});
