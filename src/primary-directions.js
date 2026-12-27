/**
 * Limited meridian primary-direction calculations to natal MC/IC.
 * Supports zodiacal projection (beta=0) and equatorial projection of
 * actual ecliptic latitude. This is not a complete Placidus semi-arc engine.
 */
import { norm } from "./astro-math.js";

const DEG = Math.PI / 180;
const DAY_MS = 86400000;
const TROPICAL_YEAR_DAYS = 365.2422;
const KEYS = Object.freeze({
  naibod: Object.freeze({ label: "Naibod", degreesPerYear: 0.98564736 }),
  ptolemy: Object.freeze({ label: "Ptolemy", degreesPerYear: 1 })
});

function absoluteDate(value) {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Укажите корректный момент рождения.");
  return date;
}

/** Mean obliquity of the ecliptic using the Meeus polynomial, centuries from J2000. */
export function meanObliquity(dateValue) {
  const date = absoluteDate(dateValue);
  const jd = date.getTime() / DAY_MS + 2440587.5;
  const t = (jd - 2451545) / 36525;
  const arcseconds = 84381.448 - 46.8150 * t - 0.00059 * t ** 2 + 0.001813 * t ** 3;
  return arcseconds / 3600;
}

/** Convert ecliptic spherical coordinates to equatorial RA/declination. */
export function equatorialFromEcliptic(longitude, latitude = 0, obliquityDeg = 23.4392911) {
  if (![longitude, latitude, obliquityDeg].every(Number.isFinite) ||
      Math.abs(latitude) > 90 || obliquityDeg <= 0 || obliquityDeg >= 90) {
    throw new TypeError("Нужны корректные эклиптические координаты и наклон эклиптики.");
  }
  const lambda = norm(longitude) * DEG;
  const beta = latitude * DEG;
  const epsilon = obliquityDeg * DEG;
  const x = Math.cos(beta) * Math.cos(lambda);
  const y = Math.cos(beta) * Math.sin(lambda) * Math.cos(epsilon) - Math.sin(beta) * Math.sin(epsilon);
  const z = Math.sin(beta) * Math.cos(epsilon) + Math.cos(beta) * Math.sin(epsilon) * Math.sin(lambda);
  return Object.freeze({
    rightAscension: norm(Math.atan2(y, x) / DEG),
    declination: Math.asin(Math.max(-1, Math.min(1, z))) / DEG
  });
}

export function rightAscensionFromEcliptic(longitude, obliquityDeg = 23.4392911, latitude = 0) {
  return equatorialFromEcliptic(longitude, latitude, obliquityDeg).rightAscension;
}

/**
 * Zodiacal meridian directions use beta=0. The optional "ecliptic" mode
 * converts each object's actual ecliptic latitude into RA/declination before
 * taking the meridian arc. Both remain MC/IC-only meridian subsets.
 */
export function calculateMeridianPrimaryDirections({
  natalInstant, natalPositions, natalAngles, key = "naibod",
  maxYears = 100, includeConverse = true, latitudeMode = "zodiacal"
} = {}) {
  const birth = absoluteDate(natalInstant);
  if (!natalPositions || typeof natalPositions !== "object") {
    throw new TypeError("Передайте натальные положения объектов.");
  }
  if (!Number.isFinite(natalAngles?.mc)) {
    throw new TypeError("Для меридианных дирекций нужна долгота натального MC.");
  }
  if (!KEYS[key]) throw new RangeError("Поддерживаемые ключи: Naibod и Ptolemy.");
  if (!Number.isFinite(maxYears) || maxYears <= 0 || maxYears > 150) {
    throw new RangeError("Максимальный возраст должен быть больше 0 и не более 150 лет.");
  }
  if (!["zodiacal", "ecliptic"].includes(latitudeMode)) {
    throw new RangeError("Режим широты должен быть zodiacal или ecliptic.");
  }

  const obliquity = meanObliquity(birth);
  const mcEquatorial = equatorialFromEcliptic(natalAngles.mc, 0, obliquity);
  const targets = [
    { name: "MC", ...mcEquatorial },
    { name: "IC", rightAscension: norm(mcEquatorial.rightAscension + 180), declination: -mcEquatorial.declination }
  ];
  const directions = [];
  for (const [promissor, item] of Object.entries(natalPositions)) {
    if (!Number.isFinite(item?.longitude)) continue;
    const eclipticLatitude = latitudeMode === "ecliptic" && Number.isFinite(item.latitude) ? item.latitude : 0;
    const equatorial = equatorialFromEcliptic(item.longitude, eclipticLatitude, obliquity);
    for (const target of targets) {
      const arcs = [{ motion: "Прямая", arc: norm(equatorial.rightAscension - target.rightAscension) }];
      if (includeConverse) arcs.push({ motion: "Обратная", arc: norm(target.rightAscension - equatorial.rightAscension) });
      for (const entry of arcs) {
        const ageYears = entry.arc / KEYS[key].degreesPerYear;
        if (ageYears > maxYears) continue;
        const eventDate = new Date(birth.getTime() + ageYears * TROPICAL_YEAR_DAYS * DAY_MS);
        directions.push(Object.freeze({
          promissor, significator: target.name, motion: entry.motion,
          promissorRightAscension: equatorial.rightAscension,
          promissorDeclination: equatorial.declination,
          promissorEclipticLatitude: eclipticLatitude,
          significatorRightAscension: target.rightAscension,
          significatorDeclination: target.declination,
          obliquity,
          arc: Number(entry.arc.toFixed(8)),
          ageYears: Number(ageYears.toFixed(6)),
          date: eventDate.toISOString(),
          key: KEYS[key].label,
          latitudeMode
        }));
      }
    }
  }
  directions.sort((a, b) => a.ageYears - b.ageYears);
  return Object.freeze({
    natalInstant: birth.toISOString(),
    key: KEYS[key].label,
    maxYears,
    latitudeMode,
    obliquity: Number(obliquity.toFixed(8)),
    directions: Object.freeze(directions),
    method: latitudeMode === "zodiacal"
      ? "Ограниченные zodiacal meridian directions: эклиптическая долгота промиссора при нулевой эклиптической широте переводится в прямое восхождение; дуга до RA натального MC/IC переводится в возраст выбранным ключом."
      : "Ограниченная меридианная проекция: эклиптические долгота и широта промиссора преобразуются в прямое восхождение и склонение; затем вычисляется дуга до RA натального MC/IC.",
    limitations: Object.freeze([
      "Рассчитываются только меридианные направления к MC и IC; это не полный набор первичных дирекций.",
      "Режим ecliptic учитывает эклиптическую широту в преобразовании координат, но не является полной mundane/Placidus semi-arc или position-circle процедурой.",
      "Не рассчитываются Asc/Desc, дома, аспекты промиссоров, параллели, контрпараллели и полные широтные варианты сигнификаторов.",
      "Используется среднее наклонение эклиптики по полиному Meeus; нутация и истинное наклонение даты не включены.",
      "Перевод дуги в возраст использует статический ключ Naibod или Ptolemy; выбор ключа — астрологическая конвенция, не астрономический факт.",
      "Результаты требуют независимой сверки с опубликованными контрольными картами перед профессиональным применением."
    ])
  });
}
