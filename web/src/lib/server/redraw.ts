import "server-only";
import sharp from "sharp";
import { family } from "@/lib/style/colour";
import { TYPES, type Category } from "@/lib/items";
import { q } from "./db";
import { fault } from "./faults";
import { HttpError } from "./http";
/** One day of the free plan is about 90 pictures for the whole site. One person cannot use them all. */
const ALL = 85, EACH = 40, MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
const FULL = "Today's free redraws are used up. They come back tomorrow. Your own cutout can still be used.";
const keys = () => ({ account: process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ?? "", token: process.env.CLOUDFLARE_AI_TOKEN?.trim() ?? "" });
export const redrawOn = () => { const k = keys(); return !!k.account && !!k.token; };
const day = () => new Date().toISOString().slice(0, 10), mine = (u: string) => `redraw:${day()}:${u}`, site = () => `redraw:${day()}`;
export async function redrawsLeft(u: string) {
  const r = await q<{ key: string; hits: number }>("select key,hits from rate_limits where key=any($1::text[])", [[mine(u), site()]]), used = (k: string) => r.find(x => x.key === k)?.hits ?? 0;
  return Math.max(0, Math.min(EACH - used(mine(u)), ALL - used(site())));
}
const count = (key: string, by: number) => q("insert into rate_limits(key,hits,reset_at) values ($1,greatest($2::int,0),now()+interval '1 day') on conflict (key) do update set hits=greatest(rate_limits.hits+$2::int,0)", [key, by]);
export const isType = (category: string, sub: string) => !!TYPES[category as Category]?.[sub];
/** Only fixed words and a named colour go in, never text somebody typed. */
export function wording(category: string, sub: string, hex: string, dark: boolean) {
  const what = `${family(hex)} ${sub.toLowerCase()}`, back = dark ? "plain even mid-grey background, no shadow" : "pure white background, no shadow";
  const neat = category === "footwear" ? "Clean, seen from the same angle, the same pair" : category === "accessories" ? "Clean and neat, seen from the front" : `Front view, symmetrical, the empty garment on its own. ${category === "bottoms" ? "Both legs hang straight down, side by side" : "Shoulders level, both sleeves hang straight down at the sides, and the empty neck opening shows only the inside of the collar"}. The fabric is freshly steamed and perfectly smooth, with no wrinkles, creases or fold lines anywhere`;
  return `Turn this into a professional online shop product photo of the same ${what}. ${neat}, whole item visible, centred on a ${back}, soft even studio light. Keep the exact same item: same colour, fabric, pattern, print, logo, pockets, buttons, zips, seams, length and shape. Do not add a pocket, label or logo that is not in the photo. No person, no hanger, no mannequin, no extra text.`;
}
export async function redraw(u: string, picture: Blob, o: { category: string; subcategory: string; colour: string; dark: boolean; seed: number }) {
  if (!redrawOn()) throw new HttpError(503, "Redrawing is not set up on this site yet.");
  if (!(await redrawsLeft(u))) throw new HttpError(429, FULL);
  let input: Buffer;
  try { input = await sharp(Buffer.from(await picture.arrayBuffer()), { limitInputPixels: 4e6 }).flatten({ background: "#fff" }).resize(504, 504, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 95 }).toBuffer(); } catch { throw new HttpError(400, "That picture could not be read."); }
  await count(mine(u), 1); await count(site(), 1);
  const back = async () => { await count(mine(u), -1); await count(site(), -1); };
  const f = new FormData(); f.set("prompt", wording(o.category, o.subcategory, o.colour, o.dark)); f.set("input_image_0", new Blob([new Uint8Array(input)], { type: "image/jpeg" }), "piece.jpg"); f.set("width", "1024"); f.set("height", "1024"); f.set("seed", String(o.seed));
  const k = keys(); let r: Response, j: { result?: { image?: string }; errors?: { code?: number }[] };
  try { r = await fetch(`${process.env.TEST_REDRAW || "https://api.cloudflare.com"}/client/v4/accounts/${encodeURIComponent(k.account)}/ai/run/${MODEL}`, { method: "POST", headers: { Authorization: `Bearer ${k.token}` }, body: f, signal: AbortSignal.timeout(60_000) }); j = await r.json(); }
  catch { await back(); throw new HttpError(502, "The redraw took too long. Try again, or keep your photo."); }
  if (!r.ok || !j.result?.image) {
    await back(); const code = j.errors?.[0]?.code ?? 0;
    if (r.status === 429) throw new HttpError(429, code === 3040 ? "Many pictures are being redrawn right now. Try again in a minute." : FULL);
    await fault("redraw", `Cloudflare answered ${r.status}, code ${code}`);
    throw new HttpError(502, r.status === 401 || r.status === 403 ? "Cloudflare did not accept this site's key. The owner has to check it." : "This picture could not be redrawn. Try again, or keep your photo.");
  }
  return sharp(Buffer.from(j.result.image, "base64"), { limitInputPixels: 8e6 }).webp({ quality: 92 }).toBuffer();
}
