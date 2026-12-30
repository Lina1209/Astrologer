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
 * Diagnose the fixed aspect ray's horizon side and own semi-arc.
 * The moving natal promissor is also checked for finite AD, because the
 * full SRC/SOR calculation needs both points. In the proportional ratio,
 * MD and the semi-arc denominator belong to the fixed significator.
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
  const rayProduct = Math.tan(phi) * Math.tan(deltaRay);
  const promissorProduct = Math.tan(phi) * Math.tan(promissorEquatorial.declination * DEG);
  const classify = product => {
    if (Math.abs(Math.abs(product) - 1) <= TANGENCY_TOLERANCE) return "grazing";
    if (!Number.isFinite(product) || Math.abs(product) > 1) return "circumpolar";
    return "regular";
  };
  const rayState = classify(rayProduct);
  if (rayState !== "regular") {
    const grazing = rayState === "grazing";
    return Object.freeze({
      status: grazing ? "unsupported-grazing-aspect-ray" : "unsupported-circumpolar-aspect-ray",
      geometryStatus: rayState, altitude, rightAscensionOffsetFromMC, hourAngle, semiArc: null,
      ascensionalDifferenceProduct: rayProduct,
      explanation: grazing
        ? "Фиксированный аспектный луч находится на касательной границе; его полу́дуга вырождается."
        : "Фиксированный аспектный луч циркумполярен; его конечная полу́дуга не определена."
    });
  }
  const promissorState = classify(promissorProduct);
  if (promissorState !== "regular") {
    const grazing = promissorState === "grazing";
    return Object.freeze({
      status: grazing ? "unsupported-grazing-promissor" : "unsupported-circumpolar-promissor",
      geometryStatus: promissorState, altitude, rightAscensionOffsetFromMC, hourAngle, semiArc: null,
      ascensionalDifferenceProduct: promissorProduct,
      explanation: grazing
        ? "Движущийся натальный промиссор находится на касательной границе; его AD не определена для пропорционального расчёта."
        : "Движущийся натальный промиссор циркумполярен; его AD не определена для пропорционального расчёта."
    });
  }
  const ascensionalDifference = Math.asin(rayProduct) / DEG;
  const promissorAscensionalDifference = Math.asin(promissorProduct) / DEG;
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
    aspectRayAscensionalDifference: ascensionalDifference,
    promissorAscensionalDifference,
    diurnalSemiArc,
    nocturnalSemiArc,
    semiArc,
    semiArcPoint: "aspect-ray",
    selectedSemiArc: rayAboveHorizon ? "diurnal" : "nocturnal",
    explanation: "Полу́дуга фиксированного аспектного луча выбрана по его фактической стороне горизонта; AD движущегося промиссора проверена отдельно."
  });
}

export { DEFAULT_ASPECTS as PRIMARY_DIRECTION_MAJOR_ASPECTS };
