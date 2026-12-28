const ANGLE_ALIASES = new Map([
  ["asc", "ascendant"], ["ascendant", "ascendant"], ["асцендент", "ascendant"],
  ["mc", "midheaven"], ["midheaven", "midheaven"], ["середина неба", "midheaven"],
  ["vertex", "vertex"], ["вертекс", "vertex"],
  ["armc", "armc"], ["ramc", "armc"],
]);

function cleanLabel(value) {
  return String(value ?? "").trim().toLocaleLowerCase("ru-RU")
    .replace(/[.:]/g, "").replace(/\\s+/g, " ");
}

function parseNumber(value, label, { angle = false, format = "decimal" } = {}) {
  const source = String(value ?? "").trim();
  if (!source) return null;
  if (format === "dms" && angle && /[°'′″":]/.test(source)) {
    const match = /^([+-]?\\d+(?:[.,]\\d+)?)\\s*(?:°|d)?\\s*(?:(\\d+(?:[.,]\\d+)?)\\s*(?:'|′|m))?\\s*(?:(\\d+(?:[.,]\\d+)?)\\s*(?:"|″|s))?$/i.exec(source);
    if (!match) throw new TypeError("Не удалось прочитать угол в формате градусы-минуты-секунды: " + label + " = «" + source + "».");
    const degrees = Number(match[1].replace(",", "."));
    const minutes = Number((match[2] || "0").replace(",", "."));
    const seconds = Number((match[3] || "0").replace(",", "."));
    if (minutes >= 60 || seconds >= 60) throw new RangeError("Минуты и секунды угла должны быть меньше 60: " + label + ".");
    const sign = source.trim().startsWith("-") ? -1 : 1;
    return sign * (Math.abs(degrees) + minutes / 60 + seconds / 3600);
  }
  const normalized = source.replace(/\\s/g, "").replace(",", ".");
  if (!/^[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?$/.test(normalized)) {
    throw new TypeError("Значение «" + source + "» в поле " + label + " не является числом. Для долготы используйте абсолютные градусы, не название знака зодиака.");
  }
  const number = Number(normalized);
  if (!Number.isFinite(number)) throw new TypeError("Некорректное число в поле " + label + ".");
  return number;
}

function selectedCell(row, column, label) {
  if (column === null || column === undefined || column === "") return null;
  return row[Number(column)] ?? "";
}

/**
 * Explicitly maps a user-selected table into a normalized GERMES snapshot.
 * No column names, units, or zodiac-sign encodings are inferred.
 */
export function mapGermesPositionTable(rows, mapping, { angleFormat = "decimal" } = {}) {
  if (!Array.isArray(rows) || rows.length < 2) throw new TypeError("Выберите таблицу как минимум с одной строкой данных.");
  const { objectColumn, longitudeColumn, latitudeColumn, speedColumn, headerRow = true } = mapping || {};
  for (const field of ["objectColumn", "longitudeColumn"]) {
    if (mapping?.[field] === undefined || mapping[field] === null || mapping[field] === "") {
      throw new TypeError("Нужно явно выбрать столбцы названия объекта и эклиптической долготы.");
    }
  }
  const dataRows = rows.slice(headerRow ? 1 : 0);
  const positions = {};
  const angleValues = { ascendantDeg: null, midheavenDeg: null, vertexDeg: null, armcDeg: null };
  const cusps = Array(12).fill(null);
  let positionRows = 0, angleRows = 0;
  for (let index = 0; index < dataRows.length; index++) {
    const row = dataRows[index];
    const sourceName = String(selectedCell(row, objectColumn, "объект")).trim();
    if (!sourceName) continue;
    const label = cleanLabel(sourceName);
    const angleName = ANGLE_ALIASES.get(label);
    const cuspMatch = /^(?:house|cusp|дом|куспид)\\s*(1[0-2]|[1-9])$/.exec(label);
    const rawLongitude = selectedCell(row, longitudeColumn, "долгота");
    if (angleName || cuspMatch) {
      const value = parseNumber(rawLongitude, sourceName, { angle: true, format: angleFormat });
      if (value === null) continue;
      const normalized = ((value % 360) + 360) % 360;
      if (cuspMatch) cusps[Number(cuspMatch[1]) - 1] = normalized;
      else {
        const key = angleName === "ascendant" ? "ascendantDeg" : angleName === "midheaven" ? "midheavenDeg" : angleName === "vertex" ? "vertexDeg" : "armcDeg";
        angleValues[key] = normalized;
      }
      angleRows++;
      continue;
    }
    const longitude = parseNumber(rawLongitude, sourceName + " · долгота", { angle: true, format: angleFormat });
    if (longitude === null) continue;
    const latitude = parseNumber(selectedCell(row, latitudeColumn, "широта"), sourceName + " · широта");
    const speed = parseNumber(selectedCell(row, speedColumn, "скорость"), sourceName + " · скорость");
    if (Object.hasOwn(positions, sourceName)) throw new TypeError("Объект «" + sourceName + "» встречается в таблице несколько раз.");
    positions[sourceName] = {
      longitudeDeg: ((longitude % 360) + 360) % 360,
      latitudeDeg: latitude,
      longitudeSpeedDegPerDay: speed
    };
    positionRows++;
  }
  if (!positionRows) throw new TypeError("Не найдено ни одной строки планет/объектов с числовой долготой. Проверьте выбранные столбцы и формат углов.");
  return Object.freeze({
    positions: Object.freeze(positions),
    angles: Object.freeze({
      ...angleValues,
      houseCuspsDeg: cusps.some(value => value !== null) ? Object.freeze(cusps) : Object.freeze([])
    }),
    positionRows, angleRows,
    missingCusps: cusps.filter(value => value === null).length
  });
}
