import sharp from "sharp";
import { z } from "zod";
import { fetchOut } from "@/lib/server/fetch-out";
import { authed, body, HttpError, limit } from "@/lib/server/http";
import { readShop } from "@/lib/shop";
/** Reads one product page that the visitor asked for. The picture comes back with it, because browsers may not read pictures of other sites. */
export const POST = authed(async ({ req, user }) => {
  const { url } = await body(req, z.object({ url: z.string().trim().min(4).max(2000) })); await limit(`shop:${user.id}`, 40, 3600);
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(url) && !/^https?:/i.test(url)) throw new HttpError(400, "That is not a web address."); const page = await fetchOut(/^https?:\/\//i.test(url) ? url : `https://${url}`, 6_000_000, "text/html"), found = readShop(page.data.toString("utf8"), page.url);
  if (!found) throw new HttpError(422, "No product was found on that page.");
  let picture: string | null = null; if (found.image) try { const p = await fetchOut(found.image, 15_000_000, "image/avif,image/webp,image/*"); picture = "data:image/jpeg;base64," + (await sharp(p.data, { limitInputPixels: 60_000_000 }).rotate().resize(1400, 1400, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer()).toString("base64"); } catch { /* the details are still useful without it */ }
  return { ...found, url: page.url, picture };
});
