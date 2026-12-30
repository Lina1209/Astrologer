import test from "node:test";
import assert from "node:assert/strict";
import controls from "./fixtures/jpl-horizons-moon-geocentric-vectors.js";

test("diagnostic: retrieve JPL lunar vectors at half-day offsets for rate validation", async () => {
  const times = controls.epochs.flatMap(epoch => [-0.5, 0, 0.5].map(offset => (epoch.jdTdb + offset).toFixed(10)));
  const params = new URLSearchParams({
    format: "json", COMMAND: "301", OBJ_DATA: "NO", MAKE_EPHEM: "YES",
    EPHEM_TYPE: "VECTORS", CENTER: "500@399",
    TLIST: times.map(value => "'" + value + "'").join(" "),
    TLIST_TYPE: "JD", TIME_TYPE: "TDB", REF_PLANE: "FRAME",
    REF_SYSTEM: "ICRF", VEC_CORR: "NONE", VEC_TABLE: "2",
    OUT_UNITS: "AU-D", CSV_FORMAT: "YES", VEC_LABELS: "YES"
  });
  const response = await fetch("https://ssd.jpl.nasa.gov/api/horizons.api?" + params);
  assert.equal(response.status, 200, "JPL Horizons HTTP status");
  const payload = await response.json();
  assert.ok(payload.result && !payload.error, payload.error || "JPL Horizons result missing");
  const table = payload.result.split("$$SOE")[1]?.split("$$EOE")[0];
  assert.ok(table, "JPL Horizons vector table markers missing");
  const rows = table.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  console.log("JPL_RATE_DIAGNOSTIC_ROWS " + JSON.stringify(rows.slice(0, 4)));
  console.log("JPL_RATE_DIAGNOSTIC_COUNT " + rows.length);
  assert.equal(rows.length, 21, "expected three JPL vectors for each of seven epochs");
});