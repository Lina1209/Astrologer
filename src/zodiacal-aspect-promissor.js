/**
 * Zodiacal aspect-point geometry for primary-direction promissors.
 *
 * This constructs an ecliptic aspect point from a promissor's longitude,
 * then converts that point to equatorial RA/declination. It is deliberately
 * separate from mundane aspect rays and from the Morinus circle-of-aspects
 * construction. It does not calculate a directional arc.
 */
import { norm } from "./astro-math.js";
import { equatorialFromEcliptic } from "./primary-directions.js";

const ASPECTS = Object.freeze({
  conjunction: 0,
  sextile: 60,
  square: 90,
  trine: 120,
  opposition: 180
});

/**
 * Build one conventional zodiacal aspect point.
 *
 * Dexter uses the decreasing ecliptic-longitude branch; sinister uses the
 * increasing branch. For conjunction/opposition the branch is immaterial.
 * The aspect ray may be projected to zero ecliptic latitude or retain the
 * promissor's actual ecliptic latitude. This is not Morinus' circle of aspects.
 */
export function calculateZodiacalAspectPromissor({
  promissorLongitude,
  promissorLatitude = 0,
  aspect = "conjunction",
  aspectAngle,
  orientation = "none",
  latitudeMode = "zero",
  obliquity = 23.4392911
} = {}) {
  if (!Number.isFinite(promissorLongitude) ||
      promissorLongitude < 0 || promissorLongitude >= 360) {
    throw new RangeError("Долгота промиссора должна находиться в диапазоне [0°, 360°).");
  }
  if (!Number.isFinite(promissorLatitude) ||
      promissorLatitude < -90 || promissorLatitude > 90) {
    throw new RangeError("Эклиптическая широта промиссора должна находиться в диапазоне от −90° до +90°.");
  }
  const angle = aspectAngle === undefined ? ASPECTS[aspect] : aspectAngle;
  if (!Number.isFinite(angle) || angle < 0 || angle > 180) {
    throw new RangeError("Угол аспекта должен находиться в диапазоне от 0° до 180°.");
  }
  if (aspectAngle !== undefined &&
      (typeof aspect !== "string" || !aspect.trim())) {
    throw new TypeError("Укажите название аспекта.");
  }
  if (!["dexter", "sinister", "none"].includes(orientation)) {
    throw new RangeError("Ориентация аспекта должна быть dexter, sinister или none.");
  }
  if (angle > 0 && angle < 180 && orientation === "none") {
    throw new RangeError("Для аспекта, кроме соединения и оппозиции, укажите dexter или sinister.");
  }
  if ((angle === 0 || angle === 180) && orientation !== "none") {
    throw new RangeError("Для соединения и оппозиции ориентация должна быть none.");
  }
  if (!["zero", "promissor"].includes(latitudeMode)) {
    throw new RangeError("Режим широты луча должен быть zero или promissor.");
  }
  if (!Number.isFinite(obliquity) || obliquity <= 0 || obliquity >= 90) {
    throw new RangeError("Наклон эклиптики должен находиться между 0° и 90°.");
  }

  const branch = angle === 180 ? 1 : orientation === "dexter" ? -1 :
    orientation === "sinister" ? 1 : 0;
  const longitude = norm(promissorLongitude + branch * angle);
  const latitude = latitudeMode === "promissor" ? promissorLatitude : 0;
  const equatorial = equatorialFromEcliptic(longitude, latitude, obliquity);

  return Object.freeze({
    status: "solved",
    method: "zodiacal-ecliptic-aspect-point",
    promissorLongitude,
    promissorLatitude,
    aspect,
    aspectAngle: angle,
    orientation,
    latitudeMode,
    aspectPointLongitude: longitude,
    aspectPointLatitude: latitude,
    rightAscension: equatorial.rightAscension,
    declination: equatorial.declination,
    obliquity,
    explanation: latitudeMode === "zero"
      ? "Зодиакальная точка аспекта построена по долготе промиссора; широта луча принята равной нулю."
      : "Зодиакальная точка аспекта построена по долготе промиссора; луч сохраняет эклиптическую широту промиссора.",
    limitations: Object.freeze([
      "Это только построение зодиакальной точки аспекта, а не расчёт дуги первичной дирекции.",
      "Dexter задан как ветвь уменьшения эклиптической долготы, sinister — как ветвь её увеличения; соглашение явно возвращается в результате.",
      "Не реализует мунданный круг аспектов Morinus, Bianchini или индивидуальную орбитальную окружность аспектов.",
      "Не определяет положение сигнификатора, метод полу́дуг, квадрант, прямое/обратное движение или ключ времени."
    ])
  });
}

export const ZODIACAL_PRIMARY_ASPECTS = ASPECTS;
