test("wheel uses distinct short labels for mean, osculating and interpolated lunar apsides",()=>{
 const svg=renderWheel({positions:{
  "Лилит (средний апогей)":{longitude:12},
  "Лилит (истинный апогей)":{longitude:48},
  "Лилит (интерполированный естественный апогей)":{longitude:84},
  "Приап (интерполированный лунный перигей)":{longitude:120}
 }});
 assert.match(svg,/data-wheel-planet="Лилит \(средний апогей\)"/);
 assert.match(svg,/data-wheel-planet="Лилит \(истинный апогей\)"/);
 assert.match(svg,/data-wheel-planet="Лилит \(интерполированный естественный апогей\)"/);
 assert.match(svg,/data-wheel-planet="Приап \(интерполированный лунный перигей\)"/);
 assert.match(svg,/>Лс<\/text>/);
 assert.match(svg,/>Ло<\/text>/);
 assert.match(svg,/>Лн<\/text>/);
 assert.match(svg,/>Пр<\/text>/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { norm, zodiacPosition, findAspects, wheelPoint, renderWheel } from "../src/astro-math.js";

test("normalizes negative and overflow longitudes",()=>{
  assert.equal(norm(-10),350);
  assert.equal(norm(730),10);
});
test("converts longitude into sign, degree and minute",()=>{
  assert.deepEqual(zodiacPosition(0),{sign:"Овен",signIndex:0,degree:0,minute:0,formatted:"0°00′ Овен"});
  assert.equal(zodiacPosition(359.999).sign,"Рыбы");
});
test("finds major aspects and respects custom orbs",()=>{
  const aspects=findAspects({Солнце:0,Луна:120,Марс:91});
  assert.ok(aspects.some(a=>a.a==="Солнце"&&a.b==="Луна"&&a.name==="Трин"));
  assert.ok(aspects.some(a=>a.name==="Квадрат"));
  assert.equal(findAspects({A:0,B:8},{"Соединение":2}).length,0);
});
test("findAspects accepts ephemeris position records as well as numeric longitudes",()=>{
  const aspects=findAspects({
    Солнце:{longitude:10,speed:0.98},
    Луна:{longitude:130,speed:13.1},
    Марс:{longitude:101,speed:0.5}
  });
  assert.ok(aspects.some(a=>a.a==="Солнце"&&a.b==="Луна"&&a.name==="Трин"));
  assert.ok(aspects.some(a=>a.a==="Солнце"&&a.b==="Марс"&&a.name==="Квадрат"));
});

test("wheel geometry returns finite coordinates",()=>{
  const p=wheelPoint(90,100);
  assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y));
});
test("SVG renderer includes accessible planet descriptions and escapes title text",()=>{
  const svg=renderWheel({title:"Карта <тест>",positions:{Солнце:10,Луна:130},aspects:findAspects({Солнце:10,Луна:130})});
  assert.match(svg,/aria-label=/);
  assert.match(svg,/<svg/);
  assert.match(svg,/<title>Солнце —/);
  assert.match(svg,/Карта &lt;тест&gt;/);
});

test("wheel renderer supports a second chart ring and cross-chart aspect lines",()=>{
  const svg=renderWheel({
    positions:{Солнце:10,Луна:130},
    secondaryPositions:{Солнце:20,Марс:250},
    secondaryAspects:[{a:"Солнце",b:"Марс",exactAngle:120}],
    title:"Синастрия"
  });
  assert.match(svg,/class="secondary-dot"/);
  assert.match(svg,/☉/);
  assert.match(svg,/второй набор/);
  assert.match(svg,/class="harmonic(?: wheel-aspect)?"/);
});

test("aspect engine handles wrap-around and reports exact orb",()=>{
  const aspects=findAspects({A:359,B:1});
  const conjunction=aspects.find(a=>a.a==="A"&&a.b==="B"&&a.name==="Соединение");
  assert.ok(conjunction);
  assert.equal(conjunction.orb,2);
});
test("synastry wheel renders a separate second-house cusp ring",()=>{
  const svg=renderWheel({
    positions:{Солнце:10},
    secondaryPositions:{Луна:130},
    cusps:Array.from({length:12},(_,i)=>i*30),
    secondaryCusps:Array.from({length:12},(_,i)=>i*30+15),
    title:"Синастрия"
  });
  assert.match(svg,/class="house"/);
  assert.match(svg,/class="secondary-house"/);
  assert.match(svg,/stroke-dasharray:3 2/);
});

test("wheel renderer draws house cusps and aspect lines",()=>{
  const svg=renderWheel({
    positions:{Солнце:0,Луна:120},
    cusps:Array.from({length:12},(_,i)=>i*30),
    aspects:findAspects({Солнце:0,Луна:120})
  });
  assert.match(svg,/class="house"/);
  assert.match(svg,/class="harmonic(?: wheel-aspect)?"/);
  assert.match(svg,/Солнце/);
});


test("rejects invalid custom aspect orb overrides",()=>{
  assert.throws(()=>findAspects({A:0,B:1},null),/должны быть объектом/);
  assert.throws(()=>findAspects({A:0,B:1},{"Соединение":-1}),/от 0° до 180°/);
  assert.throws(()=>findAspects({A:0,B:1},{"Соединение":Infinity}),/от 0° до 180°/);
  assert.throws(()=>findAspects({A:0,B:1},{"Неизвестный аспект":3}),/Неизвестный аспект/);
  assert.equal(findAspects({A:0,B:1},{"Соединение":0}).length,0);
});

test("wheel markers and aspect lines are keyboard-accessible selectable elements",()=>{
  const positions={Солнце:10,Луна:130};
  const svg=renderWheel({positions,aspects:findAspects(positions)});
  assert.match(svg,/data-wheel-planet="Солнце"/);
  assert.match(svg,/data-wheel-longitude="10"/);
  assert.match(svg,/role="button"/);
  assert.match(svg,/data-wheel-aspect-name="Трин"/);
  assert.match(svg,/data-wheel-aspect-orb=/);
  assert.match(svg,/wheel-aspect/);
  const houseSvg=renderWheel({positions, cusps:Array.from({length:12},(_,i)=>i*30)});
  assert.match(houseSvg,/data-wheel-house="1"/);
  assert.match(houseSvg,/data-wheel-house-ring="primary"/);
});

test("natal wheel rotates the Ascendant to the left and renders a colored zodiac band",()=>{
  const svg=renderWheel({
    positions:{Солнце:10,Луна:130},
    cusps:[0,30,60,90,120,150,180,210,240,270,300,330]
  });
  assert.match(svg,/data-wheel-rotation="270"/);
  assert.match(svg,/class="wheel-orientation"/);
  assert.match(svg,/fill="#b84d55"/);
  assert.match(svg,/<title>Овен<\/title>/);
});

test("wheel SVG carries a safely escaped chart identity for its own interpretation context",()=>{
  const svg=renderWheel({positions:{Солнце:10},title:"Круг прогрессий <2030>"});
  assert.match(svg,/data-wheel-chart="Круг прогрессий &lt;2030&gt;"/);
});

test("wheel without houses remains in its neutral orientation",()=>{
  const svg=renderWheel({positions:{Солнце:10}});
  assert.match(svg,/data-wheel-rotation="0"/);
});


test("wheel renderer accepts Swiss Ephemeris position records, including aspect geometry and Ascendant",()=>{
  const positions={
    Солнце:{longitude:10,speed:0.98},
    Луна:{longitude:130,speed:13.1},
    Ascendant:{longitude:42.5,speed:0}
  };
  const aspects=findAspects(positions);
  const svg=renderWheel({positions,aspects});
  assert.match(svg,/data-wheel-planet="Солнце"/);
  assert.match(svg,/data-wheel-planet="Луна"/);
  assert.match(svg,/data-wheel-rotation="227\.5"/);
  assert.match(svg,/data-wheel-aspect-name="Трин"/);
  assert.match(svg,/class="harmonic wheel-aspect"/);
});

test("synastry wheel accepts ephemeris records in both chart rings",()=>{
  const positions={Солнце:{longitude:10},Луна:{longitude:130}};
  const secondaryPositions={Солнце:{longitude:20},Марс:{longitude:250}};
  const svg=renderWheel({
    positions,secondaryPositions,
    secondaryAspects:[{a:"Солнце",b:"Марс",exactAngle:120,name:"Трин",orb:0.5}]
  });
  assert.match(svg,/data-wheel-ring="primary"/);
  assert.match(svg,/data-wheel-ring="secondary"/);
  assert.match(svg,/data-wheel-aspect-name="Трин"/);
});


test("aspect engine determines applying and separating motion from daily speeds",()=>{
  const applying=findAspects({A:{longitude:0,speed:1},B:{longitude:91,speed:0}});
  const separating=findAspects({A:{longitude:0,speed:0},B:{longitude:89,speed:-1}});
  const unknown=findAspects({A:0,B:89});
  const a=applying.find(x=>x.name==="Квадрат");
  const s=separating.find(x=>x.name==="Квадрат");
  const u=unknown.find(x=>x.name==="Квадрат");
  assert.equal(a.applying,true);
  assert.equal(a.motion,"Сходящийся");
  assert.equal(a.orbChangeDegPerDay,-1);
  assert.equal(s.applying,false);
  assert.equal(s.motion,"Расходящийся");
  assert.equal(s.orbChangeDegPerDay,1);
  assert.equal(u.applying,null);
  assert.equal(u.motion,"Скорость не указана");
});

test("aspect motion handles the 0/360 degree wrap-around",()=>{
  const aspects=findAspects({A:{longitude:359,speed:1},B:{longitude:1,speed:0}});
  const conjunction=aspects.find(x=>x.name==="Соединение");
  assert.ok(conjunction);
  assert.equal(conjunction.applying,true);
  assert.equal(conjunction.orbChangeDegPerDay,-1);
});
