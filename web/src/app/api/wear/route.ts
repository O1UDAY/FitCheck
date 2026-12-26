import { z } from "zod";
import { tx } from "@/lib/server/db";
import { authed, body } from "@/lib/server/http";
import { ownItems } from "@/lib/server/items";
import { addWears, pastDay } from "@/lib/server/wears";
/** Marks pieces as worn on a day, today unless said otherwise. */
export const POST = authed(async ({ req, user }) => {
  const { ids, date } = await body(req, z.object({ ids: z.array(z.uuid()).min(1).max(20), date: z.iso.date().default(() => new Date().toISOString().slice(0, 10)) }));
  await ownItems(user.id, ids); await tx(t => addWears(t, user.id, ids, pastDay(date)));
});
