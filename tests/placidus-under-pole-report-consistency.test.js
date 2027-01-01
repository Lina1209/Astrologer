import test from "node:test";
import assert from "node:assert/strict";
import { calculatePlacidusUnderPoleAspectBatch } from "../src/placidus-under-pole-aspect-batch.js";
import { buildPlacidusUnderPoleAspectReport } from "../src/placidus-under-pole-report.js";

test("published Sepharial Sun-to-opposition-of-Uranus arc stays identical across PUP chart, table and interpretation", () => {
  // Sepharial, Directional Astrology (1921), ch. XI, pp. 72–75.
  // Ruskin: London 51°30′ N; Sun RA 321°12′, declination 15°13′ S;
  // meridian distance below 108°44′, nocturnal semi-arc 110°01′,
  // published own pole 51°13′. The printed target is Gemini 23°25′;
  // Uranus' natal longitude is therefore its opposition, Sagittarius 23°25′.
  // RAMC follows the printed RA and lower-meridian distance. Obliquity 23°27′
  // is the book's stated rounded value.
  const batch = calculatePlacidusUnderPoleAspectBatch({
    promissors: [{ name: "Uranus", longitude: 240 + 23 + 25 / 60 }],
    significators: [{
      name: "Sun",
      rightAscension: 321 + 12 / 60,
      declination: -(15 + 13 / 60)
    }],
    aspects: [{ name: "opposition", angle: 180 }],
    obliquity: 23 + 27 / 60,
    geographicLatitude: 51.5,
    rightAscensionMC: 249 + 56 / 60,
    includeDirect: true,
    includeClassicalConverse: false
  });
  assert.equal(batch.directionCount, 1);
  const item = batch.directions[0];
  assert.equal(item.status, "ok", JSON.stringify(item.result));
  assert.equal(item.promissor, "Uranus");
  assert.equal(item.significator, "Sun");
  assert.equal(item.aspect, "opposition");
  assert.equal(item.aspectSide, "single");
  assert.equal(item.branch, "ascension");
  assert.ok(Math.abs(item.significatorPole - (51 + 13 / 60)) < 0.08);
  assert.ok(Math.abs(item.aspectPoint.eclipticLongitude - (60 + 23 + 25 / 60)) < 1e-10);
  assert.ok(Math.abs(item.arc - (69 + 30 / 60)) < 0.05,
    "computed arc " + item.arc + "° should reproduce the published 69°30′");

  const report = buildPlacidusUnderPoleAspectReport(batch);
  assert.equal(report.supportedCount, 1);
  assert.equal(report.unsupportedCount, 0);

  // Polar chart, numeric table and interpretation are all rendered from
  // the exact same immutable direction record.
  assert.ok(report.chartHtml.includes("Uranus"));
  assert.ok(report.chartHtml.includes("Sun"));
  assert.ok(report.chartHtml.includes(item.arc.toFixed(5) + "°"));
  assert.ok(report.tableRowsHtml.includes("Uranus"));
  assert.ok(report.tableRowsHtml.includes("Sun"));
  assert.ok(report.tableRowsHtml.includes(item.arc.toFixed(6) + "°"));
  assert.ok(report.interpretationHtml.includes(item.arc.toFixed(8) + "°"));
  assert.ok(report.interpretationHtml.includes("Uranus"));
  assert.ok(report.interpretationHtml.includes("Sun"));
  assert.equal(item.interpretation.includes(item.arc.toFixed(8) + "°"), true);
  assert.equal(report.chartHtml.includes("290."), false,
    "the chart must not display the complementary long arc");
  assert.equal(report.tableRowsHtml.includes("290."), false,
    "the table must not display the complementary long arc");
});

test("PUP report escapes labels and keeps unsupported pairs out of the numeric chart", () => {
  const batch = {
    directions: [
      {
        id: "ok", status: "ok", arc: 12.3456789, direction: "direct",
        promissor: "<Uranus>", aspect: "square", aspectAngle: 90,
        aspectSide: "dexter", significator: "Sun", branch: "ascension",
        significatorPole: 51.2, symbolicKeyDate: null,
        interpretation: "Safe <text> & clear"
      },
      {
        id: "unsupported", status: "unsupported-circumpolar", arc: null,
        direction: "direct", promissor: "Mars", aspect: "trine",
        aspectSide: "sinister", significator: "Moon",
        result: { explanation: "No finite arc" }
      }
    ]
  };
  const report = buildPlacidusUnderPoleAspectReport(batch);
  assert.equal(report.supportedCount, 1);
  assert.equal(report.unsupportedCount, 1);
  assert.ok(report.tableRowsHtml.includes("&lt;Uranus&gt;"));
  assert.ok(report.interpretationHtml.includes("Safe &lt;text&gt; &amp; clear"));
  assert.ok(!report.chartHtml.includes("Mars"));
  assert.ok(report.unsupportedRowsHtml.includes("unsupported-circumpolar"));
  assert.throws(() => buildPlacidusUnderPoleAspectReport(null), /пакет PUP/);
});


test("PUP chart, numeric table and addressed interpretations include every supported direction", () => {
  const directions = Array.from({ length: 125 }, (_, index) => ({
    id: "direction-" + index, status: "ok", arc: index + 0.25,
    direction: index % 2 ? "classical-converse" : "direct",
    promissor: "Planet-" + index, aspect: "square", aspectAngle: 90,
    aspectSide: "dexter", significator: "Target-" + index,
    branch: "ascension", significatorPole: 20 + index / 100,
    symbolicKeyDate: null, interpretation: "Interpretation-" + index
  }));
  const report = buildPlacidusUnderPoleAspectReport({ directions });
  assert.equal(report.supportedCount, 125);
  assert.equal(report.shownChartCount, 125);
  assert.equal(report.shownRowCount, 125);
  assert.equal(report.shownInterpretationCount, 125);
  assert.ok(report.chartHtml.includes("Planet-124"));
  assert.ok(report.tableRowsHtml.includes("Planet-124"));
  assert.ok(report.interpretationHtml.includes("Interpretation-124"));
});


test("research minor aspects retain the same pair, direction, arc and interpretation on chart, table and report", () => {
  const aspects = [
    ["semisextile", 30], ["semisquare", 45],
    ["sesquiquadrate", 135], ["quincunx", 150]
  ];
  const directions = aspects.flatMap(([aspect, aspectAngle], index) =>
    ["dexter", "sinister"].map((aspectSide, sideIndex) => ({
      id: aspect + "-" + aspectSide,
      status: "ok",
      arc: 12.125 + index * 7 + sideIndex * 0.5,
      direction: (index + sideIndex) % 2 ? "classical-converse" : "direct",
      promissor: "Promissor-" + aspect,
      aspect,
      aspectAngle,
      aspectSide,
      significator: "Target-" + aspect,
      branch: "ascension",
      significatorPole: 32.5,
      symbolicKeyDate: null,
      interpretation: "Точная расшифровка " + aspect + " " + aspectAngle +
        "° " + aspectSide + " для " + ((index + sideIndex) % 2 ? "классической обратной" : "прямой") +
        " дирекции; дуга " + (12.125 + index * 7 + sideIndex * 0.5).toFixed(8) + "°."
    }))
  );
  const report = buildPlacidusUnderPoleAspectReport({ directions });
  assert.equal(report.supportedCount, 8);
  assert.equal(report.shownChartCount, 8);
  assert.equal(report.shownRowCount, 8);
  assert.equal(report.shownInterpretationCount, 8);

  for (const item of directions) {
    const directionLabel = item.direction === "direct" ? "Прямая PUP" : "Классическая обратная PUP";
    assert.ok(report.chartHtml.includes(item.promissor), item.id + " missing from chart");
    assert.ok(report.chartHtml.includes(item.aspect + " " + item.aspectSide), item.id + " aspect missing from chart");
    assert.ok(report.chartHtml.includes(directionLabel), item.id + " direction missing from chart");
    assert.ok(report.chartHtml.includes(item.arc.toFixed(5) + "°"), item.id + " arc missing from chart");
    assert.ok(report.tableRowsHtml.includes(item.aspect + " " + item.aspectAngle + "° · " + item.aspectSide));
    assert.ok(report.tableRowsHtml.includes(item.arc.toFixed(6) + "°"));
    assert.ok(report.interpretationHtml.includes(item.interpretation));
  }
});


test("full 38-point research catalogue renders every direction without duplicating interpretations in the chart legend", () => {
  const directions = Array.from({ length: 46208 }, (_, index) => ({
    id: "full-catalogue-" + index,
    status: "ok",
    arc: (index % 179) + 0.125,
    direction: index % 2 ? "classical-converse" : "direct",
    promissor: "Point-" + (index % 38),
    aspect: "research-aspect",
    aspectAngle: 150,
    aspectSide: index % 2 ? "sinister" : "dexter",
    significator: "Point-" + (Math.floor(index / 38) % 38),
    branch: "ascension",
    significatorPole: 31.25,
    symbolicKeyDate: null,
    interpretation: "Full catalogue interpretation " + index
  }));
  const report = buildPlacidusUnderPoleAspectReport({ directions });
  assert.equal(report.supportedCount, 46208);
  assert.equal(report.shownChartCount, 46208);
  assert.equal(report.shownRowCount, 46208);
  assert.equal(report.shownInterpretationCount, 46208);
  assert.ok(report.chartHtml.includes("Point-37"));
  assert.ok(report.chartHtml.includes("Классическая обратная PUP"));
  assert.ok(report.chartHtml.includes("179.12500°"));
  assert.ok(!report.chartHtml.includes("<ol>"),
    "the chart must not duplicate the full addressed interpretation list");
  assert.ok(report.tableRowsHtml.includes("Point-37"));
  assert.ok(report.tableRowsHtml.includes("179.125000°"));
  assert.ok(report.interpretationHtml.includes("Full catalogue interpretation 46207"));
});
