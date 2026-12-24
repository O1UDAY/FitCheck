import { authed, HttpError, limit } from "@/lib/server/http";
import { headlines } from "@/lib/server/trends";
import { trendsFrom, type Season } from "@/lib/style/trends";
const SEASONS = ["winter", "spring", "summer", "autumn", "monsoon"];
export const GET = authed(async ({ req, user }) => {
  await limit(`trends:${user.id}`, 60, 3600); const s = new URL(req.url).searchParams.get("season") ?? ""; if (!SEASONS.includes(s)) throw new HttpError(400, "Choose a season.");
  const h = await headlines(); if (!h.stories.length) throw new HttpError(502, "None of the fashion sites are answering right now. Try again in a few minutes.");
  return { trends: trendsFrom(h.stories, s as Season, new Date().toISOString().slice(0, 10)), sites: h.sites, at: h.at };
});
