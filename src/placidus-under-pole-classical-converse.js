/**
 * Classical (role-exchange) converse zodiacal Placidus-under-the-pole pair.
 *
 * Sepharial's classical converse keeps ordinary primary motion and exchanges
 * promissor/significator roles. The new fixed significator therefore gets
 * its OWN PUP pole; the old significator becomes the moving promissor.
 * This is deliberately not modern/neo-converse (negative time direction).
 */
import { calculatePlacidusUnderPoleSignificator } from "./placidus-under-pole.js";
import { calculatePlacidusUnderPoleZodiacalDirection } from "./placidus-under-pole-direction.js";

/**
 * @param {object} args
 * @param {{rightAscension:number,declination:number}} args.significator Original fixed significator.
 * @param {{rightAscension:number,declination:number}} args.promissor Original moving promissor.
 * @param {number} args.geographicLatitude Observer latitude in degrees.
 * @param {number} args.rightAscensionMC Natal RAMC in degrees.
 */
export function calculatePlacidusUnderPoleClassicalConverse({
  significator, promissor, geographicLatitude, rightAscensionMC
} = {}) {
  // Classical converse reverses the roles, not the sphere's rotation.
  const converseSignificator = promissor;
  const conversePromissor = significator;
  const poleResult = calculatePlacidusUnderPoleSignificator({
    significator: converseSignificator,
    geographicLatitude,
    rightAscensionMC
  });
  if (poleResult.status !== "ok") {
    return Object.freeze({
      status: poleResult.status,
      direction: "classical-converse",
      arc: null,
      poleResult,
      explanation: "Классическая обратная дирекция требует пересчитать полюс после обмена ролями. Геометрия нового сигнификатора не поддерживается; дуга не создаётся."
    });
  }

  const result = calculatePlacidusUnderPoleZodiacalDirection({
    significator: converseSignificator,
    promissor: conversePromissor,
    significatorPole: poleResult.pole,
    rightAscensionMC
  });
  return Object.freeze({
    ...result,
    direction: "classical-converse",
    converseConvention: "classical-role-exchange",
    originalRoles: Object.freeze({
      significator: Object.freeze({ ...significator }),
      promissor: Object.freeze({ ...promissor })
    }),
    exchangedRoles: Object.freeze({
      significator: Object.freeze({ ...converseSignificator }),
      promissor: Object.freeze({ ...conversePromissor })
    }),
    significatorPoleResult: poleResult,
    explanation: result.status === "ok"
      ? "Классическая converse: роли исходных сигнификатора и промиссора обменены; полюс заново рассчитан для нового фиксированного сигнификатора. Сохраняется обычное первичное движение; это не отрицание прямой дуги и не modern/neo-converse."
      : result.explanation
  });
}
