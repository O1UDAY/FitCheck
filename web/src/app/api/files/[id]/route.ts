import sharp from "sharp";
import { authed, notFound } from "@/lib/server/http";
import { readOwned } from "@/lib/server/files";
/** `?w=512` gives a smaller copy of a picture. Only this one size exists, so nobody can ask for endless variants. */
export const GET = authed(async ({ req, user, params }) => {
  const f = await readOwned(user.id, params.id);
  if (!f) throw notFound("That file");
  const small = f.mime.startsWith("image/") && new URL(req.url).searchParams.get("w") === "512";
  const data = small ? await sharp(f.data).resize(512, 512, { fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer() : f.data;
  return new Response(new Uint8Array(data), { headers: { "Content-Type": small ? "image/webp" : f.mime, "Cache-Control": "private, max-age=86400, immutable", "Vary": "Cookie", "Content-Security-Policy": "default-src 'none'" } });
});
