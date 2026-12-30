import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { createHash } from "node:crypto";
import { swissEphemeris } from "../src/swiss-ephemeris.js";

const FIXTURE_PATH = resolve("tests/fixtures/jpl-horizons-minor-body-controls.json");
const OUTPUT_PATH = resolve(process.argv[2] || "pholus-orbit-source-comparison.json");
const BASE_URL = process.env.PHOLUS_EPHEMERIS_BASE_URL || "https://ephe.scryr.io/ephe/";
const FILE_NAME = "ast5/se05145.se1";
const FLAGS = swissEphemeris.SEFLG_SWIEPH
  | swissEphemeris.SEFLG_SPEED
  | swissEphemeris.SEFLG_TRUEPOS
  | swissEphemeris.SEFLG_XYZ
  | swissEphemeris.SEFLG_EQUATORIAL
  | swissEphemeris.SEFLG_J2000
  | swissEphemeris.SEFLG_ICRS;

function finiteState(result, label, epoch) {
  if (result.retflag === swissEphemeris.ERR) {
    throw new Error(label + " failed at " + epoch + ": " + (result.serr || "Swiss Ephemeris ERR"));
  }
  const state = Array.from(result.xx || []);
  if (state.length < 6 || !state.slice(0, 6).every(Number.isFinite)) {
    throw new Error(label + " returned an incomplete state at " + epoch);
  }
  return state.slice(0, 6);
}

function residual(actual, expected) {
  const position = Math.hypot(
    actual[0] - expected.x,
    actual[1] - expected.y,
    actual[2] - expected.z
  );
  const velocity = Math.hypot(
    actual[3] - expected.vx,
    actual[4] - expected.vy,
    actual[5] - expected.vz
  );
  return { positionAU: position, velocityAUPerDay: velocity };
}

function summarize(values) {
  const positions = values.map(item => item.positionAU);
  const velocities = values.map(item => item.velocityAUPerDay);
  return {
    maxPositionAU: Math.max(...positions),
    meanPositionAU: positions.reduce((sum, value) => sum + value, 0) / positions.length,
    maxVelocityAUPerDay: Math.max(...velocities),
    meanVelocityAUPerDay: velocities.reduce((sum, value) => sum + value, 0) / velocities.length
  };
}

async function main() {
  const { readFile } = await import("node:fs/promises");
  const fixture = JSON.parse(await readFile(FIXTURE_PATH, "utf8"));
  const pholus = fixture.bodies.find(body => body.key === "pholus");
  if (!pholus || pholus.vectors.length !== fixture.epochs.length) {
    throw new Error("The JPL Pholus control fixture is missing or incomplete.");
  }

  const fileResponse = await fetch(new URL(FILE_NAME, BASE_URL));
  if (!fileResponse.ok) {
    throw new Error("Pholus ephemeris download failed: HTTP " + fileResponse.status);
  }
  const remoteFileMetadata = {
    url: new URL(FILE_NAME, BASE_URL).toString(),
    contentLength: fileResponse.headers.get("content-length"),
    lastModified: fileResponse.headers.get("last-modified"),
    accessControlAllowOrigin: fileResponse.headers.get("access-control-allow-origin")
  };
  const fileBytes = Buffer.from(await fileResponse.arrayBuffer());
  remoteFileMetadata.sha256 = createHash("sha256").update(fileBytes).digest("hex");

  const loadedResult = await swissEphemeris.load_ephe_files([FILE_NAME], BASE_URL);
  const loaded = loadedResult.loaded || [];
  const failed = loadedResult.failed || [];
  if (failed.length || !loaded.some(name => String(name).endsWith("se05145.se1"))) {
    throw new Error("Could not load " + FILE_NAME + ": " + JSON.stringify({ loaded, failed }));
  }

  const epochs = pholus.vectors.map(reference => {
    const oldState = finiteState(
      swissEphemeris.calc(reference.jdTT, swissEphemeris.SE_PHOLUS, FLAGS),
      "Built-in SE_PHOLUS",
      reference.utc
    );
    const numberedState = finiteState(
      swissEphemeris.calc(
        reference.jdTT,
        swissEphemeris.SE_AST_OFFSET + 5145,
        FLAGS
      ),
      "Numbered asteroid 5145",
      reference.utc
    );
    const oldResidual = residual(oldState, reference.state);
    const numberedResidual = residual(numberedState, reference.state);
    return {
      utc: reference.utc,
      jdTT: reference.jdTT,
      jplTarget: pholus.targetName,
      builtInSE_PHOLUS: oldResidual,
      numberedAsteroid5145: numberedResidual
    };
  });

  const report = {
    generatedAt: new Date().toISOString(),
    sources: {
      jpl: "NASA/JPL Horizons fixture, target " + pholus.targetName,
      builtIn: "Swiss Ephemeris SE_PHOLUS from built-in sepl_18.se3",
      numbered: "Swiss Ephemeris SE_AST_OFFSET + 5145 using " + FILE_NAME,
      ephemerisBaseUrl: BASE_URL,
      loadedFiles: loaded,
      remoteFileMetadata
    },
    method: {
      timeArgument: "TT Julian day from the captured Horizons control fixture",
      center: "geocentric Earth center",
      frame: "ICRF / J2000",
      correction: "geometric true position; no light-time or aberration correction",
      units: "position AU; velocity AU/day",
      accuracyPolicy: "diagnostic only; no acceptance threshold is asserted"
    },
    summary: {
      builtInSE_PHOLUS: summarize(epochs.map(item => item.builtInSE_PHOLUS)),
      numberedAsteroid5145: summarize(epochs.map(item => item.numberedAsteroid5145))
    },
    epochs
  };

  await mkdir(dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, JSON.stringify(report, null, 2) + "\n", "utf8");
  process.stdout.write(JSON.stringify(report.summary, null, 2) + "\n");
  process.stdout.write("Saved Pholus orbit-source comparison to " + OUTPUT_PATH + "\n");
}

main().catch(error => {
  process.stderr.write((error && error.stack) || String(error));
  process.stderr.write("\n");
  process.exitCode = 1;
});
