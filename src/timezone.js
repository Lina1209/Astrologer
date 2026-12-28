/**
 * Build a UTC timestamp without Date.UTC's special handling of years 0–99.
 * Date.UTC(99, ...) means 1999; setUTCFullYear preserves the supplied year.
 */
function utcMilliseconds(year, monthIndex, day, hour = 0, minute = 0, second = 0) {
  const date = new Date(0);
  date.setUTCFullYear(year, monthIndex, day);
  date.setUTCHours(hour, minute, second, 0);
  return date.getTime();
}

/**
 * Convert a wall-clock date/time in an IANA time zone to an absolute UTC instant.
 * Ambiguous and nonexistent DST wall times are rejected instead of guessed.
 */
const DATE_RE=/^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE=/^(\d{2}):(\d{2})$/;
function parseWallClock(dateText,timeText){
  const d=DATE_RE.exec(dateText||""),t=TIME_RE.exec(timeText||"");
  if(!d||!t) throw new TypeError("Введите дату в формате ГГГГ-ММ-ДД и время ЧЧ:ММ.");
  const [year,month,day]=d.slice(1).map(Number),[hour,minute]=t.slice(1).map(Number);
  const ms=utcMilliseconds(year,month-1,day,hour,minute);
  const check=new Date(ms);
  if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day||hour>23||minute>59)
    throw new RangeError("Дата или местное время указаны некорректно.");
  return {year,month,day,hour,minute,wallMs:ms};
}
function partsAt(instant,timeZone){
  const parts=new Intl.DateTimeFormat("en-GB",{
    timeZone,year:"numeric",month:"2-digit",day:"2-digit",
    hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"
  }).formatToParts(new Date(instant));
  return Object.fromEntries(parts.filter(p=>p.type!=="literal").map(p=>[p.type,Number(p.value)]));
}
function sameWall(parts,wall){
  return parts.year===wall.year&&parts.month===wall.month&&parts.day===wall.day&&
    parts.hour===wall.hour&&parts.minute===wall.minute&&parts.second===0;
}
function offsetAt(instant,timeZone){
  const p=partsAt(instant,timeZone);
  const represented=utcMilliseconds(p.year,p.month-1,p.day,p.hour,p.minute,p.second);
  return Math.round((represented-instant)/60000);
}
/** Normalize familiar Kazakhstan city labels to an IANA zone.
 * IANA rules are then applied for the actual birth date, including historical offsets.
 */
export function normalizeTimeZoneInput(value){
  const raw=String(value??"").trim();
  const label=raw.toLocaleLowerCase("ru-RU").replace(/\\s+/g," ");
  if(/^(?:алматы|семипалатинск|семей)(?:\\s*\\+\\s*(?:5|6)(?:\\s*час(?:а|ов)?)?)?$/.test(label))
    return "Asia/Almaty";
  return raw;
}

export function localTimeToUtc({date,time,timeZone}={}){
  const wall=parseWallClock(date,time);
  if(typeof timeZone!=="string"||!timeZone.trim()) throw new TypeError("Укажите часовой пояс IANA, например Asia/Almaty.");
  const zone=normalizeTimeZoneInput(timeZone);
  const fixedOffset=/^([+-])(\d{2}):(\d{2})$/.exec(zone);
  if(fixedOffset){
    const hours=Number(fixedOffset[2]),minutes=Number(fixedOffset[3]);
    if(hours>14||minutes>59||(hours===14&&minutes!==0))
      throw new RangeError("Недопустимое UTC-смещение. Допустимый диапазон: от −14:00 до +14:00.");
    const offsetMinutes=(fixedOffset[1]==="-"?-1:1)*(hours*60+minutes);
    return new Date(wall.wallMs-offsetMinutes*60000);
  }
  // Validate the zone before doing any candidate calculations.
  partsAt(wall.wallMs,zone);
  const offsets=new Set();
  for(const hours of [-36,-24,-12,0,12,24,36]) offsets.add(offsetAt(wall.wallMs+hours*3600000,zone));
  const candidates=[...offsets].map(offset=>wall.wallMs-offset*60000)
    .filter(instant=>sameWall(partsAt(instant,zone),wall));
  const unique=[...new Set(candidates)].sort((a,b)=>a-b);
  if(unique.length===0) throw new RangeError("Такого местного времени не существовало в часовом поясе "+zone+" (возможен переход на летнее время).");
  if(unique.length>1) throw new RangeError("Местное время неоднозначно из-за перевода часов в "+zone+". Уточните момент и введите явное UTC-смещение.");
  return new Date(unique[0]);
}
