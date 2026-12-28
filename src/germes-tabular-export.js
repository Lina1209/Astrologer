const MAX_ROWS = 5000;
const MAX_COLUMNS = 80;

function decodeEntities(value) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));
}

function htmlTables(source) {
  const tables = [];
  for (const tableMatch of source.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table\s*>/gi)) {
    const rows = [];
    for (const rowMatch of tableMatch[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)) {
      const cells = [];
      for (const cellMatch of rowMatch[1].matchAll(/<(td|th)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)) {
        const text = decodeEntities(cellMatch[2]
          .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
          .replace(/<br\s*\/?>/gi, " ")
          .replace(/<[^>]*>/g, " "))
          .replace(/\s+/g, " ").trim();
        cells.push(text);
      }
      if (cells.length) rows.push(cells);
    }
    if (rows.length) tables.push(rows);
  }
  return tables;
}

function parseDelimited(source, delimiter) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === '"') {
      if (quoted && source[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && char === delimiter) {
      row.push(cell.trim()); cell = "";
    } else if (!quoted && (char === "\n" || char === "\r")) {
      if (char === "\r" && source[i + 1] === "\n") i++;
      row.push(cell.trim()); cell = "";
      if (row.some(value => value !== "")) rows.push(row);
      row = [];
    } else cell += char;
  }
  if (quoted) throw new SyntaxError("CSV содержит незакрытое поле в кавычках.");
  row.push(cell.trim());
  if (row.some(value => value !== "")) rows.push(row);
  return rows;
}

function detectDelimiter(source) {
  const firstLine = source.split(/\r?\n/, 1)[0] ?? "";
  const candidates = ["\t", ";", ","];
  return candidates
    .map(delimiter => ({ delimiter, count: firstLine.split(delimiter).length - 1 }))
    .sort((a, b) => b.count - a.count)[0];
}

/**
 * Extracts visible table cells from a GERMES HTML/CSV/TSV export without
 * guessing the meaning or units of columns. The returned cells remain text.
 */
export function parseGermesTabularExport(source, filename = "export") {
  if (typeof source !== "string" || !source.trim()) {
    throw new TypeError("Файл GERMES пуст.");
  }
  if (source.length > 5 * 1024 * 1024) {
    throw new RangeError("Файл GERMES превышает ограничение предварительного просмотра 5 МБ.");
  }
  const isHtml = /\.html?$/i.test(filename) || /<table\b/i.test(source);
  let tables;
  let format;
  if (isHtml) {
    tables = htmlTables(source);
    format = "html";
  } else {
    const { delimiter, count } = detectDelimiter(source);
    if (!count) throw new TypeError("Не найдены разделители таблицы. Поддерживаются CSV, TSV и HTML с таблицами.");
    tables = [parseDelimited(source.replace(/^\uFEFF/, ""), delimiter)];
    format = delimiter === "\t" ? "tsv" : delimiter === ";" ? "csv-semicolon" : "csv";
  }
  if (!tables.length || !tables.some(rows => rows.length)) {
    throw new TypeError("В файле не найдены табличные строки.");
  }
  const rowCount = tables.reduce((sum, rows) => sum + rows.length, 0);
  if (rowCount > MAX_ROWS || tables.some(rows => rows.some(row => row.length > MAX_COLUMNS))) {
    throw new RangeError("В таблице слишком много строк или столбцов для предварительного просмотра.");
  }
  return Object.freeze({
    format,
    tables: Object.freeze(tables.map(rows => Object.freeze(rows.map(row => Object.freeze([...row]))))),
    tableCount: tables.length,
    rowCount
  });
}
