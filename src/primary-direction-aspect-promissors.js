/**
 * Zodiacal aspect-ray coordinates for primary-direction research.
 *
 * This module only constructs the ecliptic aspect points of a promissor.
 * It does NOT calculate a primary-direction arc or assign dexter/sinister
 * terminology; those depend on the selected tradition and projection.
 */
import { norm } from "./astro-math.js";
import { equatorialFromEcliptic } from "./primary-directions.js";

const DEFAULT_ASPECTS = Object.freeze([
  Object.freeze({ name: "conjunction", angle: 0 }),
  Object.freeze({ name: "sextile", angle: 60 }),
  Object.freeze({ name: "square", angle: 90 }),
  Object.freeze({ name: "trine", angle: 120 }),
  Object.freeze({ name: "opposition", angle: 180 })
]);

function validateAspect(aspect) {
  if (!aspect || typeof aspect.name !== "string" || !aspect.name.trim() ||
      !Number.isFinite(aspect.angle) || aspect.angle < 0 || aspect.angle > 180) {
    throw new TypeError("Каждый аспект должен иметь имя и угол от 0° до 180°.");
  }
}

export function buildZodiacalAspectPromissors({
  promissor, aspects = DEFAULT_ASPECTS, obliquity,
  latitudeMode = "zero"
} = {}) {
  if (!promissor || typeof promissor.name !== "string" || !promissor.name.trim() ||
      !Number.isFinite(promissor.longitude) || promissor.longitude < 0 ||
      promissor.longitude >= 360) {
    throw new TypeError("Промиссор должен иметь имя и эклиптическую долготу от 0° до 360°.");
  }
  if (!Array.isArray(aspects) || aspects.length === 0 || aspects.length > 32) {
    throw new RangeError("Передайте от 1 до 32 аспектов.");
  }
  if (!Number.isFinite(obliquity) || obliquity <= 0 || obliquity >= 90) {
    throw new RangeError("Нужно корректное истинное наклонение эклиптики.");
  }
  if (!["zero", "promissor"].includes(latitudeMode)) {
    throw new RangeError("Широта аспектного луча должна быть zero или promissor.");
  }
  const seen = new Set();
  const output = [];
  for (const aspect of aspects) {
    validateAspect(aspect);
    const identity = aspect.name.trim().toLowerCase() + ":" + aspect.angle;
    if (seen.has(identity)) throw new RangeError("Список аспектов содержит дубликат: " + aspect.name);
    seen.add(identity);
    const sides = aspect.angle === 0 ? [0] : aspect.angle === 180 ? [1] : [-1, 1];
    for (const side of sides) {
      const longitude = norm(promissor.longitude + side * aspect.angle);
      const latitude = latitudeMode === "promissor" ? promissor.latitude : 0;
      if (!Number.isFinite(latitude) || Math.abs(latitude) > 90) {
        throw new TypeError("Для сохранения широты аспектного луча нужна корректная широта промиссора.");
      }
      output.push(Object.freeze({
        name: promissor.name + " " + aspect.name + (side < 0 ? " −" : side > 0 ? " +" : ""),
        promissor: promissor.name,
        aspect: aspect.name,
        aspectAngle: aspect.angle,
        side: aspect.angle === 180 ? "single" : side < 0 ? "minus" : side > 0 ? "plus" : "single",
        eclipticLongitude: longitude,
        eclipticLatitude: latitude,
        ...equatorialFromEcliptic(longitude, latitude, obliquity)
      }));
    }
  }
  return Object.freeze(output);
}


const DEG = Math.PI / 180;
const TANGENCY_TOLERANCE = 1e-12;

/**
 * Select the promissor's semi-arc from the aspect ray's actual side of the
 * horizon. This is a geometric annotation, not a complete direction arc.
 *
 * The ray decides diurnal/nocturnal; the moving body's declination supplies
 * the ascensional difference. This distinction matters because the ray and
 * the body can lie on opposite sides of the horizon.
 */
export function placidianAspectRaySemiArc({
  aspectRay, promissorEquatorial, geographicLatitude, rightAscensionMC
} = {}) {
  if (!aspectRay || !Number.isFinite(aspectRay.rightAscension) ||
      !Number.isFinite(aspectRay.declination) || Math.abs(aspectRay.declination) > 90 ||
      !promissorEquatorial || !Number.isFinite(promissorEquatorial.declination) ||
      Math.abs(promissorEquatorial.declination) > 90) {
    throw new TypeError("Нужны экваториальные координаты аспектного луча и исходного промиссора.");
  }
  if (!Number.isFinite(geographicLatitude) || geographicLatitude <= -90 ||
      geographicLatitude >= 90 || !Number.isFinite(rightAscensionMC)) {
    throw new RangeError("Нужны корректные географическая широта и RAMC.");
  }
  const phi = geographicLatitude * DEG;
  const deltaRay = aspectRay.declination * DEG;
  // This is RA(ray) - RAMC, not the conventional hour angle RAMC - RA.
  // Keep the legacy hourAngle alias for compatibility with existing consumers.
  const rightAscensionOffsetFromMC = ((aspectRay.rightAscension - rightAscensionMC + 540) % 360) - 180;
  const hourAngle = rightAscensionOffsetFromMC;
  const ha = rightAscensionOffsetFromMC * DEG;
  const sinAltitude = Math.sin(phi) * Math.sin(deltaRay) +
    Math.cos(phi) * Math.cos(deltaRay) * Math.cos(ha);
  const altitude = Math.asin(Math.max(-1, Math.min(1, sinAltitude))) / DEG;
  if (Math.abs(altitude) < 1e-8) {
    return Object.freeze({
      status: "horizon-boundary", altitude, rightAscensionOffsetFromMC, hourAngle,
      semiArc: null,
      explanation: "Аспектный луч находится на горизонте; выбор дневной/ночной полу́дуги требует отдельной граничной конвенции."
    });
  }
  const product = Math.tan(phi) * Math.tan(promissorEquatorial.declination * DEG);
  if (!Number.isFinite(product)) {
    return Object.freeze({
      status: "unsupported-circumpolar-promissor", geometryStatus: "circumpolar",
      altitude, rightAscensionOffsetFromMC, hourAngle, semiArc: null,
      explanation: "Исходный промиссор циркумполярен: конечная полу́дуга не определена."
    });
  }
  if (Math.abs(Math.abs(product) - 1) <= TANGENCY_TOLERANCE) {
    return Object.freeze({
      status: "unsupported-grazing-promissor", geometryStatus: "grazing",
      altitude, rightAscensionOffsetFromMC, hourAngle, semiArc: null,
      ascensionalDifferenceProduct: product,
      explanation: "Исходный промиссор находится на касательной границе восхода/захода; полу́дуга вырождается, дирекция не рассчитывается."
    });
  }
  if (Math.abs(product) > 1) {
    return Object.freeze({
      status: "unsupported-circumpolar-promissor", geometryStatus: "circumpolar",
      altitude, rightAscensionOffsetFromMC, hourAngle, semiArc: null,
      ascensionalDifferenceProduct: product,
      explanation: "Исходный промиссор циркумполярен: конечная полу́дуга не определена."
    });
  }
  const ascensionalDifference = Math.asin(product) / DEG;
  // The diurnal and nocturnal semi-arcs are complementary:
  // DSA = 90° + AD and NSA = 90° - AD; their sum is 180°.
  const diurnalSemiArc = 90 + ascensionalDifference;
  const nocturnalSemiArc = 90 - ascensionalDifference;
  const rayAboveHorizon = altitude > 0;
  const semiArc = rayAboveHorizon ? diurnalSemiArc : nocturnalSemiArc;
  return Object.freeze({
    status: "ok",
    aspectRaySide: rayAboveHorizon ? "above-horizon" : "below-horizon",
    altitude,
    rightAscensionOffsetFromMC,
    hourAngle,
    ascensionalDifference,
    diurnalSemiArc,
    nocturnalSemiArc,
    semiArc,
    selectedSemiArc: rayAboveHorizon ? "diurnal" : "nocturnal",
    explanation: "Тип полу́дуги исходного промиссора выбран по фактическому положению аспектного луча относительно горизонта."
  });
}

export { DEFAULT_ASPECTS as PRIMARY_DIRECTION_MAJOR_ASPECTS };
