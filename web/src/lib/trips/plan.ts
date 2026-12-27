import type { Taste } from "../style/taste";
import { slotOf, topOf, traits, TYPES, type Item, type Slot } from "../items";
import { paletteScore } from "../style/colour";
import { RULES, type Overrides } from "../style/rules";
import { generate, isEssential, judge, signature, wants, type Candidate, type Gap, type Need } from "../style/score";
import { activityOf, departure, inOrder, ITINERARY, placeKey, placeOf, profileOf, weatherAt, windowOf } from "./itinerary";
import { solveModel, windows, type ModelInput, type Solve } from "./model";
import type { Chosen, Conflict, DayWeather, Occasion, Option, PackBasic, PackItem, Plan, TripInput } from "./types";
import { conditions, shift, tripDates } from "./weather";

export type Lock = { occasion: string; ids: string[] };
export type Ask = {
  trip: TripInput; items: Item[]; weather: DayWeather[]; overrides?: Overrides; loved?: string[]; taste?: Taste; locks?: Lock[]; avoid?: Record<string, string[]>;
  /** The plan before this one. Activities that ask for the same as before keep their outfit. */ previous?: Pick<Plan, "sig" | "chosen"> | null;
};
const kg = (g: number) => `${(g / 1000).toFixed(1)} kg`, lt = (l: number) => `${Math.round(l * 10) / 10} litres`;
const list = (a: string[]) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);

/** Weather for one activity: its own place and its own hours. On a journey the colder end counts. */
export function weatherFor(a: Pick<Ask, "trip" | "weather">, o: Occasion, test?: { warmer: number; rain: number }) {
  const win = { ...windowOf(o), part: o.daypart }, to = placeOf(a.trip, o), from = departure(a.trip, o);
  const at = (p: typeof to) => { const w = weatherAt(a.weather, o.date, p); return { w, c: conditions(w, win, weatherAt(a.weather, shift(o.date, 1), p)) }; };
  const end = at(to), start = from && at(from), colder = start && start.c.feels != null && (end.c.feels == null || start.c.feels < end.c.feels) ? start : end, c = { ...colder.c, facts: { ...colder.c.facts } }, gap = start && start.c.feels != null && end.c.feels != null ? Math.abs(start.c.feels - end.c.feels) : 0;
  if (start) { c.facts.swing = Math.max(c.facts.swing ?? 0, Math.round(gap)); c.facts.rain_mm = start.c.facts.rain_mm == null ? end.c.facts.rain_mm : Math.max(start.c.facts.rain_mm, end.c.facts.rain_mm ?? 0); c.facts.snow_cm = Math.max(start.c.facts.snow_cm ?? 0, end.c.facts.snow_cm ?? 0); }
  if (test) { if (c.feels != null) c.feels += test.warmer; c.facts.rain_mm = test.rain; c.facts.rain_chance = null; c.facts.snow_cm = 0; }
  return { ...c, day: end.w, place: to, from: start ? { place: from!, feels: start.c.feels, to: end.c.feels } : null };
}
export function needFor(a: Ask, o: Occasion, test?: { warmer: number; rain: number }): Need {
  const c = weatherFor(a, o, test), p = profileOf(o), indoor = p.indoor === "indoor" && o.activity !== "travel", cold = c.feels != null && c.feels < ITINERARY.indoorTemperature;
  // Moving keeps you warm. Time indoors does too, but you still have to get there.
  const adjust = p.effort * ITINERARY.effortDegrees * (p.effort >= 2 ? 1 : 0) + (indoor && cold ? (ITINERARY.indoorTemperature - c.feels!) * ITINERARY.indoorWarmUp : 0);
  return {
    feels: c.feels, facts: { ...c.facts, ...(indoor ? { uv: null, wind: null } : {}), walk_km: p.walk, effort: p.effort, terrain: p.terrain ?? null, cover: p.cover ? "yes" : null, transport: o.activity === "travel" ? o.transport ?? null : null },
    activity: p.tag, label: activityOf(o.activity).label, band: p.band, dress: o.dress, adjust, indoor, styles: a.trip.styles, colours: a.trip.colours, sensitivity: a.trip.sensitivity, overrides: a.overrides, accepted: a.trip.accepted, exclude: a.trip.exclude, loved: a.loved, taste: a.taste, date: o.date,
  };
}
/** Identifies what one activity needs. A new time, place, activity or kind of weather changes it. */
export const signOf = (a: Ask, o: Occasion) => { const p = placeOf(a.trip, o), w = windowOf(o); return `${o.date}|${w.from}-${w.to}|${o.activity}|${p ? placeKey(p) : ""}|${signature(needFor(a, o))}`; };
const signTrip = (t: TripInput) => JSON.stringify([t.bag, t.mode, t.laundryEvery, [...t.exclude].sort()]);

export function basicsFor(items: Item[], days: number, laundryEvery: number | null): PackBasic[] {
  return RULES.basics.map(b => {
    const d = TYPES.basics[b.subcategory], own = items.filter(i => i.category === "basics" && i.subcategory === b.subcategory && i.laundry === "clean"), t = own[0] && traits(own[0]);
    const qty = b.perTrip ?? Math.min(days, laundryEvery ?? days) * (b.perDay ?? 1) + (b.spare ?? 0);
    return { key: "basic:" + b.subcategory, name: b.subcategory, qty, owned: Math.min(qty, own.reduce((s, i) => s + i.quantity, 0)), itemId: own[0]?.id ?? null, g: t?.weight ?? d.g, l: t?.volume ?? d.l };
  });
}
export function layering(items: Item[], ids: string[]) {
  const order = ["base", "shirt", "mid", "outer", "neck", "head", "gloves"], on = ids.map(id => items.find(i => i.id === id)!).filter(i => i && order.includes(slotOf(i))).sort((a, b) => order.indexOf(slotOf(a)) - order.indexOf(slotOf(b)));
  return on.map((i, n) => (n === 0 ? `Start with the ${i.name.toLowerCase()}.` : slotOf(i) === "outer" ? `Wear the ${i.name.toLowerCase()} on top and leave it open indoors.` : slotOf(i) === "mid" ? `Add the ${i.name.toLowerCase()} over it. Take it off when it warms up.` : `Keep the ${i.name.toLowerCase()} within reach.`));
}
/** What to wear from the same bag if the weather turns out clearly colder and wetter, or warmer. */
function alternative(a: Ask, o: Occasion, chosen: Candidate, packed: Item[]) {
  const c = weatherFor(a, o); if (c.feels == null) return null;
  const wet = (c.facts.rain_mm ?? 0) >= 1.5, test = wet ? { label: "If it stays dry and warmer", warmer: 5, rain: 0 } : { label: "If it turns colder and wet", warmer: -6, rain: 6 };
  const r = generate(packed, { ...needFor(a, o, test), exclude: [] }, { limit: 12 }), best = r.outfits.find(x => x.key !== chosen.key);
  if (best) return { label: test.label, ids: best.ids, note: "Uses only what is already in the bag." };
  return { label: test.label, ids: chosen.ids, note: r.gaps.length ? `Keep this outfit. The bag has nothing for ${r.gaps[0].label.toLowerCase()} in that weather.` : "Keep this outfit. It already covers that change." };
}
const CORE: Slot[] = ["base", "shirt", "mid", "outer", "bottom", "shoes"];
/** Up to three clearly different outfits. Those already in the bag come first, then ones that add something to it. */
export function alternatives(chosen: Candidate, inBag: Candidate[], wider: Candidate[], items: Item[], packed: Set<string>, max = 3): Option[] {
  const by = new Map(items.map(i => [i.id, i])), core = (c: Candidate) => c.ids.filter(id => by.has(id) && CORE.includes(slotOf(by.get(id)!))).sort(), pair = (c: Candidate) => { const on = core(c).map(id => by.get(id)!); return [topOf(on)?.id, on.find(i => slotOf(i) === "bottom")?.id].join("|"); }, all = (c: Candidate) => core(c).join("|");
  const out: Option[] = [], cores = new Set([all(chosen)]), pairs = new Set([pair(chosen)]);
  const take = (list: Candidate[], strict: boolean, limit: number) => { for (const c of list) { if (out.length >= limit) return; if (cores.has(all(c)) || (strict && pairs.has(pair(c)))) continue; cores.add(all(c)); pairs.add(pair(c)); const adds = c.ids.filter(id => !packed.has(id)); out.push({ ...c, adds, addsG: adds.reduce((s, id) => s + traits(by.get(id)!).weight, 0) }); } };
  take(inBag, true, Math.max(1, max - 1)); take(wider, true, max); take(inBag, false, max); take(wider, false, max);
  return out.sort((a, b) => a.adds.length - b.adds.length || b.score - a.score);
}
/** Finishing touches the user owns, kept apart from the outfit because nobody needs them. The same few pieces are preferred for the whole trip. */
function styling(a: Ask, o: Occasion, c: Candidate, items: Item[], liked: Map<string, number>) {
  const p = profileOf(o), need = needFor(a, o), have = new Set(c.ids.map(id => slotOf(items.find(i => i.id === id)!))), colours = c.ids.map(id => items.find(i => i.id === id)!.colour); if (p.effort >= 2 || p.tag === "beach") return [];
  const [lo, hi] = need.dress ? [need.dress - 1, need.dress + 1] : need.band ?? RULES.formality[need.activity] ?? [1, 5];
  const options = items.filter(i => i.category === "accessories" && i.laundry === "clean" && !a.trip.exclude.includes(i.id) && (["wrist", "hand", "waist", "jewellery"].includes(slotOf(i)) || (i.subcategory === "Tie" && need.activity === "formal event")) && !have.has(slotOf(i)) && traits(i).formal >= lo && traits(i).formal <= hi + 1)
    .map(i => ({ i, s: paletteScore([i.colour, ...colours]).score + (liked.get(i.id) ?? 0) * 0.05 + (i.favourite ? 0.1 : 0) })).sort((x, y) => y.s - x.s || x.i.id.localeCompare(y.i.id)), out: Item[] = [];
  for (const { i } of options) if (out.length < 2 && !out.some(x => slotOf(x) === slotOf(i))) out.push(i);
  for (const i of out) liked.set(i.id, (liked.get(i.id) ?? 0) + 1);
  return out.map(i => i.id);
}

/** Plans the trip. Activities that did not change keep their outfit, unless that makes the rest impossible. */
export async function makePlan(a: Ask, solve: Solve): Promise<Plan> {
  const sig = signTrip(a.trip), clean = new Set(a.items.filter(i => i.laundry === "clean").map(i => i.id)), open = new Set([...(a.locks ?? []).map(l => l.occasion), ...Object.keys(a.avoid ?? {})]);
  const old = a.previous?.sig === sig ? new Map(a.previous.chosen.map(c => [c.occasion, c])) : new Map<string, Chosen>();
  // A piece bought since the last plan should be used, so only outfits that still have to do without it are kept.
  const lacking = (o: Occasion) => new Set(wants(a.items, needFor(a, o)).map(w => w.rule));
  const same = a.trip.occasions.flatMap(o => { const c = old.get(o.id), gone = lacking(o); return c && !open.has(o.id) && !c.missing?.some(m => m.essential && !gone.has(m.rule)) && c.outfit.ids.every(id => clean.has(id)) && c.sig === signOf(a, o) ? [{ occasion: o.id, ids: c.outfit.ids, short: !!c.missing?.some(m => m.essential && !a.trip.accepted.includes(m.rule)) }] : []; });
  // Outfits that miss something essential go through the full check again, so the missing piece is still reported.
  const holds = same.filter(h => !h.short), soft = same.filter(h => h.short), first = await planOnce(a, holds, solve, soft);
  if (!holds.length || !first.tight) return { ...first.plan, sig };
  const { plan } = await planOnce(a, [], solve, same);
  return { ...plan, sig, notes: ["The other outfits could not all stay the same, so some of them were planned again.", ...plan.notes] };
}
/** Lets the server answer other visitors, and the host's health check, between two activities. */
const breathe = () => new Promise<void>(r => setTimeout(r, 0));
async function planOnce(a: Ask, holds: Lock[], solve: Solve, keep: Lock[] = []): Promise<{ plan: Plan; tight: boolean }> {
  const { trip, items } = a, days = tripDates(trip), notes: string[] = [], occ = inOrder(trip.occasions.filter(o => days.includes(o.date)));
  let tight = false;
  const base = (over: Partial<Plan>) => ({ tight, plan: { status: "conflict", chosen: [], items: [], basics: [], totals: { packedG: 0, packedL: 0, wornG: 0, pieces: 0 }, conflicts: [], gaps: [], notes, madeAt: new Date().toISOString(), ...over } as Plan });
  if (!occ.length) return base({ conflicts: [{ title: "No activities yet", detail: "Add at least one activity so there is something to dress for.", fix: [] }] });
  const unknown = [...new Map(occ.map(o => [o.date, weatherFor(a, o)])).entries()].filter(([, w]) => !w.day || w.day.source === "unavailable").map(([date]) => ({ date }));
  if (unknown.length) notes.push(`Weather is unavailable for ${unknown.length === 1 ? unknown[0].date : `${unknown.length} days`}. Those outfits ignore the weather. Enter the temperature yourself to include it.`);
  if (a.weather.some(w => w.source === "climate")) notes.push("Some days use averages from past years because they are beyond the forecast. Check again within two weeks of leaving.");
  const est = items.filter(i => i.weight_g == null || i.volume_l == null).length;
  if (est) notes.push(`${est} pieces use typical weights and volumes for their type. Weigh them for a more exact result.`);
  const missing = trip.mustCarry.filter(id => !items.some(i => i.id === id)); if (missing.length) notes.push("A must-carry piece is no longer in your wardrobe and was skipped.");

  const lock = new Map((a.locks ?? []).map(l => [l.occasion, l.ids])), hold = new Map(holds.map(l => [l.occasion, l.ids])), needs = new Map(occ.map(o => [o.id, needFor(a, o)])), own = new Set(items.map(i => i.id)), gaps = new Map<string, Gap & { occasions: string[] }>(), blocked = new Set<string>(), memo = new Map<string, ReturnType<typeof generate>>();
  // Longer trips get shorter lists, so the packing step stays quick.
  const room = (wide: boolean) => (wide ? Math.min(110, Math.max(16, Math.floor(2400 / occ.length))) : Math.min(34, Math.max(10, Math.floor(900 / occ.length))));
  const suggest = (need: Need, wide: boolean) => { const k = JSON.stringify([need, wide]); if (!memo.has(k)) memo.set(k, generate(items, need, { limit: room(wide), wide })); return memo.get(k)!; };
  const optionsOf = (o: Occasion, wide: boolean) => {
    const ids = lock.get(o.id) ?? hold.get(o.id), effort = profileOf(o).effort, one = { id: o.id, date: o.date, effort };
    if (ids?.every(id => own.has(id))) return { ...one, options: [judge(items, ids, needs.get(o.id)!, lock.has(o.id))] };
    let r = suggest(needs.get(o.id)!, wide); if (r.gaps.length && !wide) r = suggest(needs.get(o.id)!, true);
    // One missing piece must not leave the whole trip without outfits. It is named, and this activity gets the closest outfit there is.
    for (let n = 0; r.gaps.length && n < 5; n++) {
      const need = needs.get(o.id)!, stop = r.gaps.some(g => g.rule.startsWith("have-") || g.rule === "combination" || need.accepted?.includes(g.rule));
      for (const g of r.gaps) { const e = gaps.get(g.rule) ?? { ...g, occasions: [] }; if (!e.occasions.includes(o.id)) e.occasions.push(o.id); gaps.set(g.rule, e); }
      if (stop) { blocked.add(o.id); return { ...one, options: [] }; }
      needs.set(o.id, { ...need, accepted: [...(need.accepted ?? []), ...r.gaps.map(g => g.rule)] }); r = suggest(needs.get(o.id)!, true);
    }
    const no = new Set(a.avoid?.[o.id] ?? []), left = r.outfits.filter(c => !no.has(c.key));
    if (!left.length) notes.push("There is no other outfit for one of the activities, so it stayed the same.");
    const was = keep.find(k => k.occasion === o.id), list = left.length ? left : r.outfits;
    if (!was) return { ...one, options: list };
    const mine = judge(items, was.ids, needs.get(o.id)!, false);
    return { ...one, keep: mine.key, options: [mine, ...list.filter(c => c.key !== mine.key)] };
  };
  const options = async (wide: boolean) => { const all: ReturnType<typeof optionsOf>[] = []; for (const o of occ.filter(o => !blocked.has(o.id))) { await breathe(); all.push(optionsOf(o, wide)); } return all.filter(o => o.options.length); };
  let opt = await options(false);
  const conflicts: Conflict[] = [...gaps.values()].map(g => ({
    title: `${g.label}: nothing suitable is clean and available`, detail: `${g.why} You need ${g.missing}. This affects ${g.occasions.length} ${g.occasions.length === 1 ? "activity" : "activities"}.`,
    fix: g.rule.startsWith("have-") || g.rule === "combination" ? [{ label: "Add or wash a piece in the wardrobe", patch: "none" as const }] : [{ label: "Borrow or buy it, and plan without it for now", patch: "accept" as const, value: g.rule }],
  }));
  if (!opt.length) return base({ gaps: [...gaps.values()], conflicts });
  const kept = occ.filter(o => !blocked.has(o.id));

  const basics = basicsFor(items, days.length, trip.laundryEvery), extraG = trip.extras.reduce((s, e) => s + e.g, 0), extraL = trip.extras.reduce((s, e) => s + e.l, 0);
  // One set of underwear and socks is worn while travelling.
  const fixedG = extraG + basics.reduce((s, b) => s + b.g * (b.name === "Sleepwear" ? b.qty : b.qty - 1), 0), fixedL = extraL + basics.reduce((s, b) => s + b.l * (b.name === "Sleepwear" ? b.qty : b.qty - 1), 0);
  const model = (o: typeof opt, relax?: ModelInput["relax"]): ModelInput => {
    const ids = new Set([...o.flatMap(x => x.options.flatMap(c => c.ids)), ...trip.mustCarry]);
    const alone = new Set(o.flatMap(x => x.options.flatMap(c => { const t = topOf(c.ids.map(id => items.find(i => i.id === id)!).filter(Boolean)); return t ? [t.id] : []; })));
    return { occasions: o, dates: days, laundryEvery: trip.laundryEvery, mode: trip.mode, maxG: trip.bag.maxKg * 1000, maxL: trip.bag.litres, fixedG, fixedL, mustCarry: trip.mustCarry, relax, items: items.filter(i => ids.has(i.id)).map(i => { const t = traits(i); return { id: i.id, g: t.weight, l: t.volume, qty: i.quantity, rewear: t.slot === "mid" && alone.has(i.id) ? Math.min(2, t.rewear) : t.rewear /* against the skin it needs a wash sooner */, skin: t.slot === "base" || t.slot === "shirt" || alone.has(i.id) }; }) };
  };
  /** One change that covers both limits. The value holds litres and kilos. */
  const bigger = (g: number, l: number): Conflict["fix"][number] => { const L = Math.ceil(trip.bag.litres + Math.max(0, l)), K = Math.ceil(trip.bag.maxKg * 10 + Math.max(0, g) / 100) / 10; return { label: `Use a ${L} litre bag that may hold ${K} kg`, patch: "bag", value: `${L}|${K}` }; };
  let sol = await solveModel(model(opt), solve);
  // A short list of outfits can look impossible when the wardrobe is not, so widen the list before saying no.
  if (!sol) { opt = await options(true); sol = await solveModel(model(opt), solve); }
  if (!sol) {
    tight = true;
    const light = (m: ModelInput): ModelInput => ({ ...m, mode: "lightest" });
    sol = await solveModel(light(model(opt, { bag: true })), solve);
    if (sol) {
      const needG = trip.bag.maxKg * 1000 + sol.overG, needL = trip.bag.litres + sol.overL, h: Conflict["fix"] = [];
      if (sol.overG > 1 && sol.overL > 0.05) h.push(bigger(sol.overG, sol.overL));
      if (sol.overG > 1) h.push({ label: `Raise the weight limit to ${Math.ceil(needG / 100) / 10} kg`, patch: "weight", value: Math.ceil(needG / 100) / 10 });
      if (sol.overL > 0.05) h.push({ label: `Use a bag of ${Math.ceil(needL)} litres`, patch: "capacity", value: Math.ceil(needL) });
      if (trip.laundryEvery == null && days.length > 3) h.push({ label: "Wash clothes every 3 days", patch: "laundry", value: 3 });
      if (trip.mustCarry.length || trip.extras.length) h.push({ label: "Leave out a must-carry item", patch: "none" });
      conflicts.push({ title: "It does not fit the bag", detail: `The lightest set that covers every day needs about ${list([sol.overG > 1 ? `${kg(sol.overG)} more than your ${trip.bag.maxKg} kg limit` : "", sol.overL > 0.05 ? `${lt(sol.overL)} more than your ${trip.bag.litres} litre bag` : ""].filter(Boolean))}.`, fix: h });
    } else {
      sol = await solveModel(model(opt, { bag: true, rewear: true }), solve);
      if (!sol) return base({ conflicts: [{ title: "No plan was found in time", detail: "Shorten the trip or remove a locked outfit, then try again.", fix: [] }] });
      const names = sol.overWear.map(o => `${items.find(i => i.id === o.id)!.name} (${o.times} more ${o.times === 1 ? "day" : "days"} than it can be worn unwashed)`), win = Math.max(...windows(days, trip.laundryEvery).map(w => w.length));
      conflicts.push({ title: "Not enough clean clothes", detail: `The days between washes ask too much of: ${list(names)}.`, fix: [{ label: `Wash clothes every ${Math.max(1, Math.floor(win / 2))} days`, patch: "laundry", value: Math.max(1, Math.floor(win / 2)) }, { label: "Add another piece, or raise how often this one can be worn", patch: "none" }] });
      if (sol.overG > 1 || sol.overL > 0.05) conflicts.push({ title: "It does not fit the bag either", detail: `It is over by ${list([sol.overG > 1 ? kg(sol.overG) : "", sol.overL > 0.05 ? lt(sol.overL) : ""].filter(Boolean))}.`, fix: [bigger(sol.overG, sol.overL)] });
    }
  }
  const pack: PackItem[] = [...sol.qty].map(([id, qty]) => { const it = items.find(i => i.id === id)!, t = traits(it), worn = sol!.worn.has(id); return { id, qty, worn, packedQty: qty - (worn ? 1 : 0), days: [...new Set(kept.filter((_, i) => sol!.chosen[i].ids.includes(id)).map(o => o.date))], g: t.weight, l: t.volume, estimated: t.estimated.includes("weight") || t.estimated.includes("volume"), optional: !kept.some((o, i) => sol!.chosen[i].ids.includes(id) && isEssential(it, needs.get(o.id)!)) }; }).sort((x, y) => y.g - x.g);
  const packed = items.filter(i => sol!.qty.has(i.id)), inBag = new Set(packed.map(i => i.id)), liked = new Map(trip.mustCarry.map(id => [id, 2]));
  const chosen: Chosen[] = [];
  for (const [i, o] of kept.entries()) {
    await breathe();
    const c = sol!.chosen[i], need = needs.get(o.id)!, key = JSON.stringify([need, "bag"]); if (!memo.has(key)) memo.set(key, generate(packed, { ...need, exclude: [] }, { limit: 16 }));
    chosen.push({ occasion: o.id, outfit: c, locked: lock.has(o.id), sig: signOf(a, o), alternative: alternative(a, o, c, packed), layering: layering(items, c.ids), options: alternatives(c, memo.get(key)!.outfits, suggest(need, false).outfits, items, inBag), missing: [...wants(items, needFor(a, o)), ...[...gaps.values()].filter(g => g.occasions.includes(o.id)).map(g => ({ rule: g.rule, label: g.label, missing: g.missing, essential: true, note: "" }))].filter((m, n, l) => l.findIndex(x => x.rule === m.rule) === n), styling: styling(a, o, c, items, liked) });
  }
  if (!sol.optimal) notes.push("The solver reached its time limit. This is the best plan it found, not a proven optimum.");
  return base({
    gaps: [...gaps.values()], status: conflicts.length ? "conflict" : sol.optimal ? "ready" : "best-found", chosen, items: pack, basics, conflicts,
    totals: { packedG: Math.round(pack.reduce((s, p) => s + p.g * p.packedQty, 0) + fixedG), packedL: Math.round((pack.reduce((s, p) => s + p.l * p.packedQty, 0) + fixedL) * 10) / 10, wornG: pack.filter(p => p.worn).reduce((s, p) => s + p.g, 0), pieces: pack.length },
  });
}
