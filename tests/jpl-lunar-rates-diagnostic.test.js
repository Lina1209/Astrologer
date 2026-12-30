import test from "node:test";
import assert from "node:assert/strict";
import { calculateGeocentricPositions } from "../src/ephemeris.js";
import { Rotation_EQJ_ECT, RotateVector } from "astronomy-engine";
import controls from "./fixtures/jpl-horizons-moon-geocentric-vectors.js";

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

test("diagnostic: compare Swiss lunar point rates with centered JPL state-vector differences", async () => {
  const offsets = [-0.001, 0, 0.001];
  const times = controls.epochs.flatMap(epoch => offsets.map(offset => (epoch.jdTdb + offset).toFixed(10)));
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
  assert.equal(rows.length, 21, "expected three JPL vectors for each of seven epochs");
  console.log("JPL_RATE_VECTOR_ROWS " + JSON.stringify(rows));
  const states = rows.map(row => {
    const fields = row.split(",").map(value => value.trim());
    const values = [fields[0], ...fields.slice(2,8)].map(Number);
    assert.equal(values.length, 7, "JPL vector must include JD and six state components");
    assert.ok(values.every(Number.isFinite), "JPL vector fields must be numeric");
    return {jd:values[0],state:{x:values[1],y:values[2],z:values[3],vx:values[4],vy:values[5],vz:values[6]}};
  });
  const reports=[];
  for (let i=0;i<controls.epochs.length;i++) {
    const epoch=controls.epochs[i], block=states.slice(i*3,i*3+3);
    const base=new Date(epoch.utc);
    const actual=calculateGeocentricPositions(epoch.utc).positions;
    const report={epoch:epoch.utc};
    for (const [label,key] of [["node","Истинный Северный узел"],["apogee","Лилит (истинный апогей)"]]) {
      const swiss=actual[key];
      const comparisons={};
      for (const halfStep of [0.001]) {
        const beforeIndex=offsets.indexOf(-halfStep), afterIndex=offsets.indexOf(halfStep);
        const before=derivePoints(block[beforeIndex].state,new Date(base.getTime()-halfStep*86400000));
        const after=derivePoints(block[afterIndex].state,new Date(base.getTime()+halfStep*86400000));
        const jpl={
          speed:wrap(after[label].longitude-before[label].longitude)/(2*halfStep),
          latitudeSpeed:(after[label].latitude-before[label].latitude)/(2*halfStep),
          distanceSpeed:(after[label].distance-before[label].distance)/(2*halfStep)
        };
        comparisons[String(halfStep)]={jpl,residual:{speed:swiss.speed-jpl.speed,latitudeSpeed:swiss.latitudeSpeed-jpl.latitudeSpeed,distanceSpeed:swiss.distanceSpeed-jpl.distanceSpeed}};
      }
      report[label]={swiss:{speed:swiss.speed,latitudeSpeed:swiss.latitudeSpeed,distanceSpeed:swiss.distanceSpeed},comparisons};
    }
    reports.push(report);
  }
  console.log("JPL_LUNAR_RATE_RESIDUALS " + JSON.stringify(reports));
  assert.equal(reports.length,7);
});