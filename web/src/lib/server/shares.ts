import "server-only";
import { randomBytes } from "node:crypto";
import { one, q } from "./db";
import { getOutfit } from "./outfits";
export async function shareOutfit(userId: string, outfitId: string) {
  await getOutfit(userId, outfitId);
  await q("insert into shares(token,user_id,outfit_id) values ($1,$2,$3) on conflict (outfit_id) do nothing", [randomBytes(18).toString("base64url"), userId, outfitId]);
  return (await one<{ token: string }>("select token from shares where user_id=$1 and outfit_id=$2", [userId, outfitId]))!.token;
}
export type Shared = { user_id: string; name: string; cover_file: string | null; items: { id: string; name: string; subcategory: string; file: string | null }[] };
/** Everything a visitor with the link may see. Notes, prices, brands and the owner's name stay private. */
export async function sharedOutfit(token: string): Promise<Shared | null> {
  if (!/^[\w-]{24}$/.test(token)) return null;
  const o = await one<Omit<Shared, "items"> & { id: string }>("select o.id,o.user_id,o.name,o.cover_file from shares s join outfits o on o.id=s.outfit_id where s.token=$1", [token]);
  return o ? { ...o, items: await q("select i.id,i.name,i.subcategory,coalesce(i.cutout_file,i.original_file) as file from outfit_items x join items i on i.id=x.item_id where x.outfit_id=$1 order by x.z desc", [o.id]) } : null;
}
