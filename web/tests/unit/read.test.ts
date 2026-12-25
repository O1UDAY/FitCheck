import { describe, expect, it } from "vitest";
import { deflateRawSync } from "node:zlib";
import { fileText } from "../../src/lib/trips/file";
import { datesIn, likeliest, mapName, readItinerary, route, seasonAt, timesIn } from "../../src/lib/trips/read";
const T = "2026-12-24", enc = (s: string) => new TextEncoder().encode(s);
describe("dates and times", () => {
  it("reads the usual ways to write a date", () => { for (const s of ["12 January 2027", "Jan 12, 2027", "12th of January 2027", "2027-01-12", "12/01/2027", "Tue, 12-Jan-2027"]) expect(datesIn(s).list, s).toEqual([{ y: 2027, m: 1, d: 12 }]); });
  it("reads ranges", () => { expect(datesIn("12-16 January 2027")).toEqual({ list: [{ y: 2027, m: 1, d: 12 }, { y: 2027, m: 1, d: 16 }], range: true }); expect(datesIn("Jan 12 to 16").range).toBe(true); });
  it("does not take a time for a date", () => { expect(datesIn("Dinner at 8:30 pm for 2").list).toEqual([]); expect(datesIn("31 February").list).toEqual([]); });
  it("reads times", () => { expect(timesIn("9:30 am")).toEqual(["09:30"]); expect(timesIn("7-9 pm")).toEqual(["19:00", "21:00"]); expect(timesIn("11am - 2pm")).toEqual(["11:00", "14:00"]); expect(timesIn("14:05")).toEqual(["14:05"]); });
});
const DATED = `Rajasthan and Himachal itinerary
12 January 2027 - Arrive in Jaipur
Flight 6E 211 to Jaipur, 9:30 am
4 pm: City Palace and Hawa Mahal
8 pm: Rooftop dinner
13 January 2027
Morning: Amber Fort
Evening: Shopping at Johari Bazaar
14 January 2027 - Travel to Manali
Night bus to Manali, 6:30 pm
15 January 2027
10 am: Skiing at Solang Valley
Hadimba Temple visit in the afternoon`;
describe("whole itineraries", () => {
  it("reads dates, activities and places", () => {
    const d = readItinerary(DATED, T); expect([d.first, d.last, d.days, d.dated]).toEqual(["2027-01-12", "2027-01-15", 4, true]);
    expect(d.items.find(i => /dinner/i.test(i.text))).toMatchObject({ date: "2027-01-12", activity: "dinner", start: "20:00", part: "evening" }); expect(d.items.find(i => /Skiing/.test(i.text))).toMatchObject({ day: 4, activity: "snow sports", start: "10:00" }); expect(d.items.find(i => /Hadimba/.test(i.text))).toMatchObject({ activity: "religious place", part: "afternoon" });
    const p = d.places.filter(x => x.strong).map(x => [x.name, x.day]); expect(p).toContainEqual(["Jaipur", 1]); expect(p).toContainEqual(["Manali", 3]);
  });
  it("handles numbered days without dates", () => { const d = readItinerary("Goa plan\nDay 1: Goa\nCheck in, beach walk\nDay 2: Old Goa\nVisit the Basilica\nDay 3\nScuba diving at 8am", T); expect([d.dated, d.days]).toEqual([false, 3]); expect(d.items.map(i => [i.day, i.activity])).toContainEqual([3, "beach"]); });
  it("joins numbered days to a date range", () => { const d = readItinerary("Paris trip 3-5 May 2027\nDay 1 - Louvre museum\nDay 2 - Dinner cruise\nDay 3 - Fly home", T); expect(d.items.map(i => i.date)).toEqual(["2027-05-03", "2027-05-04", "2027-05-05"]); expect(d.places.map(p => p.name)).not.toContain("Louvre Museum"); });
  it("picks the coming year when none is written", () => { expect(readItinerary("5 January\nVisit the fort\n6 January\nTrek", T).first).toBe("2027-01-05"); expect(readItinerary("30 December: dinner\n2 January: museum", T)).toMatchObject({ first: "2026-12-30", last: "2027-01-02", days: 4 }); });
  it("ignores the day it was booked", () => { expect(readItinerary("Booked on 1 March 2026\n12 January 2027: beach", T).first).toBe("2027-01-12"); });
  it("does not take an activity for the title", () => { expect(readItinerary("28 December 2026: Fly to Jaipur, 9:30 am\n8 pm: Rooftop dinner\n29 December 2026\nMorning: Amber Fort", T).name).toBe(""); expect(readItinerary("Rajasthan itinerary\n28 December 2026: Fly to Jaipur", T).name).toBe("Rajasthan trip"); });
  it("reads calendar files", () => { const d = readItinerary("BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;TZID=Asia/Kolkata:20270112T200000\r\nDTEND;TZID=Asia/Kolkata:20270112T220000\r\nSUMMARY:Dinner\\, rooftop\r\nLOCATION:Peacock\\, Jaipur\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20270113\r\nDTEND;VALUE=DATE:20270115\r\nSUMMARY:Trek\r\nEND:VEVENT\r\nEND:VCALENDAR", T); expect([d.first, d.last]).toEqual(["2027-01-12", "2027-01-14"]); expect(d.items[0]).toMatchObject({ text: "Dinner, rooftop", start: "20:00", end: "22:00", activity: "dinner" }); expect(d.places.map(p => p.name)).toContain("Jaipur"); });
  it("finds nothing in unrelated text", () => { const d = readItinerary("Thank you for your order. We hope to see you again.", T); expect([d.days, d.items.length]).toEqual([0, 0]); });
});
describe("towns with the same name", () => { const a = { region: "Tamil Nadu", country: "India", elevation: 10 }, b = { region: "Himachal Pradesh", country: "India", elevation: 1967 }, c = { region: "Texas", country: "United States", elevation: 180 };
  it("goes by the region named, then by height", () => { expect(likeliest([a, b], "Himachal trip", [])).toBe(b); expect(likeliest([a, b], "Skiing", readItinerary("Day 1: Skiing", T).items)).toBe(b); expect(likeliest([a, b], "Beach", [])).toBe(a); });
  it("prefers the country the other places share", () => { expect(likeliest([c, a], "", [], "India")).toBe(a); });
});
describe("seasons", () => { it("knows the hemisphere and the monsoon", () => { expect(seasonAt("2027-01-12", 26, "India")).toBe("winter"); expect(seasonAt("2027-07-12", 26, "India")).toBe("monsoon"); expect(seasonAt("2027-01-12", -33, "Australia")).toBe("summer"); expect(seasonAt("2027-10-12", 48, "France")).toBe("autumn"); }); });
describe("files", () => {
  it("reads a Word file", async () => {
    const x = enc("<w:document><w:p><w:r><w:t>12 January 2027</w:t></w:r></w:p><w:p><w:r><w:t>Dinner &amp; music</w:t></w:r></w:p></w:document>"), z = new Uint8Array(deflateRawSync(x)), n = enc("word/document.xml"), L = new DataView(new ArrayBuffer(30)), C = new DataView(new ArrayBuffer(46)), E = new DataView(new ArrayBuffer(22));
    L.setUint32(0, 0x04034b50, true); L.setUint16(8, 8, true); L.setUint16(26, n.length, true); C.setUint32(0, 0x02014b50, true); C.setUint16(10, 8, true); C.setUint32(20, z.length, true); C.setUint16(28, n.length, true); E.setUint32(0, 0x06054b50, true); E.setUint16(10, 1, true); E.setUint32(16, 30 + n.length + z.length, true);
    const all = new Uint8Array(Buffer.concat([new Uint8Array(L.buffer), n, z, new Uint8Array(C.buffer), n, new Uint8Array(E.buffer)])); expect((await fileText("a.docx", all)).trim()).toBe("12 January 2027\nDinner & music");
  });
  it("reads a simple PDF", async () => { const s = "BT /F1 12 Tf 72 700 Td (12 January 2027) Tj 0 -16 Td [(Din) 20 (ner \\(late\\))] TJ ET"; expect(await fileText("a.pdf", enc(`%PDF-1.4\n1 0 obj\n<</Type/Catalog/Pages 2 0 R>>\nendobj\n2 0 obj\n<</Type/Pages/Kids[3 0 R]/Count 1>>\nendobj\n3 0 obj\n<</Type/Page/Parent 2 0 R/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>\nendobj\n4 0 obj\n<</Length ${s.length}>>\nstream\n${s}\nendstream\nendobj\n5 0 obj\n<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>\nendobj\n`))).toContain("12 January 2027\nDinner (late)"); });
  it("says why a picture or a locked PDF cannot be read", async () => { await expect(fileText("a.jpg", new Uint8Array([255, 216, 255]))).rejects.toThrow("picture"); await expect(fileText("a.pdf", enc("%PDF-1.4\ntrailer <</Encrypt 9 0 R>>"))).rejects.toThrow("locked"); });
});
it("leaves no part of the date in an activity name", () => { for (const d of ["27 December 2026", "Sun 27 Dec 2026", "December 27, 2026", "27th December, 2026"]) { const names = JSON.stringify(readItinerary(`${d}: Fly to Jaipur, 9:30 am`, "2026-12-24")); expect(names, d).toContain("Fly to Jaipur"); expect(names, d).not.toMatch(/2[067]:? Fly/); } });

describe("everyday itineraries", () => {
  const T = (name: string, region: string, country: string, pop?: number) => ({ name, region, country, lat: name.length + region.length / 100, lon: country.length, elevation: 10, pop });
  const MAP: Record<string, ReturnType<typeof T>[]> = { Panjim: [T("Panjim", "Goa", "India", 70991), T("Panjim", "Xinjiang", "China", 25307)], Delhi: [T("Delhi", "Delhi", "India", 11e6), T("Delhi", "California", "United States", 10755)], Kochi: [T("Kochi", "Kochi", "Japan", 332059), T("Kochi", "Kerala", "India", 633553)], Munnar: [T("Munnar", "Kerala", "India", 68205)], Thekkady: [T("Thekkady", "Kerala", "India")], Alappuzha: [T("Alappuzha", "Kerala", "India", 174176)], Kovalam: [T("Kovalam", "Kerala", "India", 25000), T("Kovalam", "Tamil Nadu", "India")] };
  const stops = (text: string) => { const d = readItinerary(text, "2026-12-24"); return route(d, text, new Map(Object.entries(MAP))).map(x => `${x.day} ${x.place.name}, ${x.place.country}`); };
  it("a chat message: the way home is not a stop, and Goa is in India", () => { for (const g of ["Goa", "goa"]) expect(stops(`${g} trip plan!!\n\n*28 Dec* - reach ${g} by flight 6E 5123, check in at Calangute\nevening beach n dinner\n*29 Dec* - Dudhsagar falls trek\n*1 Jan* fly back to Delhi`)).toEqual(["1 Panjim, India"]); });
  it("an agency plan: every stage in order, with older town names", () => { expect(stops("KERALA 5N/6D PACKAGE\nTravel dates: 10/02/2027 to 15/02/2027\nDay 1: Arrival Cochin - Munnar (130 km / 4 hrs)\nDay 2: Munnar sightseeing\nTea gardens, Echo Point.\nDay 3: Munnar - Thekkady\nDay 4: Thekkady - Alleppey\nHouseboat check-in at 12:00 noon.\nDay 5: Alleppey - Kovalam\nBeach visit.\nDay 6: Departure from Trivandrum airport")).toEqual(["1 Kochi, India", "1 Munnar, India", "3 Thekkady, India", "4 Alappuzha, India", "5 Kovalam, India"]); });
  it("knows older names", () => { expect(mapName("goa")).toBe("Panjim"); expect(mapName("Jaipur")).toBe("Jaipur"); });
});
