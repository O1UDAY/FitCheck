import { api } from "./client";
import type { Found } from "./shop";
/** Reads a product page through the server, and hands over its picture as a file. */
export async function readLink(url: string) { const r = await api<Found & { url: string; picture: string | null }>("shop-link", "POST", { url }); let file: File | null = null; if (r.picture) { const b = Uint8Array.from(atob(r.picture.split(",")[1]), c => c.charCodeAt(0)); file = new File([b], "shop.jpg", { type: "image/jpeg" }); } return { ...r, file }; }
/** Apps often share a link inside a sentence. */
export const linkIn = (s: string) => s.match(/https?:\/\/[^\s"'<>]+/)?.[0] ?? "";
