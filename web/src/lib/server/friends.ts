import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { sha } from "./auth";
import { one, q, tx } from "./db";
import { readOwned, readSmall } from "./files";
import { HttpError, notFound } from "./http";
import type { Item } from "../items";
export type Friend = { id: string; name: string; /** Whether I let them see my clothes. */ shows: boolean; /** Whether they let me see theirs. */ open: boolean; pieces: number };
export type FriendItem = Pick<Item, "id" | "name" | "category" | "subcategory" | "colour" | "colours" | "brand" | "cutout_file">;
export type Idea = { id: string; name: string; note: string; item_ids: string[]; created_at: string; from: string; mine: boolean };
/** What a friend may see: clothes in use, never underwear and sleepwear, and never prices, notes or the original photos. */
const SHOWN = "category<>'basics' and laundry not in ('gone','stored')";
export const listFriends = (u: string) => q<Friend>(`select f.friend_id as id,p.display_name as name,f.shows,coalesce(b.shows,false) as open,case when b.shows then (select count(*)::int from items where user_id=f.friend_id and ${SHOWN}) else 0 end as pieces from friends f join profiles p on p.user_id=f.friend_id left join friends b on b.user_id=f.friend_id and b.friend_id=f.user_id where f.user_id=$1 order by p.display_name`, [u]);
async function canSee(me: string, friend: string) { if (!(await one("select 1 from friends where user_id=$1 and friend_id=$2 and shows", [friend, me]))) throw notFound("That wardrobe"); }
export async function friendItems(me: string, friend: string) { await canSee(me, friend); return q<FriendItem>(`select id,name,category,subcategory,colour,colours,brand,cutout_file from items where user_id=$1 and ${SHOWN} order by category,name`, [friend]); }
/** Only the cutout of a piece on show. Any other file of a friend stays closed, even when its address is known. */
export async function friendFile(me: string, friend: string, file: string, small: boolean) {
  await canSee(me, friend); if (!z.uuid().safeParse(file).success || !(await one(`select 1 from items where user_id=$1 and cutout_file=$2 and ${SHOWN}`, [friend, file]))) throw notFound("That picture");
  const s = small ? await readSmall(friend, file) : null, f = s ? { data: s, mime: "image/webp" } : await readOwned(friend, file); if (!f) throw notFound("That picture"); return f;
}
export async function invite(u: string) { const token = randomBytes(24).toString("base64url"); await q("delete from invites where user_id=$1 or expires_at<now()", [u]); await q("insert into invites(token_hash,user_id,expires_at) values ($1,$2,now()+interval '7 days')", [sha(token), u]); return token; }
export const inviter = (token: string) => one<{ user_id: string; name: string }>("select i.user_id,p.display_name as name from invites i join profiles p on p.user_id=i.user_id where token_hash=$1 and expires_at>now()", [sha(token)]);
export async function accept(u: string, token: string) {
  const i = await inviter(token); if (!i) throw new HttpError(410, "This invitation has been used or is too old. Ask for a new one."); if (i.user_id === u) throw new HttpError(400, "This is your own invitation. Send it to a friend.");
  await tx(async t => { if (!(await t.q("delete from invites where token_hash=$1 returning 1", [sha(token)])).length) throw new HttpError(410, "This invitation has been used."); for (const [a, b] of [[u, i.user_id], [i.user_id, u]]) await t.q("insert into friends(user_id,friend_id) values ($1,$2) on conflict do nothing", [a, b]); });
  return i.name;
}
export async function unfriend(u: string, f: string) { await tx(async t => { await t.q("delete from friends where (user_id=$1 and friend_id=$2) or (user_id=$2 and friend_id=$1)", [u, f]); await t.q("delete from looks_for where (from_id=$1 and to_id=$2) or (from_id=$2 and to_id=$1)", [u, f]); }); }
export const listIdeas = (u: string) => q<Idea>("select l.id,l.name,l.note,l.item_ids,l.created_at,p.display_name as from,l.from_id=$1 as mine from looks_for l join profiles p on p.user_id=l.from_id where l.to_id=$1 order by l.created_at desc", [u]);
export async function sendIdea(u: string, to: string, d: { name: string; note: string; item_ids: string[] }) {
  const seen = new Set((await friendItems(u, to)).map(i => i.id)); if (!d.item_ids.every(i => seen.has(i))) throw notFound("One of those pieces");
  const [{ n }] = await q<{ n: number }>("select count(*)::int as n from looks_for where from_id=$1 and to_id=$2", [u, to]); if (n >= 50) throw new HttpError(400, "Your friend has 50 ideas from you already. Wait until some are saved or removed.");
  await q("insert into looks_for(from_id,to_id,name,note,item_ids) values ($1,$2,$3,$4,$5)", [u, to, d.name, d.note, d.item_ids]);
}
/** Saving turns the idea into one of your own outfits. Pieces deleted in the meantime are left out. */
export async function takeIdea(u: string, id: string, save: boolean) {
  return tx(async t => {
    const [i] = await t.q<{ name: string; item_ids: string[] }>("delete from looks_for where to_id=$1 and id=$2 returning name,item_ids", [u, id]); if (!i) throw notFound("That idea"); if (!save) return null;
    const have = new Set((await t.q<{ id: string }>("select id from items where user_id=$1 and id=any($2::uuid[])", [u, i.item_ids])).map(x => x.id)), ids = i.item_ids.filter(x => have.has(x)); if (!ids.length) throw new HttpError(410, "You no longer have these pieces.");
    const [o] = await t.q<{ id: string }>("insert into outfits(user_id,name,mode,tags) values ($1,$2,'fitting','{}') returning id", [u, i.name]);
    for (const [z, x] of ids.entries()) await t.q("insert into outfit_items(user_id,outfit_id,item_id,z) values ($1,$2,$3,$4)", [u, o.id, x, z]); return o.id;
  });
}
