/**
 * Batch generator for zodiacal Placidus-Under-the-Pole aspect pairs.
 *
 * Enumerates supplied natal promissors × selected aspect rays × supplied
 * fixed significators. It delegates every pair to the independently tested
 * direct/converse kernels and preserves unsupported geometry as null arcs.
 *
 * This is a geometric batch, not an event-date solver or chart renderer.
 */
import {
  calculatePlacidusUnderPoleAspectDirection,
  calculatePlacidusUnderPoleAspectClassicalConverse
} from "./placidus-under-pole-aspect-promissors.js";

export const PUP_BATCH_DEFAULT_ASPECTS = Object.freeze([
  Object.freeze({ name: "conjunction", angle: 0 }),
  Object.freeze({ name: "sextile", angle: 60 }),
  Object.freeze({ name: "square", angle: 90 }),
  Object.freeze({ name: "trine", angle: 120 }),
  Object.freeze({ name: "opposition", angle: 180 })
]);

// Research-only minor aspects: exploratory extension, not a validated classical PUP convention.
export const PUP_BATCH_RESEARCH_MINOR_ASPECTS = Object.freeze([
  Object.freeze({ name: "semisextile", angle: 30 }),
  Object.freeze({ name: "semisquare", angle: 45 }),
  Object.freeze({ name: "sesquiquadrate", angle: 135 }),
  Object.freeze({ name: "quincunx", angle: 150 })
]);

export const PUP_BATCH_RESEARCH_ASPECTS = Object.freeze([
  ...PUP_BATCH_DEFAULT_ASPECTS,
  ...PUP_BATCH_RESEARCH_MINOR_ASPECTS
]);

function validateNamedPoints(points, label, coordinateKeys) {
  if (!Array.isArray(points) || points.length === 0 || points.length > 64) {
    throw new RangeError(label + ": передайте от 1 до 64 точек.");
  }
  const names = new Set();
  for (const point of points) {
    if (!point || typeof point.name !== "string" || !point.name.trim()) {
      throw new TypeError(label + ": каждой точке требуется непустое имя.");
    }
    const name = point.name.trim();
    if (names.has(name)) throw new RangeError(label + ": повторяется имя «" + name + "».");
    names.add(name);
    for (const key of coordinateKeys) {
      if (!Number.isFinite(point[key])) {
        throw new TypeError(label + ": у «" + name + "» отсутствует числовое поле " + key + ".");
      }
    }
    if ((point.rightAscension === undefined) !== (point.declination === undefined)) {
      throw new TypeError(label + ": у «" + name + "» фактические RA и склонение должны передаваться вместе.");
    }
    if (point.rightAscension !== undefined &&
        (point.rightAscension < 0 || point.rightAscension >= 360 ||
         point.declination <= -90 || point.declination >= 90)) {
      throw new RangeError(label + ": у «" + name + "» недопустимые фактические RA/склонение.");
    }
  }
}

function validateAspects(aspects) {
  if (!Array.isArray(aspects) || aspects.length === 0 || aspects.length > 16) {
    throw new RangeError("Выберите от 1 до 16 аспектов.");
  }
  const seen = new Set();
  for (const aspect of aspects) {
    if (!aspect || typeof aspect.name !== "string" || !aspect.name.trim() ||
        !Number.isFinite(aspect.angle) || aspect.angle < 0 || aspect.angle > 180) {
      throw new TypeError("Каждый аспект должен иметь имя и угол от 0° до 180°.");
    }
    const key = aspect.name.trim().toLowerCase() + ":" + aspect.angle;
    if (seen.has(key)) throw new RangeError("Список аспектов содержит повтор: " + aspect.name);
    seen.add(key);
  }
}

const UNIQUE_RAY_TOLERANCE = 1e-10;

function aspectSides(angle) {
  return angle <= UNIQUE_RAY_TOLERANCE || Math.abs(angle - 180) <= UNIQUE_RAY_TOLERANCE
    ? ["single"]
    : ["dexter", "sinister"];
}

function makeInterpretation({ direction, promissor, aspect, side, significator, result }) {
  const sideText = side === "single" ? "единственный луч"
    : side === "dexter" ? "декстёрский луч (долгота − угол)"
    : "синистерский луч (долгота + угол)";
  if (result.status !== "ok") {
    return "Пара " + promissor.name + " — " + aspect.name + " — " + significator.name +
      " не рассчитана: " + (result.explanation || result.status) +
      " Дуга не подставлена и не интерпретируется.";
  }
  const modeText = direction === "direct"
    ? "Фиксированный сигнификатор сохраняет собственный полюс."
    : (result.conversePoleBasis === "natal-promissor-actual-coordinates"
        ? "После обмена ролями фиксированным стал сам натальный промиссор; его полюс рассчитан по фактическим RA/склонению с учётом эклиптической широты."
        : "После обмена ролями фиксированной стала зодиакальная аспектная точка; её полюс пересчитан.");
  return "Промиссор: " + promissor.name + "; аспект: " + aspect.name + " " +
    aspect.angle + "°; " + sideText + "; сигнификатор: " + significator.name +
    ". Рассчитанная " + (direction === "direct" ? "прямая" : "классическая обратная") +
    " PUP-дуга: " + result.arc.toFixed(8) + "°. " + modeText +
    " Это геометрическая дуга; дата события и временной ключ здесь не вычисляются.";
}

/**
 * @param {object} args
 * @param {Array<{name:string,longitude:number}>} args.promissors Natal ecliptic longitudes.
 * @param {Array<{name:string,rightAscension:number,declination:number}>} args.significators
 * @param {Array<{name:string,angle:number}>} [args.aspects]
 * @param {number} args.obliquity True ecliptic obliquity in degrees.
 * @param {number} args.geographicLatitude Observer latitude in degrees.
 * @param {number} args.rightAscensionMC Natal RAMC in degrees.
 * @param {boolean} [args.includeDirect=true]
 * @param {boolean} [args.includeClassicalConverse=true]
 */
export function calculatePlacidusUnderPoleAspectBatch({
  promissors,
  significators,
  aspects = PUP_BATCH_DEFAULT_ASPECTS,
  obliquity,
  geographicLatitude,
  rightAscensionMC,
  includeDirect = true,
  includeClassicalConverse = true
} = {}) {
  validateNamedPoints(promissors, "Промиссоры", ["longitude"]);
  validateNamedPoints(significators, "Сигнификаторы", ["rightAscension", "declination"]);
  for (const point of promissors) {
    if (point.longitude < 0 || point.longitude >= 360) {
      throw new RangeError("Долгота промиссора «" + point.name + "» должна быть в [0°, 360°).");
    }
  }
  for (const point of significators) {
    if (point.rightAscension < 0 || point.rightAscension >= 360 ||
        point.declination <= -90 || point.declination >= 90) {
      throw new RangeError("У сигнификатора «" + point.name + "» недопустимые RA/склонение.");
    }
  }
  validateAspects(aspects);
  if (!Number.isFinite(obliquity) || obliquity <= 0 || obliquity >= 90) {
    throw new RangeError("Нужно истинное наклонение эклиптики в градусах.");
  }
  if (!Number.isFinite(geographicLatitude) ||
      geographicLatitude <= -90 || geographicLatitude >= 90 ||
      !Number.isFinite(rightAscensionMC)) {
    throw new RangeError("Нужны корректная географическая широта и RAMC.");
  }
  if (typeof includeDirect !== "boolean" || typeof includeClassicalConverse !== "boolean" ||
      (!includeDirect && !includeClassicalConverse)) {
    throw new RangeError("Нужно включить прямые и/или классические обратные дирекции.");
  }

  const directions = [];
  for (const promissor of promissors) {
    for (const aspect of aspects) {
      for (const aspectSide of aspectSides(aspect.angle)) {
        for (const significator of significators) {
          const common = {
            significator,
            promissorLongitude: promissor.longitude,
            aspectAngle: aspect.angle,
            aspectSide,
            obliquity,
            geographicLatitude,
            rightAscensionMC,
            ...(Number.isFinite(promissor.rightAscension) && Number.isFinite(promissor.declination)
              ? { promissorCoordinates: {
                  rightAscension: promissor.rightAscension,
                  declination: promissor.declination
                } }
              : {})
          };
          const variants = [];
          if (includeDirect) {
            variants.push({
              direction: "direct",
              result: calculatePlacidusUnderPoleAspectDirection(common)
            });
          }
          if (includeClassicalConverse) {
            variants.push({
              direction: "classical-converse",
              result: calculatePlacidusUnderPoleAspectClassicalConverse(common)
            });
          }
          for (const variant of variants) {
            const result = variant.result;
            directions.push(Object.freeze({
              id: [promissor.name, aspect.name, aspectSide, significator.name, variant.direction].join("::"),
              promissor: promissor.name,
              promissorLongitude: promissor.longitude,
              aspect: aspect.name,
              aspectAngle: aspect.angle,
              aspectSide,
              significator: significator.name,
              direction: variant.direction,
              status: result.status,
              arc: result.status === "ok" ? result.arc : null,
              aspectPoint: result.aspectPoint,
              branch: result.branch ?? null,
              hemisphere: result.hemisphere ?? null,
              significatorPole: result.significatorPole ?? null,
              result,
              interpretation: makeInterpretation({
                direction: variant.direction, promissor, aspect,
                side: aspectSide, significator, result
              })
            }));
          }
        }
      }
    }
  }
  const successful = directions.filter(item => item.status === "ok").length;
  return Object.freeze({
    method: "Placidus Under the Pole — zodiacal aspect batch",
    projection: "zodiacal-zero-ecliptic-latitude",
    aspects: Object.freeze(aspects.map(item => Object.freeze({ ...item }))),
    promissorCount: promissors.length,
    significatorCount: significators.length,
    directionCount: directions.length,
    successfulCount: successful,
    unsupportedCount: directions.length - successful,
    directions: Object.freeze(directions),
    limitations: Object.freeze([
      "Рассчитываются только перечисленные пары промиссор × аспектный луч × сигнификатор.",
      "Аспектная точка имеет нулевую эклиптическую широту: это зодиакальная, не mundанная проекция.",
      "Классическая обратная дирекция выполняется обменом ролей и новым расчётом полюса; это не отрицание прямой дуги.",
      "Неподдерживаемая геометрия сохраняется со статусом и null-дугой; события не выдумываются.",
      "Временной ключ, даты событий, полный набор первичных дирекций, карта и PDF-отчёт этим модулем не рассчитываются."
    ])
  });
}
