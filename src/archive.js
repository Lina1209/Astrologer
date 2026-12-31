/**
 * Versioned local archive for calculated natal charts.
 * Data stays in this browser profile; export a backup before clearing site data.
 */
export const ARCHIVE_KEY = "astrologer.chart-archive.v1";
export const ARCHIVE_VERSION = 1;
const MAX_ITEMS = 250;
const MAX_BYTES = 5_000_000;

/** Escape untrusted archive values before inserting them into HTML markup. */
export function escapeArchiveHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function parseAbsoluteInstant(value) {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
  if (!match) return null;
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, zone, , offsetHourText, offsetMinuteText] = match;
  const year = Number(yearText), month = Number(monthText), day = Number(dayText);
  const hour = Number(hourText), minute = Number(minuteText), second = Number(secondText);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > monthDays[month - 1] ||
      hour > 23 || minute > 59 || second > 59) return null;
  if (zone !== "Z") {
    const offsetHour = Number(offsetHourText), offsetMinute = Number(offsetMinuteText);
    if (offsetHour > 14 || offsetMinute > 59 || (offsetHour === 14 && offsetMinute !== 0)) return null;
  }
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp) : null;
}

const VALID_ARCHIVE_MODES = Object.freeze(["natal","moment","synastry","transits","progressions","returns","directions"]);
function validateSnapshot(value) {
  if (value === undefined) return undefined;
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      !VALID_ARCHIVE_MODES.includes(value.mode) ||
      typeof value.reportText !== "string" || value.reportText.length > 200_000 ||
      !Array.isArray(value.charts) || value.charts.length > 250) {
    throw new TypeError("Снимок расчёта в архиве имеет неверную структуру или размер.");
  }
  let total = value.reportText.length;
  const charts = value.charts.map((chart,index) => {
    if (!chart || typeof chart !== "object" || Array.isArray(chart) ||
        typeof chart.title !== "string" || !chart.title.trim() || chart.title.length > 240 ||
        typeof chart.svg !== "string" || !/^<svg(?:\s|>)/i.test(chart.svg) || chart.svg.length > 500_000) {
      throw new TypeError("Некорректная карта в снимке архива (№" + (index+1) + ").");
    }
    total += chart.svg.length + chart.title.length;
    return {title:chart.title,svg:chart.svg};
  });
  if (total > 2_000_000) throw new RangeError("Снимок расчёта превышает 2 МБ.");
  return {mode:value.mode,reportText:value.reportText,charts};
}

function parseRecord(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError("Некорректная запись архива.");
  const instant = parseAbsoluteInstant(value.instant);
  if (typeof value.id !== "string" || !value.id.trim() || typeof value.name !== "string" || !value.name.trim() ||
      !instant || !value.positions || typeof value.positions !== "object" || Array.isArray(value.positions) ||
      Object.keys(value.positions).length === 0) {
    throw new TypeError("В записи отсутствуют обязательные данные карты.");
  }
  for (const [key, p] of Object.entries(value.positions)) {
    if (!key || !p || typeof p !== "object" || Array.isArray(p) ||
        !Number.isFinite(p.longitude) || p.longitude < 0 || p.longitude >= 360 ||
        (p.latitude !== undefined && (!Number.isFinite(p.latitude) || p.latitude < -90 || p.latitude > 90))) {
      throw new TypeError("В архиве обнаружено некорректное положение объекта или его широта.");
    }
  }
  return {
    id: value.id, name: value.name.trim().slice(0, 160), instant: instant.toISOString(),
    birthDate: String(value.birthDate || ""), birthTime: String(value.birthTime || ""),
    birthPlace: String(value.birthPlace || ""), timezone: String(value.timezone || ""),
    latitude: validateCoordinate(value.latitude, "Широта места рождения", -90, 90),
    longitude: validateCoordinate(value.longitude, "Долгота места рождения", -180, 180),
    houseSystem: String(value.houseSystem || "unknown"),
    ...(value.calculationMetadata === undefined
      ? {}
      : { calculationMetadata: validateCalculationMetadata(value.calculationMetadata) }),
    positions: structuredClone(value.positions),
    ...(value.snapshot === undefined ? {} : { snapshot: validateSnapshot(value.snapshot) }),
    angles: validateAngleMap(value.angles),
    cusps: validateCusps(value.cusps),
    aspects: validateAspects(value.aspects),
    createdAt: value.createdAt && Number.isFinite(Date.parse(value.createdAt)) ? new Date(value.createdAt).toISOString() : new Date().toISOString()
  };
}

const CALCULATION_METADATA_FIELDS = Object.freeze([
  "engine", "engineVersion", "ephemeris", "builtInCoverage",
  "coordinateFrame", "zodiac", "houseSystem", "extendedFiles"
]);

function validateCalculationMetadata(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("Метаданные эфемеридного расчёта должны быть объектом.");
  }
  const entries = Object.entries(value);
  if (!entries.length || entries.some(([key]) => !CALCULATION_METADATA_FIELDS.includes(key))) {
    throw new TypeError("Метаданные содержат неизвестные или отсутствующие поля.");
  }
  for (const required of ["engine", "engineVersion"]) {
    if (typeof value[required] !== "string" || !value[required].trim()) {
      throw new TypeError("В метаданных расчёта обязательно указать " + required + ".");
    }
  }
  const metadata = {};
  for (const [key, item] of entries) {
    if (typeof item !== "string" || !item.trim() || item.length > 512) {
      throw new TypeError("Поле метаданных «" + key + "» должно быть непустой строкой до 512 символов.");
    }
    metadata[key] = item.trim();
  }
  return metadata;
}

function validateAngleMap(value) {
  if (value === undefined) return {};
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("Углы карты должны быть объектом.");
  }
  for (const [name, angle] of Object.entries(value)) {
    if (!Number.isFinite(angle) || angle < 0 || angle >= 360) {
      throw new RangeError("Угол «" + name + "» должен быть в диапазоне от 0° до 360°.");
    }
  }
  return structuredClone(value);
}

function validateCoordinate(value, name, min, max) {
  if (value === undefined || value === null) return null;
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(name + " должен быть в диапазоне от " + min + "° до " + max + "°.");
  }
  return value;
}

function validateCusps(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || (value.length !== 0 && value.length !== 12) ||
      !value.every(angle => Number.isFinite(angle) && angle >= 0 && angle < 360)) {
    throw new TypeError("Куспиды должны быть пустым массивом или содержать ровно 12 долгот в диапазоне от 0° до 360°.");
  }
  return [...value];
}

const VALID_ASPECTS = Object.freeze({
  "Соединение": { angle: 0, symbol: "☌" },
  "Оппозиция": { angle: 180, symbol: "☍" },
  "Трин": { angle: 120, symbol: "△" },
  "Квадрат": { angle: 90, symbol: "□" },
  "Секстиль": { angle: 60, symbol: "⚹" },
  "Квинконс": { angle: 150, symbol: "⚻" }
});

function validateAspects(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new TypeError("Аспекты архива должны быть массивом записей.");
  }
  for (const [index, item] of value.entries()) {
    const definition = item && VALID_ASPECTS[item.name];
    const validShape = item && typeof item === "object" && !Array.isArray(item) &&
      typeof item.a === "string" && item.a.trim() &&
      typeof item.b === "string" && item.b.trim() && item.a !== item.b &&
      definition && item.angle === definition.angle && item.symbol === definition.symbol &&
      Number.isFinite(item.separation) && item.separation >= 0 && item.separation <= 180 &&
      Number.isFinite(item.orb) && item.orb >= 0 && item.orb <= 180 &&
      Math.abs(item.orb - Math.abs(item.separation - definition.angle)) <= 0.011 &&
      (item.applying === undefined || item.applying === null || typeof item.applying === "boolean");
    if (!validShape) {
      throw new TypeError("Некорректная или противоречивая запись аспекта в архиве (позиция " + (index + 1) + ").");
    }
  }
  return structuredClone(value);
}

function decode(payload) {
  if (!payload || payload.schema !== "astrologer-chart-archive" || payload.version !== ARCHIVE_VERSION ||
      !Array.isArray(payload.items) || payload.items.length > MAX_ITEMS) {
    throw new TypeError("Файл не распознан как резервная копия архива этой версии.");
  }
  return payload.items.map(parseRecord);
}

export function listArchivedCharts(storage = globalThis.localStorage) {
  try {
    const raw = storage.getItem(ARCHIVE_KEY);
    if (!raw) return [];
    if (raw.length > MAX_BYTES) throw new RangeError("Архив превышает допустимый размер.");
    const parsed = JSON.parse(raw);
    return decode(parsed).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError || error instanceof RangeError) throw error;
    throw new Error("Не удалось прочитать локальный архив: " + error.message);
  }
}

function write(items, storage) {
  const normalized = items.map(parseRecord);
  if (normalized.length > MAX_ITEMS) throw new RangeError("Архив может содержать не более 250 карт.");
  const serialized = JSON.stringify({ schema: "astrologer-chart-archive", version: ARCHIVE_VERSION, items: normalized });
  if (serialized.length > MAX_BYTES) throw new RangeError("Резервная копия архива превышает 5 МБ.");
  try { storage.setItem(ARCHIVE_KEY, serialized); }
  catch (error) { throw new Error("Не удалось сохранить архив. Проверьте свободное место браузера: " + error.message); }
  return normalized;
}

export function saveArchivedChart(chart, storage = globalThis.localStorage) {
  const record = parseRecord({ ...chart, createdAt: chart.createdAt || new Date().toISOString() });
  const current = listArchivedCharts(storage).filter(item => item.id !== record.id);
  return write([record, ...current], storage);
}

export function deleteArchivedChart(id, storage = globalThis.localStorage) {
  if (typeof id !== "string" || !id) throw new TypeError("Не указан идентификатор карты.");
  return write(listArchivedCharts(storage).filter(item => item.id !== id), storage);
}

export function exportArchive(storage = globalThis.localStorage) {
  return JSON.stringify({ schema: "astrologer-chart-archive", version: ARCHIVE_VERSION, exportedAt: new Date().toISOString(), items: listArchivedCharts(storage) }, null, 2);
}

export function importArchive(text, { storage = globalThis.localStorage, replace = false } = {}) {
  if (typeof text !== "string" || text.length > MAX_BYTES) throw new RangeError("Файл резервной копии пуст или слишком велик.");
  let payload;
  try { payload = JSON.parse(text); } catch { throw new TypeError("Файл резервной копии содержит некорректный JSON."); }
  const incoming = decode(payload);
  const current = replace ? [] : listArchivedCharts(storage);
  const byId = new Map(current.map(item => [item.id, item]));
  for (const item of incoming) byId.set(item.id, item);
  return write([...byId.values()], storage);
}
