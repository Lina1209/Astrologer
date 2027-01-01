import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPlacidianSemiArcPointCatalog,
  PLACIDIAN_SEMIARC_POINT_CATALOGS
} from "../src/placidian-semiarc-point-catalog.js";

const positions = Object.freeze({
  "Солнце": { longitude: 10, latitude: 0 },
  "Луна": { longitude: 20, latitude: 5 },
  "Меркурий": { longitude: 30, latitude: -2 },
  "Уран": { longitude: 40, latitude: 1 },
  "Хирон": { longitude: 50, latitude: 4 },
  "Селена (гипотетическая h56)": { longitude: 60, latitude: 0 }
});

test("traditional catalogue remains limited to the seven classical planets", () => {
  const result = buildPlacidianSemiArcPointCatalog({
    positions, catalog: "traditional", obliquity: 23.4
  });
  assert.deepEqual(result.includedNames, ["Солнце", "Луна", "Меркурий"]);
  assert.equal(result.excluded.length, 4);
});

test("planet catalogue includes the ten classical and modern planets without inventing missing bodies", () => {
  const result = buildPlacidianSemiArcPointCatalog({
    positions, catalog: "planets", obliquity: 23.4
  });
  assert.deepEqual(result.includedNames, ["Солнце", "Луна", "Меркурий", "Уран"]);
  assert.ok(result.excluded.some(item => item.name === "Плутон" && item.reason === "not-calculated"));
});

test("all catalogue includes every calculated ephemeris point, including separately labelled hypothetical points", () => {
  const result = buildPlacidianSemiArcPointCatalog({
    positions, catalog: "all", obliquity: 23.4
  });
  assert.deepEqual(result.includedNames, Object.keys(positions));
  assert.ok(result.points["Селена (гипотетическая h56)"]);
  assert.equal(result.label, PLACIDIAN_SEMIARC_POINT_CATALOGS.all.label);
});

test("ecliptic mode requires actual latitude while zodiacal mode projects to zero latitude", () => {
  const incomplete = { "Солнце": { longitude: 10 }, "Луна": { longitude: 20, latitude: 3 }, "Марс": { longitude: 40, latitude: -2 } };
  const zodiacal = buildPlacidianSemiArcPointCatalog({
    positions: incomplete, catalog: "all", latitudeMode: "zodiacal", obliquity: 23.4
  });
  assert.equal(zodiacal.includedNames.length, 2);
  const ecliptic = buildPlacidianSemiArcPointCatalog({
    positions: incomplete, catalog: "all", latitudeMode: "ecliptic", obliquity: 23.4
  });
  assert.deepEqual(ecliptic.includedNames, ["Луна", "Марс"]);
  assert.equal(ecliptic.excluded[0].reason, "missing-or-invalid-ecliptic-latitude");
});

test("rejects unknown catalog, invalid obliquity and an empty usable catalogue", () => {
  assert.throws(() => buildPlacidianSemiArcPointCatalog({ positions, catalog: "angles", obliquity: 23.4 }), /traditional, planets или all/);
  assert.throws(() => buildPlacidianSemiArcPointCatalog({ positions, obliquity: 90 }), /наклонение/);
  assert.throws(() => buildPlacidianSemiArcPointCatalog({
    positions: { "Солнце": { longitude: 10 } }, catalog: "all", latitudeMode: "ecliptic", obliquity: 23.4
  }), /нет ни одной/);
});
