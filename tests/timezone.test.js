import test from "node:test";
import assert from "node:assert/strict";
import { localTimeToUtc, normalizeTimeZoneInput } from "../src/timezone.js";

test("converts a Kazakhstan local time using the IANA zone rules",()=>{
  const result=localTimeToUtc({date:"2024-01-15",time:"12:00",timeZone:"Asia/Almaty"});
  assert.equal(result.toISOString(),"2024-01-15T06:00:00.000Z");
});

test("uses historical IANA rules rather than assuming today's offset",()=>{
  const result=localTimeToUtc({date:"2000-01-15",time:"12:00",timeZone:"Asia/Almaty"});
  assert.equal(result.toISOString(),"2000-01-15T06:00:00.000Z");
});

test("rejects nonexistent daylight-saving wall times",()=>{
  assert.throws(()=>localTimeToUtc({date:"2024-03-10",time:"02:30",timeZone:"America/New_York"}),/не существовало/);
});

test("rejects ambiguous daylight-saving wall times",()=>{
  assert.throws(()=>localTimeToUtc({date:"2024-11-03",time:"01:30",timeZone:"America/New_York"}),/неоднозначно/);
});

test("rejects invalid dates and unknown IANA zones",()=>{
  assert.throws(()=>localTimeToUtc({date:"2024-02-30",time:"12:00",timeZone:"Asia/Almaty"}),/некорректно/);
  assert.throws(()=>localTimeToUtc({date:"2024-01-15",time:"12:00",timeZone:"Mars/Olympus"}));
});

test("converts explicit UTC offsets without relying on the device time zone",()=>{
  assert.equal(localTimeToUtc({date:"2024-01-15",time:"12:00",timeZone:"+05:00"}).toISOString(),"2024-01-15T07:00:00.000Z");
  assert.equal(localTimeToUtc({date:"2024-01-15",time:"12:00",timeZone:"-04:00"}).toISOString(),"2024-01-15T16:00:00.000Z");
  assert.equal(localTimeToUtc({date:"2024-01-15",time:"12:00",timeZone:"-00:00"}).toISOString(),"2024-01-15T12:00:00.000Z");
});

test("rejects malformed and out-of-range UTC offsets",()=>{
  for(const timeZone of ["+5:00","+15:00","+14:01","+05:60","UTC+05:00"]){
    assert.throws(()=>localTimeToUtc({date:"2024-01-15",time:"12:00",timeZone}),/Недопустимое UTC-смещение|Invalid time zone/);
  }
});

test("uses Kazakhstan's 2024 national time-zone change and rejects the repeated local hour",()=>{
  const before=localTimeToUtc({date:"2024-02-29",time:"22:30",timeZone:"Asia/Almaty"});
  assert.equal(before.toISOString(),"2024-02-29T16:30:00.000Z");
  assert.throws(
    ()=>localTimeToUtc({date:"2024-02-29",time:"23:30",timeZone:"Asia/Almaty"}),
    /неоднозначно/
  );
  const after=localTimeToUtc({date:"2024-03-01",time:"00:30",timeZone:"Asia/Almaty"});
  assert.equal(after.toISOString(),"2024-02-29T19:30:00.000Z");
});

test("IANA Kazakhstan time and explicit UTC+05 agree after the 2024 change",()=>{
  const iana=localTimeToUtc({date:"2025-01-15",time:"12:00",timeZone:"Asia/Almaty"});
  const offset=localTimeToUtc({date:"2025-01-15",time:"12:00",timeZone:"+05:00"});
  assert.equal(iana.toISOString(),"2025-01-15T07:00:00.000Z");
  assert.equal(iana.getTime(),offset.getTime());
});

test("preserves Gregorian years 0001–0099 instead of shifting them into 1901–1999",()=>{
  const year0099=localTimeToUtc({date:"0099-01-15",time:"12:00",timeZone:"+05:00"});
  assert.equal(year0099.toISOString(),"0099-01-15T07:00:00.000Z");
  const year0001=localTimeToUtc({date:"0001-01-15",time:"12:00",timeZone:"+05:00"});
  assert.equal(year0001.toISOString(),"0001-01-15T07:00:00.000Z");
});

test("normalizes Kazakhstan city labels but preserves historical IANA rules",()=>{
  assert.equal(normalizeTimeZoneInput("Алматы +5 часов"),"Asia/Almaty");
  assert.equal(normalizeTimeZoneInput("Семипалатинск"),"Asia/Almaty");
  assert.equal(normalizeTimeZoneInput("Семей +6 часов"),"Asia/Almaty");
  const historical=localTimeToUtc({date:"1970-09-12",time:"12:00",timeZone:"Алматы +5 часов"});
  assert.equal(historical.toISOString(),"1970-09-12T06:00:00.000Z");
});
