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
    return Object.freeze({ status: "coincident-or-parallel", intersections: Object.freeze([]) });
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
