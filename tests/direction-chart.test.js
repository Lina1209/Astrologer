import test from "node:test";
import assert from "node:assert/strict";
import { renderDirectionalArcChart } from "../src/direction-chart.js";

test("renders a polar chart from calculated directional arcs with linked labels", () => {
  const html = renderDirectionalArcChart([
    { promissor: "Марс", aspect: "square", aspectSide: "plus", significator: "MC", directionalArc: 42.5 },
    { promissor: "Венера", significator: "ASC", arc: 315.25 },
    { promissor: "Луна", significator: "DSC", arc: -24.5 }
  ], { title: "Контрольная карта дирекций" });
  assert.match(html, /<svg/);
  assert.match(html, /Контрольная карта дирекций/);
  assert.match(html, /Марс/);
  assert.match(html, /square/);
  assert.match(html, /Венера/);
  assert.match(html, /42\.50000°/);
  assert.match(html, /315\.25000°/);
  assert.match(html, /не эклиптическая долгота/);
  assert.match(html, /Расчётная пара: Марс направляется к MC/);
  assert.match(html, /Знаковая направленная дуга: 42\.50000°/);
});

test("renders an explicit empty state when no supported arc exists", () => {
  const html = renderDirectionalArcChart([
    { promissor: "Сатурн", directionalArc: null },
    { promissor: "Луна", directionalArc: 360 },
    { promissor: "Меркурий", directionalArc: -181 }
  ]);
  assert.match(html, /Нет поддержанных числовых дуг/);
});

test("escapes labels and limits the number of plotted directions", () => {
  const html = renderDirectionalArcChart(
    Array.from({ length: 5 }, (_, i) => ({
      promissor: "<script>alert(1)</script>",
      significator: "Цель " + i,
      arc: i * 30
    })),
    { maxItems: 2 }
  );
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /Показаны 2 из 5/);
});

test("uses arc magnitude as angular position, not as a misleading radial scale", () => {
  const html = renderDirectionalArcChart([{ promissor: "Солнце", significator: "MC", arc: 90 }]);
  assert.match(html, /радиус условный и не кодирует величину/);
  assert.match(html, /<circle cx="260" cy="260" r="190"/);
  assert.doesNotMatch(html, /r="47\.5".*90°/);
});
