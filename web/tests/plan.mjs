// Prints a saved trip's plan: node tests/plan.mjs <state.json> <tripId>
import { readFileSync } from "node:fs";
const [f, id] = process.argv.slice(2), h = { cookie: JSON.parse(readFileSync(f)).cookies.map(c => `${c.name}=${c.value}`).join("; ") }, B = process.env.BASE || "http://localhost:3000", g = async p => (await fetch(B + "/api/" + p, { headers: h })).json();
const t = await g("trips/" + id), { items } = await g("items"), n = i => items.find(x => x.id === i)?.name;
console.log(t.trip.input.stops.map(s => `${s.place.name}, ${s.place.region}, ${s.place.country}`).join(" | "));
for (const w of t.weather) console.log(w.date, w.source, "max", w.max, "min", w.min, "feels", w.feelsMin, w.feelsMax, "rain", w.rain, "uv", w.uv);
for (const c of t.trip.plan.chosen) console.log(c.occasion, c.outfit.score.toFixed(1), "warmth", c.outfit.warmth, c.outfit.ids.map(n).join(", "), "\n   ", c.outfit.reasons.join(" / "), c.outfit.warnings.join(" / "));
