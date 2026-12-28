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
