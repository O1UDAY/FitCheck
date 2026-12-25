import { limit, notFound, open, visitor } from "@/lib/server/http";
import { readOwned, readSmall } from "@/lib/server/files";
import { sharedOutfit } from "@/lib/server/shares";
/** A picture of a shared outfit: the outfit itself, or one of its pieces with `?i=`. The link is checked every time, so turning it off works at once. */
export const GET = open(async ({ req, params }) => {
  await limit(`shared:${visitor(req)}`, 600, 900);
  const o = await sharedOutfit(params.token), i = new URL(req.url).searchParams.get("i"), file = i ? o?.items.find(x => x.id === i)?.file : o?.cover_file; if (!o || !file) throw notFound("That picture");
  const small = i ? await readSmall(o.user_id, file) : null, f = small ? { data: small, mime: "image/webp" } : await readOwned(o.user_id, file); if (!f || !f.mime.startsWith("image/")) throw notFound("That picture");
  return new Response(new Uint8Array(f.data), { headers: { "Content-Type": f.mime, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex", "Content-Security-Policy": "default-src 'none'" } });
});
