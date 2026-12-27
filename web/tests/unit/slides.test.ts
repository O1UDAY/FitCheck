import { describe, expect, it } from "vitest";
import { readItinerary } from "@/lib/trips/read";
const T = "2026-12-24", brief = (t: string) => readItinerary(t, T).items.map(i => [i.day, i.part, i.activity, i.text]);
const DECK = ["Kerala Trip\nItinerary\n1\n–\n3 February 2027 · Kochi → Munnar", "The trip at a glance\n3\ndays\n2\nnight stays marked\n2", "Three days\n1\nFeb\nMon\nTrain to Kochi\n2\nFeb\nTue\nTea trek\n3", "Day 1 · Arrive in Kochi\nMonday, 1 February 2027\nDAY\nKochi\nMap note:\n“1 Feb”\nPort city and the starting point of the\nroute.\nNext leg: Kochi → Munnar, about 130 km by road\n4", "Day 2 · Tea hills, night in Munnar\nTuesday, 2 February 2027\nMORNING\nTea garden trek\nNote:\nA path near Devikulam.\nSUNSET\nTop Station\nNote:\nViewpoint over the valley.\nNIGHT STAY\nMunnar\nNote:\nHill town.\nDrive: Kochi → Tea garden trek ~120 km · Top Station →\nMunnar ~32 km\n5", "Day 3 · Back to Kochi\nWednesday, 3 February 2027\n9:30 am\nBoat ride\nEVENING\nKochi\nLast evening by the sea.\nDrive: Munnar → Kochi ~130 km\n6", "Every pin and its note\nTop Station\n2 Feb Sunset\nTrain museum\n1 Feb\n7"].join("\n\f\n");
describe("itineraries made as slides", () => {
  it("gives every activity its own day and part of the day", () => {
    const d = readItinerary(DECK, T); expect([d.name, d.first, d.last, d.days, d.dated]).toEqual(["Kerala Trip", "2027-02-01", "2027-02-03", 3, true]);
    expect(brief(DECK)).toEqual([[1, "day", "travel", "Arrive in Kochi"], [2, "morning", "hiking", "Tea garden trek"], [2, "evening", "sightseeing", "Top Station"], [3, "morning", "beach", "Boat ride"], [3, "evening", "travel", "Drive to Kochi"]]);
    expect(d.items.find(i => i.text === "Boat ride")).toMatchObject({ start: "09:30", date: "2027-02-03" });
  });
  it("knows where each day is spent", () => { const p = readItinerary(DECK, T).places.filter(x => x.strong).map(x => `${x.day} ${x.name}`); expect(p).toEqual(["1 Kochi", "2 Munnar", "3 Kochi"]); });
  it("reads the same text pasted without page marks", () => { expect(brief(DECK.replace(/\f/g, ""))).toEqual(brief(DECK)); });
  it("keeps every line of a list under a label", () => { expect(brief("Jaipur trip\nDay 1: Jaipur\nMorning\n- Visit Amber Fort\n- Breakfast at the lake\nEvening\nRooftop dinner\nDay 2: Jaipur\nAfternoon\nShopping at Johari Bazaar\nMuseum visit")).toEqual([[1, "morning", "sightseeing", "Visit Amber Fort"], [1, "morning", "cafe", "Breakfast at the lake"], [1, "evening", "dinner", "Rooftop dinner"], [2, "afternoon", "shopping", "Shopping at Johari Bazaar"], [2, "afternoon", "museum", "Museum visit"]]); });
  it("works without dates", () => { const d = readItinerary("Day 1\nMORNING\nTemple visit\nDay 2\nNIGHT\nStreet market", T); expect([d.dated, d.days, d.items.length]).toEqual([false, 2, 2]); });
  it("leaves ordinary itineraries to the usual reader", () => { expect(brief("Day 1: Goa\nMorning: beach walk\nDay 2: Goa\nEvening: rooftop dinner")).toEqual([[1, "morning", "beach", "Beach walk"], [2, "evening", "dinner", "Rooftop dinner"]]); });
  it("does not take a waterfall pool or a drive uphill for something else", () => { expect(brief("Day 1\nMORNING\nKrang Suri\nWaterfall with a turquoise pool.\nDay 2\nMORNING\nShillong\nClimb up from the plains.")).toEqual([[1, "morning", "sightseeing", "Krang Suri"], [2, "morning", "sightseeing", "Shillong"]]); });
});
