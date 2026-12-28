/**
 * Numeric comparison helpers for GERMES 2.43 reference exports.
 * Both inputs use the JSON structure documented in tests/fixtures.
 * Missing values are excluded; never interpreted as zero.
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
  const median = sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
  const p95 = sorted[Math.max(0, Math.ceil(sorted.length * 0.95) - 1)];
  return Object.freeze({
    count: sorted.length,
    median,
    p95,
    maximum: sorted[sorted.length - 1]
  });
}

/**
 * Compare two populated reference-schema documents. The result is grouped by
 * longitude, latitude, daily longitude speed, and chart angles/cusps.
 */
export function compareReferenceCharts(reference, observed) {
  if (!reference || !observed || typeof reference !== "object" || typeof observed !== "object") {
    throw new TypeError("Нужны два объекта контрольных карт.");
  }
  const names = new Set([
    ...Object.keys(reference.positions || {}),
    ...Object.keys(observed.positions || {})
  ]);
  const groups = {
    longitude: [],
    latitude: [],
    speed: [],
    angles: []
  };
  for (const name of names) {
    const expected = reference.positions?.[name];
    const actual = observed.positions?.[name];
    if (!expected || !actual) continue;
    for (const [field, group, difference] of [
      ["longitudeDeg", "longitude", circularDifferenceDegrees],
      ["latitudeDeg", "latitude", (a, b) => Math.abs(a - b)],
      ["longitudeSpeedDegPerDay", "speed", (a, b) => Math.abs(a - b)]
    ]) {
      groups[group].push(...numericResiduals(
        { [field]: expected[field] },
        { [field]: actual[field] },
        [field],
        difference
      ).map(item => ({ key: name + "." + field, residual: item.residual })));
    }
  }
  for (const [field, label] of [
    ["ascendantDeg", "ASC"],
    ["midheavenDeg", "MC"],
    ["vertexDeg", "Vertex"],
    ["armcDeg", "ARMC"]
  ]) {
    groups.angles.push(...numericResiduals(
      { [field]: reference.angles?.[field] },
      { [field]: observed.angles?.[field] },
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
    throw new RangeError("Число куспидов в эталоне и результате должно совпадать.");
  }
  for (let index = 0; index < expectedCusps.length; index++) {
    const [item] = numericResiduals(
      { cusp: expectedCusps[index] },
      { cusp: actualCusps[index] },
      ["cusp"],
      circularDifferenceDegrees
    );
    if (item) groups.angles.push({ key: "house " + (index + 1), residual: item.residual });
  }
  return Object.freeze(Object.fromEntries(
    Object.entries(groups).map(([name, values]) => [name, Object.freeze({
      ...summarize(values),
      residuals: Object.freeze(values.map(item => Object.freeze(item)))
    })])
  ));
}
