/**
 * Limited primary directions: zodiacal meridian directions to MC/IC.
 * This is not a full Placidus semi-arc implementation.
 */
import { norm } from "./astro-math.js";

const DEG = Math.PI / 180;
const DAY_MS = 86400000;
const TROPICAL_YEAR_DAYS = 365.2422;
const OBLIQUITY_DEG = 23.4392911;
const KEYS = Object.freeze({
  naibod: Object.freeze({ label: "Naibod", degreesPerYear: 0.98564736 }),
  ptolemy: Object.freeze({ label: "Ptolemy", degreesPerYear: 1 })
});

export function rightAscensionFromEcliptic(longitude, obliquityDeg = OBLIQUITY_DEG) {
  if (!Number.isFinite(longitude) || !Number.isFinite(obliquityDeg) || obliquityDeg <= 0 || obliquityDeg >= 90) {
    throw new TypeError("Нужны корректные эклиптическая долгота и наклон эклиптики.");
  }
  const lambda = norm(longitude) * DEG;
  const epsilon = obliquityDeg * DEG;
  return norm(Math.atan2(Math.sin(lambda) * Math.cos(epsilon), Math.cos(lambda)) / DEG);
}

function absoluteDate(value) {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Укажите корректный момент рождения.");
  return date;
}

/**
 * @param {object} input
 * @param {Date|string} input.natalInstant Absolute UTC birth instant.
 * @param {object} input.natalPositions Map of object names to {longitude}.
 * @param {{mc:number}} input.natalAngles Ecliptic longitude of natal MC.
 * @param {"naibod"|"ptolemy"} [input.key]
 * @param {number} [input.maxYears]
 * @param {boolean} [input.includeConverse]
 */
export function calculateMeridianPrimaryDirections({
  natalInstant, natalPositions, natalAngles, key = "naibod",
  maxYears = 100, includeConverse = true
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

  const mcRa = rightAscensionFromEcliptic(natalAngles.mc);
  const targets = [
    { name: "MC", rightAscension: mcRa },
    { name: "IC", rightAscension: norm(mcRa + 180) }
  ];
  const directions = [];
  for (const [promissor, item] of Object.entries(natalPositions)) {
    if (!Number.isFinite(item?.longitude)) continue;
    const ra = rightAscensionFromEcliptic(item.longitude);
    for (const target of targets) {
      const arcs = [
        { motion: "Прямая", arc: norm(ra - target.rightAscension) }
      ];
      if (includeConverse) arcs.push({ motion: "Обратная", arc: norm(target.rightAscension - ra) });
      for (const entry of arcs) {
        const ageYears = entry.arc / KEYS[key].degreesPerYear;
        if (ageYears > maxYears) continue;
        const eventDate = new Date(birth.getTime() + ageYears * TROPICAL_YEAR_DAYS * DAY_MS);
        directions.push(Object.freeze({
          promissor, significator: target.name, motion: entry.motion,
          promissorRightAscension: ra,
          significatorRightAscension: target.rightAscension,
          arc: Number(entry.arc.toFixed(8)),
          ageYears: Number(ageYears.toFixed(6)),
          date: eventDate.toISOString(),
          key: KEYS[key].label
        }));
      }
    }
  }
  directions.sort((a, b) => a.ageYears - b.ageYears);
  return Object.freeze({
    natalInstant: birth.toISOString(),
    key: KEYS[key].label,
    maxYears,
    directions: Object.freeze(directions),
    method: "Ограниченные zodiacal meridian directions: эклиптическая долгота промиссора переводится в прямое восхождение; дуга до RA натального MC/IC переводится в возраст выбранным ключом.",
    limitations: Object.freeze([
      "Это только меридианные направления к MC и IC, не полный набор первичных дирекций.",
      "Используется проекция на эклиптику: эклиптическая широта промиссоров не учитывается.",
      "Не рассчитываются направления к Asc/Desc, домам, аспекты промиссоров, mundane/Placidus semi-arc directions и широтные варианты.",
      "Использовано фиксированное среднее наклонение эклиптики J2000; перед профессиональным использованием нужна независимая сверка с контрольными картами.",
      "Перевод дуги в возраст использует выбранный статический ключ Naibod или Ptolemy; выбор ключа — астрологическая конвенция, не астрономический факт."
    ])
  });
}
