import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { swissEphemeris } from "../src/swiss-ephemeris.js";

const API_URL = "https://ssd-api.jpl.nasa.gov/api/horizons.api";
const OUTPUT = resolve(process.argv[2] || "tests/fixtures/jpl-horizons-minor-body-controls.json");
const UTC_EPOCHS = Object.freeze([
  "1900-01-01T00:00:00Z",
  "1925-01-01T00:00:00Z",
  "1950-01-01T00:00:00Z",
  "1975-01-01T00:00:00Z",
  "2000-01-01T12:00:00Z",
  "2025-01-01T00:00:00Z",
  "2050-01-01T00:00:00Z",
  "2075-01-01T00:00:00Z",
  "2100-01-01T00:00:00Z"
]);
const BODIES = Object.freeze([
  { key: "chiron", name: "Хирон", command: "2060;" },
  { key: "pholus", name: "Фол", command: "5145;" },
  { key: "ceres", name: "Церера", command: "1;" },
  { key: "pallas", name: "Паллада", command: "2;" },
  { key: "juno", name: "Юнона", command: "3;" },
  { key: "vesta", name: "Веста", command: "4;" }
]);

const NUMBER = "[-+]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[Ee][+-]?\\d+)?";

function julianDaysForUtc(instant) {
  const date = new Date(instant);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Invalid UTC epoch: " + instant);
  const second = date.getUTCSeconds() + date.getUTCMilliseconds() / 1000;
  const converted = swissEphemeris.utc_to_jd(
    date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(),
    date.getUTCHours(), date.getUTCMinutes(), second, swissEphemeris.SE_GREG_CAL
  );
  if (converted.retflag === swissEphemeris.ERR) {
    throw new Error(converted.serr || "Swiss Ephemeris UTC-to-TT conversion failed.");
  }
  return converted.dret[0];
}

// Leading periodic terms: TDB-TT is a correction of about 1.7 ms.
// This aligns the Horizons query epoch; it is not an ephemeris calculation.
function tdbMinusTtSeconds(jdTT) {
  const g = (357.53 + 0.9856003 * (jdTT - 2451545.0)) * Math.PI / 180;
  return 0.001657 * Math.sin(g) + 0.000022 * Math.sin(2 * g);
}

function jdTdbFromJdTt(jdTT) {
  return jdTT + tdbMinusTtSeconds(jdTT) / 86400;
}

function parseVectorRows(resultText) {
  const start = resultText.indexOf("$$SOE");
  const end = resultText.indexOf("$$EOE");
  if (start < 0 || end <= start) {
    throw new Error("Horizons response has no complete $$SOE/$$EOE vector table.");
  }
  const table = resultText.slice(start + 5, end);
  const positionPattern = new RegExp(
    "X\\s*=\\s*(" + NUMBER + ")\\s+Y\\s*=\\s*(" + NUMBER + ")\\s+Z\\s*=\\s*(" + NUMBER + ")",
    "gi"
  );
  const velocityPattern = new RegExp(
    "VX\\s*=\\s*(" + NUMBER + ")\\s+VY\\s*=\\s*(" + NUMBER + ")\\s+VZ\\s*=\\s*(" + NUMBER + ")",
    "gi"
  );
  const positions = [...table.matchAll(positionPattern)];
  const velocities = [...table.matchAll(velocityPattern)];
  if (positions.length !== velocities.length || positions.length === 0) {
    throw new Error("Could not parse matching Horizons position/velocity vectors.");
  }
  return positions.map((position, index) => {
    const p = position.slice(1).map(Number);
    const v = velocities[index].slice(1).map(Number);
    if (![...p, ...v].every(Number.isFinite)) {
      throw new Error("Horizons returned a non-finite Cartesian state.");
    }
    return { x: p[0], y: p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2] };
  });
}

async function fetchBody(body, epochs) {
  const params = new URLSearchParams({
    format: "json",
    COMMAND: "'" + body.command + "'",
    OBJ_DATA: "YES",
    MAKE_EPHEM: "YES",
    EPHEM_TYPE: "VECTORS",
    CENTER: "'500@399'",
    TLIST: epochs.map(epoch => "'" + epoch.jdTDB.toFixed(9) + "'").join(" "),
    TLIST_TYPE: "JD",
    TIME_TYPE: "TDB",
    REF_SYSTEM: "ICRF",
    REF_PLANE: "FRAME",
    VEC_CORR: "NONE",
    VEC_TABLE: "2",
    VEC_LABELS: "YES",
    OUT_UNITS: "AU-D"
  });
  const response = await fetch(API_URL + "?" + params.toString(), {
    headers: { "User-Agent": "Astrologer-ephemeris-validation/1.0" }
  });
  if (!response.ok) {
    throw new Error("Horizons HTTP " + response.status + " for " + body.name);
  }
  const payload = await response.json();
  if (payload.error) throw new Error("Horizons rejected " + body.name + ": " + payload.error);
  if (typeof payload.result !== "string") {
    throw new Error("Horizons returned no text result for " + body.name);
  }
  const targetMatch = payload.result.match(/^Target body name:\\s*(.+?)\\s*$/im);
  const targetName = targetMatch?.[1]?.replace(/\\s+\\{source:.*$/i, "").trim() || null;
  if (!targetName) {
    throw new Error("Horizons response has no unambiguous target-body header for " + body.name);
  }
  const states = parseVectorRows(payload.result);
  if (states.length !== epochs.length) {
    throw new Error(
      body.name + ": expected " + epochs.length + " states, received " + states.length
    );
  }
  return {
    ...body,
    targetName,
    signature: payload.signature || null,
    responseHeader: payload.result.slice(0, payload.result.indexOf("$SOE")).trim(),
    vectors: epochs.map((epoch, index) => ({
      utc: epoch.utc,
      jdTT: epoch.jdTT,
      jdTDB: epoch.jdTDB,
      state: states[index]
    }))
  };
}

async function main() {
  const epochs = UTC_EPOCHS.map(utc => {
    const jdTT = julianDaysForUtc(utc);
    return { utc, jdTT, jdTDB: jdTdbFromJdTt(jdTT) };
  });
  const bodies = [];
  for (const body of BODIES) {
    process.stdout.write("Requesting JPL Horizons vectors: " + body.name + "\n");
    bodies.push(await fetchBody(body, epochs));
  }
  const fixture = {
    schemaVersion: 1,
    retrievedAt: new Date().toISOString(),
    source: "NASA/JPL Horizons API",
    apiDocumentation: "https://ssd-api.jpl.nasa.gov/doc/horizons.html",
    query: {
      center: "500@399 (Earth geocenter)",
      referenceSystem: "ICRF",
      referencePlane: "FRAME",
      vectorCorrection: "NONE (geometric; no light-time or stellar-aberration correction)",
      vectorTable: "2 (x,y,z,vx,vy,vz)",
      units: "AU and AU/day",
      timeType: "TDB",
      epochPolicy: "UTC instants converted to TT by Swiss Ephemeris utc_to_jd, then TT-to-TDB periodic correction for the Horizons query epoch"
    },
    epochs,
    bodies
  };
  await mkdir(dirname(OUTPUT), { recursive: true });
  await writeFile(OUTPUT, JSON.stringify(fixture, null, 2) + "\n", "utf8");
  process.stdout.write("Saved " + bodies.length + " bodies × " + epochs.length
    + " epochs to " + OUTPUT + "\n");
}

main().catch(error => {
  process.stderr.write((error && error.stack) || String(error));
  process.stderr.write("\n");
  process.exitCode = 1;
});
