/**
 * Adapts the application's actual Swiss Ephemeris chart result to the
 * normalized GERMES comparison schema. No values are copied from the
 * imported reference and no missing calculation fields are invented.
 */
function fixedOffsetMinutes(timeZone) {
  const match = /^([+-])(\d{2}):(\d{2})$/.exec(timeZone);
  if (!match) return null;
  const hours = Number(match[2]), minutes = Number(match[3]);
  if (hours > 14 || minutes > 59 || (hours === 14 && minutes !== 0)) {
    throw new RangeError("Недопустимое UTC-смещение для сравнения GERMES.");
  }
  return (match[1] === "-" ? -1 : 1) * (hours * 60 + minutes);
}

function offsetAt(instant, timeZone) {
  const fixed = fixedOffsetMinutes(timeZone);
  if (fixed !== null) return fixed;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  }).formatToParts(instant);
  const values = Object.fromEntries(parts.filter(part => part.type !== "literal").map(part => [part.type, Number(part.value)]));
  const localAsUtc = Date.UTC(values.year, values.month - 1, values.day, values.hour, values.minute, values.second);
  return Math.round((localAsUtc - instant.getTime()) / 60000);
}

function formatOffset(minutes) {
  const sign = minutes < 0 ? "-" : "+";
  const absolute = Math.abs(minutes);
  return sign + String(Math.floor(absolute / 60)).padStart(2, "0") + ":" + String(absolute % 60).padStart(2, "0");
}

function isDaylightSaving(instant, timeZone, currentOffset) {
  if (fixedOffsetMinutes(timeZone) !== null) return false;
  const year = instant.getUTCFullYear();
  const seasonalOffsets = [0, 3, 6, 9].map(month =>
    offsetAt(new Date(Date.UTC(year, month, 15, 12)), timeZone)
  );
  const standardOffset = Math.min(...seasonalOffsets);
  return currentOffset !== standardOffset;
}

function finiteOrNull(value) {
  return Number.isFinite(value) ? value : null;
}

/**
 * @param {object} input
 * @param {Date|string} input.instant Absolute instant used by the calculation.
 * @param {string} input.dateLocal Original local date from the form.
 * @param {string} input.timeLocal Original local time from the form.
 * @param {string} input.timeZone IANA zone used to resolve the local time.
 * @param {number} input.latitude East-positive geographic latitude.
 * @param {number} input.longitude East-positive geographic longitude.
 * @param {object} input.positions Actual calculated positions keyed by canonical Russian body names.
 * @param {object} input.houses Actual Swiss Ephemeris house result.
 */
export function buildObservedGermesChart({
  instant, dateLocal, timeLocal, timeZone, latitude, longitude, positions, houses
}) {
  const date = instant instanceof Date ? new Date(instant.getTime()) : new Date(instant);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Для эталонного сравнения нужен корректный момент UTC.");
  if (typeof timeZone !== "string" || !timeZone.trim()) throw new TypeError("Для эталонного сравнения нужна зона IANA.");
  if (![latitude, longitude].every(Number.isFinite)) throw new TypeError("Для эталонного сравнения нужны точные координаты.");
  if (!positions || typeof positions !== "object" || Array.isArray(positions)) throw new TypeError("Нет рассчитанных планетных положений.");
  if (!houses || !Array.isArray(houses.cusps) || !houses.cusps.length) throw new TypeError("Для эталонного сравнения нужны рассчитанные дома.");
  if (!Number.isFinite(houses.julianDayUT) || !Number.isFinite(houses.julianDayTT)) throw new TypeError("Нет обеих юлианских шкал Swiss Ephemeris.");

  const utcOffsetMinutes = offsetAt(date, timeZone);
  const normalizedLocalTime = /^\d{2}:\d{2}$/.test(timeLocal) ? timeLocal + ":00" : timeLocal;
  const normalizedPositions = Object.fromEntries(Object.entries(positions).map(([name, point]) => [
    name,
    {
      longitudeDeg: finiteOrNull(point?.longitude),
      latitudeDeg: finiteOrNull(point?.latitude),
      longitudeSpeedDegPerDay: finiteOrNull(point?.speed)
    }
  ]));

  return Object.freeze({
    schemaVersion: 1,
    reference: Object.freeze({ software: "APPLICATION", version: "Swiss Ephemeris 3.02.00" }),
    settings: Object.freeze({
      dateLocal, timeLocal: normalizedLocalTime, timeZone,
      utcOffset: formatOffset(utcOffsetMinutes),
      daylightSaving: isDaylightSaving(date, timeZone, utcOffsetMinutes),
      latitudeDeg: latitude, longitudeDeg: longitude,
      zodiac: "tropical", ayanamsha: null, center: "geocentric",
      houseSystem: houses.houseSystemCode,
      // The application calculates both node/apogee variants and preserves
      // them separately; it does not silently choose one variant.
      nodeType: "both", apogeeType: "both",
      deltaTSource: "Swiss Ephemeris"
    }),
    epochs: Object.freeze({ jdUT: houses.julianDayUT, jdTT: houses.julianDayTT }),
    positions: Object.freeze(normalizedPositions),
    angles: Object.freeze({
      ascendantDeg: finiteOrNull(houses.ascendant),
      midheavenDeg: finiteOrNull(houses.midheaven),
      vertexDeg: finiteOrNull(houses.vertex),
      armcDeg: finiteOrNull(houses.ramc),
      houseCuspsDeg: Object.freeze(houses.cusps.map(finiteOrNull))
    })
  });
}
