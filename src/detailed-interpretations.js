/**
 * Detailed, traceable symbolic interpretations for all supported chart modes.
 * Every interpretation is generated from supplied chart facts; no coordinates,
 * events, compatibility scores or deterministic predictions are invented.
 */
import { zodiacPosition } from "./astro-math.js";

const PLANETS = {
  "Солнце": ["самоопределение, воля, жизненная цель и авторство", "личный центр, устойчивое чувство направления, способность брать ответственность за собственный выбор", "не превращать признание и контроль над результатом в единственный источник самооценки"],
  "Луна": ["эмоциональные потребности, память, привычки и чувство безопасности", "понимание собственных ритмов, забота, способность создавать поддерживающую среду", "не принимать каждую перемену настроения за окончательный вывод"],
  "Меркурий": ["мышление, речь, обучение, обмен сведениями и принятие решений", "наблюдательность, любознательность, способность объяснять и связывать идеи", "проверять факты, отделять предположение от доказательства и давать себе время на вывод"],
  "Венера": ["ценности, симпатии, удовольствие, эстетика и взаимность", "умение договариваться, замечать красоту, создавать равноправный обмен", "не подменять согласие избеганием сложного разговора и не измерять ценность одобрением"],
  "Марс": ["инициатива, желание, смелость, конкуренция и защита границ", "решительность, способность действовать и отстаивать важное", "сначала определить цель и последствия, затем выбирать силу и темп действия"],
  "Юпитер": ["рост, мировоззрение, обучение, вера и расширение горизонтов", "щедрость, широкий взгляд, способность видеть возможности и делиться знаниями", "проверять масштаб обещаний и не путать оптимизм с гарантией результата"],
  "Сатурн": ["время, обязательства, ограничения, мастерство и структура", "выносливость, надёжность, терпение и умение строить долгосрочно", "не превращать осторожность в запрет на развитие и не путать ошибку с личной несостоятельностью"],
  "Уран": ["независимость, перемены, эксперимент и освобождение от устаревших правил", "оригинальность, изобретательность, способность обновлять систему", "соединять потребность в свободе с ответственностью перед другими"],
  "Нептун": ["воображение, идеалы, вдохновение, сострадание и размытые границы", "чуткость к образам и атмосфере, творческое воображение, эмпатия", "проверять ожидания, сохранять ясные договорённости и отличать интуицию от факта"],
  "Плутон": ["интенсивность, контроль, доверие, кризис и глубокая перестройка", "способность исследовать причины и проходить через сложные изменения", "не использовать контроль или молчание как замену честному взаимодействию"],
  "Северный узел": ["символический вектор освоения нового опыта", "готовность пробовать непривычные стратегии и расширять набор навыков", "не трактовать узел как предписанную судьбу или обязательное событие"],
  "Южный узел": ["знакомые модели поведения и уже освоенные стратегии", "опора на накопленный опыт и навыки, которые доступны без долгого обучения", "проверять, остаётся ли привычная реакция уместной в нынешних обстоятельствах"],
  "Истинный Северный узел": ["изменчивый символический вектор по мгновенной плоскости лунной орбиты", "наблюдение за новыми вариантами поведения", "учитывать, что истинная долгота колеблется и зависит от выбранной модели"],
  "Истинный Южный узел": ["точка, противоположная истинному Северному узлу", "осознанное использование опыта без автоматического повторения", "не превращать геометрическую точку в психологический диагноз"],
  "Лилит (средний апогей)": ["средний лунный апогей; в отдельных школах — символ автономии, проекций и непринятых желаний", "исследование личных границ и собственных мотивов без самоосуждения", "помнить, что это расчётная точка, а её трактовки различаются между школами"],
  "Лилит (истинный апогей)": ["осциллирующий апогей лунной орбиты; символика зависит от традиции", "внимательное отношение к сильным импульсам и вопросам автономии", "не приписывать модели единственно верный психологический смысл"],
  "Лилит (интерполированный естественный апогей)": ["интерполированный естественный лунный апогей Swiss Ephemeris; отдельная модель, не совпадающая с осциллирующим апогеем", "сопоставлять символическое чтение с выбранной школой и явно указанным способом расчёта", "не смешивать с mean apogee или True Lilith: это разные математические определения"],
  "Приап (интерполированный лунный перигей)": ["интерполированный естественный лунный перигей Swiss Ephemeris; точка противоположного типа относительно естественного апогея в собственной модели", "рассматривать темы уязвимости и близости только как символический материал конкретной традиции", "не считать его средним перигеем или физическим объектом"],
  "Средний лунный перигей": ["точка, противоположная среднему апогею; трактуется не всеми школами", "исследование тем близости, безопасности и уязвимости как символического материала", "не считать самостоятельным физическим небесным телом"],
  "Селена (гипотетическая h56)": ["гипотетическая точка условного семилетнего цикла, не физическое тело", "лично выбранные идеалы, нравственные ориентиры и внутренние критерии", "не воспринимать её как гарантию защиты, награды или благоприятного исхода"],
  "Хирон": ["уязвимость, опыт обучения и наставничество; не медицинский показатель", "осмысление опыта и способность поддержать другого без навязывания собственного пути", "не романтизировать боль и не подменять медицинскую помощь астрологической трактовкой"],
  "Фол": ["малый повод и цепочка последствий в символическом чтении", "замечать контекст, границы и последствия небольших решений", "не трактовать положение как неизбежное событие или предсказание"],
  "Церера": ["забота, питание, поддержка и циклы утраты/возвращения", "строить взаимную заботу, которая сохраняет самостоятельность обеих сторон", "не сводить заботу к контролю или самопожертвованию"],
  "Паллада": ["стратегия, закономерности, ремесло и творческое решение задач", "соединять анализ, планирование и гибкое мышление", "не путать стратегию с манипуляцией или гарантией успеха"],
  "Юнона": ["партнёрские обязательства, договорённости, равноправие и взаимная ответственность", "ясно обсуждать условия, границы и взаимность обязательств", "не использовать карту как приговор отношениям или обещание брака"],
  "Веста": ["сосредоточение, посвящение делу и внутренняя дисциплина", "выбирать устойчивый фокус и беречь ресурсы", "не превращать преданность делу в отказ от отдыха и собственных потребностей"]
};

const SIGNS = [
 ["Овен","инициативный, прямой и быстрый стиль","начинать, пробовать, действовать самостоятельно","сверять импульс с последствиями и учитывать темп других"],
 ["Телец","основательный, чувственный и последовательный стиль","укреплять ресурсы, сохранять качество и доводить до результата","оставлять место обновлению и не держаться за привычное только из-за его знакомости"],
 ["Близнецы","подвижный, любознательный и коммуникационный стиль","собирать сведения, учиться, сравнивать и связывать идеи","не распыляться и проверять точность информации"],
 ["Рак","чуткий, защитный и ориентированный на принадлежность стиль","заботиться, помнить контекст и создавать безопасную среду","не замыкаться в защите и прямо обозначать потребности"],
 ["Лев","творческий, выразительный и сердечный стиль","проявлять индивидуальность, вдохновлять и создавать","сочетать признание с готовностью слышать обратную связь"],
 ["Дева","аналитический, практичный и улучшающий стиль","замечать детали, настраивать процессы и развивать мастерство","не превращать качество в бесконечную критику и перфекционизм"],
 ["Весы","согласующий, дипломатичный и ориентированный на баланс стиль","договариваться, учитывать взаимность и видеть несколько сторон","не откладывать решение ради внешнего спокойствия"],
 ["Скорпион","интенсивный, исследовательский и сосредоточенный стиль","искать причины, выстраивать доверие и работать с глубиной","не подменять открытость контролем и подозрением"],
 ["Стрелец","широкий, смысловой и исследовательский стиль","расширять кругозор, учиться и искать перспективу","сохранять точность и не обобщать раньше времени"],
 ["Козерог","структурный, стратегический и ориентированный на результат стиль","планировать, брать обязательства и наращивать компетентность","не сводить ценность к достижениям и статусу"],
 ["Водолей","независимый, экспериментальный и коллективный стиль","обновлять подходы, мыслить системно и сотрудничать на равных","сочетать оригинальность с эмоциональной включённостью"],
 ["Рыбы","образный, восприимчивый и сострадательный стиль","воображать, сопереживать и видеть тонкие взаимосвязи","удерживать границы и проверять впечатления фактами"]
];

const HOUSES = [
 ["личность, тело, самопрезентация и начало дел","инициатива, самостоятельность, внешний стиль участия","развивать уверенность без необходимости постоянно доказывать себя"],
 ["личные деньги, имущество, навыки и ценности","ресурсная опора, самоценность и практические приоритеты","различать реальные ресурсы, желания и чувство безопасности"],
 ["обучение, речь, документы, близкое окружение и короткие поездки","информационный обмен, повседневные связи и обучение","проверять сведения и поддерживать ясную коммуникацию"],
 ["дом, семья, корни, недвижимость и приватная жизнь","принадлежность, внутренний фундамент и семейный контекст","создавать опору, не теряя личных границ"],
 ["творчество, романтика, дети, игра и личные проекты","радость, самовыражение, риск творческого проявления","позволять себе создавать без требования немедленного признания"],
 ["работа, обязанности, навыки, режим и повседневная забота о теле","организация труда, полезность и повторяющиеся процессы","выстраивать устойчивый режим и не превращать заботу в чрезмерный контроль"],
 ["партнёрство, брак, договоры, клиенты и открытая конкуренция","взаимность, переговоры и встреча с равным другим","сохранять собственную позицию и учитывать позицию партнёра"],
 ["общие деньги, долги, налоги, наследство, интимность и кризисы","доверие, совместные ресурсы, уязвимость и трансформация","обсуждать условия и границы особенно ясно там, где есть зависимость"],
 ["высшее образование, мировоззрение, право, дальние поездки и публикации","поиск смысла, обучение и расширение картины мира","сопоставлять убеждения с опытом и фактами"],
 ["карьера, статус, призвание, руководство и общественная ответственность","видимая роль, профессиональная репутация и долгосрочные цели","определять успех по собственным критериям, а не только по внешней оценке"],
 ["друзья, сообщества, коллективные проекты и планы","сеть единомышленников, социальные идеалы и будущие задачи","проверять, поддерживает ли группа реальные ценности и взаимность"],
 ["уединение, завершение, внутренние процессы и скрытая работа","восстановление, приватность, воображение и отпускание старого","сочетать отдых и сострадание с ясными границами"]
];

const ASPECTS = {
 "Соединение":["слияние и концентрация двух функций","сферы тесно переплетены: одна может усиливать, окрашивать или затруднять выражение другой","различать потребности обеих функций, чтобы одна не поглощала другую"],
 "Секстиль":["возможность сотрудничества","между функциями есть потенциально удобный канал обмена, который обычно требует инициативы и практики","замечать возможность и превращать её в конкретный шаг"],
 "Квадрат":["напряжение и необходимость действия","задачи двух функций могут сталкиваться по темпу, цели или способу реализации; трение способно развивать навык","назвать конфликт интересов, выбрать приоритет и выработать рабочий порядок"],
 "Трин":["согласованность и естественный поток","функции легче поддерживают друг друга; привычная лёгкость может стать ресурсом, но иногда приводит к пассивности","осознанно применять ресурс, а не считать результат гарантированным"],
 "Квинконс":["необходимость настройки","функции требуют разной логики и не всегда сразу находят общий режим; часто нужна корректировка ожиданий","экспериментировать малыми шагами и пересматривать настройки без драматизации"],
 "Оппозиция":["полярность и взаимное отражение","две функции могут переживаться как противоположные полюса; развитие идёт через признание обеих сторон","искать баланс, диалог и договорённости вместо выбора только одного полюса"]
};

const ROLE = Object.fromEntries(Object.entries(PLANETS).map(([name,v])=>[name,v[0]]));
const fmt = n => Number(n).toFixed(2);
const ASPECT_ANGLES=Object.freeze({"Соединение":0,"Секстиль":60,"Квадрат":90,"Трин":120,"Квинконс":150,"Оппозиция":180});
const signDetail = sign => SIGNS.find(x=>x[0]===sign);
const aspectPair = (a,b,name,orb,kind="Натальный аспект",meta={}) => {
 const g=ASPECTS[name]; if(!g)return null;
 const left=ROLE[a]||"символическая функция "+a, right=ROLE[b]||"символическая функция "+b;
 const tight=Number.isFinite(orb)?(orb<=1?"очень точный":orb<=3?"точный":orb<=5?"умеренный":"широкий"):"не определён";
 const exact=Number.isFinite(meta?.exactAngle)?meta.exactAngle:ASPECT_ANGLES[name];
 const separation=Number.isFinite(meta?.separation)?meta.separation:null;
 const motion=String(meta?.motion||"").toLowerCase();
 const orbChange=Number.isFinite(meta?.orbChangeDegPerDay)?meta.orbChangeDegPerDay:null;
 let phase="";
 if(Number.isFinite(orb)&&orb<=1e-8) phase=" Аспект находится в точном геометрическом контакте; разделение на сходящуюся и расходящуюся фазу в этот момент не применяется.";
 else if(orbChange!==null&&orbChange< -1e-10) phase=" Аспект сходящийся: рассчитанное изменение орбиса показывает его уменьшение.";
 else if(orbChange!==null&&orbChange>1e-10) phase=" Аспект расходящийся: рассчитанное изменение орбиса показывает его увеличение.";
 else if(orbChange!==null) phase=" Изменение орбиса близко к нулю; фазу по текущей скорости однозначно определить нельзя.";
 else if(motion.includes("сход")) phase=" Аспект сходящийся согласно переданной оценке движения.";
 else if(motion.includes("расход")) phase=" Аспект расходящийся согласно переданной оценке движения.";
 else if(meta?.applying===true) phase=" Аспект сходящийся согласно переданному признаку applying.";
 else if(meta?.applying===false) phase=" Аспект расходящийся согласно переданному признаку separating.";
 else if(motion.includes("скорость")||meta?.applying===null) phase=" Фаза не определена: в переданных данных недостаточно сведений о скоростях.";
 if(orbChange!==null) phase+=" Изменение орбиса: "+fmt(Math.abs(orbChange))+"° в сутки "+(orbChange< -1e-10?"в сторону уменьшения.":orbChange>1e-10?"в сторону увеличения.":"; сейчас изменение близко к нулю.");
 return Object.freeze({a,b,name,orb,exactAngle:exact,separation,precision:tight,motion:meta?.motion??null,orbChangeDegPerDay:Number.isFinite(meta?.orbChangeDegPerDay)?meta.orbChangeDegPerDay:null,heading:a+" — "+name+" — "+b,
  text:kind+": "+a+" ("+left+") взаимодействует с "+b+" ("+right+"). Аспект описывает "+g[0]+". "+g[1]+". Точный угол аспекта — "+fmt(exact)+"°"+(separation===null?"":", рассчитанное расстояние — "+fmt(separation)+"°")+"; орбис "+fmt(orb)+"° — "+tight+". Чем меньше орбис, тем точнее геометрическое совпадение."+phase+" Практический фокус: "+g[2]+". Это символическая модель, а не неизбежное событие."});
};

export function interpretDetailedPlacements({positions={},cusps=[]}={}) {
 return Object.entries(positions).filter(([name,p])=>PLANETS[name]&&Number.isFinite(p?.longitude)).map(([planet,p])=>{
  const z=zodiacPosition(p.longitude), s=signDetail(z.sign), hasCurrentCusps=Array.isArray(cusps)&&cusps.length===12&&cusps.every(Number.isFinite), house=hasCurrentCusps?houseOfLongitude(p.longitude,cusps):(Number.isInteger(p.house)?p.house:null), h=Number.isInteger(house)&&house>=1&&house<=12?HOUSES[house-1]:null, meanings=PLANETS[planet];
  const retro=p.retrograde===true;
  const speed=Number.isFinite(p.speed)?p.speed:null;
  return Object.freeze({planet,sign:z.sign,degree:z.degree,minute:z.minute,formatted:z.formatted,longitude:p.longitude,house,retrograde:retro,speed,
   text:planet+" отвечает за темы: "+meanings[0]+". В знаке "+z.sign+" это выражается через "+s[1]+": ресурс — "+s[2]+", зона внимания — "+s[3]+". "+
    (h?"В "+house+"-м доме это проявляется в области «"+h[0]+"». Смысл дома: "+h[1]+". Практический вопрос: "+h[2]+".":"Дом не указан: трактовка ограничена планетой и знаком; дома не додумываются без надёжных куспидов.")+
    (retro?" В расчёте объект ретроградный: в астрологической традиции это часто читают как более пересматриваемый или внутренне направленный способ выражения функции; астрономически ретроградность здесь означает видимое обратное движение по долготе, а не физическое движение планеты назад.":" В расчёте объект имеет прямое видимое движение по эклиптической долготе.")+
    (speed===null?"":" Расчётная скорость по эклиптической долготе: "+fmt(speed)+"° в сутки; это моментальная скорость модели, а не постоянная величина.")+
    " Возможный ресурс: "+meanings[1]+". Что полезно отслеживать: "+meanings[2]+".",
   planetMeaning:meanings[0],signMeaning:s[1],houseMeaning:h?.[1]||null});
 });
}

function houseOfLongitude(longitude,cusps){
 const n=((longitude%360)+360)%360;
 for(let i=0;i<12;i++){const start=((cusps[i]%360)+360)%360,end=((cusps[(i+1)%12]%360)+360)%360,span=(end-start+360)%360,offset=(n-start+360)%360;if(offset<span||(i===11&&Math.abs(offset-span)<1e-9))return i+1;}
 return null;
}

export function interpretDetailedAspects(aspects=[],kind="Натальный аспект",context={}){
 const positions=context?.positions&&typeof context.positions==="object"&&!Array.isArray(context.positions)?context.positions:{};
 const cusps=Array.isArray(context?.cusps)&&context.cusps.length===12&&context.cusps.every(Number.isFinite)?context.cusps:[];
 const dignityMap=new Map(interpretTraditionalDignities({positions,sect:context?.sect??null}).map(x=>[x.planet,x]));
 const ruler=interpretChartRuler({ascendant:context?.ascendant,positions,cusps});
 return aspects.map(a=>{
  const item=aspectPair(a.a||a.planetA||a.transitPlanet,a.b||a.planetB||a.natalPlanet,a.name,a.orb,kind,a);
  if(!item||!Object.keys(positions).length)return item;
  const describe=name=>{
   const p=positions[name];
   if(!p||!Number.isFinite(p.longitude))return name+": положение отсутствует в переданных данных";
   const sign=zodiacPosition(p.longitude).sign;
   const house=cusps.length===12?houseOfLongitude(p.longitude,cusps):(Number.isInteger(p.house)?p.house:null);
   const dignity=dignityMap.get(name);
   return name+": "+sign+(house?" · "+house+"-й дом":" · дом не определён")+(dignity?" · "+dignity.state:" · достоинство не рассчитано");
  };
  const names=[item.a,item.b];
  const rulerNote=ruler?(names.includes(ruler.ruler)?"Участник аспекта — управитель Ascendant ("+ruler.ruler+").":"Управитель Ascendant ("+ruler.ruler+") не является участником этой пары."):"Управитель Ascendant не определён: Ascendant не передан.";
  const contextText="Контекст карты: "+describe(item.a)+"; "+describe(item.b)+". "+rulerNote+" Знак, дом и достоинство добавляют контекст, но не меняют рассчитанные угол и орбис.";
  return Object.freeze({...item,chartContext:contextText,text:item.text+" "+contextText});
 }).filter(Boolean);
}

export function interpretSynastryDetails({interAspects=[],aInB=[],bInA=[],positionsA={},positionsB={},cuspsA=[],cuspsB=[],ascendantA=null,ascendantB=null,sectA=null,sectB=null}={}) {
 const dignityA=new Map(interpretTraditionalDignities({positions:positionsA,sect:sectA}).map(x=>[x.planet,x]));
 const dignityB=new Map(interpretTraditionalDignities({positions:positionsB,sect:sectB}).map(x=>[x.planet,x]));
 const rulerA=interpretChartRuler({ascendant:ascendantA,positions:positionsA,cusps:cuspsA});
 const rulerB=interpretChartRuler({ascendant:ascendantB,positions:positionsB,cusps:cuspsB});
 const describe=(name,item,cusps)=>!item||!Number.isFinite(item.longitude)?name+": положение отсутствует":name+": "+zodiacPosition(item.longitude).sign+(Number.isInteger(item.house)?" · "+item.house+"-й дом":(cusps.length===12?(houseOfLongitude(item.longitude,cusps)? " · "+houseOfLongitude(item.longitude,cusps)+"-й дом":" · дом не определён"):" · дом не определён"));
 const aspects=interAspects.map(a=>{
  const item=aspectPair(a.planetA,a.planetB,a.name,a.orb,"Межкарточная связь",a);if(!item)return null;
  const da=dignityA.get(a.planetA),db=dignityB.get(a.planetB);
  const context="Контекст двух карт: карта A — "+describe(a.planetA,positionsA[a.planetA],cuspsA)+"; карта B — "+describe(a.planetB,positionsB[a.planetB],cuspsB)+". "+(da?"Достоинство в карте A: "+da.state+". ":"")+(db?"Достоинство в карте B: "+db.state+". ":"")+(rulerA?"Управитель Ascendant карты A — "+rulerA.ruler+". ":"Управитель Ascendant карты A не определён. ")+(rulerB?"Управитель Ascendant карты B — "+rulerB.ruler+".":"Управитель Ascendant карты B не определён.")+" Положения относятся к разным картам и не смешиваются.";
  return Object.freeze({...item,chartContext:context,text:item.text+" "+context});
 }).filter(Boolean);
 const overlay=(items,source,target)=>items.map(item=>{
  const p=PLANETS[item.planet],h=Number.isInteger(item.house)?HOUSES[item.house-1]:null;
  return Object.freeze({planet:item.planet,house:item.house,source,target,text:source+" («"+item.planet+"»: "+(p?.[0]||"символическая функция")+") попадает в "+(h?item.house+"-й дом карты "+target+" — "+h[0]:"неопределённый дом карты "+target)+". В символическом чтении это показывает, в какой сфере жизни владельца принимающей карты может особенно заметно ощущаться тема этой планеты. "+(h?h[1]+". Вопрос для обсуждения: "+h[2]+".":"Без достоверных куспидов домовой слой не интерпретируется.")});
 });
 const byAspect=Object.groupBy?Object.groupBy(aspects,a=>a.name):aspects.reduce((o,a)=>((o[a.name]??=[]).push(a),o),{});
 const summary=Object.entries(byAspect).map(([name,list])=>name+": "+list.length+" межкарточных связей; наиболее точная — "+list.slice().sort((a,b)=>a.orb-b.orb)[0].heading+" (орбис "+fmt(list.slice().sort((a,b)=>a.orb-b.orb)[0].orb)+"°).");
 return Object.freeze({aspects:Object.freeze(aspects),aInB:Object.freeze(overlay(aInB,"Карта A","B")),bInA:Object.freeze(overlay(bInA,"Карта B","A")),summary:Object.freeze(summary),note:"Синастрия описывает символические темы взаимодействия двух карт. Контекст положения и достоинства каждой планеты читается в её собственной карте; отсутствующие дома и углы не додумываются. Она не вычисляет вероятность брака, верность, безопасность, качество или неизбежность отношений; реальное взаимодействие определяется людьми и обстоятельствами."});
}

export function interpretTransitDetails({positions={},aspects=[],natalPositions={},cusps=[],transitCusps=cusps,natalCusps=cusps,ascendant=null,sect=null}={}) {
 const placements=interpretDetailedPlacements({positions,cusps:transitCusps});
 const natalDignities=new Map(interpretTraditionalDignities({positions:natalPositions,sect}).map(x=>[x.planet,x]));
 const chartRuler=interpretChartRuler({ascendant,positions:natalPositions,cusps:natalCusps});
 const describe=(name,item,houseCusps=[])=>{
  if(!item||!Number.isFinite(item.longitude))return name+": положение отсутствует в переданных данных";
  const sign=zodiacPosition(item.longitude).sign;
  const house=Number.isInteger(item.house)?item.house:houseOfLongitude(item.longitude,houseCusps);
  return name+": "+sign+(house?" · "+house+"-й дом":" · дом не определён");
 };
 const interpretedAspects=aspects.map(a=>{
  const g=ASPECTS[a.name];if(!g)return null;
  const transit=ROLE[a.transitPlanet]||a.transitPlanet,natal=ROLE[a.natalPlanet]||a.natalPlanet;
  const phase=Number.isFinite(a.orb)&&a.orb<=1e-8
   ?"находится в точном геометрическом контакте"
   :a.motion==="сходящийся"?"сходится к точному аспекту"
   :a.motion==="расходящийся"?"расходится после точного аспекта"
   :"находится близко к точному аспекту";
  const natalDignity=natalDignities.get(a.natalPlanet);
  const rulerNote=chartRuler?(chartRuler.ruler===a.natalPlanet?"Натальная планета — управитель Ascendant ("+chartRuler.ruler+").":"Управитель Ascendant — "+chartRuler.ruler+"."):"Управитель Ascendant не определён: исходный Ascendant не передан.";
  const context="Контекст: транзитная "+describe(a.transitPlanet,positions[a.transitPlanet],transitCusps)+"; натальная "+describe(a.natalPlanet,natalPositions[a.natalPlanet],natalCusps)+". "+(natalDignity?"Эссенциальное состояние натальной планеты: "+natalDignity.state+". ":"")+rulerNote+" Контекст не меняет рассчитанные угол и орбис.";
  const motionNote=a.motion?" Движение транзитной планеты в момент контакта: "+a.motion+"; это характеристика движения, а не фаза сходящегося/расходящегося аспекта.":"";
  return Object.freeze({...a,heading:"Точный транзитный контакт · "+a.transitPlanet+" — "+a.name+" — "+a.natalPlanet,chartContext:context,
   text:"Транзитная "+a.transitPlanet+" ("+transit+") образует "+a.name.toLowerCase()+" с натальной "+a.natalPlanet+" ("+natal+"). "+g[1]+". Сейчас аспект "+phase+"; текущий орбис "+fmt(a.orb)+"° при точном угле "+fmt(a.exactAngle)+"°."+motionNote+" "+context+" В символической практике транзит рассматривают как временный повод обратить внимание на взаимодействие этих тем, а не как обещание конкретного события. Полезный фокус: "+g[2]+"."});
 }).filter(Boolean);
 return Object.freeze({placements:Object.freeze(placements),aspects:Object.freeze(interpretedAspects),note:"Транзит показывает геометрию выбранного момента относительно фиксированных натальных долгот. Контекст домов транзитных и натальных положений берётся из соответствующих карт; отсутствующие данные не подменяются. Для сроков точных проходов используйте календарь контактов; один момент не описывает весь период."});
}

export function interpretTimingPlacements({type="Прогрессивное",positions={},cusps=[],aspects=[]}={}) {
 const placements=interpretDetailedPlacements({positions,cusps}).map(p=>Object.freeze({...p,text:type+" положение "+p.planet+": "+p.text+" Сравнивайте его с натальным положением и реальными обстоятельствами; это не календарное предсказание."}));
 return Object.freeze({placements:Object.freeze(placements),aspects:Object.freeze(interpretDetailedAspects(aspects,type+" аспект")),note:"Временные техники требуют отдельной методики и не должны смешиваться с транзитами. Их символические значения не гарантируют событий."});
}

export const DETAILED_INTERPRETATION_COVERAGE=Object.freeze({
 planets:Object.freeze(Object.keys(PLANETS)), signs:Object.freeze(SIGNS.map(x=>x[0])),
 houses:Object.freeze(HOUSES.length), aspects:Object.freeze(Object.keys(ASPECTS))
});

const ANGLES = Object.freeze({
 Ascendant:["восходящий знак, первое включение в ситуацию, способ начинать и предъявлять себя","Какой стиль поведения помогает входить в новые обстоятельства осознанно?"],
 Descendant:["ось партнёрства, договоров и качеств, которые встречаются через другого человека","Какие качества важно признавать в партнёре, сохраняя собственную субъектность?"],
 MC:["общественная роль, профессиональное направление, видимая ответственность и цели","Какую роль человек хочет занимать и за что готов отвечать публично?"],
 IC:["внутренний фундамент, дом, корни, приватность и чувство принадлежности","Какая опора нужна, чтобы сохранять устойчивость вне внешних достижений?"]
});
export function interpretDetailedAngles({ascendant,descendant,midheaven,imumCoeli}={}) {
 const values={Ascendant:ascendant,Descendant:descendant,MC:midheaven,IC:imumCoeli};
 return Object.entries(values).filter(([name,value])=>Number.isFinite(value)).map(([name,value])=>{
  const z=zodiacPosition(value),s=signDetail(z.sign),meaning=ANGLES[name];
  return Object.freeze({angle:name,longitude:value,sign:z.sign,formatted:z.formatted,
   text:name+" — "+meaning[0]+". В знаке "+z.sign+" этот угол окрашен через "+s[1]+": "+s[2]+". Зона осознанной настройки: "+s[3]+". Вопрос для самостоятельного исследования: "+meaning[1]});
 });
}
export function interpretHouseCusps(cusps=[]) {
 if(!Array.isArray(cusps)||cusps.length!==12||cusps.some(v=>!Number.isFinite(v)))return Object.freeze([]);
 return Object.freeze(cusps.map((value,index)=>{
  const z=zodiacPosition(value),s=signDetail(z.sign),h=HOUSES[index];
  return Object.freeze({house:index+1,longitude:value,sign:z.sign,formatted:z.formatted,
   text:(index+1)+"-й дом — "+h[0]+". Куспид в знаке "+z.sign+" задаёт символический стиль "+s[1]+". Ресурс: "+s[2]+". Зона внимания: "+s[3]+". Сам знак куспида не определяет события и не заменяет анализ управителя дома."});
 }));
}

const TRADITIONAL_RULERS=Object.freeze({Овен:"Марс",Телец:"Венера",Близнецы:"Меркурий",Рак:"Луна",Лев:"Солнце",Дева:"Меркурий",Весы:"Венера",Скорпион:"Марс",Стрелец:"Юпитер",Козерог:"Сатурн",Водолей:"Сатурн",Рыбы:"Юпитер"});
const TRADITIONAL_DOMICILES=Object.freeze({
 Солнце:["Лев"],Луна:["Рак"],Меркурий:["Близнецы","Дева"],Венера:["Телец","Весы"],
 Марс:["Овен","Скорпион"],Юпитер:["Стрелец","Рыбы"],Сатурн:["Козерог","Водолей"]
});
const TRADITIONAL_DETRIMENTS=Object.freeze({
 Солнце:["Водолей"],Луна:["Козерог"],Меркурий:["Стрелец","Рыбы"],Венера:["Овен","Скорпион"],
 Марс:["Весы","Телец"],Юпитер:["Близнецы","Дева"],Сатурн:["Рак","Лев"]
});
const EXALTATIONS=Object.freeze({
 Солнце:"Овен",Луна:"Телец",Меркурий:"Дева",Венера:"Рыбы",Марс:"Козерог",Юпитер:"Рак",Сатурн:"Весы"
});
const oppositeSign=Object.freeze({Овен:"Весы",Телец:"Скорпион",Близнецы:"Стрелец",Рак:"Козерог",Лев:"Водолей",Дева:"Рыбы",Весы:"Овен",Скорпион:"Телец",Стрелец:"Близнецы",Козерог:"Рак",Водолей:"Лев",Рыбы:"Дева"});
const TRIPLICITY_RULERS=Object.freeze({
 Огонь:{day:"Солнце",night:"Юпитер",participating:"Сатурн"},
 Земля:{day:"Венера",night:"Луна",participating:"Марс"},
 Воздух:{day:"Сатурн",night:"Меркурий",participating:"Юпитер"},
 Вода:{day:"Венера",night:"Марс",participating:"Луна"}
});
const SIGN_ELEMENTS=Object.freeze(["Огонь","Земля","Воздух","Вода","Огонь","Земля","Воздух","Вода","Огонь","Земля","Воздух","Вода"]);
const EGYPTIAN_TERMS=Object.freeze([
 [[0,6,"Юпитер"],[6,14,"Венера"],[14,21,"Меркурий"],[21,26,"Марс"],[26,30,"Сатурн"]],
 [[0,8,"Венера"],[8,14,"Меркурий"],[14,22,"Юпитер"],[22,27,"Сатурн"],[27,30,"Марс"]],
 [[0,7,"Меркурий"],[7,14,"Юпитер"],[14,21,"Венера"],[21,25,"Марс"],[25,30,"Сатурн"]],
 [[0,7,"Марс"],[7,13,"Венера"],[13,19,"Меркурий"],[19,26,"Юпитер"],[26,30,"Сатурн"]],
 [[0,6,"Юпитер"],[6,11,"Венера"],[11,18,"Сатурн"],[18,24,"Меркурий"],[24,30,"Марс"]],
 [[0,7,"Меркурий"],[7,17,"Венера"],[17,21,"Юпитер"],[21,28,"Марс"],[28,30,"Сатурн"]],
 [[0,6,"Сатурн"],[6,14,"Меркурий"],[14,21,"Юпитер"],[21,28,"Венера"],[28,30,"Марс"]],
 [[0,7,"Марс"],[7,11,"Венера"],[11,19,"Меркурий"],[19,24,"Юпитер"],[24,30,"Сатурн"]],
 [[0,12,"Юпитер"],[12,17,"Венера"],[17,21,"Меркурий"],[21,26,"Сатурн"],[26,30,"Марс"]],
 [[0,7,"Меркурий"],[7,14,"Юпитер"],[14,22,"Венера"],[22,26,"Сатурн"],[26,30,"Марс"]],
 [[0,7,"Меркурий"],[7,13,"Венера"],[13,20,"Юпитер"],[20,25,"Марс"],[25,30,"Сатурн"]],
 [[0,12,"Венера"],[12,16,"Юпитер"],[16,19,"Меркурий"],[19,28,"Марс"],[28,30,"Сатурн"]]
]);
const CHALDEAN_FACES=Object.freeze([
 ["Марс","Солнце","Венера"],["Меркурий","Луна","Сатурн"],["Юпитер","Марс","Солнце"],["Венера","Меркурий","Луна"],
 ["Сатурн","Юпитер","Марс"],["Солнце","Венера","Меркурий"],["Луна","Сатурн","Юпитер"],["Марс","Солнце","Венера"],
 ["Меркурий","Луна","Сатурн"],["Юпитер","Марс","Солнце"],["Венера","Меркурий","Луна"],["Сатурн","Юпитер","Марс"]
]);
export function interpretTraditionalDignities({positions={},sect=null}={}) {
 return Object.entries(positions).filter(([planet,p])=>Object.hasOwn(EXALTATIONS,planet)&&Number.isFinite(p?.longitude)).map(([planet,p])=>{
  const z=zodiacPosition(p.longitude),sign=z.sign,homes=TRADITIONAL_DOMICILES[planet],detriments=TRADITIONAL_DETRIMENTS[planet],exalt=EXALTATIONS[planet],fall=oppositeSign[exalt];
  const statuses=[];if(homes.includes(sign))statuses.push("обитель");if(sign===exalt)statuses.push("экзальтация");if(detriments.includes(sign))statuses.push("изгнание");if(sign===fall)statuses.push("падение");
  const state=statuses.length?statuses.join(" и "):"без одной из четырёх основных эссенциальных достоинств в этой схеме";
  const signIndex=zodiacPosition(p.longitude).signIndex,element=SIGN_ELEMENTS[signIndex],trip=TRIPLICITY_RULERS[element];
  const tripRuler=sect==="day"?trip.day:sect==="night"?trip.night:null;
  const term=EGYPTIAN_TERMS[signIndex].find(([from,to])=>z.degree+z.minute/60>=from&&(z.degree+z.minute/60)<to);
  const face=CHALDEAN_FACES[signIndex][Math.min(2,Math.floor((z.degree+z.minute/60)/10))];
  const modifiers=[];
  if(tripRuler===planet)modifiers.push("управитель "+(sect==="day"?"дневного":"ночного")+" триплицитета стихии "+element);
  if(trip.participating===planet)modifiers.push("участвующий управитель триплицитета стихии "+element);
  if(term?.[2]===planet)modifiers.push("управитель египетского терма");
  if(face===planet)modifiers.push("управитель декана в халдейском порядке");
  const termText=term?"Терм "+fmt(term[0])+"–"+fmt(term[1])+"° управляется "+term[2]+".":"Терм не определён.";
  const tripText="Стихия знака — "+element+"; дневной управитель триплицитета — "+trip.day+", ночной — "+trip.night+", участвующий — "+trip.participating+"."+(tripRuler?" Для "+(sect==="day"?"дневной":"ночной")+" карты учитывается "+tripRuler+".":" Сект карты не определён, поэтому дневной/ночной управитель не выбирается.");
  return Object.freeze({planet,sign,state,modifiers:Object.freeze(modifiers),triplicity:tripText,term:termText,face:"Декан "+(Math.floor((z.degree+z.minute/60)/10)+1)+" в знаке управляется "+face+".",
   text:planet+" в "+sign+" ("+z.formatted+"): по традиционной схеме семи планет статус — «"+state+"»."+
    " Обитель означает знак управления планетой, экзальтация — знак её традиционного возвышения, изгнание — знак напротив обители, падение — знак напротив экзальтации."+
    " "+tripText+" "+termText+" "+ "Декан: "+face+". "+
    (modifiers.length?"Дополнительные достоинства: "+modifiers.join("; ")+".":"В этой позиции планета не управляет своим триплицитетом, термом или деканом по указанным таблицам.")+
    " Использованы египетские термы и халдейская последовательность деканов; это одна традиционная доктринальная система, а не измерение физической силы планеты или оценка человека."});
 });
}


/** Directed reception by traditional dignity; aspects are evaluated separately. */
export function interpretTraditionalReceptions({positions={},sect=null}={}) {
 const available=Object.fromEntries(Object.entries(positions).filter(([name,p])=>Object.hasOwn(TRADITIONAL_DOMICILES,name)&&Number.isFinite(p?.longitude)));
 const receptions=[],names=Object.keys(available);
 for(const guest of names)for(const host of names){
  if(guest===host)continue;
  const z=zodiacPosition(available[guest].longitude),sign=z.sign,idx=z.signIndex,degree=z.degree+z.minute/60,dignities=[];
  if(TRADITIONAL_DOMICILES[host].includes(sign))dignities.push("обитель");
  if(EXALTATIONS[host]===sign)dignities.push("экзальтация");
  const trip=TRIPLICITY_RULERS[SIGN_ELEMENTS[idx]];
  if(sect==="day"&&trip.day===host)dignities.push("дневной триплицитет");
  if(sect==="night"&&trip.night===host)dignities.push("ночной триплицитет");
  const term=EGYPTIAN_TERMS[idx].find(([from,to])=>degree>=from&&degree<to);
  if(term?.[2]===host)dignities.push("египетский терм");
  const face=CHALDEAN_FACES[idx][Math.min(2,Math.floor(degree/10))];
  if(face===host)dignities.push("халдейский декан");
  if(dignities.length)receptions.push(Object.freeze({host,guest,sign,degree:Number(degree.toFixed(4)),dignities:Object.freeze(dignities),
   text:host+" принимает "+guest+": "+guest+" находится в "+sign+", где "+host+" обладает достоинством («"+dignities.join(", ")+"»). Это рецепция по достоинству; наличие и качество аспекта оцениваются отдельно."}));
 }
 const mutual=[];
 for(const r of receptions){if(r.host>=r.guest)continue;const reverse=receptions.find(x=>x.host===r.guest&&x.guest===r.host);if(reverse)mutual.push(Object.freeze({a:r.host,b:r.guest,first:r.dignities,second:reverse.dignities,text:"Взаимная рецепция: "+r.host+" принимает "+r.guest+" по "+r.dignities.join(", ")+", а "+r.guest+" принимает "+r.host+" по "+reverse.dignities.join(", ")+". Реализация связи зависит также от аспектов и контекста карты."}));}
 return Object.freeze({receptions:Object.freeze(receptions),mutual:Object.freeze(mutual),note:"Рецепция направлена от принимающей планеты к принимаемой. Учтены обитель, экзальтация, египетские термы, халдейские деканы и триплицитет при известном секте. Аспект между планетами не подразумевается."});
}

/**
 * Traditional seven-planet dispositor chains and domicile mutual receptions.
 * Outer planets and hypothetical points are deliberately excluded from rulership.
 */
export function interpretDispositorChains({positions={}}={}) {
 const available=Object.fromEntries(Object.entries(positions).filter(([name,p])=>
  Object.hasOwn(TRADITIONAL_DOMICILES,name)&&Number.isFinite(p?.longitude)
 ));
 const chains=Object.entries(available).map(([origin])=>{
  const path=[],seen=new Map();let current=origin,status="incomplete";
  while(current&&Object.hasOwn(available,current)){
   if(seen.has(current)){status="cycle";break;}
   seen.set(current,path.length);
   const p=available[current],sign=zodiacPosition(p.longitude).sign,ruler=TRADITIONAL_RULERS[sign];
   path.push(Object.freeze({planet:current,sign,ruler}));
   if(ruler===current){status="domicile";break;}
   if(!Object.hasOwn(available,ruler)){status="missing";break;}
   current=ruler;
  }
  if(status==="cycle")path.push(Object.freeze({cycleStart:seen.get(current),cyclePlanet:current}));
  return Object.freeze({origin,path:Object.freeze(path),status,
   text:status==="domicile"?"Цепочка заканчивается на "+current+": планета находится в собственной обители.":status==="cycle"?"Обнаружен замкнутый цикл диспозиторов; повтор начинается с "+current+".": "Цепочка прервана: положение следующего диспозитора отсутствует в рассчитанных данных."});
 });
 const receptions=[];
 const names=Object.keys(available);
 for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){
  const a=names[i],b=names[j],za=zodiacPosition(available[a].longitude).sign,zb=zodiacPosition(available[b].longitude).sign;
  if(TRADITIONAL_RULERS[za]===b&&TRADITIONAL_RULERS[zb]===a){
   receptions.push(Object.freeze({a,b,signA:za,signB:zb,type:"взаимная рецепция по обители",
    text:a+" находится в "+za+" — обители "+b+"; "+b+" находится в "+zb+" — обители "+a+". В традиционной схеме это взаимная рецепция по обители. Она описывает символическую взаимную поддержку функций, но сама по себе не отменяет напряжённые аспекты или другие условия карты."}));
  }
 }
 return Object.freeze({chains:Object.freeze(chains),receptions:Object.freeze(receptions),
  note:"Использованы семь традиционных управителей. Уран, Нептун и Плутон не заменяют классических управителей знаков; цепочки не продолжаются через отсутствующие положения. Взаимная рецепция здесь означает только обмен обителями, без смешения с рецепцией по экзальтации."});
}

export function interpretChartRuler({ascendant,positions={},cusps=[]}={}) {
 if(!Number.isFinite(ascendant))return null;
 const sign=zodiacPosition(ascendant).sign,ruler=TRADITIONAL_RULERS[sign],item=positions[ruler];
 if(!item||!Number.isFinite(item.longitude))return Object.freeze({sign,ruler,text:"Восходящий знак "+sign+"; традиционный управитель карты — "+ruler+". Его положение не передано, поэтому знак, дом и аспекты управителя не интерпретируются."});
 const z=zodiacPosition(item.longitude),house=houseOfLongitude(item.longitude,cusps),h=house?HOUSES[house-1]:null;
 return Object.freeze({sign,ruler,planetSign:z.sign,house,text:"Управитель карты (Ascendant): знак восхода "+sign+" традиционно управляется "+ruler+". "+ruler+" расположен в "+z.sign+(house?", "+house+"-м доме ("+h[0]+")":"; дом не определён")+". В символическом синтезе это связывает способ входить в жизнь с темами "+PLANETS[ruler][0]+". Для целостного чтения далее учитываются достоинства и аспекты управителя; само положение не задаёт судьбу."});
}

export function interpretProgressionAspects(aspects=[]) {
 return Object.freeze(aspects.map(a=>aspectPair(a.progressedPlanet,a.natalPlanet,a.name,a.orb,"Прогрессивная связь",a)).filter(Boolean));
}

/**
 * Addressed readings for zodiacal OA/OD directions to the horizon angles.
 * Every sentence is derived from the exact calculated promissor/angle pair.
 */
export function interpretHorizonAngleDirections(directions=[]) {
 return Object.freeze(directions.map(d=>{
  const p=ROLE[d.promissor]||("символическая точка "+d.promissor);
  const target=d.significator==="ASC"?"Асцендент — восходящий угол, связанный с началом действия и способом проявления.":"Десцендент — заходящий угол, связанный с партнёрствами и встречей с другим.";
  const coordinate=d.coordinate==="OA"?"косое восхождение (OA)":"косое нисхождение (OD)";
  const boundary=d.arcSignAmbiguous?" Дуга находится ровно на границе 180°: математический знак направления неоднозначен, поэтому прямая/обратная конвенция не назначается.":d.arcBoundary==="conjunction"?" Дуга равна нулю: промиссор и сигнификатор совпадают по используемой координате.":"";
  const heading=d.promissor+" → "+d.significator+" · "+d.coordinate;
  const sourceLabel=d.promissorSource==="angle"?"натальный угол":"натальный объект";
  const text="Горизонтальная первичная дирекция: "+d.promissor+" ("+sourceLabel+"; "+p+") направляется к "+d.significator+". Для этой пары использована координата "+coordinate+"; экваториальное прямое восхождение промиссора — "+fmt(d.rightAscension)+"°, склонение — "+fmt(d.declination)+"°, асценсионная разность AD — "+fmt(d.ascensionalDifference)+"°. Косая координата промиссора — "+fmt(d.obliqueCoordinate)+"°, координата натального угла — "+fmt(d.natalAngleCoordinate)+"°. Знаковая дуга — "+fmt(d.arc)+"°, движение — "+d.motion+", возраст по ключу "+d.key+" — "+fmt(d.ageYears)+" лет; расчётная дата — "+String(d.date).slice(0,10)+". "+target+" Символически эта конкретная пара связывает функции "+d.promissor+" с темами угла; это повод исследовать соответствующую тему карты, а не обещание события."+boundary+" Метод ограничен зодиакальными OA/OD и не является полной системой Плацидуса или mundane/under-the-pole дирекциями.";
  return Object.freeze({...d,heading,text});
 }));
}

export function interpretMeridianDirections(directions=[]) {
 return Object.freeze(directions.map(d=>{
  const p=ROLE[d.promissor]||("символическая точка "+d.promissor),s=ROLE[d.significator]||("угол или точка "+d.significator);
  return Object.freeze({...d,heading:d.promissor+" → "+d.significator,
   text:"Меридианная первичная дирекция: "+d.promissor+" ("+p+") направляется к "+d.significator+" ("+s+"). Рассчитанная дуга — "+fmt(d.arc)+"°, возраст по выбранному ключу — "+fmt(d.ageYears)+" лет; направление — "+d.motion+". В рамках этого ограниченного метода событие фиксирует геометрическое соответствие промиссора и MC/IC, а не обещает конкретное событие. Символически можно исследовать, как темы "+d.promissor+" соотносятся с общественной ролью, целями и внутренним основанием карты. Метод не равен полной системе первичных дирекций Плацидуса."});
 }));
}

export function detectAspectConfigurations(aspects=[]) {
 const pairs=new Map(),names=new Set();
 for(const a of aspects){if(!a||!ASPECTS[a.name]||!a.a||!a.b)continue;const key=[a.a,a.b].sort().join("|");pairs.set(key,a.name);names.add(a.a);names.add(a.b);}
 const has=(a,b,type)=>pairs.get([a,b].sort().join("|"))===type;
 const list=[...names].sort(),found=new Map();
 const add=(type,items,description)=>{const planets=[...items].sort(),key=type+":"+planets.join("|");if(!found.has(key))found.set(key,Object.freeze({type,planets:Object.freeze(planets),text:description+" Учитываются только переданные аспекты и их орбисы; конфигурация не является прогнозом."}));};
 for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)for(let k=j+1;k<list.length;k++){
  const triple=[list[i],list[j],list[k]];
  if(triple.every((a,x)=>triple.slice(x+1).every(b=>has(a,b,"Трин"))))add("Большой трин",triple,"Большой трин связывает три функции взаимными тринами. Его трактуют как согласованный поток ресурсов; важно не полагаться только на лёгкость и переводить возможности в действия.");
  for(let apex=0;apex<3;apex++){
   const point=triple[apex],base=triple.filter((_,n)=>n!==apex),[a,b]=base;
   if(has(a,b,"Оппозиция")&&has(a,point,"Квадрат")&&has(b,point,"Квадрат"))add("Тау-квадрат",triple,"Тау-квадрат объединяет оппозицию "+a+"—"+b+" и квадраты к "+point+". В символическом чтении это концентрированное напряжение между тремя функциями и необходимость искать конструктивный выход.");
   if(has(a,b,"Секстиль")&&has(a,point,"Квинконс")&&has(b,point,"Квинконс"))add("Йод",triple,"Йод образован секстилем "+a+"—"+b+" и квинконсами к "+point+". В символической традиции это фигура настройки и необходимости согласовывать разные способы действия.");
  }
 }
 for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)for(let k=j+1;k<list.length;k++)for(let m=k+1;m<list.length;m++){
  const quad=[list[i],list[j],list[k],list[m]];
  const pairings=[[[quad[0],quad[1]],[quad[2],quad[3]]],[[quad[0],quad[2]],[quad[1],quad[3]]],[[quad[0],quad[3]],[quad[1],quad[2]]]];
  const isCross=pairings.some(([[a,b],[c,d]])=>has(a,b,"Оппозиция")&&has(c,d,"Оппозиция")&&[ [a,c],[a,d],[b,c],[b,d] ].every(([x,y])=>has(x,y,"Квадрат")));
  if(isCross)add("Большой крест",quad,"Большой крест соединяет две оппозиции и четыре квадрата между четырьмя функциями. Символически он подчёркивает необходимость распределять усилия и удерживать несколько требований одновременно.");
 }
 return Object.freeze([...found.values()]);
}

export function interpretHouseRulers({cusps=[],positions={}}={}) {
 if(!Array.isArray(cusps)||cusps.length!==12||cusps.some(v=>!Number.isFinite(v)))return Object.freeze([]);
 return Object.freeze(cusps.map((longitude,index)=>{
  const house=index+1,z=zodiacPosition(longitude),ruler=TRADITIONAL_RULERS[z.sign],p=positions[ruler],topic=HOUSES[index][0];
  if(!p||!Number.isFinite(p.longitude))return Object.freeze({house,sign:z.sign,ruler,text:house+"-й дом ("+topic+") начинается в "+z.sign+". Традиционный управитель — "+ruler+", но его положение не передано; цепочка управления не додумывается."});
  const rz=zodiacPosition(p.longitude),rulerHouse=houseOfLongitude(p.longitude,cusps);
  const chain=[],seen=new Set();let current=ruler,chainStatus="incomplete";
  while(current&&Object.hasOwn(TRADITIONAL_DOMICILES,current)&&positions[current]&&Number.isFinite(positions[current].longitude)){
   if(seen.has(current)){chainStatus="cycle";break;} seen.add(current);
   const currentSign=zodiacPosition(positions[current].longitude).sign,next=TRADITIONAL_RULERS[currentSign];
   chain.push(Object.freeze({planet:current,sign:currentSign,ruler:next}));
   if(next===current){chainStatus="domicile";break;}
   if(!positions[next]||!Number.isFinite(positions[next].longitude)){chainStatus="missing";break;}
   current=next;
  }
  return Object.freeze({house,sign:z.sign,formatted:z.formatted,ruler,rulerSign:rz.sign,rulerHouse,dispositorChain:Object.freeze(chain),dispositorStatus:chainStatus,
   text:house+"-й дом — "+topic+". Куспид находится в "+z.sign+", поэтому в традиционной схеме управитель дома — "+ruler+". "+ruler+" расположен в "+rz.sign+(rulerHouse?", "+rulerHouse+"-м доме":"; дом управителя не определён")+". Цепочка диспозиторов управителя: "+(chain.length?chain.map(step=>step.planet+" в "+step.sign+" → "+step.ruler).join(" · "):"не определена")+". Это связывает темы "+topic+" с темами "+PLANETS[ruler][0]+". Для синтеза важно также читать достоинства, рецепции и аспекты управителя; одно положение не обещает конкретное событие."});
 }));
}

/** Cross-factor synthesis from calculated traditional chart facts only. */
export function synthesizeTraditionalChart({ascendant,positions={},cusps=[],aspects=[],sect=null}={}) {
 const ruler=interpretChartRuler({ascendant,positions,cusps});
 const dignities=interpretTraditionalDignities({positions,sect});
 const byPlanet=new Map(dignities.map(x=>[x.planet,x]));
 const chains=interpretDispositorChains({positions});
 const receptions=interpretTraditionalReceptions({positions,sect});
 const houseRulers=interpretHouseRulers({cusps,positions});
 const sections=[];
 if(!ruler) sections.push({title:"Управитель Ascendant",text:"Асцендент не передан: связный синтез управителя карты невозможен."});
 else {
  const dignity=byPlanet.get(ruler.ruler),chain=chains.chains.find(x=>x.origin===ruler.ruler);
  const links=Array.isArray(aspects)?aspects.filter(a=>a&&(a.a===ruler.ruler||a.b===ruler.ruler)&&a.name):[];
  const aspectText=links.length?links.map(a=>a.name+" с "+(a.a===ruler.ruler?a.b:a.a)+(Number.isFinite(a.orb)?" (орбис "+a.orb.toFixed(2)+"°)":"")+(a.motion?" · "+a.motion:"")).join("; "):"распознанные аспекты к управителю не переданы";
  const receptionText=receptions.receptions.filter(x=>x.host===ruler.ruler||x.guest===ruler.ruler).map(x=>x.host+" принимает "+x.guest+" по "+x.dignities.join(", ")).join("; ");
  sections.push({title:"Управитель Ascendant и его связи",text:ruler.text+" Эссенциальное состояние: "+(dignity?dignity.state+"; "+dignity.modifiers.join(", "):"не определено по переданным положениям")+". Цепочка диспозиторов: "+(chain?chain.path.map(x=>x.planet+" в "+x.sign+" → "+x.ruler).join(" · ")+" ("+chain.status+")":"недостаточно данных")+". Аспекты управителя: "+aspectText+". Рецепции: "+(receptionText||"рецепции с его участием не обнаружены")+". Факторы читаются совместно и не задают исход событий."});
 }
 const dignified=dignities.filter(x=>x.state!=="без одной из четырёх основных эссенциальных достоинств в этой схеме");
 sections.push({title:"Эссенциальные достоинства",text:dignities.length?"По четырём основным достоинствам: "+(dignified.length?dignified.map(x=>x.planet+" — "+x.state).join("; "):"основные достоинства не отмечены")+". Дополнительные малые достоинства и сектные условия приведены в подробной таблице.":"Нет валидных долгот традиционных планет для оценки достоинств."});
 sections.push({title:"Рецепции и диспозиторы",text:"Направленных рецепций: "+receptions.receptions.length+"; взаимных: "+receptions.mutual.length+". Цепочек семи традиционных управителей: "+chains.chains.length+"; завершены в обители: "+chains.chains.filter(x=>x.status==="domicile").length+", циклы: "+chains.chains.filter(x=>x.status==="cycle").length+", прерванные/неполные: "+chains.chains.filter(x=>x.status==="missing"||x.status==="incomplete").length+". Рецепция сама по себе не означает наличие аспекта."});
 const houseLinks=houseRulers.filter(x=>x.rulerHouse).map(x=>x.house+"-й дом → "+x.ruler+" в "+x.rulerHouse+"-м").join("; ");
 sections.push({title:"Связи управителей домов",text:houseRulers.length?"Определены управители "+houseRulers.length+" домов. Положения управителей связывают темы домов: "+(houseLinks||"дом управителя не определён по имеющимся положениям")+". Полная трактовка и цепочки приведены ниже.":"Куспиды двенадцати домов не переданы; домовые связи не синтезируются."});
 const valid=Array.isArray(aspects)?aspects.filter(a=>a&&a.a&&a.b&&a.name):[];
 sections.push({title:"Аспектный контекст",text:valid.length?"В синтез передано "+valid.length+" аспектных связей. Связи с управителем карты выделены в первом разделе; остальные читаются по парам, орбисам и динамике в таблице аспектов.":"Аспектные данные отсутствуют; выводы о связях планет не формируются."});
 return Object.freeze({sections:Object.freeze(sections.map(x=>Object.freeze(x))),coverage:Object.freeze({hasAscendant:Boolean(ruler),dignityPlanets:dignities.length,dispositorChains:chains.chains.length,receptions:receptions.receptions.length,houseRulers:houseRulers.length,aspects:valid.length}),note:"Традиционный символический синтез вычисленных факторов, а не научная диагностика или детерминистический прогноз. Результат зависит от системы достоинств, сектной принадлежности, точности времени и полноты исходных данных."});
}

/**
 * Enrich geometric aspect patterns with chart context. Pattern detection remains
 * separate from interpretation; only supplied aspects and positions are used.
 */
export function interpretAspectConfigurationContext({aspects=[],positions={},cusps=[],ascendant,sect=null}={}) {
 const patterns=detectAspectConfigurations(aspects);
 const dignityMap=new Map(interpretTraditionalDignities({positions,sect}).map(x=>[x.planet,x]));
 const chartRuler=interpretChartRuler({ascendant,positions,cusps});
 const pair=(a,b)=>Array.isArray(aspects)?aspects.find(x=>x&&((x.a===a&&x.b===b)||(x.a===b&&x.b===a))):null;
 return Object.freeze(patterns.map(pattern=>{
  const planets=pattern.planets||[];
  let apex=null,base=[];
  if(pattern.type==="Тау-квадрат"||pattern.type==="Йод"){
   for(const candidate of planets){
    const others=planets.filter(x=>x!==candidate);
    const expected=pattern.type==="Тау-квадрат"?"Квадрат":"Квинконс";
    if(others.length===2&&pair(candidate,others[0])?.name===expected&&pair(candidate,others[1])?.name===expected&&pair(others[0],others[1])?.name===(pattern.type==="Тау-квадрат"?"Оппозиция":"Секстиль")){apex=candidate;base=others;break;}
   }
  }
  const details=planets.map(name=>{
   const p=positions[name],d=dignityMap.get(name);
   if(!p||!Number.isFinite(p.longitude))return name+": положение отсутствует в переданных данных";
   const z=zodiacPosition(p.longitude),house=houseOfLongitude(p.longitude,cusps);
   return name+" — "+z.sign+(house?", "+house+"-й дом":"; дом не определён")+(d?"; "+d.state:"; достоинство не рассчитано");
  });
  const rulerInvolved=Boolean(chartRuler&&planets.includes(chartRuler.ruler));
  const role=apex?"Вершина конфигурации — "+apex+"; основание — "+base.join(" и ")+". ": "";
  const context=role+"Положения участников: "+details.join("; ")+". "+(rulerInvolved?"В конфигурации участвует управитель Ascendant ("+chartRuler.ruler+"), поэтому её темы особенно важны для общего прочтения карты.":"Управитель Ascendant"+(chartRuler?" ("+chartRuler.ruler+")":"")+" в эту конфигурацию не входит.")+" Дома и достоинства описывают контекст, но не меняют геометрию аспектной фигуры.";
  return Object.freeze({...pattern,apex,base:Object.freeze(base),rulerInvolved,planetDetails:Object.freeze(details),context,text:pattern.text+" "+context});
 }));
}


/**
 * Pair-specific reading for the limited Ptolemy / Placidus-classic research
 * outputs. Every sentence is assembled from the exact row's calculated data.
 */
export function interpretPlacidianDirectionPairs(directions = []) {
 return Object.freeze(directions.map(d => {
  const fixed=d.fixedPointName||d.significator;
  const moving=d.movingPointName||d.promissor;
  const motion=d.direction==="converse"?"классическая обратная: фиксированная и движущаяся точки поменяны ролями":"прямая";
  const shown=value=>Number.isFinite(value)?fmt(value):"не рассчитано";
  const side=d.fixedSignificatorSide==="below-horizon"?"под горизонтом":d.fixedSignificatorSide==="above-horizon"?"над горизонтом":"сторона горизонта не указана";
  const semiArcName=d.selectedSemiArc==="nocturnal"?"ночная":d.selectedSemiArc==="diurnal"?"дневная":"не определена";
  const aspect=d.aspect
   ? " Аспектная цель построена от "+(d.aspectSourceName||d.significator)+": "+d.aspect+" "+(d.aspectSide||"сторона не указана")+" ("+shown(d.aspectAngle)+"°), долгота луча "+shown(d.aspectRayLongitude)+"°, высота луча "+shown(d.aspectRayAltitude)+"°."
   : "";
  const text="Исходная пара "+d.promissor+" / "+d.significator+". Фактическая геометрия: движется "+moving+", фиксирован "+fixed+"; режим — "+motion+"."+aspect+
   " Квадрант фиксированной точки — "+(Number.isInteger(d.quadrant)?d.quadrant:"не определён")+"; она находится "+side+". Координаты фиксированной точки: RA "+shown(d.fixedRightAscension)+"°, склонение "+shown(d.fixedDeclination)+"°; движущейся точки: RA "+shown(d.movingRightAscension)+"°, склонение "+shown(d.movingDeclination)+"°."+
   " AD движущегося промиссора — "+shown(d.promissorAscensionalDifference??d.ascensionalDifference)+"°, AD фиксированного сигнификатора — "+shown(d.significatorAscensionalDifference)+"°. Полу́дуга фиксированного сигнификатора (знаменатель пропорции): "+semiArcName+" ("+shown(d.semiArc)+"°; DSA "+shown(d.diurnalSemiArc)+"°, NSA "+shown(d.nocturnalSemiArc)+"°); меридианное расстояние фиксированной точки — "+shown(d.meridianDistance)+"°, отношение MD/SA сигнификатора — "+shown(d.proportionalRatio)+"."+
   " SRC = "+shown(d.src)+"°, SOR = "+shown(d.sor)+"°, разность = "+shown(d.srcSorDifference)+"°, пропорциональная часть = "+shown(d.proportionalPart)+"°; итоговая геометрическая дуга = "+shown(d.directionalArc??d.arc)+"°."+
   " Это адресное описание именно рассчитанной пары и её фактических координат, а не готовое предсказание. Метод остаётся исследовательским: численная эквивалентность GERMES 2.43 и универсальная конвенция датировки не подтверждены.";
  return Object.freeze({...d,heading:moving+" → "+fixed+(d.aspect?" · "+d.aspect+" "+(d.aspectSide||""): "")+" · "+motion,text});
 }));
}
