/**
 * Explicit symbolic-key conversion for a signed primary-direction arc.
 *
 * The caller must supply a signed arc under its chosen tradition's
 * convention. This helper does not infer direction, resolve duplicate
 * events, or establish equivalence with a commercial astrology program.
 */
const DAY_MS = 86400000;
const TROPICAL_YEAR_DAYS = 365.2422;
const KEYS = Object.freeze({
  ptolemy: Object.freeze({ label: "Ptolemy", degreesPerYear: 1 }),
  naibod: Object.freeze({ label: "Naibod", degreesPerYear: 0.98564736 })
});

function parseZonedInstant(value) {
  if (typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    throw new TypeError("Нужен ISO-момент рождения с часовым поясом.");
  }
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Некорректный момент рождения.");
  return date;
}

/** Map a normalized [0, 360) arc to its shortest signed representation. */
export function shortestSignedPrimaryArc(arc) {
  if (!Number.isFinite(arc) || arc < 0 || arc >= 360) {
    throw new RangeError("Нормализованная дуга должна находиться в диапазоне [0°, 360°).");
  }
  return ((arc + 540) % 360) - 180;
}

/** Convert a tradition-signed arc to an explicitly labeled symbolic key date. */
export function convertPrimaryDirectionArcToKeyDate({
  natalInstant, signedArc, key = "ptolemy"
} = {}) {
  const birth = parseZonedInstant(natalInstant);
  if (!Number.isFinite(signedArc) || signedArc < -180 || signedArc > 180) {
    throw new RangeError("Знаковая дуга должна находиться в диапазоне от −180° до +180°.");
  }
  if (!KEYS[key]) throw new RangeError("Поддерживаемые ключи: Ptolemy и Naibod.");
  const coincident = Math.abs(signedArc) < 1e-10;
  const halfCircle = Math.abs(Math.abs(signedArc) - 180) < 1e-10;
  const ageYears = Math.abs(signedArc) / KEYS[key].degreesPerYear;
  return Object.freeze({
    signedArc: Number(signedArc.toFixed(8)),
    motion: coincident ? "Совпадение" : halfCircle ? "Прямая/обратная" : signedArc > 0 ? "Прямая" : "Обратная",
    arcBoundary: coincident ? "conjunction" : halfCircle ? "half-circle" : null,
    arcSignAmbiguous: halfCircle,
    key: KEYS[key].label,
    degreesPerYear: KEYS[key].degreesPerYear,
    ageYears: Number(ageYears.toFixed(6)),
    date: new Date(birth.getTime() + ageYears * TROPICAL_YEAR_DAYS * DAY_MS).toISOString(),
    dateType: "symbolic-key estimate",
    warning: "Дата является символической оценкой по выбранному ключу, а не эфемеридным событием или подтверждённым прогнозом."
  });
}
