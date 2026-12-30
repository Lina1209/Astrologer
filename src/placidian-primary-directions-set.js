/**
 * Chart-wide pair enumeration for the explicitly limited Ptolemy /
 * Placidus-classic proportional semi-arc kernel.
 *
 * This module does not calculate aspect rays, mundane directions,
 * directions to house cusps/angles, or a complete converse engine.
 * Each fixed point must carry its quadrant from the chart's quadrant-house system.
 */
import { calculatePtolemySemiArcDirection } from "./placidian-primary-directions.js";

function validatePoints(points, label) {
  if (!Array.isArray(points) || points.length === 0 || points.length > 100) {
    throw new RangeError(label + " должны быть непустым массивом не более чем из 100 точек.");
  }
  const names = new Set();
  for (const point of points) {
    if (!point || typeof point !== "object" || Array.isArray(point) ||
        typeof point.name !== "string" || !point.name.trim()) {
      throw new TypeError("Каждая точка в списке «" + label + "» должна иметь непустое имя.");
    }
    if (names.has(point.name)) {
      throw new RangeError("В списке «" + label + "» повторяется имя точки: " + point.name);
    }
    names.add(point.name);
    if (!Number.isFinite(point.rightAscension) ||
        !Number.isFinite(point.declination) ||
        point.declination < -90 || point.declination > 90) {
      throw new TypeError("Точка «" + point.name + "» должна иметь корректные RA и склонение.");
    }
  }
}

export function calculatePtolemyDirectionSet({
  significators, promissors, geographicLatitude, rightAscensionMC,
  regionMode = "quadrant-table", directionMode = "direct"
} = {}) {
  if (!["direct", "converse", "both"].includes(directionMode)) {
    throw new RangeError("Режим направления должен быть direct, converse или both.");
  }
  validatePoints(significators, "сигнификаторы");
  validatePoints(promissors, "промиссоры");
  if (significators.length * promissors.length > 10000) {
    throw new RangeError("Слишком много сочетаний для одного расчёта дирекций (максимум 10 000).");
  }
  const directions = [];
  const skipped = [];
  const modes = directionMode === "both" ? ["direct", "converse"] : [directionMode];
  for (const significator of significators) {
    if (![1, 2, 3, 4].includes(significator.quadrant)) {
      throw new RangeError("Для сигнификатора «" + significator.name +
        "» укажите квадрант 1–4 по системе домов квадрантного типа.");
    }
  }
  if (directionMode !== "direct") {
    for (const promissor of promissors) {
      if (![1, 2, 3, 4].includes(promissor.quadrant)) {
        throw new RangeError("Для промиссора «" + promissor.name +
          "» укажите квадрант 1–4 для расчёта классического converse.");
      }
    }
  }
  for (const significator of significators) {
    for (const promissor of promissors) {
      if (significator.name === promissor.name) {
        skipped.push(Object.freeze({
          promissor: promissor.name,
          significator: significator.name,
          reason: "same-point"
        }));
        continue;
      }
      for (const mode of modes) {
        const fixedPoint = mode === "direct" ? significator : promissor;
        const movingPoint = mode === "direct" ? promissor : significator;
        const result = calculatePtolemySemiArcDirection({
          significator: fixedPoint,
          promissor: movingPoint,
          geographicLatitude,
          rightAscensionMC,
          quadrant: fixedPoint.quadrant,
          regionMode
        });
        directions.push(Object.freeze({
          promissor: promissor.name,
          significator: significator.name,
          direction: mode,
          isConverse: mode === "converse",
          fixedPointName: fixedPoint.name,
          movingPointName: movingPoint.name,
          fixedRightAscension: fixedPoint.rightAscension,
          fixedDeclination: fixedPoint.declination,
          movingRightAscension: movingPoint.rightAscension,
          movingDeclination: movingPoint.declination,
          quadrant: fixedPoint.quadrant,
          quadrantSource: fixedPoint.quadrantSource || "caller-supplied",
          ...result
        }));
      }
    }
  }
  directions.sort((a, b) => {
    if (a.status !== b.status) return a.status === "ok" ? -1 : 1;
    return a.significator.localeCompare(b.significator, "ru") ||
      a.promissor.localeCompare(b.promissor, "ru") ||
      a.direction.localeCompare(b.direction, "en");
  });
  return Object.freeze({
    method: "Ptolemy / Placidus-classic proportional semi-arc",
    regionMode,
    directionMode,
    count: directions.length,
    successfulCount: directions.filter(item => item.status === "ok").length,
    unsupportedCount: directions.filter(item => item.status !== "ok").length,
    skippedCount: skipped.length,
    directions: Object.freeze(directions),
    skipped: Object.freeze(skipped),
    limitations: Object.freeze([
      "Это пакетный расчёт пар точек, а не полный движок первичных дирекций.",
      "Квадрант каждого фиксированного пункта должен быть определён по фактическим куспидам квадрантной системы домов.",
      "Аспектные промиссоры, углы и куспиды, mundane-направления и датировка по ключам здесь не рассчитываются. Converse реализован только как классическая перестановка фиксированной и движущейся точек.",
      "Циркумполярные и геометрически неподдерживаемые случаи сохраняются в результате как отдельные статусы, а не подменяются числовой дугой."
    ])
  });
}
