import test from "node:test";
import assert from "node:assert/strict";
import { Rotation_EQJ_ECT, RotateVector } from "astronomy-engine";
import { calculateGeocentricPositions } from "../src/ephemeris.js";
import { swissEphemeris } from "../src/swiss-ephemeris.js";
import { JPL_LUNAR_RATE_GRID } from "./fixtures/jpl-horizons-moon-rate-grid.js";

const cross=(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const norm=a=>Math.hypot(a.x,a.y,a.z);
const wrap=x=>((x+540)%360)-180;
const mu=3.98600448e14*(1+1/81.30056907419062)/(149597870700**3)*86400**2;
const AU_KM=149597870.7;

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
  assert.ok(Number.isInteger(swissEphemeris.SEFLG_ICRS),"Swiss Ephemeris must expose the ICRS frame flag");
  const flags=swissEphemeris.SEFLG_SWIEPH|swissEphemeris.SEFLG_SPEED|swissEphemeris.SEFLG_TRUEPOS|swissEphemeris.SEFLG_XYZ|swissEphemeris.SEFLG_EQUATORIAL|swissEphemeris.SEFLG_J2000|swissEphemeris.SEFLG_ICRS;
  const result=swissEphemeris.calc_ut(jd.dret[1],swissEphemeris.SE_MOON,flags);
  assert.notEqual(result.retflag,swissEphemeris.ERR,result.serr||"Swiss geometric Moon state");
  const [x,y,z,vx,vy,vz]=result.xx;
  return {x,y,z,vx,vy,vz};
}

test("30-epoch JPL lunar osculating-point controls (offline fixture)",()=>{
  assert.equal(JPL_LUNAR_RATE_GRID.length,30);
  const maxima={
    truePosition:{nodeSpeed:0,nodeDistanceSpeed:0,apogeeSpeed:0,apogeeLatitudeSpeed:0,apogeeDistanceSpeed:0},
    production:{nodeSpeed:0,nodeDistanceSpeed:0,apogeeSpeed:0,apogeeLatitudeSpeed:0,apogeeDistanceSpeed:0},
    position:{nodeLongitude:0,nodeDistance:0,apogeeLongitude:0,apogeeLatitude:0,apogeeDistance:0},
    rawState:{positionKm:0,velocityKmPerDay:0}
  };

  for(const epoch of JPL_LUNAR_RATE_GRID) {
    const [beforeSample,centerSample,afterSample]=epoch.states;
    const halfSpanDays=(afterSample.jd-beforeSample.jd)/2;
    assert.ok(halfSpanDays>0,"JPL sample epochs must be ordered");
    const base=new Date(epoch.utc);
    const before=derivePoints(beforeSample.state,new Date(base.getTime()-halfSpanDays*86400000));
    const center=derivePoints(centerSample.state,base);
    const after=derivePoints(afterSample.state,new Date(base.getTime()+halfSpanDays*86400000));
    const actual=calculateGeocentricPositions(epoch.utc).positions;
    const trueNode=swissTruePoint(epoch.utc,swissEphemeris.SE_TRUE_NODE);
    const trueApogee=swissTruePoint(epoch.utc,swissEphemeris.SE_OSCU_APOG);
    const swissState=swissMoonState(epoch.utc);
    const rawStateResidual={
      positionKm:norm({x:swissState.x-centerSample.state.x,y:swissState.y-centerSample.state.y,z:swissState.z-centerSample.state.z})*AU_KM,
      velocityKmPerDay:norm({x:swissState.vx-centerSample.state.vx,y:swissState.vy-centerSample.state.vy,z:swissState.vz-centerSample.state.vz})*AU_KM
    };
    const positionResidual={
      nodeLongitude:wrap(trueNode.longitude-center.node.longitude),
      nodeDistance:trueNode.distance-center.node.distance,
      apogeeLongitude:wrap(trueApogee.longitude-center.apogee.longitude),
      apogeeLatitude:trueApogee.latitude-center.apogee.latitude,
      apogeeDistance:trueApogee.distance-center.apogee.distance
    };
    const jplRates={
      nodeSpeed:wrap(after.node.longitude-before.node.longitude)/(2*halfSpanDays),
      nodeDistanceSpeed:(after.node.distance-before.node.distance)/(2*halfSpanDays),
      apogeeSpeed:wrap(after.apogee.longitude-before.apogee.longitude)/(2*halfSpanDays),
      apogeeLatitudeSpeed:(after.apogee.latitude-before.apogee.latitude)/(2*halfSpanDays),
      apogeeDistanceSpeed:(after.apogee.distance-before.apogee.distance)/(2*halfSpanDays)
    };
    const truePositionResidual={
      nodeSpeed:trueNode.speed-jplRates.nodeSpeed,
      nodeDistanceSpeed:trueNode.distanceSpeed-jplRates.nodeDistanceSpeed,
      apogeeSpeed:trueApogee.speed-jplRates.apogeeSpeed,
      apogeeLatitudeSpeed:trueApogee.latitudeSpeed-jplRates.apogeeLatitudeSpeed,
      apogeeDistanceSpeed:trueApogee.distanceSpeed-jplRates.apogeeDistanceSpeed
    };
    const productionResidual={
      nodeSpeed:actual["Истинный Северный узел"].speed-jplRates.nodeSpeed,
      nodeDistanceSpeed:actual["Истинный Северный узел"].distanceSpeed-jplRates.nodeDistanceSpeed,
      apogeeSpeed:actual["Лилит (истинный апогей)"].speed-jplRates.apogeeSpeed,
      apogeeLatitudeSpeed:actual["Лилит (истинный апогей)"].latitudeSpeed-jplRates.apogeeLatitudeSpeed,
      apogeeDistanceSpeed:actual["Лилит (истинный апогей)"].distanceSpeed-jplRates.apogeeDistanceSpeed
    };

    for(const key of Object.keys(maxima.truePosition)) {
      maxima.truePosition[key]=Math.max(maxima.truePosition[key],Math.abs(truePositionResidual[key]));
      maxima.production[key]=Math.max(maxima.production[key],Math.abs(productionResidual[key]));
    }
    for(const key of Object.keys(maxima.position)) maxima.position[key]=Math.max(maxima.position[key],Math.abs(positionResidual[key]));
    for(const key of Object.keys(maxima.rawState)) maxima.rawState[key]=Math.max(maxima.rawState[key],Math.abs(rawStateResidual[key]));
  }

  // Independent state comparison: JPL ICRF versus Swiss geometric J2000/ICRS.
  assert.ok(maxima.rawState.positionKm<0.1,JSON.stringify(maxima.rawState));
  assert.ok(maxima.rawState.velocityKmPerDay<0.02,JSON.stringify(maxima.rawState));

  // 30-epoch position controls, compared in the ecliptic of date.
  assert.ok(maxima.position.nodeLongitude<0.00012,JSON.stringify(maxima.position));
  assert.ok(maxima.position.nodeDistance<3e-10,JSON.stringify(maxima.position));
  assert.ok(maxima.position.apogeeLongitude<0.0001,JSON.stringify(maxima.position));
  assert.ok(maxima.position.apogeeLatitude<0.00001,JSON.stringify(maxima.position));
  assert.ok(maxima.position.apogeeDistance<2e-9,JSON.stringify(maxima.position));

  // Rate controls. The radial apogee-speed limit includes the documented
  // small discontinuities of compressed lunar ephemeris segments.
  assert.ok(maxima.truePosition.nodeSpeed<0.00006,JSON.stringify(maxima.truePosition));
  assert.ok(maxima.truePosition.nodeDistanceSpeed<6e-9,JSON.stringify(maxima.truePosition));
  assert.ok(maxima.truePosition.apogeeSpeed<0.0005,JSON.stringify(maxima.truePosition));
  assert.ok(maxima.truePosition.apogeeLatitudeSpeed<0.00003,JSON.stringify(maxima.truePosition));
  assert.ok(maxima.truePosition.apogeeDistanceSpeed<2e-8,JSON.stringify(maxima.truePosition));

  assert.ok(maxima.production.nodeSpeed<0.00006,JSON.stringify(maxima.production));
  assert.ok(maxima.production.nodeDistanceSpeed<6e-9,JSON.stringify(maxima.production));
  assert.ok(maxima.production.apogeeSpeed<0.0005,JSON.stringify(maxima.production));
  assert.ok(maxima.production.apogeeLatitudeSpeed<0.00003,JSON.stringify(maxima.production));
  assert.ok(maxima.production.apogeeDistanceSpeed<2e-8,JSON.stringify(maxima.production));
});
