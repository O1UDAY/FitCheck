import "server-only";
import { z } from "zod";
import { one, q, tx } from "./db";
import { allOrNothing, dropFiles, saveImage } from "./files";
import { HttpError, notFound } from "./http";
import { ownItems } from "./items";
import { addWears, dropWears, pastDay } from "./wears";
export type PlanRow = { id: string; date: string; outfit_id: string | null; item_ids: string[]; occasion: string; worn: boolean; selfie_file: string | null };
const COLS = "id,to_char(date,'YYYY-MM-DD') as date,outfit_id,item_ids,occasion,worn,selfie_file";
export const planInput = z.object({ date: z.iso.date(), outfit_id: z.uuid().nullable(), item_ids: z.array(z.uuid()).min(1, "need at least one piece").max(20), occasion: z.string().trim().max(60), worn: z.boolean() });
export const listPlans = (u: string, from: string, to: string) => q<PlanRow>(`select ${COLS} from plans where user_id=$1 and date between $2 and $3 order by date,created_at`, [u, from, to]);
export async function getPlan(u: string, id: string) { const r = await one<PlanRow>(`select ${COLS} from plans where user_id=$1 and id=$2`, [u, id]); if (!r) throw notFound("That planned outfit"); return r; }
/** Saves one planned outfit. Its wears are taken back and counted again, so a change never leaves wrong numbers behind. */
export async function savePlan(u: string, d: Partial<z.infer<typeof planInput>>, id?: string) {
  const old = id ? await getPlan(u, id) : null, n = { outfit_id: null, occasion: "", worn: false, ...old, ...d } as PlanRow;
  if (d.item_ids) await ownItems(u, d.item_ids);
  if (d.outfit_id && !(await one("select 1 from outfits where user_id=$1 and id=$2", [u, d.outfit_id]))) throw notFound("That outfit");
  if (n.worn) pastDay(n.date);
  const nid = await tx(async t => {
    if (old?.worn) { await t.q("update plans set worn=false where user_id=$1 and id=$2", [u, id]); await dropWears(t, u, old.item_ids, old.date); }
    const v = [u, n.date, n.outfit_id, n.item_ids, n.occasion, n.worn];
    const [r] = id ? await t.q<{ id: string }>("update plans set date=$2,outfit_id=$3,item_ids=$4,occasion=$5,worn=$6 where user_id=$1 and id=$7 returning id", [...v, id]) : await t.q<{ id: string }>("insert into plans(user_id,date,outfit_id,item_ids,occasion,worn) values ($1,$2,$3,$4,$5,$6) returning id", v);
    if (n.worn) await addWears(t, u, n.item_ids, n.date);
    return r.id;
  });
  return getPlan(u, nid);
}
export async function dropPlan(u: string, id: string) {
  const p = await getPlan(u, id);
  await tx(async t => { await t.q("delete from plans where user_id=$1 and id=$2", [u, id]); if (p.worn) await dropWears(t, u, p.item_ids, p.date); });
  await dropFiles(u, [p.selfie_file]);
}
/** A photo of the outfit in real life. It counts as wearing it. */
export async function setSelfie(u: string, id: string, f: FormDataEntryValue | null) {
  const p = await getPlan(u, id); if (!(f instanceof Blob)) throw new HttpError(400, "Choose a picture first."); pastDay(p.date);
  await allOrNothing(u, async keep => { const s = await keep(saveImage(u, "selfie", f, { max: 1600 })); await q("update plans set selfie_file=$3 where user_id=$1 and id=$2", [u, id, s.id]); });
  await dropFiles(u, [p.selfie_file]); return p.worn ? getPlan(u, id) : savePlan(u, { worn: true }, id);
}
