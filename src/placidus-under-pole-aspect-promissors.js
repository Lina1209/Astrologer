/**
 * Zodiacal aspect promissors for Placidus Under the Pole.
 *
 * This module treats an aspect point as an ecliptic longitude (zero
 * ecliptic latitude), converts it to equatorial coordinates using the
 * supplied true obliquity, and then uses the existing PUP pair kernel.
 * It deliberately does not generate chart-wide events or dates.
 *
 * Dexter = clockwise / against zodiacal order: longitude - aspect angle.
 * Sinister = counter-clockwise / with zodiacal order: longitude + angle.
 */
import { equatorialFromEcliptic } from "./primary-directions.js";
import { calculatePlacidusUnderPoleSignificator } from "./placidus-under-pole.js";
import { calculatePlacidusUnderPoleZodiacalDirection } from "./placidus-under-pole-direction.js";

const norm = value => ((value % 360) + 360) % 360;
const DEG = Math.PI / 180;
const TOL = 1e-10;

function validateInputs({
  significator, promissorLongitude, aspectAngle, aspectSide, promissorCoordinates,
  obliquity, geographicLatitude, rightAscensionMC
}) {
  if (!significator || !Number.isFinite(significator.rightAscension) ||
      significator.rightAscension < 0 || significator.rightAscension >= 360 ||
      !Number.isFinite(significator.declination) ||
      significator.declination <= -90 || significator.declination >= 90) {
    throw new TypeError("Сигнификатор должен иметь корректные RA и склонение.");
  }
  if (promissorCoordinates !== undefined && (!promissorCoordinates ||
      !Number.isFinite(promissorCoordinates.rightAscension) ||
      promissorCoordinates.rightAscension < 0 || promissorCoordinates.rightAscension >= 360 ||
      !Number.isFinite(promissorCoordinates.declination) ||
      promissorCoordinates.declination <= -90 || promissorCoordinates.declination >= 90)) {
    throw new TypeError("Фактические координаты промиссора должны содержать корректные RA и склонение.");
  }
  if (!Number.isFinite(promissorLongitude) || promissorLongitude < 0 || promissorLongitude >= 360) {
    throw new RangeError("Долгота исходного промиссора должна находиться в [0°, 360°).");
  }
  if (!Number.isFinite(aspectAngle) || aspectAngle < 0 || aspectAngle > 180) {
    throw new RangeError("Угол аспектного промиссора должен находиться в диапазоне 0°–180°.");
  }
  const uniqueRay = aspectAngle <= TOL || Math.abs(aspectAngle - 180) <= TOL;
  if (uniqueRay ? aspectSide !== "single" : !["dexter", "sinister"].includes(aspectSide)) {
    throw new RangeError(uniqueRay
      ? "Соединение и оппозиция имеют единственный луч: aspectSide='single'."
      : "Для аспектного луча укажите dexter или sinister.");
  }
  if (!Number.isFinite(obliquity) || obliquity <= 0 || obliquity >= 90) {
    throw new RangeError("Нужно истинное наклонение эклиптики в градусах.");
  }
  if (!Number.isFinite(geographicLatitude) || geographicLatitude <= -90 || geographicLatitude >= 90 ||
      !Number.isFinite(rightAscensionMC)) {
    throw new RangeError("Нужны корректные географическая широта и RAMC.");
  }
}

function buildAspectPoint({ promissorLongitude, aspectAngle, aspectSide, obliquity }) {
  const signedOffset = aspectSide === "dexter" ? -aspectAngle
    : aspectSide === "sinister" ? aspectAngle
    : Math.abs(aspectAngle - 180) <= TOL ? 180 : 0;
  const eclipticLongitude = norm(promissorLongitude + signedOffset);
  const equatorial = equatorialFromEcliptic(eclipticLongitude, 0, obliquity);
  return Object.freeze({
    eclipticLongitude,
    eclipticLatitude: 0,
    ...equatorial,
    aspectAngle,
    aspectSide,
    signedLongitudeOffset: signedOffset,
    projection: "zodiacal-zero-latitude"
  });
}

/**
 * Direct zodiacal PUP direction of one aspect point to one fixed significator.
 */
export function calculatePlacidusUnderPoleAspectDirection(args = {}) {
  validateInputs(args);
  const {
    significator, promissorLongitude, aspectAngle, aspectSide,
    obliquity, geographicLatitude, rightAscensionMC
  } = args;
  const aspectPoint = buildAspectPoint(args);
  const poleResult = calculatePlacidusUnderPoleSignificator({
    significator, geographicLatitude, rightAscensionMC
  });
  if (poleResult.status !== "ok") {
    return Object.freeze({
      status: poleResult.status,
      direction: "direct",
      arc: null,
      aspectPoint,
      significatorPoleResult: poleResult,
      explanation: "Прямая аспектная дирекция PUP не рассчитана: геометрия фиксированного сигнификатора не поддерживается."
    });
  }
  const result = calculatePlacidusUnderPoleZodiacalDirection({
    significator,
    promissor: aspectPoint,
    significatorPole: poleResult.pole,
    rightAscensionMC
  });
  return Object.freeze({
    ...result,
    direction: "direct",
    aspectPoint,
    sourcePromissorLongitude: promissorLongitude,
    significatorPoleResult: poleResult,
    aspectConvention: "zodiacal-aspect-point",
    explanation: result.status === "ok"
      ? "Прямая PUP-дирекция: аспектная точка построена на эклиптике с нулевой широтой; её RA/склонение вычислены по истинному наклонению. Полюс принадлежит фиксированному сигнификатору."
      : result.explanation
  });
}

/**
 * Classical converse by role exchange. For a conjunction to a natal planet,
 * use that planet's actual natal RA/declination (including ecliptic latitude)
 * as the new fixed significator when supplied. For other aspect rays, use the
 * constructed zero-latitude zodiacal aspect point. Recalculate its own pole.
 */
export function calculatePlacidusUnderPoleAspectClassicalConverse(args = {}) {
  validateInputs(args);
  const {
    significator, promissorLongitude, aspectAngle, aspectSide,
    promissorCoordinates, geographicLatitude, rightAscensionMC
  } = args;
  const aspectPoint = buildAspectPoint(args);
  // At a conjunction the converse fixed point is the natal promissor itself.
  // Its own planetary pole must retain its actual ecliptic latitude. For
  // non-conjunction aspect rays the fixed point is the zodiacal aspect degree.
  const usesNatalPromissor = aspectAngle <= TOL && promissorCoordinates !== undefined;
  const converseFixedPoint = usesNatalPromissor
    ? Object.freeze({ ...promissorCoordinates, projection: "natal-planet-actual-coordinates" })
    : aspectPoint;
  const poleResult = calculatePlacidusUnderPoleSignificator({
    significator: converseFixedPoint, geographicLatitude, rightAscensionMC
  });
  if (poleResult.status !== "ok") {
    return Object.freeze({
      status: poleResult.status,
      direction: "classical-converse",
      converseConvention: "classical-role-exchange",
      arc: null,
      aspectPoint,
      converseFixedPoint,
      conversePoleBasis: usesNatalPromissor ? "natal-promissor-actual-coordinates" : "zodiacal-aspect-point",
      significatorPoleResult: poleResult,
      explanation: "Классическая обратная аспектная дирекция PUP не рассчитана: новый фиксированный сигнификатор имеет неподдерживаемую геометрию."
    });
  }
  const result = calculatePlacidusUnderPoleZodiacalDirection({
    significator: converseFixedPoint,
    promissor: significator,
    significatorPole: poleResult.pole,
    rightAscensionMC
  });
  return Object.freeze({
    ...result,
    direction: "classical-converse",
    converseConvention: "classical-role-exchange",
    aspectPoint,
    converseFixedPoint,
    conversePoleBasis: usesNatalPromissor ? "natal-promissor-actual-coordinates" : "zodiacal-aspect-point",
    originalSignificator: Object.freeze({ ...significator }),
    exchangedRoles: Object.freeze({
      significator: converseFixedPoint,
      promissor: Object.freeze({ ...significator })
    }),
    sourcePromissorLongitude: promissorLongitude,
    significatorPoleResult: poleResult,
    aspectConvention: "zodiacal-aspect-point",
    explanation: result.status === "ok"
      ? (usesNatalPromissor
        ? "Классическая обратная PUP-дирекция соединения: новым фиксированным сигнификатором становится натальный промиссор с фактическими RA/склонением, включая эклиптическую широту; его полюс пересчитан. Исходный сигнификатор становится движущимся промиссором."
        : "Классическая обратная PUP-дирекция аспектного луча: зодиакальная аспектная точка становится новым фиксированным сигнификатором, для неё пересчитан полюс; исходный сигнификатор становится движущимся промиссором.") + " Это обмен ролями, а не отрицание прямой дуги."
      : result.explanation
  });
}
