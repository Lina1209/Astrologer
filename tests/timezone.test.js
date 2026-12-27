import test from "node:test";
import assert from "node:assert/strict";
import { localTimeToUtc } from "../src/timezone.js";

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
