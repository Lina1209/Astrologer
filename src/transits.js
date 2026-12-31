/**
 * Transit-to-natal aspect calculation.
 * Natal longitudes are held fixed; transit longitudes come from Swiss Ephemeris 3.02.00.
 */
import { ASPECTS, norm, validateCustomOrbs } from "./astro-math.js";
import { calculateGeocentricPositions } from "./ephemeris.js";
import { houseOf } from "./interpretations.js";

const PLANETS = Object.freeze(["Солнце","Луна","Меркурий","Венера","Марс","Юпитер","Сатурн","Уран","Нептун","Плутон","Северный узел","Южный узел","Истинный Северный узел","Истинный Южный узел","Лилит (средний апогей)","Средний лунный перигей","Лилит (истинный апогей)","Селена (гипотетическая h56)","Хирон","Фол","Церера","Паллада","Юнона","Веста"]);
const separation = (a, b) => {
  const delta = Math.abs(norm(a) - norm(b));
  return Math.min(delta, 360 - delta);
};

export function calculateTransits({
  natalPositions,
  transitInstant,
  cusps = [],
  customOrbs = {},
  lookAheadDays = 0.1
} = {}) {
  if (!natalPositions || typeof natalPositions !== "object" || Array.isArray(natalPositions)) {
    throw new TypeError("Передайте рассчитанные натальные положения планет.");
  }
  if (!Number.isFinite(lookAheadDays) || lookAheadDays <= 0 || lookAheadDays > 1) {
    throw new RangeError("Интервал оценки applying/separating должен быть больше 0 и не более 1 суток.");
  }
  customOrbs = validateCustomOrbs(customOrbs);
  const natal = Object.fromEntries(PLANETS
    .filter(name => Number.isFinite(natalPositions[name]?.longitude))
    .map(name => [name, natalPositions[name].longitude]));
  if (!Object.keys(natal).length) throw new RangeError("В натальной карте нет корректных долгот планет.");

  const transitChart = calculateGeocentricPositions(transitInstant);
  const futureInstant = new Date(new Date(transitChart.instant).getTime() + lookAheadDays * 86_400_000);
  const futureChart = calculateGeocentricPositions(futureInstant);
  const transits = Object.fromEntries(Object.entries(transitChart.positions).map(([name, item]) => [
    name,
    Object.freeze({ ...item, house: houseOf(item.longitude, cusps) })
  ]));
  const aspects = [];

  for (const [transitPlanet, transit] of Object.entries(transits)) {
    for (const [natalPlanet, natalLongitude] of Object.entries(natal)) {
      const currentSeparation = separation(transit.longitude, natalLongitude);
      for (const aspect of ASPECTS) {
        const orb = Math.abs(currentSeparation - aspect.angle);
        const limit = customOrbs[aspect.name] ?? aspect.orb;
        if (orb > limit) continue;
        const futureLongitude = futureChart.positions[transitPlanet]?.longitude;
        if (!Number.isFinite(futureLongitude)) continue;
        const futureSeparation = separation(futureLongitude, natalLongitude);
        const futureOrb = Math.abs(futureSeparation - aspect.angle);
        const motion = Math.abs(futureOrb - orb) < 1e-7 ? "почти точный" :
          futureOrb < orb ? "сходящийся" : "расходящийся";
        aspects.push(Object.freeze({
          transitPlanet,
          natalPlanet,
          name: aspect.name,
          symbol: aspect.symbol,
          exactAngle: aspect.angle,
          separation: Number(currentSeparation.toFixed(4)),
          orb: Number(orb.toFixed(4)),
          motion,
          transitLongitude: transit.longitude,
          natalLongitude
        }));
        break;
      }
    }
  }

  aspects.sort((a, b) => a.orb - b.orb);
  return Object.freeze({
    instant: transitChart.instant,
    positions: Object.freeze(transits),
    aspects: Object.freeze(aspects),
    source: transitChart.source,
    engineVersion: transitChart.engineVersion,
    ephemeris: transitChart.ephemeris,
    builtInCoverage: transitChart.builtInCoverage,
    limitations: Object.freeze([
      "Натальные долготы считаются фиксированными; рассчитываются транзитные планеты, средние/истинные узлы и оба определения лунного апогея к натальным объектам.",
      "Сходящийся/расходящийся статус определяется сравнением текущего и будущего положения по эфемериде на заданном коротком интервале, а не линейной экстраполяцией скорости.",
      "Этот модуль описывает только выбранный момент. Точные даты контактов, повторные проходы и временные окна рассчитываются отдельным модулем календаря транзитов.",
      "Если куспиды не переданы, дом транзитной планеты остаётся неопределённым."
    ])
  });
}
