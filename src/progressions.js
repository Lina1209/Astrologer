/**
 * Secondary progressions: one ephemeris day per tropical year of life.
 * The natal chart is immutable; progressed positions are calculated at a derived
 * ephemeris instant and compared with the natal longitudes.
 */
import { calculateGeocentricPositions } from "./ephemeris.js";
import { ASPECTS, norm, validateCustomOrbs } from "./astro-math.js";

const DAY_MS = 86_400_000;
const TROPICAL_YEAR_MS = 365.2422 * DAY_MS;
const PLANETS = Object.freeze([
  "Солнце", "Луна", "Меркурий", "Венера", "Марс", "Юпитер",
  "Сатурн", "Уран", "Нептун", "Плутон", "Северный узел", "Южный узел",
  "Истинный Северный узел", "Истинный Южный узел", "Лилит (средний апогей)", "Средний лунный перигей", "Лилит (истинный апогей)", "Селена (гипотетическая h56)", "Хирон", "Фол", "Церера", "Паллада", "Юнона", "Веста"
]);

function toDate(value, label) {
  if (typeof value === "string" && !/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    throw new TypeError("Строковая дата для «" + label + "» должна содержать часовой пояс (Z или ±HH:MM).");
  }
  if (typeof value === "string") {
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:T|$)/.exec(value);
    if (match) {
      const year=Number(match[1]), month=Number(match[2]), day=Number(match[3]);
      const leap=year%4===0&&(year%100!==0||year%400===0);
      const monthDays=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
      if(month<1||month>12||day<1||day>monthDays[month-1]) {
        throw new RangeError("Дата для «" + label + "» содержит несуществующий календарный день.");
      }
    }
  }
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Укажите корректную дату: " + label + ".");
  return date;
}

function validateNatalPositions(value) {
  if (value === undefined || value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("Натальные положения должны быть объектом.");
  }
  const entries = Object.entries(value);
  if (!entries.length) throw new RangeError("Натальная карта не содержит положений.");
  for (const [name, position] of entries) {
    if (!position || typeof position !== "object" ||
        !Number.isFinite(position.longitude) || position.longitude < 0 || position.longitude >= 360) {
      throw new RangeError("Долгота объекта «" + name + "» должна быть числом от 0° включительно до 360°.");
    }
  }
  return value;
}

function angularSeparation(a, b) {
  const delta = Math.abs(norm(a) - norm(b));
  return Math.min(delta, 360 - delta);
}

function crossAspects(progressed, natal, customOrbs) {
  const result = [];
  for (const [progressedPlanet, p] of Object.entries(progressed)) {
    for (const [natalPlanet, n] of Object.entries(natal)) {
      const separation = angularSeparation(p.longitude, n.longitude);
      for (const aspect of ASPECTS) {
        const orb = Math.abs(separation - aspect.angle);
        const limit = customOrbs[aspect.name] ?? aspect.orb;
        if (orb <= limit) {
          result.push(Object.freeze({
            progressedPlanet, natalPlanet, name: aspect.name, symbol: aspect.symbol,
            exactAngle: aspect.angle, separation: Number(separation.toFixed(4)),
            orb: Number(orb.toFixed(4)), progressedLongitude: p.longitude,
            natalLongitude: n.longitude
          }));
          break;
        }
      }
    }
  }
  return result.sort((a, b) => a.orb - b.orb);
}

export function calculateSecondaryProgressions({
  natalInstant, targetInstant, natalPositions, customOrbs = {}
} = {}) {
  customOrbs = validateCustomOrbs(customOrbs);
  const natalDate = toDate(natalInstant, "рождения");
  const targetDate = toDate(targetInstant, "прогрессии");
  if (targetDate < natalDate) throw new RangeError("Дата прогрессии не может быть раньше момента рождения.");
  const ageYears = (targetDate.getTime() - natalDate.getTime()) / TROPICAL_YEAR_MS;
  const progressedInstant = new Date(natalDate.getTime() + ageYears * DAY_MS);
  const natalChart = natalPositions !== undefined
    ? { positions: validateNatalPositions(natalPositions), instant: natalDate.toISOString(), source: "Переданные натальные положения" }
    : calculateGeocentricPositions(natalDate);
  const progressedChart = calculateGeocentricPositions(progressedInstant);
  const recognizedNatalNames = PLANETS.filter(name => Number.isFinite(natalChart.positions[name]?.longitude));
  if (!recognizedNatalNames.length) {
    throw new RangeError("В переданной натальной карте нет поддерживаемых объектов прогрессий.");
  }
  const natal = Object.fromEntries(recognizedNatalNames.map(name => [name, natalChart.positions[name]]));
  const progressed = Object.fromEntries(PLANETS.filter(name => Number.isFinite(progressedChart.positions[name]?.longitude))
    .map(name => [name, progressedChart.positions[name]]));
  if (!Object.keys(natal).length) throw new RangeError("В натальной карте нет рассчитанных долгот планет.");
  const aspects = crossAspects(progressed, natal, customOrbs);
  return Object.freeze({
    natalInstant: natalDate.toISOString(), targetInstant: targetDate.toISOString(),
    progressedInstant: progressedChart.instant, ageYears, progressedDays: ageYears,
    positions: Object.freeze(progressed), aspects: Object.freeze(aspects),
    source: progressedChart.source,
    engineVersion: progressedChart.engineVersion,
    ephemeris: progressedChart.ephemeris,
    builtInCoverage: progressedChart.builtInCoverage,
    method: "Вторичные прогрессии: один средний солнечный год жизни = один эфемеридный день",
    limitations: Object.freeze([
      "Используется тропический год 365,2422 суток для перевода возраста в прогрессивное смещение.",
      "В этом модуле рассчитываются 10 планет, средние/истинные лунные узлы и оба определения лунного апогея и гипотетическая Селена h56; прогрессивные углы и дома интерфейс вычисляет отдельно при наличии координат рождения.",
      "Фазы текущих аспектов и точные даты контактов рассчитываются отдельным модулем численного поиска; точность зависит от эфемеридной модели и параметров поиска.",
      "Это астрологическая символическая техника, а не научно подтверждённый прогноз."
    ])
  });
}
