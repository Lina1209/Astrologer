import test from "node:test";
import assert from "node:assert/strict";
import { AstroTime, Rotation_EQJ_ECT, RotateVector } from "astronomy-engine";
import { calculateGeocentricPositions } from "../src/ephemeris.js";
import { swissEphemeris } from "../src/swiss-ephemeris.js";

const epochs = [
  "1900-03-15T12:00:00Z","1907-07-02T06:00:00Z","1914-11-19T18:00:00Z",
  "1921-02-04T00:00:00Z","1928-08-23T12:00:00Z","1935-12-11T06:00:00Z",
  "1942-04-27T18:00:00Z","1949-09-13T00:00:00Z","1956-01-29T12:00:00Z",
  "1963-06-16T06:00:00Z","1970-10-02T18:00:00Z","1977-02-18T00:00:00Z",
  "1984-07-05T12:00:00Z","1991-11-21T06:00:00Z","1998-03-09T18:00:00Z",
  "2005-08-25T00:00:00Z","2012-12-12T12:00:00Z","2019-04-28T06:00:00Z",
  "2026-09-14T18:00:00Z","2033-01-30T00:00:00Z","2040-06-16T12:00:00Z",
  "2047-10-02T06:00:00Z","2054-02-18T18:00:00Z","2061-07-06T00:00:00Z",
  "2068-11-22T12:00:00Z","2075-03-10T06:00:00Z","2082-08-26T18:00:00Z",
  "2089-12-12T00:00:00Z","2096-04-28T12:00:00Z","2100-09-14T06:00:00Z"
];
const offsets=[-0.0001,0,0.0001];
const jdTdbApprox=iso=>{
  const date=new Date(iso),second=date.getUTCSeconds()+date.getUTCMilliseconds()/1000;
  const jd=swissEphemeris.utc_to_jd(date.getUTCFullYear(),date.getUTCMonth()+1,date.getUTCDate(),date.getUTCHours(),date.getUTCMinutes(),second,swissEphemeris.SE_GREG_CAL);
  assert.notEqual(jd.retflag,swissEphemeris.ERR,"Swiss TT conversion for JPL TDB epoch");
  // Horizons accepts TDB; Swiss supplies the matching TT. TDB-TT is only milliseconds.
  return jd.dret[0];
};
const cross=(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const norm=a=>Math.hypot(a.x,a.y,a.z);
const wrap=x=>((x+540)%360)-180;
const mu=3.98600448e14*(1+1/81.30056907419062)/(149597870700**3)*86400**2;

function derivePoints(s,date) {
  const r={x:s.x,y:s.y,z:s.z},v={x:s.vx,y:s.vy,z:s.vz};
  const h=cross(r,v),hm=norm(h),rm=norm(r),vh=cross(v,h);
  const e={x:vh.x/mu-r.x/rm,y:vh.y/mu-r.y/rm,z:vh.z/mu-r.z/rm};
  const em=norm(e),rot=Rotation_EQJ_ECT(date);
  const hE=RotateVector(rot,h),eE=RotateVector(rot,e);
  const node={x:-hE.y,y:hE.x,z:0},nn=Math.hypot(node.x,node.y);
  const nu={x:node.x/nn,y:node.y/nn,z:0};
  const p=hm*hm/mu,a=p/(1-em*em);
  const ap=RotateVector(rot,{x:-e.x,y:-e.y,z:-e.z});
  return {
    node:{longitude:(Math.atan2(node.y,node.x)*180/Math.PI+360)%360,distance:p/(1+dot(eE,nu))},
    apogee:{longitude:(Math.atan2(ap.y,ap.x)*180/Math.PI+360)%360,latitude:Math.atan2(ap.z,Math.hypot(ap.x,ap.y))*180/Math.PI,distance:a*(1+em)}
  };
}
function swissTruePoint(iso,body) {
  const date=new Date(iso),second=date.getUTCSeconds()+date.getUTCMilliseconds()/1000;
  const jd=swissEphemeris.utc_to_jd(date.getUTCFullYear(),date.getUTCMonth()+1,date.getUTCDate(),date.getUTCHours(),date.getUTCMinutes(),second,swissEphemeris.SE_GREG_CAL);
  assert.notEqual(jd.retflag,swissEphemeris.ERR,"Swiss UTC-to-JD conversion");
  const result=swissEphemeris.calc_ut(jd.dret[1],body,swissEphemeris.SEFLG_SWIEPH|swissEphemeris.SEFLG_SPEED|swissEphemeris.SEFLG_TRUEPOS);
  assert.notEqual(result.retflag,swissEphemeris.ERR,result.serr||"Swiss TRUEPOS calculation");
  const [longitude,latitude,distance,speed,latitudeSpeed,distanceSpeed]=result.xx;
  return {longitude,latitude,distance,speed,latitudeSpeed,distanceSpeed};
}
function swissMoonState(iso) {
  const date=new Date(iso),second=date.getUTCSeconds()+date.getUTCMilliseconds()/1000;
  const jd=swissEphemeris.utc_to_jd(date.getUTCFullYear(),date.getUTCMonth()+1,date.getUTCDate(),date.getUTCHours(),date.getUTCMinutes(),second,swissEphemeris.SE_GREG_CAL);
  assert.notEqual(jd.retflag,swissEphemeris.ERR,"Swiss UTC-to-JD conversion for Moon state");
  const flags=swissEphemeris.SEFLG_SWIEPH|swissEphemeris.SEFLG_SPEED|swissEphemeris.SEFLG_TRUEPOS|swissEphemeris.SEFLG_XYZ|swissEphemeris.SEFLG_EQUATORIAL|swissEphemeris.SEFLG_J2000;
  const result=swissEphemeris.calc_ut(jd.dret[1],swissEphemeris.SE_MOON,flags);
  assert.notEqual(result.retflag,swissEphemeris.ERR,result.serr||"Swiss geometric Moon state");
  const [x,y,z,vx,vy,vz]=result.xx;
  return {x,y,z,vx,vy,vz};
}

async function fetchBatch(batch) {
  const times=batch.flatMap(iso=>offsets.map(offset=>(jdTdbApprox(iso)+offset).toFixed(10)));
  const params=new URLSearchParams({
    format:"json",COMMAND:"301",OBJ_DATA:"NO",MAKE_EPHEM:"YES",EPHEM_TYPE:"VECTORS",
    CENTER:"500@399",TLIST:times.map(x=>"'"+x+"'").join(" "),TLIST_TYPE:"JD",TIME_TYPE:"TDB",
    REF_PLANE:"FRAME",REF_SYSTEM:"ICRF",VEC_CORR:"NONE",VEC_TABLE:"2",OUT_UNITS:"AU-D",CSV_FORMAT:"YES",VEC_LABELS:"YES"
  });
  let response;
  for(let attempt=0;attempt<3;attempt++){
    response=await fetch("https://ssd.jpl.nasa.gov/api/horizons.api?"+params);
    if(response.ok) break;
    if(attempt<2) await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));
  }
  assert.equal(response.status,200,"JPL Horizons HTTP status for batch "+batch[0]);
  const payload=await response.json();
  assert.ok(payload.result&&!payload.error,payload.error||"JPL result missing");
  const table=payload.result.split("$$SOE")[1]?.split("$$EOE")[0];
  assert.ok(table,"JPL vector table markers missing");
  const rows=table.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  assert.equal(rows.length,batch.length*3,"three JPL states per epoch in batch");
  return rows.map(row=>{
    const f=row.split(",").map(x=>x.trim());
    const n=[f[0],...f.slice(2,8)].map(Number);
    assert.equal(n.length,7,"JPL CSV row field count: "+row);
    assert.ok(n.every(Number.isFinite),"JPL CSV row must be numeric: "+row);
    return {jd:n[0],state:{x:n[1],y:n[2],z:n[3],vx:n[4],vy:n[5],vz:n[6]}};
  });
}

test("diagnostic: 30-epoch JPL lunar osculating-rate grid",async()=>{
  const states=[];
  for(let i=0;i<epochs.length;i+=5) states.push(...await fetchBatch(epochs.slice(i,i+5)));
  const report=[];
  const maxima={nodeSpeed:0,nodeDistanceSpeed:0,apogeeSpeed:0,apogeeLatitudeSpeed:0,apogeeDistanceSpeed:0};
  for(let i=0;i<epochs.length;i++){
    const iso=epochs[i],base=new Date(iso),before=derivePoints(states[i*3].state,new Date(base.getTime()-86400000*0.0001)),after=derivePoints(states[i*3+2].state,new Date(base.getTime()+86400000*0.0001));
    const actual=calculateGeocentricPositions(iso).positions;
    const node=swissTruePoint(iso,swissEphemeris.SE_TRUE_NODE),ap=swissTruePoint(iso,swissEphemeris.SE_OSCU_APOG);
    const centerState=states[i*3+1].state;
    const center=derivePoints(centerState,base);
    const swissState=swissMoonState(iso);
    const rawStateResidual={positionKm:norm({x:swissState.x-centerState.x,y:swissState.y-centerState.y,z:swissState.z-centerState.z})*149597870.7,velocityKmPerDay:norm({x:swissState.vx-centerState.vx,y:swissState.vy-centerState.vy,z:swissState.vz-centerState.vz})*149597870.7};
    const positionResidual={nodeLongitude:wrap(node.longitude-center.node.longitude),nodeDistance:node.distance-center.node.distance,apogeeLongitude:wrap(ap.longitude-center.apogee.longitude),apogeeLatitude:ap.latitude-center.apogee.latitude,apogeeDistance:ap.distance-center.apogee.distance};
    const productionResidual={nodeSpeed:actual["Истинный Северный узел"].speed-wrap(after.node.longitude-before.node.longitude)/0.0002,apogeeSpeed:actual["Лилит (истинный апогей)"].speed-wrap(after.apogee.longitude-before.apogee.longitude)/0.0002};
    const residual={
      nodeSpeed:node.speed-wrap(after.node.longitude-before.node.longitude)/0.0002,
      nodeDistanceSpeed:node.distanceSpeed-(after.node.distance-before.node.distance)/0.0002,
      apogeeSpeed:ap.speed-wrap(after.apogee.longitude-before.apogee.longitude)/0.0002,
      apogeeLatitudeSpeed:ap.latitudeSpeed-(after.apogee.latitude-before.apogee.latitude)/0.0002,
      apogeeDistanceSpeed:ap.distanceSpeed-(after.apogee.distance-before.apogee.distance)/0.0002
    };
    for(const key of Object.keys(maxima)) maxima[key]=Math.max(maxima[key],Math.abs(residual[key]));
    report.push({utc:iso,residual,productionResidual,positionResidual,rawStateResidual});
  }
  for(let i=0;i<epochs.length;i+=5) console.log("JPL_LUNAR_RATE_GRID_VECTORS_"+i+" "+JSON.stringify(epochs.slice(i,i+5).map((utc,j)=>({utc,states:states.slice((i+j)*3,(i+j)*3+3)}))));
  console.log("JPL_LUNAR_RATE_GRID_MAXIMA "+JSON.stringify(maxima));
  console.log("JPL_LUNAR_RATE_GRID_RESIDUALS "+JSON.stringify(report));
  assert.equal(report.length,30);
  assert.ok(Object.values(maxima).every(Number.isFinite));
});