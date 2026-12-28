import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("print stylesheet keeps report summary cards visible", () => {
  const printBlock = html.match(/@media print\\{([^}]+)\\}/)?.[1];
  assert.ok(printBlock, "print stylesheet must exist");
  assert.doesNotMatch(printBlock, /(?:^|,)\\s*\\.cards(?:,|\\s*\\{)/,
    "report cards contain useful interpretation and must not be hidden");
  assert.match(printBlock, /\\.export-tools/);
});

test("all secondary report modes render a print action", () => {
  const insertions = html.match(/insertAdjacentHTML\\("afterbegin",reportExportToolbar\\)/g) || [];
  assert.equal(insertions.length, 5);
  assert.match(html, /data-export-chart='print'/);
  assert.match(html, /button\\.dataset\\.exportChart===\\"print\\"\\)\\{window\\.print\\(\\)/);
});

test("print action is hidden in the printed document", () => {
  const printBlock = html.match(/@media print\\{([^}]+)\\}/)?.[1] || "";
  assert.match(printBlock, /\\.export-tools\\{display:none!important\\}/);
});
