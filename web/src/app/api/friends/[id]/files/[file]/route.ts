import { friendFile } from "@/lib/server/friends";
import { authed } from "@/lib/server/http";
/** Kept for a short time only, so a picture is gone soon after a friend stops sharing. */
export const GET = authed(async ({ req, user, params }) => { const f = await friendFile(user.id, params.id, params.file, new URL(req.url).searchParams.get("w") === "512"); return new Response(new Uint8Array(f.data), { headers: { "Content-Type": f.mime, "Cache-Control": "private, max-age=300", "Vary": "Cookie", "Content-Security-Policy": "default-src 'none'" } }); });
