/**
 * Chart-wide Placidus/Ptolemaic semi-arc mundane conjunction candidates.
 *
 * The engine enumerates each unordered pair once. "Direct" uses the first
 * point as promissor and the second as significator. "Classical converse"
 * swaps those roles and performs a fresh direct calculation; it is NOT
 * implemented by negating a direct arc.
 *
 * Research scope: conjunctions only. Aspect branches, full school-specific
 * promissor selection, independently published full-chart controls and UI
 * integration remain separate work.
 */
import { calculatePlacidianMundoConjunction } from "./placidian-mundo-position.js";

function validatePoints(points) {
  if (!points || typeof points !== "object" || Array.isArray(points) ||
      Object.keys(points).length < 2) {
    throw new TypeError("Нужен объект минимум с двумя точками карты.");
  }
  for (const [name, point] of Object.entries(points)) {
    if (!name.trim() || !point || typeof point !== "object" ||
        Array.isArray(point) ||
        !Number.isFinite(point.rightAscension) ||
        !Number.isFinite(point.declination)) {
      throw new TypeError("Для каждой точки нужны имя, числовые RA и склонение.");
    }
    if (point.rightAscension < 0 || point.rightAscension >= 360 ||
        point.declination < -90 || point.declination > 90) {
      throw new RangeError("Координаты точки «" + name + "» вне допустимого диапазона.");
    }
  }
}

/**
 * Enumerate Placidus semi-arc mundane conjunctions for a chart.
 *
 * points: { Sun: { rightAscension, declination }, Moon: {...}, ... }
 * Each unordered pair produces one direct candidate and, optionally, one
 * classical-converse candidate with promissor/significator roles exchanged.
 */
export function enumeratePlacidianSemiArcConjunctions({
  points,
  ramc,
  geographicLatitude,
  includeClassicalConverse = true
} = {}) {
  validatePoints(points);
  if (!Number.isFinite(ramc) || ramc < 0 || ramc >= 360) {
    throw new RangeError("RAMC должен находиться в диапазоне [0°, 360°).");
  }
  if (!Number.isFinite(geographicLatitude) ||
      geographicLatitude <= -90 || geographicLatitude >= 90) {
    throw new RangeError("Географическая широта должна быть строго между −90° и +90°.");
  }
  if (typeof includeClassicalConverse !== "boolean") {
    throw new TypeError("includeClassicalConverse должен быть логическим значением.");
  }

  const entries = Object.entries(points);
  const candidates = [];
  let solvedCount = 0;
  let unsupportedCount = 0;

  const append = (promissorName, significatorName, motion) => {
    const promissor = points[promissorName];
    const significator = points[significatorName];
    const calculation = calculatePlacidianMundoConjunction({
      promissorRightAscension: promissor.rightAscension,
      promissorDeclination: promissor.declination,
      significatorRightAscension: significator.rightAscension,
      significatorDeclination: significator.declination,
      ramc,
      geographicLatitude,
      direction: "direct"
    });
    const solved = calculation.status === "solved";
    if (solved) solvedCount += 1;
    else unsupportedCount += 1;
    candidates.push(Object.freeze({
      id: promissorName + "->" + significatorName + ":" + motion,
      motion,
      promissor: promissorName,
      significator: significatorName,
      status: calculation.status,
      directionalArc: calculation.directionalArc,
      arcConvention: calculation.arcConvention ?? null,
      calculation,
      dateProjectionStatus: "not-computed; requires a separately validated key and motion convention"
    }));
  };

  for (let i = 0; i < entries.length; i += 1) {
    for (let j = i + 1; j < entries.length; j += 1) {
      const first = entries[i][0];
      const second = entries[j][0];
      append(first, second, "direct");
      if (includeClassicalConverse) {
        // Classical converse is a new direct calculation with roles swapped.
        append(second, first, "classical-converse");
      }
    }
  }

  return Object.freeze({
    status: unsupportedCount === 0 ? "solved"
      : solvedCount === 0 ? "unsupported" : "partial",
    method: "Placidian/Ptolemaic semi-arc mundane conjunction candidates",
    ramc,
    geographicLatitude,
    pointCount: entries.length,
    pairCount: entries.length * (entries.length - 1) / 2,
    includeClassicalConverse,
    solvedCount,
    unsupportedCount,
    candidates: Object.freeze(candidates),
    limitations: Object.freeze([
      "Для каждой неупорядоченной пары строится прямая дирекция; классическая converse рассчитывается повторно с перестановкой ролей промиссора и сигнификатора.",
      "Converse не получается простым изменением знака прямой дуги.",
      "Перечисляются только мунданные соединения; аспекты, зодиакальные промиссоры и выбор исторической школы пока не входят в этот модуль.",
      "Знаковая дуга возвращается как геометрический результат; возраст и дата не вычисляются.",
      "Необходима независимая опубликованная полнокартная числовая проверка до использования как завершённого движка."
    ])
  });
}
