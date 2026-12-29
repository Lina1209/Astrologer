import test from "node:test";
import assert from "node:assert/strict";
import { buildObservedGermesChart } from "../src/germes-chart-adapter.js";

const fixture = () => ({
  instant: "2000-01-01T11:00:00.000Z",
  dateLocal: "2000-01-01",
  timeLocal: "12:00",
  timeZone: "Europe/Zurich",
  latitude: 47.38,
  longitude: 8.55,
  positions: {
    "Солнце": { longitude: 280.1, latitude: 0.0001, speed: 1.02 },
    "Истинный Северный узел": { longitude: 123, latitude: 0, speed: -0.05 },
    "Селена (гипотетическая h56)": { longitude: 10, latitude: null, speed: 0.1 }
  },
  houses: {
    houseSystemCode: "P",
    julianDayUT: 2451545,
    julianDayTT: 2451545.0007,
    ascendant: 36.8, midheaven: 279.1, vertex: 120.2, ramc: 280,
    cusps: Array.from({ length: 12 }, (_, index) => index * 30)
  }
});

test("adapts actual positions, house geometry and both Julian time scales", () => {
  const chart = buildObservedGermesChart(fixture());
  assert.equal(chart.settings.utcOffset, "+01:00");
  assert.equal(chart.settings.daylightSaving, false);
  assert.equal(chart.settings.houseSystem, "P");
  assert.equal(chart.settings.timeLocal, "12:00:00");
  assert.equal(chart.settings.deltaTSource, "Swiss Ephemeris");
  assert.equal(chart.settings.nodeType, "both");
  assert.equal(chart.epochs.jdUT, 2451545);
  assert.equal(chart.epochs.jdTT, 2451545.0007);
  assert.deepEqual(chart.positions["Солнце"], {
    longitudeDeg: 280.1, latitudeDeg: 0.0001, longitudeSpeedDegPerDay: 1.02
  });
  assert.equal(chart.positions["Селена (гипотетическая h56)"].latitudeDeg, null);
  assert.equal(chart.angles.houseCuspsDeg.length, 12);
});

test("calculates historical zone offset at the chart instant, not today's offset", () => {
  const input = fixture();
  input.instant = "2026-07-01T10:00:00.000Z";
  input.dateLocal = "2026-07-01";
  input.timeLocal = "12:00";
  const chart = buildObservedGermesChart(input);
  assert.equal(chart.settings.utcOffset, "+02:00");
  assert.equal(chart.settings.daylightSaving, true);
});

test("supports an explicitly supplied fixed UTC offset without inventing DST", () => {
  const input = fixture();
  input.timeZone = "+05:00";
  input.instant = "2000-01-01T07:00:00.000Z";
  const chart = buildObservedGermesChart(input);
  assert.equal(chart.settings.utcOffset, "+05:00");
  assert.equal(chart.settings.daylightSaving, false);
});

test("rejects missing houses, invalid time zones and missing Julian epochs", () => {
  assert.throws(() => buildObservedGermesChart({ ...fixture(), houses: null }), /дома/);
  assert.throws(() => buildObservedGermesChart({ ...fixture(), timeZone: "" }), /зона IANA/);
  assert.throws(() => buildObservedGermesChart({ ...fixture(), houses: { ...fixture().houses, julianDayTT: null } }), /юлианских шкал/);
});
