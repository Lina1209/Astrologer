/**
 * Limited meridian primary-direction calculations to natal MC/IC.
 * Supports zodiacal projection (beta=0) and equatorial projection of
 * actual ecliptic latitude. This is not a complete Placidus semi-arc engine.
 */
import { norm } from "./astro-math.js";
import { calculateSwissTrueObliquity, swissEphemeris } from "./swiss-ephemeris.js";

const DEG = Math.PI / 180;
const DAY_MS = 86400000;
const TROPICAL_YEAR_DAYS = 365.2422;
const KEYS = Object.freeze({
  naibod: Object.freeze({ label: "Naibod", degreesPerYear: 0.98564736 }),
  ptolemy: Object.freeze({ label: "Ptolemy", degreesPerYear: 1 })
});

function absoluteDate(value) {
  if (value instanceof Date) {
    const date = new Date(value.getTime());
    if (!Number.isFinite(date.getTime())) throw new TypeError("Укажите корректный момент рождения.");
    return date;
  }
  if (typeof value !== "string") throw new TypeError("Момент рождения должен быть датой или ISO-строкой с часовым поясом.");
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
  if (!match) throw new TypeError("Строковая дата рождения должна быть ISO-дата-временем с часовым поясом (Z или ±HH:MM).");
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, , zone, , offsetHourText, offsetMinuteText] = match;
  const year = Number(yearText), month = Number(monthText), day = Number(dayText);
  const hour = Number(hourText), minute = Number(minuteText), second = Number(secondText);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > monthDays[month - 1] ||
      hour > 23 || minute > 59 || second > 59) {
    throw new TypeError("Укажите существующую календарную дату и корректное время рождения.");
  }
  if (zone !== "Z") {
    const offsetHour = Number(offsetHourText), offsetMinute = Number(offsetMinuteText);
    if (offsetHour > 14 || offsetMinute > 59 || (offsetHour === 14 && offsetMinute !== 0)) {
      throw new TypeError("Смещение часового пояса должно находиться в пределах ±14:00.");
    }
  }
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Укажите корректный момент рождения.");
  return date;
}

/** True obliquity of date calculated by Swiss Ephemeris 3.02.00. */
export function trueObliquity(dateValue) {
  return calculateSwissTrueObliquity(absoluteDate(dateValue));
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

/** Build non-duplicated direct/converse arc labels for a normalized meridian arc. */
export function buildMeridianArcOptions(directArc, includeConverse = true) {
  if (!Number.isFinite(directArc) || directArc < 0 || directArc >= 360) {
    throw new RangeError("Прямая меридианная дуга должна находиться в диапазоне [0°, 360°).");
  }
  if (typeof includeConverse !== "boolean") {
    throw new TypeError("Параметр includeConverse должен быть логическим значением.");
  }
  const coincident = directArc < 1e-10 || 360 - directArc < 1e-10;
  const semicircle = Math.abs(directArc - 180) < 1e-10;
  const arcs = [{
    motion: coincident ? "Совпадение" : semicircle ? "Прямая/обратная" : "Прямая",
    arc: coincident ? 0 : semicircle ? 180 : directArc,
    arcBoundary: coincident ? "conjunction" : semicircle ? "half-circle" : null,
    arcSignAmbiguous: semicircle
  }];
  if (includeConverse && !coincident && !semicircle) {
    arcs.push({
      motion: "Обратная",
      arc: 360 - directArc,
      arcBoundary: null,
      arcSignAmbiguous: false
    });
  }
  return Object.freeze(arcs.map(item => Object.freeze(item)));
}

/**
 * Zodiacal meridian directions use beta=0. The optional "ecliptic" mode
 * converts each object's actual ecliptic latitude into RA/declination before
 * taking the meridian arc. Both remain MC/IC-only meridian subsets.
 */
export function calculateMeridianPrimaryDirections({
  natalInstant, natalPositions, natalAngles, key = "naibod",
  maxYears = 100, includeConverse = true, latitudeMode = "zodiacal",
  includeAnglesAsPromissors = false
} = {}) {
  const birth = absoluteDate(natalInstant);
  if (!natalPositions || typeof natalPositions !== "object" || Array.isArray(natalPositions)) {
    throw new TypeError("Передайте натальные положения объектов в виде объекта, не массива.");
  }
  if (!natalAngles || typeof natalAngles !== "object" || Array.isArray(natalAngles)) {
    throw new TypeError("Натальные углы должны быть объектом.");
  }
  for (const [name, item] of Object.entries(natalPositions)) {
    if (!item || typeof item !== "object" ||
        !Number.isFinite(item.longitude) || item.longitude < 0 || item.longitude >= 360) {
      throw new RangeError("Долгота объекта «" + name + "» должна быть числом от 0° включительно до 360°.");
    }
    if (item.latitude !== undefined &&
        (!Number.isFinite(item.latitude) || Math.abs(item.latitude) > 90)) {
      throw new RangeError("Эклиптическая широта объекта «" + name + "» должна быть от −90° до +90°.");
    }
  }
  if (!Number.isFinite(natalAngles.mc)) {
    throw new TypeError("Для меридианных дирекций нужна долгота натального MC.");
  }
  if (natalAngles.mc < 0 || natalAngles.mc >= 360) {
    throw new RangeError("Долгота натального MC должна быть в диапазоне от 0° до 360°.");
  }
  if (!KEYS[key]) throw new RangeError("Поддерживаемые ключи: Naibod и Ptolemy.");
  if (!Number.isFinite(maxYears) || maxYears <= 0 || maxYears > 150) {
    throw new RangeError("Максимальный возраст должен быть больше 0 и не более 150 лет.");
  }
  if (!["zodiacal", "ecliptic"].includes(latitudeMode)) {
    throw new RangeError("Режим широты должен быть zodiacal или ecliptic.");
  }
  if (typeof includeConverse !== "boolean") {
    throw new TypeError("Параметр includeConverse должен быть логическим значением.");
  }
  if (typeof includeAnglesAsPromissors !== "boolean") {
    throw new TypeError("Параметр includeAnglesAsPromissors должен быть логическим значением.");
  }
  if (includeAnglesAsPromissors &&
      (!Number.isFinite(natalAngles.asc) || natalAngles.asc < 0 || natalAngles.asc >= 360)) {
    throw new TypeError("Для угловых промиссоров нужна корректная долгота натального ASC.");
  }
  if (Object.keys(natalPositions).length === 0) {
    throw new RangeError("Натальная карта не содержит объектов для дирекций.");
  }
  if (latitudeMode === "ecliptic") {
    for (const [name, item] of Object.entries(natalPositions)) {
      if (Number.isFinite(item?.longitude) &&
          (!Number.isFinite(item.latitude) || Math.abs(item.latitude) > 90)) {
        throw new TypeError("Для режима ecliptic у объекта «" + name + "» нужна корректная эклиптическая широта от −90° до +90°.");
      }
    }
  }

  const obliquity = trueObliquity(birth);
  const mcEquatorial = equatorialFromEcliptic(natalAngles.mc, 0, obliquity);
  const targets = [
    { name: "MC", ...mcEquatorial },
    { name: "IC", rightAscension: norm(mcEquatorial.rightAscension + 180), declination: -mcEquatorial.declination }
  ];
  const directions = [];
  const promissorEntries = Object.entries(natalPositions).map(([name, item]) =>
    [name, item, "planet"]
  );
  if (includeAnglesAsPromissors) {
    // MC/IC are already the fixed meridian targets in this method.
    // Their mutual 180° pair lies outside the supported 150-year window;
    // ASC/DSC are the meaningful additional promissors here.
    const anglePoints = [
      ["ASC", natalAngles.asc],
      ["DSC", norm(natalAngles.asc + 180)]
    ];
    for (const [name, longitude] of anglePoints) {
      if (!Object.hasOwn(natalPositions, name)) {
        promissorEntries.push([name, { longitude, latitude: 0 }, "angle"]);
      }
    }
  }
  for (const [promissor, item, promissorSource] of promissorEntries) {
    if (!Number.isFinite(item?.longitude)) continue;
    const eclipticLatitude = latitudeMode === "ecliptic" ? item.latitude : 0;
    const equatorial = equatorialFromEcliptic(item.longitude, eclipticLatitude, obliquity);
    for (const target of targets) {
      if (promissor === target.name) continue;
      const directArc = norm(equatorial.rightAscension - target.rightAscension);
      // At 0° and 180° the converse arc is identical to the direct arc.
      // Keep one record rather than reporting the same event twice.
      const arcs = buildMeridianArcOptions(directArc, includeConverse);
      for (const entry of arcs) {
        const ageYears = entry.arc / KEYS[key].degreesPerYear;
        if (ageYears > maxYears) continue;
        const eventDate = new Date(birth.getTime() + ageYears * TROPICAL_YEAR_DAYS * DAY_MS);
        directions.push(Object.freeze({
          promissor, promissorSource, significator: target.name, motion: entry.motion,
          arcBoundary: entry.arcBoundary,
          arcSignAmbiguous: entry.arcSignAmbiguous,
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
    source: "Swiss Ephemeris 3.02.00 via swe3wasm 3.2.0",
    engineVersion: swissEphemeris.version(),
    ephemeris: "Swiss Ephemeris DE441-derived built-in data; missing files are errors",
    builtInCoverage: "1200–2400 CE",
    key: KEYS[key].label,
    maxYears,
    latitudeMode,
    includeAnglesAsPromissors,
    obliquity: Number(obliquity.toFixed(8)),
    directions: Object.freeze(directions),
    method: latitudeMode === "zodiacal"
      ? "Ограниченные zodiacal meridian directions: эклиптическая долгота промиссора при нулевой эклиптической широте переводится в прямое восхождение; дуга до RA натального MC/IC переводится в возраст выбранным ключом."
      : "Ограниченная меридианная проекция: эклиптические долгота и широта промиссора преобразуются в прямое восхождение и склонение; затем вычисляется дуга до RA натального MC/IC.",
    limitations: Object.freeze([
      "Рассчитываются только меридианные направления к MC и IC; это не полный набор первичных дирекций.",
      "Режим ecliptic учитывает эклиптическую широту в преобразовании координат, но не является полной mundane/Placidus semi-arc или position-circle процедурой.",
      "В этом меридианном методе MC/IC являются сигнификаторами; ASC/DSC/MC/IC могут дополнительно выступать промиссорами при includeAnglesAsPromissors=true. Направления к ASC/DSC рассчитываются отдельным OA/OD-методом.",
      "Не рассчитываются дома, аспекты промиссоров, параллели, контрпараллели и полные широтные варианты сигнификаторов.",
      "Истинное наклонение эклиптики даты рассчитано Swiss Ephemeris 3.02.00 через SE_ECL_NUT.",
      "Перевод дуги в возраст использует статический ключ Naibod или Ptolemy; выбор ключа — астрологическая конвенция, не астрономический факт.",
      "Результаты требуют независимой сверки с опубликованными контрольными картами перед профессиональным применением."
    ])
  });
}
