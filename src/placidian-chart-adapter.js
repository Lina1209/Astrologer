/**
 * Adapter from a calculated natal chart to the limited chart-wide
 * Ptolemy / Placidus-classic pair engine.
 *
 * Requires Placidus cusps to classify each significator's quadrant.
 * It is a research output: no event dating, aspect promissors, or mundane
 * position-circle directions are inferred here.
 */
import { houseOf } from "./interpretations.js";
import { equatorialFromEcliptic, trueObliquity } from "./primary-directions.js";
import { calculatePtolemyDirectionSet } from "./placidian-primary-directions-set.js";

function validateCusps(cusps, midheaven) {
  if (!Array.isArray(cusps) || cusps.length !== 12 ||
      cusps.some(value => !Number.isFinite(value) || value < 0 || value >= 360)) {
    throw new TypeError("Для классификации квадрантов нужны 12 корректных куспидов Placidus.");
  }
  const spans = cusps.map((value, index) =>
    ((cusps[(index + 1) % 12] - value) % 360 + 360) % 360
  );
  if (spans.some(span => span < 1e-8)) {
    throw new RangeError("Куспиды Placidus должны быть уникальными и идти по порядку зодиака.");
  }
  const mcDifference = Math.abs(((cusps[9] - midheaven + 540) % 360) - 180);
  if (mcDifference > 1e-4) {
    throw new RangeError("Долгота MC должна совпадать с 10-м куспидом Placidus; проверьте, что данные взяты из одной карты.");
  }
}

function quadrantForHouse(house) {
  if (!Number.isInteger(house) || house < 1 || house > 12) return null;
  return Math.floor((house - 1) / 3) + 1;
}

export function calculatePtolemyNatalDirectionPairs({
  natalInstant, positions, cusps, houseSystem, geographicLatitude,
  midheaven, latitudeMode = "zodiacal", regionMode = "quadrant-table", directionMode = "direct"
} = {}) {
  if (houseSystem !== "placidus") {
    throw new RangeError("Для исследовательского пакетного метода выберите систему домов Placidus: квадранты нельзя выводить из Whole Sign или равнодомной системы.");
  }
  if (typeof natalInstant !== "string" || !Number.isFinite(Date.parse(natalInstant))) {
    throw new TypeError("Передайте корректный натальный момент ISO.");
  }
  if (!positions || typeof positions !== "object" || Array.isArray(positions) ||
      Object.keys(positions).length === 0) {
    throw new TypeError("Нужны рассчитанные натальные положения объектов.");
  }
  validateCusps(cusps, midheaven);
  if (!Number.isFinite(geographicLatitude) || geographicLatitude <= -90 || geographicLatitude >= 90) {
    throw new RangeError("Географическая широта должна быть строго между −90° и +90°.");
  }
  if (!Number.isFinite(midheaven) || midheaven < 0 || midheaven >= 360) {
    throw new RangeError("Нужна корректная долгота натального MC.");
  }
  if (!["zodiacal", "ecliptic"].includes(latitudeMode)) {
    throw new RangeError("Проекция должна быть zodiacal или ecliptic.");
  }
  const obliquity = trueObliquity(natalInstant);
  const significators = [];
  const promissors = [];
  const excluded = [];
  for (const [name, item] of Object.entries(positions)) {
    if (!item || !Number.isFinite(item.longitude) || item.longitude < 0 || item.longitude >= 360) {
      excluded.push(Object.freeze({ name, reason: "invalid-ecliptic-longitude" }));
      continue;
    }
    if (latitudeMode === "ecliptic" &&
        (!Number.isFinite(item.latitude) || Math.abs(item.latitude) > 90)) {
      excluded.push(Object.freeze({ name, reason: "missing-ecliptic-latitude" }));
      continue;
    }
    const house = houseOf(item.longitude, cusps);
    const quadrant = quadrantForHouse(house);
    if (!quadrant) {
      excluded.push(Object.freeze({ name, reason: "house-or-quadrant-undetermined" }));
      continue;
    }
    const equatorial = equatorialFromEcliptic(
      item.longitude,
      latitudeMode === "ecliptic" ? item.latitude : 0,
      obliquity
    );
    const point = Object.freeze({
      name,
      ...equatorial,
      eclipticLongitude: item.longitude,
      eclipticLatitude: latitudeMode === "ecliptic" ? item.latitude : 0,
      house,
      quadrant
    });
    significators.push(point);
    promissors.push(point);
  }
  if (!significators.length) {
    throw new RangeError("Ни один объект не удалось отнести к дому и квадранту Placidus.");
  }
  const mcEquatorial = equatorialFromEcliptic(midheaven, 0, obliquity);
  const result = calculatePtolemyDirectionSet({
    significators,
    promissors,
    geographicLatitude,
    rightAscensionMC: mcEquatorial.rightAscension,
    regionMode,
    directionMode
  });
  return Object.freeze({
    natalInstant,
    source: "Swiss Ephemeris true obliquity + natal chart positions",
    obliquity,
    houseSystem: "Placidus",
    latitudeMode,
    includedObjects: Object.freeze(significators.map(point => point.name)),
    excludedObjects: Object.freeze(excluded),
    ...result,
    limitations: Object.freeze([
      ...result.limitations,
      "Quadrants are inferred from the supplied Placidus cusp sequence and the object's zodiacal house.",
      "Only planet-to-planet conjunction-coordinate pairs are enumerated; no aspect promissor, ASC/DSC, MC/IC or cusp significators are generated.",
      "No key-based age/date conversion is applied. Directional arcs are geometric research values only.",
      "This adapter is not independently validated against GERMES 2.43 or a published complete-chart control."
    ])
  });
}
