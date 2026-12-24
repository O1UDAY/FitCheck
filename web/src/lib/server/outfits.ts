import "server-only";
import { z } from "zod";
import { q, tx } from "./db";
import { allOrNothing, dropFiles, saveImage } from "./files";
import { HttpError, notFound } from "./http";
import { ownItems } from "./items";

export const outfitInput = z.object({
  name: z.string().trim().min(1, "is needed").max(80), mode: z.enum(["board", "fitting"]), tags: z.array(z.string().max(30)).max(12).default([]), background: z.string().max(40).default(""), photo_id: z.uuid().nullable().default(null),
  family: z.uuid().optional(), favourite: z.boolean().default(false), items: z.array(z.object({ id: z.uuid(), z: z.int(), transform: z.record(z.string().max(20), z.union([z.number(), z.boolean(), z.array(z.number()).max(80)])) })).min(1, "need at least one piece").max(30).refine(l => new Set(l.map(i => i.id)).size === l.length, "the same piece is listed twice"),
});
export type OutfitRow = { id: string; name: string; mode: "board" | "fitting"; tags: string[]; photo_id: string | null; cover_file: string | null; background: string; family: string; version: number; favourite: boolean; created_at: string; items: { id: string; z: number; transform: Record<string, number | boolean | number[]> }[] };
const SELECT = `select o.*, coalesce((select json_agg(json_build_object('id',i.item_id,'z',i.z,'transform',i.transform) order by i.z) from outfit_items i where i.outfit_id=o.id),'[]') as items from outfits o`;
export const listOutfits = (u: string) => q<OutfitRow>(`${SELECT} where o.user_id=$1 order by o.updated_at desc`, [u]);
export async function getOutfit(u: string, id: string) { const [r] = await q<OutfitRow>(`${SELECT} where o.user_id=$1 and o.id=$2`, [u, id]); if (!r) throw notFound("That outfit"); return r; }

export async function saveOutfit(u: string, form: FormData, id?: string) {
  let raw: unknown;
  try { raw = JSON.parse(String(form.get("data"))); } catch { throw new HttpError(400, "The outfit details are missing."); }
  const d = outfitInput.parse(raw), cover = form.get("cover");
  await ownItems(u, d.items.map(i => i.id));
  if (d.photo_id && !(await q("select 1 from photos where user_id=$1 and id=$2", [u, d.photo_id])).length) throw notFound("That photo");
  if (d.family && !(await q("select 1 from outfits where user_id=$1 and family=$2", [u, d.family])).length) throw notFound("That outfit");
  const old = id ? await getOutfit(u, id) : null;
  const { file, newId } = await allOrNothing(u, async keep => {
    const file = cover instanceof Blob && cover.size ? await keep(saveImage(u, "cover", cover, { alpha: true, max: 1200 })) : null;
    const newId = await tx(async t => {
      let oid = id;
      if (id) await t.q("update outfits set name=$3,mode=$4,tags=$5,background=$6,photo_id=$7,cover_file=coalesce($8,cover_file),updated_at=now() where user_id=$1 and id=$2", [u, id, d.name, d.mode, d.tags, d.background, d.photo_id, file?.id ?? null]);
      else oid = (await t.q<{ id: string }>(`insert into outfits(user_id,name,mode,tags,background,photo_id,cover_file,favourite,family,version) values ($1,$2,$3,$4,$5,$6,$7,$9,coalesce($8,gen_random_uuid()),(select coalesce(max(version),0)+1 from outfits where user_id=$1 and family=$8)) returning id`, [u, d.name, d.mode, d.tags, d.background, d.photo_id, file?.id ?? null, d.family ?? null, d.favourite]))[0].id;
      await t.q("delete from outfit_items where user_id=$1 and outfit_id=$2", [u, oid]);
      for (const i of d.items) await t.q("insert into outfit_items(user_id,outfit_id,item_id,z,transform) values ($1,$2,$3,$4,$5)", [u, oid, i.id, i.z, JSON.stringify(i.transform)]);
      return oid!;
    });
    return { file, newId };
  });
  if (file && old?.cover_file) await dropFiles(u, [old.cover_file]);
  return getOutfit(u, newId);
}
