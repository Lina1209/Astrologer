/**
 * Local equatorial-to-horizon transformation for Placidus research.
 * Computes the object's hour circle and horizontal coordinates for a
 * specified local sidereal time and geographic latitude.
 *
 * This is not by itself a primary-direction solver or a complete house system.
 */
import { norm } from "./astro-math.js";
import { equatorialFromEcliptic } from "./primary-directions.js";
import { semiArcFraction } from "./placidus-semi-arc.js";

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

function signedAngle(degrees) {
  const angle = ((degrees + 540) % 360) - 180;
  return angle === -180 ? 180 : angle;
}

/**
 * Convert an ecliptic object position to local equatorial/horizon coordinates.
 *
 * localSiderealTime is apparent/mean sidereal angle in degrees, according to
 * the caller's chosen convention. The caller must provide a consistent
 * obliquity and sidereal time; this module does not calculate either.
 */
export function calculateLocalSphericalPosition({
  longitude,
  eclipticLatitude = 0,
  obliquity,
  localSiderealTime,
  geographicLatitude
} = {}) {
  if (![longitude, eclipticLatitude, obliquity, localSiderealTime, geographicLatitude].every(Number.isFinite)) {
    throw new TypeError("Все координаты и параметры местной сферы должны быть числами.");
  }
  if (eclipticLatitude < -90 || eclipticLatitude > 90) {
    throw new RangeError("Эклиптическая широта должна быть от −90° до +90°.");
  }
  if (obliquity <= 0 || obliquity >= 90) {
    throw new RangeError("Наклон эклиптики должен быть между 0° и 90°.");
  }
  if (geographicLatitude <= -90 || geographicLatitude >= 90) {
    throw new RangeError("Географическая широта должна быть строго между −90° и +90°.");
  }

  const equatorial = equatorialFromEcliptic(longitude, eclipticLatitude, obliquity);
  const hourAngle = signedAngle(norm(localSiderealTime) - equatorial.rightAscension);
  const phi = geographicLatitude * DEG;
  const delta = equatorial.declination * DEG;
  const h = hourAngle * DEG;

  const east = -Math.cos(delta) * Math.sin(h);
  const north = Math.sin(delta) * Math.cos(phi) -
    Math.cos(delta) * Math.cos(h) * Math.sin(phi);
  const up = Math.sin(delta) * Math.sin(phi) +
    Math.cos(delta) * Math.cos(h) * Math.cos(phi);

  const altitude = Math.asin(Math.max(-1, Math.min(1, up))) * RAD;
  const horizontalMagnitude = Math.hypot(east, north);
  const azimuth = horizontalMagnitude < 1e-12
    ? null
    : norm(Math.atan2(east, north) * RAD);
  const arcs = semiArcFraction({
    hourAngle,
    declination: equatorial.declination,
    geographicLatitude
  });

  return Object.freeze({
    ecliptic: Object.freeze({ longitude: norm(longitude), latitude: eclipticLatitude }),
    equatorial,
    localSiderealTime: norm(localSiderealTime),
    hourCircleRightAscension: equatorial.rightAscension,
    hourAngle,
    altitude,
    azimuth,
    zenithDistance: 90 - altitude,
    horizonStatus: altitude > 1e-10 ? "above" : altitude < -1e-10 ? "below" : "on-horizon",
    semiArcStatus: arcs.status,
    semiArcType: arcs.hemisphere,
    temporalFraction: arcs.fraction,
    ascensionalDifference: arcs.ascensionalDifference,
    diurnalSemiArc: arcs.diurnal,
    nocturnalSemiArc: arcs.nocturnal,
    positionCircle: Object.freeze({
      type: "hour-circle",
      rightAscension: equatorial.rightAscension,
      hourAngle,
      note: "Часовой круг объекта задаёт его местное положение относительно меридиана; это не завершённый расчёт дирекционной position circle."
    })
  });
}
