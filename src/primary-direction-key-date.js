const DAY_MS = 86400000;
const TROPICAL_YEAR_DAYS = 365.2422;
const KEYS = Object.freeze({
  ptolemy: Object.freeze({ label: "Ptolemy", degreesPerYear: 1 }),
  naibod: Object.freeze({ label: "Naibod", degreesPerYear: 0.98564736 })
});

function parseZonedInstant(value) {
  if (typeof value !== "string") {
    throw new TypeError("Нужен ISO-момент рождения с часовым поясом.");
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
  if (!match) throw new TypeError("Нужен ISO-момент рождения с часовым поясом.");
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, , zone, sign, offsetHourText, offsetMinuteText] = match;
  const year = Number(yearText), month = Number(monthText), day = Number(dayText);
  const hour = Number(hourText), minute = Number(minuteText), second = Number(secondText);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > monthDays[month - 1] ||
      hour > 23 || minute > 59 || second > 59) {
    throw new RangeError("ISO-момент содержит несуществующую календарную дату или время.");
  }
  if (zone !== "Z") {
    const offsetHour = Number(offsetHourText), offsetMinute = Number(offsetMinuteText);
    if (offsetHour > 14 || offsetMinute > 59 || (offsetHour === 14 && offsetMinute !== 0)) {
      throw new RangeError("Недопустимое UTC-смещение в ISO-моменте.");
    }
  }
  // ECMAScript Date has millisecond precision; normalize 1–9 ISO fractional
  // digits explicitly so valid sub-millisecond input is accepted and truncated
  // (never rounded) at the representable millisecond boundary.
  const normalized = value.replace(/\.(\d{1,9})(?=Z|[+-])/, (_, fraction) =>
    `.${fraction.slice(0, 3).padEnd(3, "0")}`
  );
  const date = new Date(normalized);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Некорректный момент рождения.");
  return date;
}

/**
 * Convert an explicitly classified signed arc to a symbolic key date.
 * This does not establish that a direction method's signed arc is correct.
 */
export function convertPrimaryDirectionArcToKeyDate({
  natalInstant, signedArc, key = "ptolemy", directionConvention
} = {}) {
  const birth = parseZonedInstant(natalInstant);
  if (!["direct", "modern-converse"].includes(directionConvention)) {
    throw new RangeError(
      "Укажите direct или modern-converse. Классическая converse требует перестановки ролей в самом расчёте и не кодируется отрицательной дугой."
    );
  }
  if (!Number.isFinite(signedArc) || signedArc < -180 || signedArc > 180) {
    throw new RangeError("Знаковая дуга должна находиться в диапазоне от −180° до +180°.");
  }
  if (directionConvention === "direct" && signedArc < 0) {
    throw new RangeError("Для direct нужна неотрицательная дуга.");
  }
  if (directionConvention === "modern-converse" && signedArc > 0) {
    throw new RangeError("Для modern-converse нужна неположительная дуга.");
  }
  if (!KEYS[key]) throw new RangeError("Поддерживаемые ключи: Ptolemy и Naibod.");
  const coincident = Math.abs(signedArc) < 1e-10;
  const halfCircle = Math.abs(Math.abs(signedArc) - 180) < 1e-10;
  const ageYears = Math.abs(signedArc) / KEYS[key].degreesPerYear;
  const motion = coincident ? "Совпадение"
    : halfCircle ? "Прямая/обратная (граница 180°)"
    : directionConvention === "direct" ? "Прямая"
    : "Обратная (современная конвенция)";
  return Object.freeze({
    signedArc: Number(signedArc.toFixed(8)),
    directionConvention,
    motion,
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
