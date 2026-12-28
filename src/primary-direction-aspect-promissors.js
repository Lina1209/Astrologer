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
    const sides = aspect.angle === 0 || aspect.angle === 180
      ? [0]
      : [-1, 1];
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
        side: side < 0 ? "minus" : side > 0 ? "plus" : "single",
        eclipticLongitude: longitude,
        eclipticLatitude: latitude,
        ...equatorialFromEcliptic(longitude, latitude, obliquity)
      }));
    }
  }
  return Object.freeze(output);
}

export { DEFAULT_ASPECTS as PRIMARY_DIRECTION_MAJOR_ASPECTS };
