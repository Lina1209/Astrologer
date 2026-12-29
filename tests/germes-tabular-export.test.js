import test from "node:test";
import assert from "node:assert/strict";
import { parseGermesTabularExport } from "../src/germes-tabular-export.js";

test("reads semicolon CSV with quoted delimiters and escaped quotes", () => {
  const result = parseGermesTabularExport('Объект;Долгота;Примечание\r\nСолнце;12° 30\';"таблица; контроль"\r\n"Луна";"23° 11\'";"сказал ""точно"""', "germes.csv");
  assert.equal(result.format, "csv-semicolon");
  assert.equal(result.rowCount, 3);
  assert.equal(result.tables[0][2][2], 'сказал "точно"');
});

test("reads tab-separated exports", () => {
  const result = parseGermesTabularExport("Object\tLongitude\nSun\t12.5", "germes.txt");
  assert.equal(result.format, "tsv");
  assert.deepEqual(result.tables[0][1], ["Sun", "12.5"]);
});

test("extracts multiple HTML tables and decodes entities without executing markup", () => {
  const html = '<html><script>alert(1)</script><table><tr><th>Объект</th><th>Долгота</th></tr><tr><td>Солнце</td><td>12&nbsp;&amp; 30</td></tr></table><table><tr><td>ASC</td><td><b>18°</b><br>20\'</td></tr></table></html>';
  const result = parseGermesTabularExport(html, "germes.html");
  assert.equal(result.tableCount, 2);
  assert.equal(result.tables[0][1][1], "12 & 30");
  assert.equal(result.tables[1][0][1], "18° 20'");
});

test("rejects unsupported, malformed, empty and oversized input", () => {
  assert.throws(() => parseGermesTabularExport("no table here", "germes.txt"), /разделители/);
  assert.throws(() => parseGermesTabularExport('"unterminated;field', "germes.csv"), /незакрытое/);
  assert.throws(() => parseGermesTabularExport("  ", "germes.csv"), /пуст/);
  assert.throws(() => parseGermesTabularExport("x".repeat(5 * 1024 * 1024 + 1), "germes.csv"), /5 МБ/);
});
