/**
 * Build an explicit point catalogue for the Placidus semi-arc mundane report.
 * The catalogue never invents missing ephemeris objects or mixes chart angles
 * and house cusps into the body list.
 */
import { equatorialFromEcliptic } from "./primary-directions.js";

const TRADITIONAL = Object.freeze([
  "Солнце", "Луна", "Меркурий", "Венера", "Марс", "Юпитер", "Сатурн"
]);
const PLANETS = Object.freeze([
  ...TRADITIONAL, "Уран", "Нептун", "Плутон"
]);

export const PLACIDIAN_SEMIARC_POINT_CATALOGS = Object.freeze({
  traditional: Object.freeze({ label: "Семь традиционных планет", names: TRADITIONAL }),
  planets: Object.freeze({ label: "Десять планет", names: PLANETS }),
  all: Object.freeze({ label: "Все рассчитанные эфемеридные точки", names: null })
});

/**
 * @param {object} args
 * @param {object} args.positions Swiss Ephemeris position map.
 * @param {"traditional"|"planets"|"all"} [args.catalog]
 * @param {"zodiacal"|"ecliptic"} [args.latitudeMode]
 * @param {number} args.obliquity True obliquity in degrees.
 */
export function buildPlacidianSemiArcPointCatalog({
  positions,
  catalog = "traditional",
  latitudeMode = "zodiacal",
  obliquity
} = {}) {
  if (!positions || typeof positions !== "object" || Array.isArray(positions)) {
    throw new TypeError("Передайте объект натальных эфемеридных положений.");
  }
  const definition = PLACIDIAN_SEMIARC_POINT_CATALOGS[catalog];
  if (!definition) throw new RangeError("Каталог должен быть traditional, planets или all.");
  if (!["zodiacal", "ecliptic"].includes(latitudeMode)) {
    throw new RangeError("Режим широты должен быть zodiacal или ecliptic.");
  }
  if (!Number.isFinite(obliquity) || obliquity <= 0 || obliquity >= 90) {
    throw new RangeError("Истинное наклонение должно находиться между 0° и 90°.");
  }

  const requestedNames = definition.names ?? Object.keys(positions);
  const points = {};
  const includedNames = [];
  const excluded = [];
  for (const name of requestedNames) {
    const item = positions[name];
    if (!item) {
      excluded.push(Object.freeze({ name, reason: "not-calculated" }));
      continue;
    }
    if (!Number.isFinite(item.longitude) || item.longitude < 0 || item.longitude >= 360) {
      excluded.push(Object.freeze({ name, reason: "invalid-ecliptic-longitude" }));
      continue;
    }
    const latitude = latitudeMode === "ecliptic" ? item.latitude : 0;
    if (!Number.isFinite(latitude) || Math.abs(latitude) > 90) {
      excluded.push(Object.freeze({ name, reason: "missing-or-invalid-ecliptic-latitude" }));
      continue;
    }
    points[name] = equatorialFromEcliptic(item.longitude, latitude, obliquity);
    includedNames.push(name);
  }
  if (includedNames.length < 1) {
    throw new RangeError("В выбранном каталоге нет ни одной корректной эфемеридной точки.");
  }
  return Object.freeze({
    catalog,
    label: definition.label,
    latitudeMode,
    points: Object.freeze(points),
    includedNames: Object.freeze(includedNames),
    excluded: Object.freeze(excluded)
  });
}
