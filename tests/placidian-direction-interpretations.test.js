import test from "node:test";
import assert from "node:assert/strict";
import { interpretPlacidianDirectionPairs } from "../src/detailed-interpretations.js";

const row = {
  promissor: "Марс",
  significator: "Солнце",
  direction: "direct",
  fixedPointName: "Солнце",
  movingPointName: "Марс",
  fixedRightAscension: 100,
  fixedDeclination: 10,
  movingRightAscension: 80,
  movingDeclination: 5,
  quadrant: 4,
  fixedSignificatorSide: "above-horizon",
  promissorAscensionalDifference: 3.2,
  significatorAscensionalDifference: 6.4,
  selectedSemiArc: "diurnal",
  semiArc: 93.2,
  diurnalSemiArc: 93.2,
  nocturnalSemiArc: 86.8,
  meridianDistance: 30,
  proportionalRatio: 0.321888,
  src: 20,
  sor: 18,
  srcSorDifference: 2,
  proportionalPart: 0.643776,
  directionalArc: 20.643776
};

test("gives an addressed reading from the exact fixed/moving pair geometry", () => {
  const [reading] = interpretPlacidianDirectionPairs([row]);
  assert.equal(reading.heading.startsWith("Марс → Солнце"), true);
  assert.match(reading.text, /RA 100/);
  assert.match(reading.text, /RA 80/);
  assert.match(reading.text, /93/);
  assert.match(reading.text, /SRC = 20/);
  assert.match(reading.text, /SOR = 18/);
  assert.match(reading.text, /20/);
  assert.match(reading.text, /исследовательским/);
});

test("explains classical converse role exchange and aspect-ray details", () => {
  const [reading] = interpretPlacidianDirectionPairs([{
    ...row,
    direction: "converse",
    fixedPointName: "Марс",
    movingPointName: "Солнце",
    aspect: "square",
    aspectSide: "plus",
    aspectAngle: 90,
    aspectRayLongitude: 190,
    aspectRayAltitude: 12.5
  }]);
  assert.match(reading.heading, /Солнце → Марс/);
  assert.match(reading.text, /классическая обратная/);
  assert.match(reading.text, /square plus/);
  assert.match(reading.text, /высота луча 12/);
  assert.match(reading.text, /фиксирован/);
});

test("does not invent horizon side or semi-arc when optional geometry is absent", () => {
  const [reading] = interpretPlacidianDirectionPairs([{
    promissor: "Марс", significator: "Солнце",
    direction: "direct", fixedPointName: "Солнце", movingPointName: "Марс"
  }]);
  assert.match(reading.text, /сторона горизонта не указана/);
  assert.match(reading.text, /Полу́дуга фиксированного сигнификатора (знаменатель пропорции): не определена/);
  assert.match(reading.text, /RA не рассчитано/);
  assert.doesNotMatch(reading.text, /NaN/);
});
