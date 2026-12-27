import type { Part } from "./types";
import { partAt } from "./itinerary";
import { datesIn, kindOf, NAME, timesIn, type Draft, type Found } from "./read";
/** Reads itineraries laid out as slides or cards: a page for each day, on it a label such as MORNING or NIGHT STAY, and below each label a title with a note. */
type Label = { part: Part; stay?: boolean; kind?: string; start?: string | null; end?: string | null };
type Card = Label & { lines: string[]; said: boolean };
const LABELS: [RegExp, Label][] = [
  [/^(?:night (?:stay|halt)|overnight(?: stay)?|stay|hotel|accommodation)$/i, { part: "evening", stay: true }],
  [/^(?:(?:early|late) )?(?:morning|sunrise|forenoon)$/i, { part: "morning" }], [/^breakfast$/i, { part: "morning", kind: "cafe" }],
  [/^(?:(?:early|late) )?(?:afternoon|midday|noon)$/i, { part: "afternoon" }], [/^lunch$/i, { part: "afternoon", kind: "cafe" }],
  [/^(?:(?:early|late) )?(?:evening|sunset)$/i, { part: "evening" }], [/^dinner$/i, { part: "evening", kind: "dinner" }],
  [/^(?:late )?night$/i, { part: "night" }], [/^(?:(?:whole|full|all|half) )?day$/i, { part: "day" }],
];
const DAY = /^day\s*[-:#]?\s*(\d{1,2})\b/i, NOTE = /^(?:[\p{L}]+ )?notes?\s*:/iu, FOOT = /^(?:\p{L}+ ){0,2}(?:driv\w*|distances?|transfers?)\b[^:→]{0,20}:/iu, NEXT = /^(?:next|tomorrow|then next)\b[^:]{0,20}:/i, BULLET = /^[•●▪*-]\s+/, FAR = 40;
const shift = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10), upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function labelOf(line: string): Label | null {
  const l = line.replace(/\s*[:–-]$/, ""), named = LABELS.find(([r]) => r.test(l))?.[1]; if (named) return named;
  const t = timesIn(l); return t.length && !/\p{L}/u.test(l.replace(/\b(?:[ap]\.?m\b\.?|to|noon)/gi, "")) ? { part: partAt(t[0]), start: t[0], end: t[1] && t[1] > t[0] ? t[1] : null } : null;
}
/** Puts back together what the layout split: a dash, dot or arrow on its own line, and lines that begin or end with one. */
function joined(page: string): string[] {
  const out: string[] = []; let glue = false;
  for (const l of page.split("\n").map(x => x.replace(/[\t\u00a0]/g, " ").trim()).filter(Boolean)) {
    if (/^[•●▪]$/.test(l)) { out.push("•"); glue = true; continue; }
    if (out.length && (glue || /^[–—·→|]/.test(l))) out[out.length - 1] += " " + l; else out.push(l);
    glue = /(?:^|\s)[–—·→|]$/.test(l);
  }
  return out;
}
/** Null when the text is not laid out this way. */
export function readSlides(text: string, today: string): Draft | null {
  const clean = text.replace(/\r\n?/g, "\n"), pages = (clean.includes("\f") ? clean.split("\f") : clean.split(/\n\s*\d{1,3}\s*(?=\n)/)).map(joined);
  const days: { n: number; title: string; lines: string[] }[] = []; let open = null as (typeof days)[number] | null, before: string[] = [];
  for (const page of pages) {
    // A page without a day heading goes on with the day before it only when it has labels too. Overviews, maps and lists do not.
    if (!page.some(l => DAY.test(l)) && !page.some(l => labelOf(l))) { if (!days.length) before = before.concat(page); open = null; continue; }
    for (const l of page) { const m = l.match(DAY); if (m) days.push(open = { n: +m[1], title: l.slice(m[0].length).replace(/^[\s:·|–—,.-]+/, ""), lines: [] }); else if (open) open.lines.push(l); else if (!days.length) before.push(l); }
  }
  const full = days.filter(d => d.lines.some(l => labelOf(l))); if (new Set(full.map(d => d.n)).size < 2 || full.length * 2 < new Set(days.map(d => d.n)).size) return null;
  const use = days.filter(d => d.n >= 1 && d.n <= 35 && (full.includes(d) || !full.some(x => x.n === d.n))), most = Math.max(...use.map(d => d.n));
  // The first day that carries a date sets the calendar for all of them.
  const year = clean.match(/\b(20[2-4]\d)\b/)?.[1], iso = (d: { y: number | null; m: number; d: number }) => { const f = (y: number | string) => `${y}-${String(d.m).padStart(2, "0")}-${String(d.d).padStart(2, "0")}`; if (d.y ?? year) return f(d.y ?? year!); const y = +today.slice(0, 4); return f(f(y) < today ? y + 1 : y); };
  let first: string | null = null; for (const d of use) { const x = [d.title, ...d.lines.slice(0, 3)].map(l => datesIn(l).list).find(l => l.length === 1); if (x) { first = shift(iso(x[0]), 1 - d.n); break; } }
  if (!first) for (const l of before) { const x = datesIn(l); if (x.range && x.list.length >= 2) { first = iso(x.list[0]); break; } }
  const items: Found[] = [], places: Draft["places"] = [];
  for (const d of use) {
    const cards: Card[] = [], loose: string[] = [], foot: string[] = []; let card = null as Card | null, end = false;
    for (const l of d.lines) {
      const at = labelOf(l); if (at) { cards.push(card = { ...at, lines: [], said: false }); end = false; continue; }
      if (FOOT.test(l)) end = true; if (NEXT.test(l)) { end = true; continue; } if (/^\d{1,3}$/.test(l)) continue; if (end) { foot.push(l); continue; }
      if (NOTE.test(l)) { if (card) card.said = true; continue; } if (/^[“"'].*[”"']$/.test(l)) continue;
      if (!card) { if (!datesIn(l).list.length) loose.push(l); } else if (card.lines.length && /^\p{Ll}/u.test(l)) card.lines[card.lines.length - 1] += " " + l; else card.lines.push(l);
    }
    const put = (text: string, activity: string, at: Label) => { const t = upper(text.replace(BULLET, "").replace(/[\s.,;:]+$/, "")).slice(0, 80); if (t.length > 2 && !items.some(i => i.day === d.n && i.text.toLowerCase() === t.toLowerCase())) items.push({ date: first ? shift(first, d.n - 1) : "", day: d.n, text: t, activity, part: at.part, start: at.start ?? null, end: at.end ?? null, place: null }); };
    const legs = [...foot.join(" ").matchAll(new RegExp(`→\\s*${NAME}[^\\d→]{0,20}(\\d+(?:\\.\\d+)?)\\s*km`, "gu"))].map(m => ({ to: m[1], km: +m[2], used: false })), near: string[] = [];
    for (const l of loose) { const k = kindOf(l), t = timesIn(l); if (k || t.length) put(l, k ?? "sightseeing", t[0] ? { part: partAt(t[0]), start: t[0] } : { part: "day" }); }
    for (const c of cards) {
      const [head, ...rest] = c.lines; if (!head) continue; const own = kindOf(head), name = head.replace(/\(.*?\)/g, "").trim(), other = head.match(/\((.*?)\)/)?.[1] ?? "", way = name.split("→").map(x => x.trim()), to = way.at(-1)!, isName = !own && new RegExp(`^${NAME}$`, "u").test(to), kind = own ?? (kindOf(rest[0] ?? "") || c.kind || null);
      for (const m of rest.join(" ").matchAll(new RegExp(`\\bnear\\s+${NAME}`, "gu"))) near.push(m[1].split(/\.(?:\s|$)/)[0]);
      const leg = legs.find(x => !x.used && [to, other].some(y => y && `${y} `.toLowerCase().startsWith(`${x.to} `.toLowerCase()))); if (leg) leg.used = true;
      if (way.length > 1) { for (const x of legs) if (x.to.toLowerCase() === to.toLowerCase()) x.used = true; }
      if (isName) { if (other) places.push({ name: other, day: d.n, strong: false }); places.push({ name: to, day: d.n, strong: !kind || kind === "travel" || !!c.stay }); }
      if (isName && (c.stay || !kind)) {
        // Only the name of a town: getting there is the activity when the way is long, or when the heading says so.
        const told = d.title.split(/\s*[,;&]\s*/).find(x => kindOf(x) === "travel" && x.includes(to)); if (leg && leg.km >= FAR) put(`Drive to ${to}`, "travel", c); else if (told) put(told, "travel", c); else if (!c.stay && c.part !== "night") put(head, "sightseeing", c); continue;
      }
      if (c.stay) continue; const ends = /[.!]$/.test(head), t = timesIn(head); put(head, kind ?? "sightseeing", t[0] ? { part: partAt(t[0]), start: t[0], end: t[1] } : c);
      // Without a note the label may hold a list, so its other lines are activities as well.
      if (!c.said) for (const l of rest) { const k = kindOf(l), u = timesIn(l); if (u.length || (BULLET.test(l) && k) || (own && k && (ends || !/[.!]$/.test(l)))) put(l, k ?? "sightseeing", u[0] ? { part: partAt(u[0]), start: u[0], end: u[1] } : { ...c, start: null, end: null }); }
    }
    for (const x of legs) if (!x.used && x.km >= FAR) put(`Drive to ${x.to}`, "travel", { part: "day" });
    for (const n of near) places.push({ name: n, day: d.n, strong: false });
  }
  if (!items.length) return null; const name = before.find(l => l.length < 70 && /\p{L}{3}/u.test(l) && !datesIn(l).list.length) ?? "";
  return { name: name.replace(/\bitinerary\b/i, "trip").slice(0, 80), dated: !!first, first, last: first && shift(first, most - 1), days: most, items: items.sort((a, b) => a.day - b.day), places };
}
