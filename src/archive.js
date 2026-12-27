/**
 * Versioned local archive for calculated natal charts.
 * Data stays in this browser profile; export a backup before clearing site data.
 */
export const ARCHIVE_KEY = "astrologer.chart-archive.v1";
export const ARCHIVE_VERSION = 1;
const MAX_ITEMS = 250;
const MAX_BYTES = 5_000_000;

function parseRecord(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError("Некорректная запись архива.");
  if (typeof value.id !== "string" || !value.id || typeof value.name !== "string" ||
      typeof value.instant !== "string" || !Number.isFinite(Date.parse(value.instant)) ||
      !value.positions || typeof value.positions !== "object" || Array.isArray(value.positions)) {
    throw new TypeError("В записи отсутствуют обязательные данные карты.");
  }
  for (const [key, p] of Object.entries(value.positions)) {
    if (!key || !p || !Number.isFinite(p.longitude) || p.longitude < 0 || p.longitude >= 360) {
      throw new TypeError("В архиве обнаружено некорректное положение объекта.");
    }
  }
  return {
    id: value.id, name: value.name.slice(0, 160), instant: new Date(value.instant).toISOString(),
    birthDate: String(value.birthDate || ""), birthTime: String(value.birthTime || ""),
    birthPlace: String(value.birthPlace || ""), timezone: String(value.timezone || ""),
    latitude: Number.isFinite(value.latitude) ? value.latitude : null,
    longitude: Number.isFinite(value.longitude) ? value.longitude : null,
    houseSystem: String(value.houseSystem || "unknown"),
    positions: structuredClone(value.positions),
    angles: value.angles && typeof value.angles === "object" ? structuredClone(value.angles) : {},
    cusps: Array.isArray(value.cusps) && value.cusps.length === 12 && value.cusps.every(Number.isFinite) ? [...value.cusps] : [],
    aspects: Array.isArray(value.aspects) ? structuredClone(value.aspects) : [],
    createdAt: value.createdAt && Number.isFinite(Date.parse(value.createdAt)) ? new Date(value.createdAt).toISOString() : new Date().toISOString()
  };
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
