import "server-only";
import { z } from "zod";
import { TYPES, type Category, type Item } from "../items";
import { countPairs, type Pairs } from "../style/people";
import { learn, type Bit, type Choice, type Taste } from "../style/taste";
import { one, q, tx } from "./db";
import { HttpError } from "./http";
import { ownItems } from "./items";
const piece = z.object({ category: z.enum(["tops", "bottoms", "footwear"]), subcategory: z.string().max(40), colour: z.string().regex(/^#[0-9a-f]{6}$/i) }).refine(p => !!TYPES[p.category as Category][p.subcategory], "is not a kind of clothing");
/** Turned down: an outfit or a suggested piece. Taken: a suggested outfit, and how many were turned down before it. */
export const choiceInput = z.union([z.object({ no: z.array(z.uuid()).min(1).max(20) }).strict(), z.object({ piece }).strict(), z.object({ took: z.int().min(0).max(500) }).strict()]);
export type TasteInfo = { taste: Taste; /** How often the first suggestion was taken, among the latest ones. */ first: { hit: number; of: number }; refused: z.infer<typeof piece>[]; /** Whether this person shares, how many people do, and how many are needed. */ people: { sharing: boolean; joined: number; needed: number } };
/** With fewer people than this, or a pair worn by fewer than three of them, someone could guess whose taste it is. */
const ENOUGH = 5, SEEN = 3, HOUR = 36e5;
let crowd: { at: number; joined: number; pairs?: Pairs } | null = null;
/** Call when someone joins or leaves, so that it counts at once. */
export const forgetCrowd = () => { crowd = null; };
/** What everyone who agreed wears together, as numbers only. Counted again every hour. */
async function crowdOf() {
  if (crowd && Date.now() - crowd.at < HOUR) return crowd;
  const joined = (await q<{ id: string }>("select user_id as id from profiles where share_taste")).map(r => r.id); if (joined.length < ENOUGH) return (crowd = { at: Date.now(), joined: joined.length });
  const rows = await q<{ u: string; o: string; category: Category; subcategory: string; colour: string }>("select w.u,w.o,i.category,i.subcategory,i.colour from (select user_id as u,id::text as o,unnest(item_ids) as item from plans union all select f.user_id,f.id::text,x.item_id from outfits f join outfit_items x on x.outfit_id=f.id union all select user_id,id::text,unnest(item_ids) from choices where spot is not null) w join items i on i.id=w.item and i.user_id=w.u where w.u=any($1::uuid[]) limit 60000", [joined]);
  const by = new Map<string, Map<string, Pick<Bit, "category" | "subcategory" | "colour">[]>>(); for (const r of rows) { const m = by.get(r.u) ?? new Map(); by.set(r.u, m); m.set(r.o, [...(m.get(r.o) ?? []), r]); }
  return (crowd = { at: Date.now(), joined: joined.length, pairs: countPairs([...by.values()].map(m => [...m.values()]), { smooth: 3, least: SEEN }) });
}
/** An outfit that this person put together by hand in a trip. Picking again for the same activity replaces it. */
export const pickedByHand = (t: { q: typeof q }, u: string, spot: string, ids: string[]) => t.q("insert into choices(user_id,item_ids,spot) values ($1,$2,$3) on conflict (user_id,spot) where spot is not null do update set item_ids=excluded.item_ids,created_at=now()", [u, ids, spot]);
const age = (d: string | Date) => (Date.now() - +new Date(d)) / 864e5, KEEP = 400;
export async function saveChoice(u: string, c: z.infer<typeof choiceInput>) {
  if ("no" in c) { await ownItems(u, c.no); await q("insert into choices(user_id,item_ids) values ($1,$2)", [u, c.no]); }
  else if ("piece" in c) { await q("delete from choices where user_id=$1 and piece=$2::jsonb", [u, JSON.stringify(c.piece)]); await q("insert into choices(user_id,piece) values ($1,$2)", [u, JSON.stringify(c.piece)]); }
  else await q("insert into choices(user_id,tries) values ($1,$2)", [u, c.took]);
}
/** Lets a suggested piece be shown again. */
export const unrefuse = (u: string, p: z.infer<typeof piece>) => q("delete from choices where user_id=$1 and piece=$2::jsonb", [u, JSON.stringify(p)]);
/** Forgets everything. Outfits, plans and wishes stay, but only new ones are learned from. */
export const resetTaste = (u: string) => tx(async t => { await t.q("delete from choices where user_id=$1", [u]); await t.q("update profiles set taste_since=now() where user_id=$1", [u]); });
/** Learns from this person's own rows only. */
export async function tasteOf(u: string, items: Item[]): Promise<TasteInfo> {
  const me = await one<{ t: string | null; share: boolean }>("select taste_since as t,share_taste as share from profiles where user_id=$1", [u]), since = me?.t ?? "1970-01-01", all = await crowdOf(), by = new Map(items.map(i => [i.id, i]));
  const [plans, outfits, wishes, choices] = await Promise.all([
    q<{ item_ids: string[]; worn: boolean; created_at: string }>("select item_ids,worn,created_at from plans where user_id=$1 and created_at>$2 order by created_at desc limit $3", [u, since, KEEP]),
    q<{ ids: string[]; favourite: boolean; created_at: string }>("select o.favourite,o.created_at,array(select i.item_id from outfit_items i where i.outfit_id=o.id) as ids from outfits o where o.user_id=$1 and o.created_at>$2 order by o.created_at desc limit $3", [u, since, KEEP]),
    q<{ category: Category; subcategory: string; colour: string; created_at: string }>("select category,subcategory,colour,created_at from wishes where user_id=$1 and created_at>$2 order by created_at desc limit $3", [u, since, KEEP]),
    q<{ item_ids: string[]; piece: z.infer<typeof piece> | null; tries: number | null; spot: string | null; created_at: string }>("select item_ids,piece,tries,spot,created_at from choices where user_id=$1 order by created_at desc limit $2", [u, KEEP * 2]),
  ]);
  const whole = (ids: string[]) => (ids.every(i => by.has(i)) ? ids.map(i => by.get(i)!) : []), out: Choice[] = [], bit = (p: { category: Category; subcategory: string; colour: string }) => ({ ...p, pattern: "plain", fit: "" });
  for (const p of plans) out.push({ pieces: whole(p.item_ids), good: true, weight: p.worn ? 1 : 0.7, age: age(p.created_at) });
  for (const o of outfits) out.push({ pieces: whole(o.ids), good: true, weight: o.favourite ? 1.3 : 0.8, age: age(o.created_at) });
  for (const w of wishes) out.push({ pieces: [bit(w)], good: true, weight: 0.7, age: age(w.created_at) });
  const refused = choices.flatMap(c => c.piece ?? []), took = choices.filter(c => c.tries != null).slice(0, 20);
  for (const c of choices) if (c.piece) out.push({ pieces: [bit(c.piece)], good: false, weight: 0.6, age: age(c.created_at) }); else if (c.item_ids.length) out.push({ pieces: whole(c.item_ids), good: !!c.spot, weight: c.spot ? 0.9 : 0.6, age: age(c.created_at) });
  return { taste: { ...learn(out, items.filter(i => i.category !== "basics" && i.laundry !== "gone")), skipped: refused.map(p => `${p.subcategory}|${p.colour}`), ...(all.pairs ? { crowd: all.pairs } : {}) }, first: { hit: took.filter(c => !c.tries).length, of: took.length }, refused, people: { sharing: !!me?.share, joined: all.joined, needed: ENOUGH } };
}
export const oldPiece = (p: unknown) => { const r = piece.safeParse(p); if (!r.success) throw new HttpError(400, "That piece could not be found."); return r.data; };
