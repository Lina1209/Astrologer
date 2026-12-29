/**
 * Placidian temporal-hour control for a promissor crossing the horizon.
 *
 * This is intentionally separate from the Ptolemy proportional semi-arc
 * kernel. Inputs are speculum values from the selected Placidian convention.
 * The result is an unsigned arc magnitude; it does not assign direct/converse
 * sign, resolve event duplicates, or calculate a key date.
 */
const SIDEREAL_HOURS_PER_SEMIARC = 6;
const FULL_CIRCLE_TEMPORAL_HOURS = 30;

function validateSemiArc(value, label) {
  if (!Number.isFinite(value) || value <= 0 || value >= 180) {
    throw new RangeError(label + " должна быть больше 0° и меньше 180°.");
  }
}

function validateMeridianDistance(value, semiArc, label) {
  if (!Number.isFinite(value) || value < 0 || value > semiArc) {
    throw new RangeError(label + " должна находиться в пределах выбранной полу́дуги.");
  }
}

/**
 * Reproduce the cross-horizon temporal-hour construction.
 *
 * The promissor and significator must be on opposite horizon sides. The
 * promissor travels to the horizon at its own temporal-hour speed; after
 * crossing, its temporal hour is the complement (30 - initial TH). The
 * significator's own semi-arc is used only to derive its hourly distance.
 */
export function calculatePlacidianCrossHorizonTemporalHourArc({
  promissorSemiArcDeg,
  promissorMeridianDistanceDeg,
  promissorSide,
  significatorSemiArcDeg,
  significatorMeridianDistanceDeg,
  significatorSide
} = {}) {
  validateSemiArc(promissorSemiArcDeg, "Полу́дуга промиссора");
  validateSemiArc(significatorSemiArcDeg, "Полу́дуга сигнификатора");
  validateMeridianDistance(promissorMeridianDistanceDeg, promissorSemiArcDeg,
    "Меридианное расстояние промиссора");
  validateMeridianDistance(significatorMeridianDistanceDeg, significatorSemiArcDeg,
    "Меридианное расстояние сигнификатора");
  if (!["day", "night"].includes(promissorSide) ||
      !["day", "night"].includes(significatorSide)) {
    throw new TypeError("Для обеих точек нужно явно указать сторону: day или night.");
  }
  if (promissorSide === significatorSide) {
    throw new RangeError("Контроль пересечения горизонта требует точки по разные стороны горизонта.");
  }

  const promissorTemporalHour = promissorSemiArcDeg / SIDEREAL_HOURS_PER_SEMIARC;
  const significatorTemporalHour = significatorSemiArcDeg / SIDEREAL_HOURS_PER_SEMIARC;
  const oppositeTemporalHour = FULL_CIRCLE_TEMPORAL_HOURS - promissorTemporalHour;
  const promissorHourlyDistance = promissorMeridianDistanceDeg / promissorTemporalHour;
  const significatorHourlyDistance = significatorMeridianDistanceDeg / significatorTemporalHour;
  const promissorDistanceToHorizon = SIDEREAL_HOURS_PER_SEMIARC - promissorHourlyDistance;
  const significatorDistanceFromHorizon = SIDEREAL_HOURS_PER_SEMIARC - significatorHourlyDistance;
  const arcToHorizon = promissorDistanceToHorizon * promissorTemporalHour;
  const arcFromHorizon = significatorDistanceFromHorizon * oppositeTemporalHour;

  return Object.freeze({
    status: "ok",
    method: "Placidian temporal-hour cross-horizon construction",
    promissorSide,
    significatorSide,
    promissorTemporalHour,
    oppositeTemporalHour,
    significatorTemporalHour,
    promissorHourlyDistance,
    significatorHourlyDistance,
    promissorDistanceToHorizon,
    significatorDistanceFromHorizon,
    arcToHorizon,
    arcFromHorizon,
    directionalArcMagnitude: arcToHorizon + arcFromHorizon,
    arcSign: null,
    date: null,
    limitation: "Контроль даёт величину дуги для пересечения горизонта. Знак прямого/обратного направления и датировка требуют отдельной традиционной конвенции."
  });
}
