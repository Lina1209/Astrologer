/**
 * Chart-wide Placidus/Ptolemaic semi-arc mundane aspect candidates.
 *
 * Every unordered point pair is tested for each requested aspect and mundane
 * branch. Classical converse is a fresh calculation with promissor and
 * significator exchanged; it is not a sign-flipped direct arc.
 *
 * This is a geometric research enumerator, not a complete school-specific
 * primary-direction engine or a zodiacal aspect enumerator.
 */
import { calculatePlacidianMundoAspectDirection } from "./placidian-mundo-position.js";

function validatePoints(points) {
  if (!points || typeof points !== "object" || Array.isArray(points) ||
      Object.keys(points).length < 2) {
    throw new TypeError("Нужен объект минимум с двумя точками карты.");
  }
  for (const [name, point] of Object.entries(points)) {
    if (typeof name !== "string" || !name.trim() ||
        !point || typeof point !== "object" || Array.isArray(point) ||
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

function validateAspects(aspects) {
  if (!Array.isArray(aspects) || aspects.length === 0) {
    throw new TypeError("Передайте непустой список аспектов { name, angle }.");
  }
  const names = new Set();
  for (const aspect of aspects) {
    if (!aspect || typeof aspect !== "object" ||
        typeof aspect.name !== "string" || !aspect.name.trim() ||
        !Number.isFinite(aspect.angle) || aspect.angle <= 0 || aspect.angle > 180) {
      throw new RangeError("Аспект должен иметь имя и угол больше 0° и не больше 180°.");
    }
    if (names.has(aspect.name)) {
      throw new RangeError("Названия аспектов должны быть уникальными.");
    }
    names.add(aspect.name);
  }
}

function validateOrientations(orientations) {
  if (!Array.isArray(orientations) || orientations.length === 0 ||
      orientations.some(value => !["forward", "backward"].includes(value)) ||
      new Set(orientations).size !== orientations.length) {
    throw new RangeError("Ветви аспектов: уникальные значения forward и/или backward.");
  }
}

/**
 * Enumerate mundane aspect directions for all unordered point pairs.
 *
 * points: { Sun: { rightAscension, declination }, Moon: {...}, ... }
 * aspects: [{ name: "sextile", angle: 60 }, ...]
 * orientations: ["forward", "backward"] by default.
 */
export function enumeratePlacidianSemiArcMundaneAspects({
  points,
  ramc,
  geographicLatitude,
  aspects,
  orientations = ["forward", "backward"],
  includeClassicalConverse = true
} = {}) {
  validatePoints(points);
  validateAspects(aspects);
  validateOrientations(orientations);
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

  const append = (promissorName, significatorName, aspect, orientation, motion) => {
    const promissor = points[promissorName];
    const significator = points[significatorName];
    const calculation = calculatePlacidianMundoAspectDirection({
      promissorRightAscension: promissor.rightAscension,
      promissorDeclination: promissor.declination,
      significatorRightAscension: significator.rightAscension,
      significatorDeclination: significator.declination,
      ramc,
      geographicLatitude,
      aspectAngle: aspect.angle,
      aspectOrientation: orientation,
      direction: "direct"
    });
    const solved = calculation.status === "solved";
    if (solved) solvedCount += 1;
    else unsupportedCount += 1;
    candidates.push(Object.freeze({
      id: [promissorName, significatorName, aspect.name, orientation, motion]
        .map(value => encodeURIComponent(String(value))).join("::"),
      motion,
      promissor: promissorName,
      significator: significatorName,
      aspect: Object.freeze({ name: aspect.name, angle: aspect.angle }),
      aspectOrientation: orientation,
      status: calculation.status,
      directionalArc: calculation.directionalArc,
      arcConvention: calculation.arcConvention ?? null,
      calculation,
      dateProjectionStatus: "not-computed; requires separately validated key and motion convention"
    }));
  };

  for (let i = 0; i < entries.length; i += 1) {
    for (let j = i + 1; j < entries.length; j += 1) {
      const first = entries[i][0];
      const second = entries[j][0];
      for (const aspect of aspects) {
        for (const orientation of orientations) {
          append(first, second, aspect, orientation, "direct");
          if (includeClassicalConverse) {
            // Classical converse means swapping roles and recalculating.
            append(second, first, aspect, orientation, "classical-converse");
          }
        }
      }
    }
  }

  return Object.freeze({
    status: unsupportedCount === 0 ? "solved"
      : solvedCount === 0 ? "unsupported" : "partial",
    method: "Placidian/Ptolemaic semi-arc mundane aspect candidates",
    aspectSystem: "mundane; distinct from zodiacal/ecliptic aspect promissors",
    ramc,
    geographicLatitude,
    pointCount: entries.length,
    pairCount: entries.length * (entries.length - 1) / 2,
    aspects: Object.freeze(aspects.map(({ name, angle }) => Object.freeze({ name, angle }))),
    orientations: Object.freeze([...orientations]),
    includeClassicalConverse,
    solvedCount,
    unsupportedCount,
    candidates: Object.freeze(candidates),
    limitations: Object.freeze([
      "Для каждой неупорядоченной пары рассчитываются заданные мунданные аспекты в выбранных ветвях.",
      "Классическая converse рассчитывается повторно с перестановкой ролей; знак прямой дуги не инвертируется.",
      "Forward/backward обозначают геометрические ветви мунданной окружности, а не окончательную историческую классификацию dexter/sinister.",
      "Модуль не смешивает мунданные аспекты с зодиакальными аспектными промиссорами.",
      "Знаковая дуга возвращается как геометрический результат; возраст и дата не вычисляются.",
      "Нужна независимая опубликованная полнокартная числовая проверка перед использованием как завершённого движка."
    ])
  });
}
