import test from "node:test";
import assert from "node:assert/strict";
import { calculateGeocentricPositions } from "../src/ephemeris.js";
import { calculateSwissGeocentricPositionsSync } from "../src/swiss-ephemeris.js";
import { AstroTime, Rotation_EQJ_ECT, RotateVector } from "astronomy-engine";

const wrap=(x)=>((x+540)%360)-180;

test("adds mean lunar apogee with Meeus inclination projection",()=>{
  const p=calculateGeocentricPositions("2000-01-01T12:00:00Z").positions["Лилит (средний апогей)"];
  assert.ok(Number.isFinite(p.longitude));
  assert.ok(p.longitude>=0&&p.longitude<360);
  assert.ok(Number.isFinite(p.latitude));
  assert.ok(Math.abs(p.longitude-263.47)<0.15);
  assert.ok(Math.abs(p.latitude-3.42)<0.15);
  assert.match(p.method,/Swiss Ephemeris/);
});

test("calculates true osculating lunar nodes as opposite points",()=>{
  const p=calculateGeocentricPositions("2024-04-08T18:00:00Z").positions;
  const north=p["Истинный Северный узел"],south=p["Истинный Южный узел"];
  assert.ok(Number.isFinite(north.longitude));
  assert.ok(Number.isFinite(south.longitude));
  assert.ok(Math.abs(Math.abs(wrap(south.longitude-north.longitude))-180)<1e-9);
  assert.match(north.method,/осциллирующий узел/);
  assert.match(north.method,/Astronomy Engine/);
  assert.match(north.method,/не прямой Swiss Ephemeris/);
  assert.match(south.method,/Astronomy Engine/);
});

test("calculates osculating lunar apogee separately from mean Lilith",()=>{
  const p=calculateGeocentricPositions("2024-04-08T18:00:00Z").positions;
  const mean=p["Лилит (средний апогей)"],truth=p["Лилит (истинный апогей)"];
  assert.ok(Number.isFinite(truth.longitude));
  assert.ok(Number.isFinite(truth.latitude));
  assert.ok(Number.isFinite(truth.speed));
  assert.match(truth.method,/вектору эксцентриситета/);
  assert.match(truth.method,/Astronomy Engine/);
  assert.match(truth.method,/не прямой Swiss Ephemeris/);
  assert.notEqual(truth.longitude,mean.longitude);
});

test("keeps interpolated natural lunar apogee and interpolated perigee as distinct Swiss models",()=>{
  const p=calculateGeocentricPositions("2024-04-08T18:00:00Z").positions;
  const natural=p["Лилит (интерполированный естественный апогей)"];
  const priapus=p["Приап (интерполированный лунный перигей)"];
  const mean=p["Лилит (средний апогей)"];
  const osculating=p["Лилит (истинный апогей)"];
  for (const [name,point] of [["natural",natural],["Priapus",priapus]]) {
    assert.ok(point, name + " must be present");
    for (const field of ["longitude","latitude","distance","speed","latitudeSpeed","distanceSpeed"]) {
      assert.ok(Number.isFinite(point[field]), name + " must have finite " + field);
    }
    assert.ok(point.longitude >= 0 && point.longitude < 360, name + " longitude must be normalized");
  }
  assert.match(natural.method,/SE_INTP_APOG/);
  assert.match(priapus.method,/SE_INTP_PERG/);
  assert.match(natural.method,/не средний и не осциллирующий апогей/);
  assert.match(priapus.method,/не просто противоположная точка среднего апогея/);
  assert.notEqual(natural.longitude,mean.longitude);
  assert.notEqual(natural.longitude,osculating.longitude);
  assert.notEqual(priapus.longitude,(mean.longitude+180)%360);
});


test("diagnostic: compare Astronomy Engine osculating lunar points with Swiss Ephemeris across epochs", () => {
  const epochs = [
    "1900-01-01T00:00:00Z",
    "1950-01-01T00:00:00Z",
    "2000-01-01T12:00:00Z",
    "2016-10-25T00:00:00Z",
    "2024-04-08T18:00:00Z",
    "2050-01-01T00:00:00Z",
    "2100-01-01T00:00:00Z"
  ];
  const angleDelta = (a,b) => Math.abs(((a-b+540)%360)-180);
  for (const iso of epochs) {
    const ae = calculateGeocentricPositions(iso).positions;
    const se = calculateSwissGeocentricPositionsSync(iso).positions;
    const values = {
      epoch: iso,
      trueNodeLongitudeDeltaDeg: angleDelta(ae["Истинный Северный узел"].longitude,se["Истинный Северный узел"].longitude),
      trueApogeeLongitudeDeltaDeg: angleDelta(ae["Лилит (истинный апогей)"].longitude,se["Лилит (истинный апогей)"].longitude),
      trueApogeeLatitudeDeltaDeg: Math.abs(ae["Лилит (истинный апогей)"].latitude-se["Лилит (истинный апогей)"].latitude),
      aeNodeLongitude: ae["Истинный Северный узел"].longitude,
      seNodeLongitude: se["Истинный Северный узел"].longitude,
      aeApogeeLongitude: ae["Лилит (истинный апогей)"].longitude,
      seApogeeLongitude: se["Лилит (истинный апогей)"].longitude,
      aeApogeeLatitude: ae["Лилит (истинный апогей)"].latitude,
      seApogeeLatitude: se["Лилит (истинный апогей)"].latitude
    };
    console.log("LUNAR_OSCULATING_CROSS_ENGINE " + JSON.stringify(values));
    for (const key of ["trueNodeLongitudeDeltaDeg","trueApogeeLongitudeDeltaDeg","trueApogeeLatitudeDeltaDeg"]) {
      assert.ok(Number.isFinite(values[key]), iso + " " + key);
    }
  }
});


test("diagnostic: derive osculating lunar points independently from JPL Horizons state vectors", async () => {
  const epochs = [
    "1900-01-01T00:00:00Z",
    "1950-01-01T00:00:00Z",
    "2000-01-01T12:00:00Z",
    "2016-10-25T00:00:00Z",
    "2024-04-08T18:00:00Z",
    "2050-01-01T00:00:00Z",
    "2100-01-01T00:00:00Z"
  ];
  const jdTdb = epochs.map(iso => 2451545 + new AstroTime(new Date(iso)).tt);
  const params = new URLSearchParams({
    format: "json",
    COMMAND: "'301'",
    OBJ_DATA: "'NO'",
    MAKE_EPHEM: "'YES'",
    EPHEM_TYPE: "'VECTORS'",
    CENTER: "'500@399'",
    TLIST: jdTdb.map(jd => "'" + jd.toFixed(9) + "'").join(" "),
    TLIST_TYPE: "'JD'",
    TIME_TYPE: "'TDB'",
    REF_PLANE: "'FRAME'",
    REF_SYSTEM: "'ICRF'",
    OUT_UNITS: "'AU-D'",
    VEC_TABLE: "'2'",
    VEC_CORR: "'NONE'",
    VEC_LABELS: "'NO'",
    CSV_FORMAT: "'YES'"
  });
  const response = await fetch("https://ssd.jpl.nasa.gov/api/horizons.api?" + params, {
    signal: AbortSignal.timeout(45000)
  });
  assert.equal(response.status, 200, "JPL Horizons request must succeed");
  const payload = await response.json();
  assert.ok(!payload.error, payload.error || "JPL Horizons returned no error");
  const result = payload.result || "";
  const block = result.split("$$SOE")[1]?.split("$$EOE")[0];
  assert.ok(block, "JPL Horizons response must contain an ephemeris data block");
  const rows = block.trim().split(/\r?\n/).filter(line => line.includes(","));
  assert.equal(rows.length, epochs.length, "one JPL vector row per requested epoch");

  const cross3 = (a,b) => ({
    x:a.y*b.z-a.z*b.y,
    y:a.z*b.x-a.x*b.z,
    z:a.x*b.y-a.y*b.x
  });
  const mu = 403503.24187 * 86400 * 86400 / (149597870.7 ** 3);
  const angleDelta = (a,b) => Math.abs(((a-b+540)%360)-180);
  for (let i=0; i<epochs.length; i++) {
    const fields = rows[i].split(",").map(value => value.trim());
    const [x,y,z,vx,vy,vz] = fields.slice(2,8).map(Number);
    assert.ok([x,y,z,vx,vy,vz].every(Number.isFinite), "finite JPL state vector at " + epochs[i]);
    const r={x,y,z},v={x:vx,y:vy,z:vz};
    const rmag=Math.hypot(x,y,z);
    const h=cross3(r,v), hmag=Math.hypot(h.x,h.y,h.z);
    const e0=cross3(v,h);
    const e={x:e0.x/mu-x/rmag,y:e0.y/mu-y/rmag,z:e0.z/mu-z/rmag};
    const rotation=Rotation_EQJ_ECT(new Date(epochs[i]));
    const hEcl=RotateVector(rotation,h);
    const node={x:-hEcl.y,y:hEcl.x,z:0};
    const nodeLongitude=(Math.atan2(node.y,node.x)*180/Math.PI+360)%360;
    const apogee=RotateVector(rotation,{x:-e.x,y:-e.y,z:-e.z});
    const apogeeLongitude=(Math.atan2(apogee.y,apogee.x)*180/Math.PI+360)%360;
    const apogeeLatitude=Math.atan2(apogee.z,Math.hypot(apogee.x,apogee.y))*180/Math.PI;
    const actual=calculateGeocentricPositions(epochs[i]).positions;
    const swiss=calculateSwissGeocentricPositionsSync(epochs[i]).positions;
    const values={
      epoch:epochs[i],
      jplTdbJulianDate:jdTdb[i],
      jplStateVectorAuDay:{x,y,z,vx,vy,vz},
      jplNodeLongitude:nodeLongitude,
      astronomyEngineNodeLongitude:actual["Истинный Северный узел"].longitude,
      astronomyEngineNodeDeltaArcsec:angleDelta(nodeLongitude,actual["Истинный Северный узел"].longitude)*3600,
      swissNodeLongitude:swiss["Истинный Северный узел"].longitude,
      swissNodeDeltaArcsec:angleDelta(nodeLongitude,swiss["Истинный Северный узел"].longitude)*3600,
      jplApogeeLongitude:apogeeLongitude,
      astronomyEngineApogeeLongitude:actual["Лилит (истинный апогей)"].longitude,
      astronomyEngineApogeeDeltaArcsec:angleDelta(apogeeLongitude,actual["Лилит (истинный апогей)"].longitude)*3600,
      swissApogeeLongitude:swiss["Лилит (истинный апогей)"].longitude,
      swissApogeeDeltaArcsec:angleDelta(apogeeLongitude,swiss["Лилит (истинный апогей)"].longitude)*3600,
      jplApogeeLatitude:apogeeLatitude,
      astronomyEngineApogeeLatitude:actual["Лилит (истинный апогей)"].latitude,
      astronomyEngineApogeeLatitudeDeltaArcsec:Math.abs(apogeeLatitude-actual["Лилит (истинный апогей)"].latitude)*3600,
      swissApogeeLatitude:swiss["Лилит (истинный апогей)"].latitude,
      swissApogeeLatitudeDeltaArcsec:Math.abs(apogeeLatitude-swiss["Лилит (истинный апогей)"].latitude)*3600
    };
    console.log("JPL_HORIZONS_LUNAR_OSCULATING " + JSON.stringify(values));
    assert.ok(Number.isFinite(hmag) && hmag>0, "non-degenerate JPL lunar orbit at " + epochs[i]);
    assert.ok(values.swissNodeDeltaArcsec <= 1, epochs[i] + " Swiss/JPL node residual <= 1 arcsec");
    assert.ok(values.swissApogeeDeltaArcsec <= 20, epochs[i] + " Swiss/JPL apogee longitude residual <= 20 arcsec");
    assert.ok(values.swissApogeeLatitudeDeltaArcsec <= 2, epochs[i] + " Swiss/JPL apogee latitude residual <= 2 arcsec");
    for (const key of [
      "astronomyEngineNodeDeltaArcsec",
      "swissNodeDeltaArcsec",
      "astronomyEngineApogeeDeltaArcsec",
      "swissApogeeDeltaArcsec",
      "astronomyEngineApogeeLatitudeDeltaArcsec",
      "swissApogeeLatitudeDeltaArcsec"
    ]) assert.ok(Number.isFinite(values[key]), epochs[i] + " " + key);
  }
});
