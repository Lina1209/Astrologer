import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const printStart = html.indexOf("@media print{");
const responsiveStart = html.indexOf("@media(max-width", printStart);
const printBlock = html.slice(printStart, responsiveStart);

test("print stylesheet keeps report summary cards visible", () => {
  assert.ok(printStart >= 0 && responsiveStart > printStart, "print stylesheet must exist");
  assert.equal(printBlock.includes(".cards"), false,
    "report cards contain useful interpretation and must not be hidden");
  assert.ok(printBlock.includes(".export-tools"));
});

test("all report modes render a print action, including unknown-time natal charts", () => {
  const insertions = html.split('reportExportToolbar+calculationMetadataMarkup(').length - 1;
  assert.equal(insertions, 6, "six secondary report paths must include the calculation passport");
  assert.ok(html.includes('insertAdjacentHTML("afterbegin",calculationMetadataMarkup())'),
    "the standard natal and moment report must include the calculation passport");
  assert.ok(html.includes("data-export-chart='print'"));
  assert.ok(html.includes('if(button.dataset.exportChart==="print"){window.print();return;}'));
});

test("print action is hidden in the printed document", () => {
  assert.ok(printBlock.includes("footer,.export-tools,[data-save-chart]{display:none!important}"));
});
