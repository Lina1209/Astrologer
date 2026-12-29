/**
 * Numeric comparison helpers for GERMES 2.43 reference exports.
 * Missing numeric values are excluded, never interpreted as zero.
 */
export function circularDifferenceDegrees(actual, reference) {
  if (!Number.isFinite(actual) || !Number.isFinite(reference)) {
    throw new TypeError("Для циклической разности нужны конечные углы.");
  }
  return Math.abs((((actual - reference) % 360) + 540) % 360 - 180);
}

function numericResiduals(reference, observed, keys, difference = (a, b) => Math.abs(a - b)) {
  const values = [];
  for (const key of keys) {
    const expected = reference?.[key];
    const actual = observed?.[key];
    if (expected == null || actual == null) continue;
    if (!Number.isFinite(expected) || !Number.isFinite(actual)) {
      throw new TypeError("Некорректное числовое значение: " + key);
    }
    values.push({ key, residual: difference(actual, expected) });
  }
  return values;
}

function summarize(values) {
  if (!values.length) return Object.freeze({ count: 0, median: null, p95: null, maximum: null });
  const sorted = values.map(item => item.residual).sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return Object.freeze({
    count: sorted.length,
    median: sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2,
    p95: sorted[Math.max(0, Math.ceil(sorted.length * 0.95) - 1)],
    maximum: sorted[sorted.length - 1]
  });
}

const BODY_NAME_ALIASES = new Map([
  ["sun", "Солнце"], ["солнце", "Солнце"],
  ["moon", "Луна"], ["луна", "Луна"],
  ["mercury", "Меркурий"], ["меркурий", "Меркурий"],
  ["venus", "Венера"], ["венера", "Венера"],
  ["mars", "Марс"], ["марс", "Марс"],
  ["jupiter", "Юпитер"], ["юпитер", "Юпитер"],
  ["saturn", "Сатурн"], ["сатурн", "Сатурн"],
  ["uranus", "Уран"], ["уран", "Уран"],
  ["neptune", "Нептун"], ["нептун", "Нептун"],
  ["pluto", "Плутон"], ["плутон", "Плутон"],
  ["chiron", "Хирон"], ["хирон", "Хирон"],
  ["pholus", "Фол"], ["фол", "Фол"],
  ["ceres", "Церера"], ["церера", "Церера"],
  ["pallas", "Паллада"], ["паллада", "Паллада"],
  ["juno", "Юнона"], ["юнона", "Юнона"],
  ["vesta", "Веста"], ["веста", "Веста"],
  ["mean north node", "Северный узел"], ["средний северный узел", "Северный узел"],
  ["true north node", "Истинный Северный узел"], ["истинный северный узел", "Истинный Северный узел"],
  ["mean south node", "Южный узел"], ["средний южный узел", "Южный узел"],
  ["true south node", "Истинный Южный узел"], ["истинный южный узел", "Истинный Южный узел"],
  ["mean apogee", "Лилит (средний апогей)"], ["mean lilith", "Лилит (средний апогей)"],
  ["osculating apogee", "Лилит (истинный апогей)"], ["true lilith", "Лилит (истинный апогей)"]
]);

function normalizePositionEntries(positions, sourceLabel) {
  const normalized = new Map();
  for (const [sourceName, value] of Object.entries(positions)) {
    const key = BODY_NAME_ALIASES.get(sourceName.trim().toLocaleLowerCase("ru-RU")) || sourceName.trim();
    if (normalized.has(key)) {
      throw new TypeError("Два названия одного объекта в наборе " + sourceLabel + ": " + key);
    }
    normalized.set(key, { sourceName, value });
  }
  return normalized;
}

const COMPATIBILITY_FIELDS = [
  "dateLocal", "timeLocal", "timeZone", "utcOffset", "daylightSaving",
  "latitudeDeg", "longitudeDeg", "zodiac", "ayanamsha", "center",
  "houseSystem", "nodeType", "apogeeType", "deltaTSource"
];

function compareMetadata(reference, observed) {
  const mismatches = [];
  const missing = [];
  for (const field of COMPATIBILITY_FIELDS) {
    const expected = reference?.settings?.[field];
    const actual = observed?.settings?.[field];
    const hasExpected = Object.prototype.hasOwnProperty.call(reference?.settings ?? {}, field);
    const hasActual = Object.prototype.hasOwnProperty.call(observed?.settings ?? {}, field);
    if (!hasExpected || !hasActual) {
      missing.push("settings." + field);
      continue;
    }
    const bothVariantsCalculated =
      (field === "nodeType" || field === "apogeeType") &&
      actual === "both" && ["true", "mean"].includes(expected);
    const tropicalAyanamshaNotApplicable =
      field === "ayanamsha" &&
      reference?.settings?.zodiac === "tropical" &&
      observed?.settings?.zodiac === "tropical" &&
      [null, "none", "n/a", ""].includes(expected) &&
      [null, "none", "n/a", ""].includes(actual);
    if (expected !== actual && !bothVariantsCalculated && !tropicalAyanamshaNotApplicable) {
      mismatches.push({ field: "settings." + field, reference: expected, observed: actual });
    }
  }
  for (const field of ["jdUT", "jdTT"]) {
    const expected = reference?.epochs?.[field];
    const actual = observed?.epochs?.[field];
    const hasExpected = Object.prototype.hasOwnProperty.call(reference?.epochs ?? {}, field);
    const hasActual = Object.prototype.hasOwnProperty.call(observed?.epochs ?? {}, field);
    if (!hasExpected || !hasActual || expected == null || actual == null) {
      missing.push("epochs." + field);
      continue;
    }
    if (!Number.isFinite(expected) || !Number.isFinite(actual)) {
      throw new TypeError("Некорректная эпоха: " + field);
    }
    if (Math.abs(expected - actual) > 1e-8) {
      mismatches.push({ field: "epochs." + field, reference: expected, observed: actual, differenceDays: Math.abs(expected - actual) });
    }
  }
  // A comparison is trustworthy only when every compatibility field and
  // both time scales are present and identical. Missing metadata is not proof
  // of compatibility and must never be silently treated as a match.
  return Object.freeze({
    comparable: mismatches.length === 0 && missing.length === 0,
    mismatches: Object.freeze(mismatches.map(item => Object.freeze(item))),
    missing: Object.freeze(missing)
  });
}

/**
 * Compare two reference-schema documents. Metadata compatibility and bodies
 * missing from either export are reported separately from numeric residuals.
 */
export function compareReferenceCharts(reference, observed) {
  if (!reference || !observed || typeof reference !== "object" || typeof observed !== "object") {
    throw new TypeError("Нужны два объекта контрольных карт.");
  }
  const referencePositions = reference.positions ?? {};
  const observedPositions = observed.positions ?? {};
  if (typeof referencePositions !== "object" || Array.isArray(referencePositions) ||
      typeof observedPositions !== "object" || Array.isArray(observedPositions)) {
    throw new TypeError("Позиции планет должны быть объектами.");
  }
  const normalizedReference = normalizePositionEntries(referencePositions, "GERMES");
  const normalizedObserved = normalizePositionEntries(observedPositions, "приложения");
  const names = new Set([...normalizedReference.keys(), ...normalizedObserved.keys()]);
  const unmatchedPositions = [];
  const missingNumericValues = [];
  const groups = { longitude: [], latitude: [], speed: [], angles: [] };
  for (const name of names) {
    const expectedEntry = normalizedReference.get(name);
    const actualEntry = normalizedObserved.get(name);
    const expected = expectedEntry?.value;
    const actual = actualEntry?.value;
    if (!expected || !actual) {
      unmatchedPositions.push(Object.freeze({
        name: expectedEntry?.sourceName || actualEntry?.sourceName || name,
        missingFrom: !expected ? "reference" : "observed"
      }));
      continue;
    }
    for (const [field, group, difference] of [
      ["longitudeDeg", "longitude", circularDifferenceDegrees],
      ["latitudeDeg", "latitude", (a, b) => Math.abs(a - b)],
      ["longitudeSpeedDegPerDay", "speed", (a, b) => Math.abs(a - b)]
    ]) {
      const expectedValue = expected[field];
      const actualValue = actual[field];
      if (expectedValue == null || actualValue == null) {
        missingNumericValues.push(Object.freeze({
          key: name + "." + field,
          missingFrom: expectedValue == null && actualValue == null ? "both" : expectedValue == null ? "reference" : "observed"
        }));
        continue;
      }
      groups[group].push(...numericResiduals(
        { [field]: expected[field] }, { [field]: actual[field] }, [field], difference
      ).map(item => ({ key: name + "." + field, residual: item.residual })));
    }
  }
  for (const [field, label] of [
    ["ascendantDeg", "ASC"], ["midheavenDeg", "MC"],
    ["vertexDeg", "Vertex"], ["armcDeg", "ARMC"]
  ]) {
    const expectedValue = reference.angles?.[field];
    const actualValue = observed.angles?.[field];
    if (expectedValue == null || actualValue == null) {
      missingNumericValues.push(Object.freeze({
        key: label,
        missingFrom: expectedValue == null && actualValue == null ? "both" : expectedValue == null ? "reference" : "observed"
      }));
      continue;
    }
    groups.angles.push(...numericResiduals(
      { [field]: expectedValue },
      { [field]: actualValue },
      [field],
      circularDifferenceDegrees
    ).map(item => ({ key: label, residual: item.residual })));
  }
  const expectedCusps = reference.angles?.houseCuspsDeg ?? [];
  const actualCusps = observed.angles?.houseCuspsDeg ?? [];
  if (!Array.isArray(expectedCusps) || !Array.isArray(actualCusps)) {
    throw new TypeError("Куспиды домов должны быть массивами.");
  }
  if (expectedCusps.length > 12 || actualCusps.length > 12) {
    throw new RangeError("Допускается не более 12 куспидов домов.");
  }
  if (expectedCusps.length !== actualCusps.length) {
    if (expectedCusps.length === 0 || actualCusps.length === 0) {
      const missingFrom = expectedCusps.length === 0 ? "reference" : "observed";
      const count = Math.max(expectedCusps.length, actualCusps.length);
      for (let index = 0; index < count; index++) {
        missingNumericValues.push(Object.freeze({
          key: "house " + (index + 1),
          missingFrom
        }));
      }
    } else {
      throw new RangeError("Число куспидов в эталоне и результате должно совпадать.");
    }
  }
  for (let index = 0; index < Math.min(expectedCusps.length, actualCusps.length); index++) {
    const expectedValue = expectedCusps[index];
    const actualValue = actualCusps[index];
    if (expectedValue == null || actualValue == null) {
      missingNumericValues.push(Object.freeze({
        key: "house " + (index + 1),
        missingFrom: expectedValue == null && actualValue == null ? "both" : expectedValue == null ? "reference" : "observed"
      }));
      continue;
    }
    const [item] = numericResiduals(
      { cusp: expectedValue }, { cusp: actualValue }, ["cusp"], circularDifferenceDegrees
    );
    if (item) groups.angles.push({ key: "house " + (index + 1), residual: item.residual });
  }
  return Object.freeze({
    compatibility: compareMetadata(reference, observed),
    unmatchedPositions: Object.freeze(unmatchedPositions),
    missingNumericValues: Object.freeze(missingNumericValues),
    numericCoverage: Object.freeze({
      missing: missingNumericValues.length,
      unmatchedObjects: unmatchedPositions.length,
      complete: missingNumericValues.length === 0 && unmatchedPositions.length === 0
    }),
    ...Object.fromEntries(Object.entries(groups).map(([name, values]) => [name, Object.freeze({
      ...summarize(values),
      residuals: Object.freeze(values.map(item => Object.freeze(item)))
    })]))
  });
}
