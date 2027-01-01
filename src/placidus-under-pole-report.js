import { renderDirectionalArcChart } from "./direction-chart.js";

const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);

/**
 * Build the PUP chart, numeric table rows and addressed interpretations from
 * the same calculated direction records. No value is recalculated for display.
 *
 * The chart deliberately omits its optional HTML legend: the report already
 * renders a complete numeric table and a separate addressed interpretation
 * for every supported record. Duplicating 46k interpretations inside the SVG
 * chart legend would multiply DOM size without adding information. Each SVG
 * ray retains its pair, aspect, motion and exact arc in its <title>.
 */
export function buildPlacidusUnderPoleAspectReport(batch, {
  chartLimit = Number.MAX_SAFE_INTEGER, rowLimit = Number.MAX_SAFE_INTEGER, interpretationLimit = Number.MAX_SAFE_INTEGER, unsupportedLimit = Number.MAX_SAFE_INTEGER
} = {}) {
  if (!batch || !Array.isArray(batch.directions)) {
    throw new TypeError("Нужен рассчитанный пакет PUP-дирекций.");
  }
  for (const [name, limit] of Object.entries({
    chartLimit, rowLimit, interpretationLimit, unsupportedLimit
  })) {
    if (!Number.isInteger(limit) || limit < 0) {
      throw new RangeError(name + " должен быть неотрицательным целым числом.");
    }
  }
  const supported = batch.directions.filter(item =>
    item.status === "ok" && Number.isFinite(item.arc));
  const unsupported = batch.directions.filter(item => item.status !== "ok");
  const chartHtml = renderDirectionalArcChart(
    supported.slice(0, chartLimit).map(item => ({
      ...item,
      motion: item.direction === "direct" ? "Прямая PUP" : "Классическая обратная PUP"
    })),
    { title: "Полярная карта аспектных дирекций Placidus Under the Pole", maxItems: chartLimit, includeLegend: false }
  );
  const tableRowsHtml = supported.slice(0, rowLimit).map(item =>
    "<tr><td>" + (item.direction === "direct" ? "Прямая" : "Классическая обратная") +
    "</td><td>" + esc(item.promissor) + "</td><td>" +
    esc(item.aspect + " " + item.aspectAngle + "° · " + item.aspectSide) +
    "</td><td>" + esc(item.significator) + "</td><td>" +
    esc(item.branch === "ascension" ? "OA · восточная половина" : "OD · западная половина") +
    "</td><td>" + (Number.isFinite(item.significatorPole) ?
      item.significatorPole.toFixed(5) + "°" : "—") +
    "</td><td>" + item.arc.toFixed(6) + "°</td><td>" +
    (item.symbolicKeyDate ? item.symbolicKeyDate.ageYears.toFixed(3) + " лет" : "—") +
    "</td><td>" + (item.symbolicKeyDate ? esc(item.symbolicKeyDate.date.slice(0, 10)) :
      "Не датируется") + "</td></tr>"
  ).join("");
  const unsupportedRowsHtml = unsupported.slice(0, unsupportedLimit).map(item =>
    "<tr><td>" + (item.direction === "direct" ? "Прямая" : "Классическая обратная") +
    "</td><td>" + esc(item.promissor) + "</td><td>" +
    esc(item.aspect + " " + item.aspectSide) + "</td><td>" +
    esc(item.significator) + "</td><td>" + esc(item.status) + "</td><td>" +
    esc(item.result?.explanation || item.status) + "</td></tr>"
  ).join("");
  const interpretationHtml = supported.slice(0, interpretationLimit).map(item =>
    "<article><strong>" + esc(item.promissor) + " · " +
    esc(item.aspect + " " + item.aspectAngle + "° " + item.aspectSide) + " · " +
    esc(item.significator) + " · " +
    (item.direction === "direct" ? "прямая" : "классическая обратная") +
    "</strong><p>" + esc(item.interpretation) + "</p></article>"
  ).join("");
  return Object.freeze({
    chartHtml, tableRowsHtml, unsupportedRowsHtml, interpretationHtml,
    supportedCount: supported.length, unsupportedCount: unsupported.length,
    shownChartCount: Math.min(supported.length, chartLimit),
    shownRowCount: Math.min(supported.length, rowLimit),
    shownInterpretationCount: Math.min(supported.length, interpretationLimit),
    shownUnsupportedCount: Math.min(unsupported.length, unsupportedLimit)
  });
}
