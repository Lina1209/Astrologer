import test from "node:test";
import assert from "node:assert/strict";
import { calculateGeocentricPositions } from "../src/ephemeris.js";
import { Rotation_EQJ_ECT, RotateVector } from "astronomy-engine";
import controls from "./fixtures/jpl-horizons-moon-rate-vectors.js";

const cross = (a,b) => ({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
const dot = (a,b) => a.x*b.x+a.y*b.y+a.z*b.z;
const norm = a => Math.hypot(a.x,a.y,a.z);
const wrap = x => ((x+540)%360)-180;
const mu = 403503.24187 * 86400 * 86400 / (149597870.7 ** 3);

function derivePoints(state, date) {
  const r={x:state.x,y:state.y,z:state.z};
  const v={x:state.vx,y:state.vy,z:state.vz};
  const h=cross(r,v), hmag=norm(h), rmag=norm(r);
  const vh=cross(v,h);
  const e={x:vh.x/mu-r.x/rmag,y:vh.y/mu-r.y/rmag,z:vh.z/mu-r.z/rmag};
  const emag=norm(e);
  const rotation=Rotation_EQJ_ECT(date);
  const hEcl=RotateVector(rotation,h);
  const eEcl=RotateVector(rotation,e);
  const node={x:-hEcl.y,y:hEcl.x,z:0};
  const nodeNorm=Math.hypot(node.x,node.y);
  const nodeUnit={x:node.x/nodeNorm,y:node.y/nodeNorm,z:0};
  const nodeLongitude=(Math.atan2(node.y,node.x)*180/Math.PI+360)%360;
  const p=hmag*hmag/mu;
  const a=p/(1-emag*emag);
  const nodeRadius=p/(1+dot(eEcl,nodeUnit));
  const apogee=RotateVector(rotation,{x:-e.x,y:-e.y,z:-e.z});
  const apogeeLongitude=(Math.atan2(apogee.y,apogee.x)*180/Math.PI+360)%360;
  const apogeeLatitude=Math.atan2(apogee.z,Math.hypot(apogee.x,apogee.y))*180/Math.PI;
  return {
    node:{longitude:nodeLongitude,latitude:0,distance:nodeRadius},
    apogee:{longitude:apogeeLongitude,latitude:apogeeLatitude,distance:a*(1+emag)}
  };
}

test("Swiss true-node and osculating-apogee rates agree with centered JPL vector differences", () => {
  assert.equal(controls.source,"JPL Horizons API");
  assert.equal(controls.target,"301");
  assert.equal(controls.center,"500@399");
  assert.equal(controls.referenceFrame,"ICRF");
  assert.equal(controls.vectorCorrection,"NONE");
  assert.equal(controls.timeScale,"TDB");
  assert.equal(controls.epochs.length,7);

  const maxima={nodeSpeed:0,apogeeSpeed:0,apogeeLatitudeSpeed:0,nodeDistanceSpeed:0,apogeeDistanceSpeed:0};
  for (const epoch of controls.epochs) {
    assert.equal(epoch.samples.length,3,epoch.utc+" must have three JPL samples");
    const [beforeSample,centerSample,afterSample]=epoch.samples;
    assert.equal(beforeSample.offsetDays,-0.001);
    assert.equal(centerSample.offsetDays,0);
    assert.equal(afterSample.offsetDays,0.001);
    const base=new Date(epoch.utc);
    const before=derivePoints(beforeSample.state,new Date(base.getTime()-86400*0.001));
    const after=derivePoints(afterSample.state,new Date(base.getTime()+86400*0.001));
    const actual=calculateGeocentricPositions(epoch.utc).positions;

    const node=actual["Истинный Северный узел"];
    const jplNodeSpeed=wrap(after.node.longitude-before.node.longitude)/0.002;
    const jplNodeDistanceSpeed=(after.node.distance-before.node.distance)/0.002;
    const nodeSpeedResidual=Math.abs(node.speed-jplNodeSpeed);
    const nodeDistanceResidual=Math.abs(node.distanceSpeed-jplNodeDistanceSpeed);
    maxima.nodeSpeed=Math.max(maxima.nodeSpeed,nodeSpeedResidual);
    maxima.nodeDistanceSpeed=Math.max(maxima.nodeDistanceSpeed,nodeDistanceResidual);
    assert.ok(nodeSpeedResidual<=0.00006,epoch.utc+" node speed residual "+nodeSpeedResidual+" deg/day");
    assert.ok(nodeDistanceResidual<=6e-9,epoch.utc+" node distance-speed residual "+nodeDistanceResidual+" AU/day");
    assert.equal(node.latitudeSpeed,0,epoch.utc+" true node latitude speed convention");

    const apogee=actual["Лилит (истинный апогей)"];
    const jplApogeeSpeed=wrap(after.apogee.longitude-before.apogee.longitude)/0.002;
    const jplApogeeLatitudeSpeed=(after.apogee.latitude-before.apogee.latitude)/0.002;
    const jplApogeeDistanceSpeed=(after.apogee.distance-before.apogee.distance)/0.002;
    const apogeeSpeedResidual=Math.abs(apogee.speed-jplApogeeSpeed);
    const apogeeLatitudeResidual=Math.abs(apogee.latitudeSpeed-jplApogeeLatitudeSpeed);
    const apogeeDistanceResidual=Math.abs(apogee.distanceSpeed-jplApogeeDistanceSpeed);
    maxima.apogeeSpeed=Math.max(maxima.apogeeSpeed,apogeeSpeedResidual);
    maxima.apogeeLatitudeSpeed=Math.max(maxima.apogeeLatitudeSpeed,apogeeLatitudeResidual);
    maxima.apogeeDistanceSpeed=Math.max(maxima.apogeeDistanceSpeed,apogeeDistanceResidual);
    assert.ok(apogeeSpeedResidual<=0.0005,epoch.utc+" apogee speed residual "+apogeeSpeedResidual+" deg/day");
    assert.ok(apogeeLatitudeResidual<=0.00003,epoch.utc+" apogee latitude-speed residual "+apogeeLatitudeResidual+" deg/day");
    assert.ok(apogeeDistanceResidual<=6e-9,epoch.utc+" apogee distance-speed residual "+apogeeDistanceResidual+" AU/day");
  }
  assert.ok(Object.values(maxima).every(Number.isFinite));
});