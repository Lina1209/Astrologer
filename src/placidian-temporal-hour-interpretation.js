/**
 * Data-bound explanation for the Placidian temporal-hour crossing result.
 * Text is generated only from the numeric result; it does not add predictions.
 */
function format(value, digits = 6) {
  if (!Number.isFinite(value)) return "не рассчитано";
  return value.toFixed(digits).replace(".", ",");
}

export function explainPlacidianTemporalHourResult(result) {
  if (!result || result.status !== "ok") {
    throw new TypeError("Для расшифровки нужен успешный расчёт временных часов Плацидуса.");
  }
  const rows = [
    {
      key: "promissor-temporal-hour",
      label: "Временной час промиссора",
      value: result.promissorTemporalHour,
      formula: "полу́дуга промиссора ÷ 6",
      explanation: "Используется собственная полу́дуга движущегося промиссора."
    },
    {
      key: "promissor-hourly-distance",
      label: "Часовая дистанция промиссора",
      value: result.promissorHourlyDistance,
      formula: "меридианное расстояние промиссора ÷ его временной час",
      explanation: "Показывает положение промиссора в его временных часах до пересечения горизонта."
    },
    {
      key: "opposite-temporal-hour",
      label: "Дополнительный временной час",
      value: result.oppositeTemporalHour,
      formula: "30 − временной час промиссора",
      explanation: "После пересечения горизонта применяется противоположная временная дуга."
    },
    {
      key: "significator-hourly-distance",
      label: "Часовая дистанция сигнификатора",
      value: result.significatorHourlyDistance,
      formula: "меридианное расстояние сигнификатора ÷ его временной час",
      explanation: "Рассчитывается отдельно по собственной полу́дуге фиксированного сигнификатора."
    },
    {
      key: "arc-to-horizon",
      label: "Дуга до горизонта",
      value: result.arcToHorizon,
      formula: " (6 − часовая дистанция промиссора) × его временной час",
      explanation: "Первая часть пути промиссора до математического горизонта."
    },
    {
      key: "arc-from-horizon",
      label: "Дуга после горизонта",
      value: result.arcFromHorizon,
      formula: "(6 − часовая дистанция сигнификатора) × дополнительный временной час",
      explanation: "Вторая часть конструкции, рассчитанная с временным часом после перехода."
    },
    {
      key: "directional-arc-magnitude",
      label: "Полная величина дуги",
      value: result.directionalArcMagnitude,
      formula: "дуга до горизонта + дуга после горизонта",
      explanation: "Сумма двух частей опубликованной конструкции; это величина без знака направления."
    }
  ];
  return Object.freeze({
    title: "Расшифровка дирекции по временным часам Плацидуса",
    method: result.method,
    horizonTransition: result.promissorSide + " → " + result.significatorSide,
    rows: Object.freeze(rows.map(row => Object.freeze({
      ...row,
      formattedValue: format(row.value)
    }))),
    conclusion: "Получена величина дуги " + format(result.directionalArcMagnitude) +
      "°. Знак прямого/обратного направления и календарная дата не определены этим расчётом.",
    limitations: result.limitation
  });
}
