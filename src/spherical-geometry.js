/**
 * Generic spherical geometry for astronomical coordinate work.
 *
 * Great circles are represented by a unit normal vector. This module does
 * not assign an astrological meaning to a circle and is not, by itself,
 * a Placidus position-circle or primary-direction implementation.
 */
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const EPS = 1e-12;

function finitePoint(point) {
  return point && Number.isFinite(point.rightAscension) &&
    Number.isFinite(point.declination) &&
    point.declination >= -90 && point.declination <= 90;
}
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}
function magnitude(v) { return Math.hypot(v[0], v[1], v[2]); }
function scale(v, factor) { return v.map(value => value * factor); }
function normalizeVector(v) {
  const length = magnitude(v);
  if (length < EPS) return null;
  return scale(v, 1 / length);
}
function normalizeDegrees(value) { return ((value % 360) + 360) % 360; }

export function equatorialToUnitVector({ rightAscension, declination } = {}) {
  if (!finitePoint({ rightAscension, declination })) {
    throw new TypeError("Прямое восхождение и склонение должны быть конечными; склонение — от −90° до +90°.");
  }
  const alpha = normalizeDegrees(rightAscension) * DEG;
  const delta = declination * DEG;
  return Object.freeze([
    Math.cos(delta) * Math.cos(alpha),
    Math.cos(delta) * Math.sin(alpha),
    Math.sin(delta)
  ]);
}

export function unitVectorToEquatorial(vector) {
  if (!Array.isArray(vector) || vector.length !== 3 || !vector.every(Number.isFinite)) {
    throw new TypeError("Ожидается конечный трёхмерный вектор.");
  }
  const unit = normalizeVector(vector);
  if (!unit) throw new RangeError("Нулевой вектор не задаёт небесную точку.");
  const horizontal = Math.hypot(unit[0], unit[1]);
  return Object.freeze({
    rightAscension: horizontal < EPS ? null : normalizeDegrees(Math.atan2(unit[1], unit[0]) * RAD),
    declination: Math.atan2(unit[2], horizontal) * RAD
  });
}

/**
 * Construct the unique great circle through two non-coincident,
 * non-antipodal equatorial points.
 */
export function createGreatCircle(pointA, pointB) {
  const a = equatorialToUnitVector(pointA);
  const b = equatorialToUnitVector(pointB);
  const normal = normalizeVector(cross(a, b));
  if (!normal) {
    throw new RangeError("Совпадающие или противоположные точки не задают единственную большую окружность.");
  }
  return Object.freeze({
    type: "great-circle",
    normal: Object.freeze(normal),
    pointA: Object.freeze({ rightAscension: normalizeDegrees(pointA.rightAscension), declination: pointA.declination }),
    pointB: Object.freeze({ rightAscension: normalizeDegrees(pointB.rightAscension), declination: pointB.declination })
  });
}

/** Return the two antipodal intersections of two distinct great circles. */
export function intersectGreatCircles(circleA, circleB) {
  if (!circleA?.normal || !circleB?.normal) throw new TypeError("Передайте две большие окружности.");
  const direction = normalizeVector(cross(circleA.normal, circleB.normal));
  if (!direction) {
    return Object.freeze({ status: "coincident", intersections: Object.freeze([]) });
  }
  const opposite = scale(direction, -1);
  return Object.freeze({
    status: "intersecting",
    intersections: Object.freeze([
      unitVectorToEquatorial(direction),
      unitVectorToEquatorial(opposite)
    ])
  });
}

/** Stable minor angular separation in degrees (0°…180°). */
export function angularDistance(pointA, pointB) {
  const a = equatorialToUnitVector(pointA);
  const b = equatorialToUnitVector(pointB);
  return Math.atan2(magnitude(cross(a, b)), Math.max(-1, Math.min(1, dot(a, b)))) * RAD;
}

/** Signed plane-distance diagnostic; zero means the point lies on the circle. */
export function greatCircleResidual(circle, point) {
  if (!circle?.normal) throw new TypeError("Передайте большую окружность.");
  const vector = equatorialToUnitVector(point);
  return dot(circle.normal, vector);
}


function signedAngleAroundAxis(from, to, axis) {
  return Math.atan2(dot(axis, cross(from, to)), dot(from, to));
}
function positiveRadians(value) {
  const full = 2 * Math.PI;
  return ((value % full) + full) % full;
}

/**
 * Construct a directed great-circle arc from start to end.
 * direction="short" selects the minor arc; "long" selects the complementary
 * major arc. Coincident and antipodal endpoints are rejected because they
 * do not determine a unique plane.
 */
export function createGreatCircleArc(start, end, { direction = "short" } = {}) {
  if (!["short", "long"].includes(direction)) {
    throw new RangeError('Направление дуги должно быть "short" или "long".');
  }
  const a = equatorialToUnitVector(start);
  const b = equatorialToUnitVector(end);
  const rawNormal = normalizeVector(cross(a, b));
  if (!rawNormal) {
    throw new RangeError("Совпадающие или противоположные концы не задают единственную дугу.");
  }
  const normal = direction === "short" ? rawNormal : scale(rawNormal, -1);
  const shortSweep = Math.atan2(magnitude(cross(a, b)), dot(a, b));
  const sweep = direction === "short" ? shortSweep : 2 * Math.PI - shortSweep;
  return Object.freeze({
    type: "directed-great-circle-arc",
    start: Object.freeze({ rightAscension: normalizeDegrees(start.rightAscension), declination: start.declination }),
    end: Object.freeze({ rightAscension: normalizeDegrees(end.rightAscension), declination: end.declination }),
    normal: Object.freeze(normal),
    sweepDegrees: sweep * RAD,
    direction
  });
}

/** Position on a directed great-circle arc at a fraction from 0 to 1. */
export function pointOnGreatCircleArc(arc, fraction) {
  if (arc?.type !== "directed-great-circle-arc" || !Number.isFinite(fraction) ||
      fraction < 0 || fraction > 1) {
    throw new RangeError("Нужна корректная дуга и доля от 0 до 1.");
  }
  const start = equatorialToUnitVector(arc.start);
  const axis = arc.normal;
  const angle = arc.sweepDegrees * fraction * DEG;
  const c = Math.cos(angle), s = Math.sin(angle);
  const axisCrossStart = cross(axis, start);
  const axisProjection = scale(axis, dot(axis, start));
  const rotated = [
    start[0] * c + axisCrossStart[0] * s + axisProjection[0] * (1 - c),
    start[1] * c + axisCrossStart[1] * s + axisProjection[1] * (1 - c),
    start[2] * c + axisCrossStart[2] * s + axisProjection[2] * (1 - c)
  ];
  return unitVectorToEquatorial(rotated);
}

/** Filter great-circle intersections to the directed arc, preserving order. */
export function intersectArcWithGreatCircle(arc, circle, toleranceDegrees = 1e-8) {
  if (arc?.type !== "directed-great-circle-arc" || !circle?.normal ||
      !Number.isFinite(toleranceDegrees) || toleranceDegrees < 0 || toleranceDegrees > 1) {
    throw new TypeError("Передайте корректную дугу, большую окружность и допуск от 0° до 1°.");
  }
  const arcCircle = { normal: arc.normal };
  const intersections = intersectGreatCircles(arcCircle, circle);
  if (intersections.status !== "intersecting") {
    return Object.freeze({ status: intersections.status, intersections: Object.freeze([]) });
  }
  const start = equatorialToUnitVector(arc.start);
  const axis = arc.normal;
  const sweep = arc.sweepDegrees * DEG;
  const tolerance = toleranceDegrees * DEG;
  const selected = intersections.intersections.map(point => {
    const vector = equatorialToUnitVector(point);
    return { point, along: positiveRadians(signedAngleAroundAxis(start, vector, axis)) };
  }).filter(item => item.along <= sweep + tolerance ||
    2 * Math.PI - item.along <= tolerance)
    .sort((a, b) => a.along - b.along)
    .map(item => item.point);
  return Object.freeze({
    status: "intersecting",
    intersections: Object.freeze(selected)
  });
}
