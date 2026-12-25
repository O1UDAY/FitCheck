import { authed, notFound } from "@/lib/server/http";
import { readOwned, readSmall } from "@/lib/server/files";
/** `?w=512` gives a smaller copy of a picture. Only this one size exists, so nobody can ask for endless variants. */
export const GET = authed(async ({ req, user, params }) => {
  const small = new URL(req.url).searchParams.get("w") === "512" ? await readSmall(user.id, params.id) : null, f = small ? { data: small, mime: "image/webp" } : await readOwned(user.id, params.id);
  if (!f) throw notFound("That file");
  // A file never changes under the same address, so the browser may keep it.
  return new Response(new Uint8Array(f.data), { headers: { "Content-Type": f.mime, "Cache-Control": "private, max-age=2592000, immutable", "Vary": "Cookie", "Content-Security-Policy": "default-src 'none'" } });
});
