import test from "node:test";
import assert from "node:assert/strict";
import { calculateGeocentricPositions } from "../src/ephemeris.js";
import { Rotation_EQJ_ECT, RotateVector } from "astronomy-engine";
import jplMoonControls from "./fixtures/jpl-horizons-moon-geocentric-vectors.js";

const wrap=(x)=>((x+540)%360)-180;

test("uses Swiss Ephemeris SE_MEAN_APOG for the mean lunar apogee",()=>{
  const p=calculateGeocentricPositions("2000-01-01T12:00:00Z").positions["Лилит (средний апогей)"];
  assert.ok(Number.isFinite(p.longitude));
  assert.ok(p.longitude>=0&&p.longitude<360);
  assert.ok(Number.isFinite(p.latitude));
  assert.ok(Math.abs(p.longitude-263.47)<0.15);
  assert.ok(Math.abs(p.latitude-3.42)<0.15);
  assert.match(p.method,/SE_MEAN_APOG/);
  assert.match(p.method,/Swiss Ephemeris 3\.02\.00/);
  assert.equal(p.speed, 0, "Swiss Ephemeris mean apogee has zero instantaneous speed by definition");
});

test("calculates true osculating lunar nodes as opposite points",()=>{
  const p=calculateGeocentricPositions("2024-04-08T18:00:00Z").positions;
  const north=p["Истинный Северный узел"],south=p["Истинный Южный узел"];
  assert.ok(Number.isFinite(north.longitude));
  assert.ok(Number.isFinite(south.longitude));
  assert.ok(Math.abs(Math.abs(wrap(south.longitude-north.longitude))-180)<1e-9);
  assert.match(north.method,/SE_TRUE_NODE/);
  assert.match(north.method,/Swiss Ephemeris/);
  assert.match(north.method,/DE441-derived/);
  assert.match(south.method,/Swiss Ephemeris/);
});

test("calculates osculating lunar apogee separately from mean Lilith",()=>{
  const p=calculateGeocentricPositions("2024-04-08T18:00:00Z").positions;
  const mean=p["Лилит (средний апогей)"],truth=p["Лилит (истинный апогей)"];
  assert.ok(Number.isFinite(truth.longitude));
  assert.ok(Number.isFinite(truth.latitude));
  assert.ok(Number.isFinite(truth.speed));
  assert.match(truth.method,/SE_OSCU_APOG/);
  assert.match(truth.method,/Swiss Ephemeris/);
  assert.match(truth.method,/DE441-derived/);
  assert.notEqual(truth.longitude,mean.longitude);
});

test("keeps Swiss interpolated natural apogee and perigee as distinct Moshier-derived models",()=>{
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
  assert.match(natural.method,/Swiss Ephemeris 3\.02\.00/);
  assert.match(priapus.method,/Swiss Ephemeris 3\.02\.00/);
  assert.notEqual(natural.longitude,mean.longitude);
  assert.notEqual(natural.longitude,osculating.longitude);
  assert.notEqual(priapus.longitude,(mean.longitude+180)%360);
});


test("matches independent JPL Horizons lunar osculating controls at seven epochs", () => {
  const cross3 = (a,b) => ({
    x:a.y*b.z-a.z*b.y,
    y:a.z*b.x-a.x*b.z,
    z:a.x*b.y-a.y*b.x
  });
  const mu = 403503.24187 * 86400 * 86400 / (149597870.7 ** 3);
  const angleDelta = (a,b) => Math.abs(((a-b+540)%360)-180);

  assert.equal(jplMoonControls.source, "JPL Horizons API");
  assert.equal(jplMoonControls.target, "301");
  assert.equal(jplMoonControls.center, "500@399");
  assert.equal(jplMoonControls.epochs.length, 7);

  for (const epoch of jplMoonControls.epochs) {
    const {x,y,z,vx,vy,vz}=epoch.state;
    assert.ok([x,y,z,vx,vy,vz].every(Number.isFinite), epoch.utc + " finite JPL vector");
    const r={x,y,z},v={x:vx,y:vy,z:vz};
    const rmag=Math.hypot(x,y,z);
    const h=cross3(r,v), hmag=Math.hypot(h.x,h.y,h.z);
    const e0=cross3(v,h);
    const e={x:e0.x/mu-x/rmag,y:e0.y/mu-y/rmag,z:e0.z/mu-z/rmag};
    const rotation=Rotation_EQJ_ECT(new Date(epoch.utc));
    const hEcl=RotateVector(rotation,h);
    const nodeVector={x:-hEcl.y,y:hEcl.x,z:0};
    const nodeLongitude=(Math.atan2(nodeVector.y,nodeVector.x)*180/Math.PI+360)%360;
    const apogee=RotateVector(rotation,{x:-e.x,y:-e.y,z:-e.z});
    const apogeeLongitude=(Math.atan2(apogee.y,apogee.x)*180/Math.PI+360)%360;
    const apogeeLatitude=Math.atan2(apogee.z,Math.hypot(apogee.x,apogee.y))*180/Math.PI;
    const actual=calculateGeocentricPositions(epoch.utc).positions;
    const nodePoint=actual["Истинный Северный узел"];
    const apogeePoint=actual["Лилит (истинный апогей)"];
    const nodeResidual=angleDelta(nodeLongitude,nodePoint.longitude)*3600;
    const apogeeLongitudeResidual=angleDelta(apogeeLongitude,apogeePoint.longitude)*3600;
    const apogeeLatitudeResidual=Math.abs(apogeeLatitude-apogeePoint.latitude)*3600;

    assert.ok(Number.isFinite(hmag) && hmag>0, epoch.utc + " non-degenerate JPL lunar orbit");
    assert.ok(nodeResidual<=1, epoch.utc + " node residual " + nodeResidual + " arcsec");
    assert.ok(apogeeLongitudeResidual<=20, epoch.utc + " apogee longitude residual " + apogeeLongitudeResidual + " arcsec");
    assert.ok(apogeeLatitudeResidual<=2, epoch.utc + " apogee latitude residual " + apogeeLatitudeResidual + " arcsec");
    assert.ok(Number.isFinite(nodePoint.distance) && nodePoint.distance>0, epoch.utc + " node distance");
    assert.ok(Number.isFinite(nodePoint.speed), epoch.utc + " node speed");
    assert.ok(Number.isFinite(apogeePoint.distance) && apogeePoint.distance>0, epoch.utc + " apogee distance");
    assert.ok(Number.isFinite(apogeePoint.speed), epoch.utc + " apogee speed");
    assert.match(nodePoint.method,/SE_TRUE_NODE/);
    assert.match(apogeePoint.method,/SE_OSCU_APOG/);
  }
});


test("diagnostic: compare Swiss lunar osculating radii with independent JPL state vectors", () => {
  const cross3 = (a,b) => ({
    x:a.y*b.z-a.z*b.y,
    y:a.z*b.x-a.x*b.z,
    z:a.x*b.y-a.y*b.x
  });
  const dot3 = (a,b) => a.x*b.x+a.y*b.y+a.z*b.z;
  const mu = 403503.24187 * 86400 * 86400 / (149597870.7 ** 3);
  const kmPerAu = 149597870.7;
  for (const epoch of jplMoonControls.epochs) {
    const {x,y,z,vx,vy,vz}=epoch.state;
    const r={x,y,z},v={x:vx,y:vy,z:vz};
    const rmag=Math.hypot(x,y,z);
    const h=cross3(r,v), hmag=Math.hypot(h.x,h.y,h.z);
    const e0=cross3(v,h);
    const e={x:e0.x/mu-x/rmag,y:e0.y/mu-y/rmag,z:e0.z/mu-z/rmag};
    const emag=Math.hypot(e.x,e.y,e.z);
    const rotation=Rotation_EQJ_ECT(new Date(epoch.utc));
    const hEcl=RotateVector(rotation,h);
    const nodeVector={x:-hEcl.y,y:hEcl.x,z:0};
    const nodeNorm=Math.hypot(nodeVector.x,nodeVector.y);
    const nodeUnit={x:nodeVector.x/nodeNorm,y:nodeVector.y/nodeNorm,z:0};
    const eEcl=RotateVector(rotation,e);
    const p=hmag*hmag/mu;
    const a=p/(1-emag*emag);
    const northRadius=p/(1+dot3(eEcl,nodeUnit));
    const apogeeRadius=a*(1+emag);
    const actual=calculateGeocentricPositions(epoch.utc).positions;
    const north=actual["Истинный Северный узел"];
    const apogee=actual["Лилит (истинный апогей)"];
    const residuals={
      epoch:epoch.utc,
      jplNorthNodeAu:northRadius,
      swissNorthNodeAu:north.distance,
      northNodeResidualKm:(north.distance-northRadius)*kmPerAu,
      jplApogeeAu:apogeeRadius,
      swissApogeeAu:apogee.distance,
      apogeeResidualKm:(apogee.distance-apogeeRadius)*kmPerAu
    };
    console.log("JPL_HORIZONS_LUNAR_RADII " + JSON.stringify(residuals));
    assert.ok(Number.isFinite(residuals.northNodeResidualKm), epoch.utc + " northNodeResidualKm");
    assert.ok(Number.isFinite(residuals.apogeeResidualKm), epoch.utc + " apogeeResidualKm");
    assert.ok(Math.abs(residuals.northNodeResidualKm) <= 5, epoch.utc + " north-node radius residual " + residuals.northNodeResidualKm + " km");
    assert.ok(Math.abs(residuals.apogeeResidualKm) <= 5, epoch.utc + " apogee radius residual " + residuals.apogeeResidualKm + " km");
    assert.ok(Math.abs(actual["Истинный Южный узел"].distance-actual["Истинный Северный узел"].distance) < 1e-12, epoch.utc + " south node is represented as the antipodal point of the north node");
  }
});
