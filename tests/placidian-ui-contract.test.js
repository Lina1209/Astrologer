import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Placidus primary-direction UI renders pair-specific readings for both ordinary and aspect rays", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /const placidianReadings=interpretPlacidianDirectionPairs\(supported\.slice\(0,100\)\)/);
  assert.match(html, /const aspectReadings=interpretPlacidianDirectionPairs\(aspectDirections\.directions\.slice\(0,100\)\)/);
  assert.match(html, /Адресная расшифровка каждой парной дирекции/);
  assert.match(html, /placidianReadings\.map\(item=>/);
  assert.match(html, /Адресная расшифровка аспектных дирекций/);
  assert.match(html, /aspectReadings\.map\(item=>/);
});

test("UI keeps unsupported pairs separate and does not invent a key date", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /Пары без поддержанной геометрии/);
  assert.match(html, /Возраст и календарная дата намеренно не рассчитываются/);
  assert.match(html, /не прошёл независимую числовую сверку с GERMES 2\.43/);
});

test("Placidus temporal-hour method is connected to natal coordinates and renders its own chart", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const adapter = await readFile(new URL("../src/placidian-temporal-hour-adapter.js", import.meta.url), "utf8");
  const chart = await readFile(new URL("../src/placidian-temporal-hour-chart.js", import.meta.url), "utf8");
  assert.match(html, /calculatePlacidianTemporalHourChart\(/);
  assert.match(html, /renderPlacidianTemporalHourChart\(item\)/);
  assert.match(html, /Классические дирекции Плацидуса: пересечение горизонта по временным часам/);
  assert.match(adapter, /equatorialFromEcliptic/);
  assert.match(adapter, /geographicLatitude/);
  assert.match(adapter, /midheaven/);
  assert.match(adapter, /promissorMeridianDistanceDeg/);
  assert.match(adapter, /significatorMeridianDistanceDeg/);
  assert.match(chart, /item\.promissorSpeculum/);
  assert.match(chart, /item\.significatorSpeculum/);
  assert.match(chart, /arcToHorizon/);
  assert.match(chart, /arcFromHorizon/);
});

test("natal PUP aspect batch is wired to the Placidus directions report with chart and pair readings", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const adapter = await readFile(new URL("../src/placidus-under-pole-chart-adapter.js", import.meta.url), "utf8");
  const report = await readFile(new URL("../src/placidus-under-pole-report.js", import.meta.url), "utf8");
  assert.ok(html.includes("calculateNatalPlacidusUnderPoleAspectBatch("));
  assert.ok(html.includes("buildPlacidusUnderPoleAspectReport(pupAspectBatch)"));
  assert.ok(html.includes("pupReport.chartHtml"));
  assert.ok(html.includes("pupReport.tableRowsHtml"));
  assert.ok(html.includes("pupReport.interpretationHtml"));
  assert.ok(html.includes("Адресная расшифровка каждой аспектной пары PUP"));
  assert.ok(html.includes("pupAspectBatch.directions"));
  assert.ok(report.includes("Полярная карта аспектных дирекций Placidus Under the Pole"));
  assert.ok(report.includes("renderDirectionalArcChart"));
  assert.ok(report.includes("item.arc.toFixed(6)"));
  assert.ok(report.includes("item.interpretation"));
  assert.ok(adapter.includes("rightAscensionMC"));
  assert.ok(adapter.includes("cusps"));
  assert.ok(adapter.includes("trueObliquity"));
});
