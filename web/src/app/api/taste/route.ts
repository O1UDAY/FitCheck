import { authed, body, limit } from "@/lib/server/http";
import { listItems } from "@/lib/server/items";
import { choiceInput, oldPiece, resetTaste, saveChoice, tasteOf, unrefuse } from "@/lib/server/taste";
export const GET = authed(async ({ user }) => tasteOf(user.id, await listItems(user.id)));
export const POST = authed(async ({ req, user }) => { await limit(`taste:${user.id}`, 400, 3600); await saveChoice(user.id, await body(req, choiceInput)); });
/** With a piece in the address: show that suggestion again. Without: forget everything. */
export const DELETE = authed(async ({ req, user }) => { const s = new URL(req.url).searchParams; if (s.has("subcategory")) await unrefuse(user.id, oldPiece({ category: s.get("category"), subcategory: s.get("subcategory"), colour: s.get("colour") })); else await resetTaste(user.id); });
