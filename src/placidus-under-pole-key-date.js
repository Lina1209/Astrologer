import { convertPrimaryDirectionArcToKeyDate } from "./primary-direction-key-date.js";

/**
 * Project an already calculated PUP arc to a symbolic age/date.
 *
 * PUP kernels return a normalized 0–360° arc. This adapter deliberately
 * accepts only 0 <= arc < 180°: beyond the half-circle boundary the intended
 * direction cannot be inferred from a normalized arc alone. Classical
 * converse is already calculated by exchanging promissor/significator roles;
 * it is not represented as a negative modern-converse arc.
 */
export function convertPlacidusUnderPoleArcToKeyDate({
  natalInstant, arc, direction, key = "ptolemy"
} = {}) {
  if (direction !== "direct" && direction !== "classical-converse") {
    throw new RangeError("Для PUP укажите direct или classical-converse; современная converse — отдельная конвенция.");
  }
  if (!Number.isFinite(arc) || arc < 0 || arc >= 180) {
    throw new RangeError("Для датировки PUP нужна однозначная положительная дуга в диапазоне [0°, 180°). Дуги от 180° и выше не датируются автоматически.");
  }
  const projected = convertPrimaryDirectionArcToKeyDate({
    natalInstant,
    signedArc: arc,
    key,
    directionConvention: "direct"
  });
  const classicalConverse = direction === "classical-converse";
  return Object.freeze({
    ...projected,
    direction,
    directionLabel: classicalConverse ? "Классическая converse (перестановка ролей)" : "Прямая PUP",
    motion: classicalConverse ? "Классическая converse" : projected.motion,
    arcBasis: "Нормированная дуга PUP; знак не выводится из дуги автоматически.",
    warning: "Дата — символическая оценка по выбранному ключу, а не эфемеридное событие. Классическая converse рассчитана перестановкой ролей; она не равна отрицательной дуге современной converse."
  });
}
