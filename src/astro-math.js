/** Pure geometry and aspect helpers. These functions do not calculate ephemerides. */
export const ZODIAC = ["Овен","Телец","Близнецы","Рак","Лев","Дева","Весы","Скорпион","Стрелец","Козерог","Водолей","Рыбы"];
export const PLANETS = ["Солнце","Луна","Меркурий","Венера","Марс","Юпитер","Сатурн","Уран","Нептун","Плутон"];
export const ASPECTS = [
  {name:"Соединение",angle:0,orb:8,symbol:"☌"},
  {name:"Оппозиция",angle:180,orb:8,symbol:"☍"},
  {name:"Трин",angle:120,orb:7,symbol:"△"},
  {name:"Квадрат",angle:90,orb:7,symbol:"□"},
  {name:"Секстиль",angle:60,orb:5,symbol:"⚹"},
  {name:"Квинконс",angle:150,orb:3,symbol:"⚻"}
];
export const norm = value => ((value % 360) + 360) % 360;

/** Validate optional aspect orb overrides consistently across all chart tools. */
export function validateCustomOrbs(customOrbs = {}) {
  if (customOrbs === null || typeof customOrbs !== "object" || Array.isArray(customOrbs)) {
    throw new TypeError("Настройки орбисов должны быть объектом.");
  }
  const allowed = new Set(ASPECTS.map(aspect => aspect.name));
  const result = {};
  for (const [name, value] of Object.entries(customOrbs)) {
    if (!allowed.has(name)) throw new RangeError("Неизвестный аспект в настройках орбисов: " + name + ".");
    if (!Number.isFinite(value) || value < 0 || value > 180) {
      throw new RangeError("Орбис аспекта «" + name + "» должен быть числом от 0° до 180°.");
    }
    result[name] = value;
  }
  return Object.freeze(result);
}
const escapeXml = value => String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll("\"","&quot;").replaceAll("\'","&apos;");
export const zodiacPosition = longitude => {
  const value=norm(longitude), sign=Math.floor(value/30), within=value-sign*30;
  const degree=Math.floor(within), minute=Math.floor((within-degree)*60);
  return {sign:ZODIAC[sign],signIndex:sign,degree,minute,formatted:`${degree}°${String(minute).padStart(2,"0")}′ ${ZODIAC[sign]}`};
};
export function findAspects(points, customOrbs={}) {
  customOrbs = validateCustomOrbs(customOrbs);
  // Accept plain longitudes and Swiss Ephemeris records with daily longitude speed.
  const list=Object.entries(points).map(([name,value])=>[
    name,
    value && typeof value === "object" ? value.longitude : value,
    value && typeof value === "object" && Number.isFinite(value.speed) ? value.speed : null
  ]).filter(([,longitude])=>Number.isFinite(longitude));
  const result=[];
  for(let i=0;i<list.length;i++) for(let j=i+1;j<list.length;j++){
    const [a,av,as]=list[i],[b,bv,bs]=list[j];
    const directed=(norm(bv)-norm(av)+360)%360;
    const separation=Math.min(directed,360-directed);
    const relativeSpeed=as!==null&&bs!==null?bs-as:null;
    for(const aspect of ASPECTS){
      const orb=Math.abs(separation-aspect.angle), limit=customOrbs[aspect.name] ?? aspect.orb;
      if(orb<=limit){
        // Select the nearer of the two oriented aspect branches. The sign of
        // its residual plus relative longitude speed tells whether the orb shrinks.
        const candidates=[directed-aspect.angle,directed-(360-aspect.angle)];
        const residual=candidates.reduce((best,value)=>Math.abs(value)<Math.abs(best)?value:best,candidates[0]);
        const orbChangeDegPerDay=relativeSpeed===null?null:(residual===0?0:Math.sign(residual)*relativeSpeed);
        const applying=orbChangeDegPerDay===null?null:orbChangeDegPerDay< -1e-10;
        result.push({
          a,b,...aspect,separation,orb:Number(orb.toFixed(4)),
          applying,relativeSpeedDegPerDay:relativeSpeed,
          orbChangeDegPerDay,
          motion:applying===null?"Скорость не указана":applying?"Сходящийся":"Расходящийся"
        });
        break;
      }
    }
  }
  return result.sort((a,b)=>a.orb-b.orb);
}
export function wheelPoint(longitude,radius,cx=250,cy=250){
  const angle=(norm(longitude)-90)*Math.PI/180;
  return {x:cx+radius*Math.cos(angle),y:cy+radius*Math.sin(angle)};
}
export function renderWheel({positions={},secondaryPositions={},cusps=[],secondaryCusps=[],aspects=[],secondaryAspects=[],title="Астрологическая карта"}={}){
  const toLongitudes = source => Object.fromEntries(Object.entries(source ?? {}).map(([name, value]) => [name, value && typeof value === "object" ? value.longitude : value]));
  const primary = toLongitudes(positions), secondary = toLongitudes(secondaryPositions);
  const cx=250,cy=250,outer=220,inner=166,planetR=145,secondaryR=126;
  const signs=ZODIAC.map((name,i)=>{
    const p=wheelPoint(i*30+15,193,cx,cy);
    return `<text x="${p.x}" y="${p.y+5}" text-anchor="middle" class="sign">${name.slice(0,3)}</text>`;
  }).join("");
  const zodiacColors=["#b84d55","#b78b43","#668c66","#557fa8","#b84d55","#b78b43","#668c66","#557fa8","#b84d55","#b78b43","#668c66","#557fa8"];
  const zodiacBand=ZODIAC.map((name,i)=>{
    const a=wheelPoint(i*30,outer),b=wheelPoint((i+1)*30,outer);
    const c=wheelPoint((i+1)*30,201),d=wheelPoint(i*30,201);
    return `<path d="M ${a.x} ${a.y} A 220 220 0 0 1 ${b.x} ${b.y} L ${c.x} ${c.y} A 201 201 0 0 0 ${d.x} ${d.y} Z" fill="${zodiacColors[i]}" fill-opacity=".88" stroke="#101725" stroke-width="1"><title>${name}</title></path>`;
  }).join("");
  const ascendant = cusps.length===12 ? cusps[0] : primary.Ascendant ?? primary.ASC;
  const rotation = Number.isFinite(ascendant) ? 270-norm(ascendant) : 0;
  const ticks=Array.from({length:360},(_,d)=>{
    const major=d%30===0,medium=d%10===0;
    const p1=wheelPoint(d,outer),p2=wheelPoint(d,outer-(major?17:medium?10:5));
    return `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" class="${major?"major":"tick"}"/>`;
  }).join("");
  const planetEntries=Object.entries(primary).filter(([,v])=>Number.isFinite(v));
  // Keep nearby points independently selectable without changing their
  // calculated longitudes. Only members of a tight angular cluster are fanned.
  const fanClusterRadii = (entries, baseRadius, threshold=4, step=8) => {
    const sorted=entries.map(([name,longitude])=>({name,longitude:norm(longitude)})).sort((a,b)=>a.longitude-b.longitude);
    if(sorted.length<2) return new Map();
    const clusters=[];
    for(const item of sorted){
      const current=clusters[clusters.length-1];
      if(!current || item.longitude-current[current.length-1].longitude>threshold) clusters.push([item]);
      else current.push(item);
    }
    if(clusters.length>1 && clusters[0][0].longitude+360-clusters[clusters.length-1].at(-1).longitude<=threshold){
      clusters[0]=[...clusters[clusters.length-1],...clusters[0]];
      clusters.pop();
    }
    const radii=new Map();
    for(const cluster of clusters){
      if(cluster.length<2) continue;
      cluster.forEach((item,index)=>radii.set(item.name,baseRadius+(index-(cluster.length-1)/2)*step));
    }
    return radii;
  };
  const primaryRadii=fanClusterRadii(planetEntries,planetR);
  const lines=aspects.map(a=>{
    const av=primary[a.a],bv=primary[a.b]; if(!Number.isFinite(av)||!Number.isFinite(bv))return "";
    const p=wheelPoint(av,112),q=wheelPoint(bv,112);
    return `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" class="${a.angle===120||a.angle===60?"harmonic":"tense"} wheel-aspect" data-wheel-aspect-a="${escapeXml(a.a)}" data-wheel-aspect-b="${escapeXml(a.b)}" data-wheel-aspect-name="${escapeXml(a.name||"Аспект")}" data-wheel-aspect-angle="${a.angle}" data-wheel-aspect-orb="${a.orb??""}" tabindex="0" role="button" aria-label="${escapeXml(a.a+" "+(a.name||"аспект")+" "+a.b)}"/>`;
  }).join("");
  const glyphFor=name=>({
    "Солнце":"☉","Луна":"☽","Меркурий":"☿","Венера":"♀","Марс":"♂",
    "Юпитер":"♃","Сатурн":"♄","Уран":"♅","Нептун":"♆","Плутон":"♇",
    "Северный узел":"☊","Южный узел":"☋","Истинный Северный узел":"☊","Истинный Южный узел":"☋",
    "Лилит (средний апогей)":"Лс","Лилит (истинный апогей)":"Ло",
    "Лилит (интерполированный естественный апогей)":"Лн",
    "Приап (интерполированный лунный перигей)":"Пр",
    "Ascendant":"ASC","MC":"MC","Descendant":"DSC","IC":"IC","Vertex":"Vx","Парс Фортуны":"PF"
  }[name]||name.slice(0,2));
  const labels=planetEntries.map(([name,lon])=>{
    const displayRadius=primaryRadii.get(name)??planetR;
    const p=wheelPoint(lon,displayRadius),actual=wheelPoint(lon,planetR);
    const displaced=Math.abs(displayRadius-planetR)>0.5;
    const leader=displaced?`<line x1="${actual.x}" y1="${actual.y}" x2="${p.x}" y2="${p.y}" class="primary-leader"/>`:"";
    return `<g class="wheel-planet" data-wheel-planet="${escapeXml(name)}" data-wheel-longitude="${lon}" data-wheel-ring="primary" tabindex="0" role="button" aria-label="${escapeXml(name+" "+zodiacPosition(lon).formatted)}"><title>${escapeXml(name)} — ${escapeXml(zodiacPosition(lon).formatted)}</title>${leader}<circle cx="${p.x}" cy="${p.y}" r="8" class="planet-dot"/><text x="${p.x}" y="${p.y+4}" text-anchor="middle" class="planet-label">${escapeXml(glyphFor(name))}</text></g>`;
  }).join("");
  const secondaryEntries=Object.entries(secondary).filter(([,v])=>Number.isFinite(v));
  const secondaryLines=secondaryAspects.map(a=>{
    const av=primary[a.a],bv=secondary[a.b];if(!Number.isFinite(av)||!Number.isFinite(bv))return "";
    const p=wheelPoint(av,planetR),q=wheelPoint(bv,secondaryR);
    return `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" class="${a.exactAngle===120||a.exactAngle===60?"harmonic":"tense"} wheel-aspect" data-wheel-aspect-a="${escapeXml(a.a)}" data-wheel-aspect-b="${escapeXml(a.b)}" data-wheel-aspect-name="${escapeXml(a.name||"Межкарточный аспект")}" data-wheel-aspect-angle="${a.exactAngle}" data-wheel-aspect-orb="${a.orb??""}" tabindex="0" role="button" aria-label="${escapeXml(a.a+" аспект "+a.b)}"/>`;
  }).join("");
  const secondaryLabels=secondaryEntries.map(([name,lon],index)=>{
    const actual=wheelPoint(lon,secondaryR);
    // Close natal planets often share almost the same longitude. Fan their
    // visual markers radially so each symbol remains independently clickable;
    // the exact longitude stays untouched in data-wheel-longitude.
    const displayRadius=secondaryR+(index-(secondaryEntries.length-1)/2)*7;
    const p=wheelPoint(lon,displayRadius);
    const displaced=Math.abs(displayRadius-secondaryR)>0.5;
    const leader=displaced?`<line x1="${actual.x}" y1="${actual.y}" x2="${p.x}" y2="${p.y}" class="secondary-leader"/>`:"";
    return `<g class="wheel-planet" data-wheel-planet="${escapeXml(name)}" data-wheel-longitude="${lon}" data-wheel-ring="secondary" tabindex="0" role="button" aria-label="${escapeXml(name+" второй набор "+zodiacPosition(lon).formatted)}"><title>${escapeXml(name)} · второй набор · ${escapeXml(zodiacPosition(lon).formatted)}</title>${leader}<circle cx="${p.x}" cy="${p.y}" r="4.5" class="secondary-dot"/><text x="${p.x}" y="${p.y+3}" text-anchor="middle" class="planet-label">${escapeXml(glyphFor(name))}</text></g>`;
  }).join("");
  const houseLines=cusps.length===12?cusps.map((lon,i)=>{
    const p=wheelPoint(lon,inner),q=wheelPoint(lon,outer);
    return `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" class="house" data-wheel-house="${i+1}" data-wheel-house-ring="primary" tabindex="0" role="button" aria-label="Куспид ${i+1}-го дома"/><text x="${(p.x+q.x)/2}" y="${(p.y+q.y)/2}" class="house-num">${i+1}</text>`;
  }).join(""):"";
  const secondaryHouseLines=secondaryCusps.length===12?secondaryCusps.map((lon,i)=>{
    const p=wheelPoint(lon,150),q=wheelPoint(lon,inner);
    return `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" class="secondary-house" data-wheel-house="${i+1}" data-wheel-house-ring="secondary" tabindex="0" role="button" aria-label="Куспид ${i+1}-го дома второй карты"/><text x="${(p.x+q.x)/2}" y="${(p.y+q.y)/2}" class="house-num secondary-house-num">${i+1}</text>`;
  }).join(""):"";
  return `<svg viewBox="0 0 500 500" role="img" aria-label="${escapeXml(title)}" data-wheel-chart="${escapeXml(title)}"><style>.ring{fill:none;stroke:#b99b61;stroke-width:1}.tick{stroke:#9b895f;stroke-width:.55}.major{stroke:#e2c88d;stroke-width:1.5}.sign{fill:#e8d6ad;font:12px Georgia}.house{stroke:#8a9bb0;stroke-width:1}.secondary-house{stroke:#d77d7d;stroke-width:1;stroke-dasharray:3 2}.house-num{fill:#aab4c2;font:10px sans-serif;pointer-events:none}.planet-label{pointer-events:none}.secondary-house-num{fill:#e8a4a4}.harmonic{stroke:#65a9dc;stroke-width:1.4;opacity:.75}.tense{stroke:#d77d7d;stroke-width:1.4;opacity:.75}.planet-dot{fill:#18283c;stroke:#e1c68d}.secondary-dot{fill:#6d3545;stroke:#f0a6a6}.primary-leader{stroke:#d9bd82;stroke-width:.7;opacity:.8;pointer-events:none}.secondary-leader{stroke:#dca6a6;stroke-width:.7;opacity:.8;pointer-events:none}.planet-label{fill:#f5e8ca;font:10px sans-serif}.wheel-planet,.wheel-aspect{cursor:pointer}.wheel-planet:focus,.wheel-aspect:focus{outline:none;filter:drop-shadow(0 0 4px #f0d9a6)}.wheel-aspect{stroke-width:3;pointer-events:stroke}</style><circle cx="250" cy="250" r="220" class="ring"/><circle cx="250" cy="250" r="166" class="ring"/><circle cx="250" cy="250" r="112" class="ring"/><g class="wheel-orientation" data-wheel-rotation="${rotation}" transform="rotate(${rotation} 250 250)">${zodiacBand}${ticks}${signs}${houseLines}${secondaryHouseLines}${lines}${secondaryLines}${labels}${secondaryLabels}</g><text x="250" y="245" text-anchor="middle" fill="#d9bd82" font-family="Georgia" font-size="13">АСТРОЛОГ</text><text x="250" y="265" text-anchor="middle" fill="#9eacbc" font-size="9">КРУГ КАРТЫ</text></svg>`;
}
