import { describe, expect, it, vi } from "vitest";
import { family, pairScore } from "@/lib/style/colour";
import { generate } from "@/lib/style/score";
import { usual } from "@/lib/trips/itinerary";
import { slotOf } from "@/lib/items";
import { wardrobe } from "./kit";
const rows = vi.hoisted(() => [] as unknown[][]);
vi.mock("@/lib/server/db", () => ({ q: async (_: string, p: unknown[]) => { rows.push(p); return []; }, one: async () => null, tx: async () => null }));
const need = (activity: string, feels: number) => { const u = usual(activity); return { activity, feels, facts: u.facts, adjust: u.adjust }; };
describe("style engine", () => {
  it("rates colour schemes in a sensible order", () => {
    const s = (a: string, b: string) => pairScore(a, b).score, opposite = s("#1f4e9c", "#d9782d"), clash = s("#c22a2a", "#d0209a");
    expect(s("#1f4e9c", "#1f7f9c")).toBeGreaterThan(clash); expect(s("#1f4e9c", "#14305f")).toBeGreaterThan(clash); expect(s("#f4f1e8", "#1f4e9c")).toBeGreaterThan(opposite); expect(opposite).toBeGreaterThan(clash + 0.05); expect(pairScore("#1f4e9c", "#d9782d").why).toMatch(/opposite|contrast|complement/i);
  });
  it("does not call magenta red", () => { expect(family("#d0209a")).toBe("pink"); expect(family("#c22a2a")).toBe("red"); });
  it("keeps boots off the beach in the heat", () => { const w = wardrobe(), o = generate(w, need("beach", 30), { limit: 3 }).outfits; expect(o.length).toBeGreaterThan(0); for (const x of o) expect(w.filter(i => x.ids.includes(i.id)).map(i => i.subcategory)).not.toContain("Boots"); });
  it("still allows boots in the cold", () => { const w = wardrobe(); expect(generate(w, need("sightseeing", 3), { limit: 12 }).outfits.some(x => x.ids.includes("boots"))).toBe(true); });
  it("builds every outfit around a chosen piece, for every kind of piece", () => {
    const w = wardrobe(); for (const i of w.filter(x => x.category !== "basics")) { const o = generate(w, { activity: "sightseeing", feels: 12, facts: {} }, { limit: 6, pin: [i.id] }).outfits; expect(o.length, i.name).toBeGreaterThan(0); expect(o.every(x => x.ids.includes(i.id)), i.name).toBe(true); expect(new Set(o.map(x => x.key)).size).toBe(o.length); for (const x of o) { const s = x.ids.map(k => slotOf(w.find(q => q.id === k)!)); expect(new Set(s).size, i.name).toBe(s.length); } }
  });
});
describe("mail", () => {
  it("survives a mail outage and never keeps a reset link", async () => {
    process.env.RESEND_API_KEY = "test-only"; process.env.MAIL_FROM = "a@example.test"; const f = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("down")), e = vi.spyOn(console, "error").mockImplementation(() => {});
    const { sendMail } = await import("@/lib/server/mail"); await expect(sendMail({ id: "u", email: "b@example.test" } as never, "Reset", "http://x/reset?token=SECRET", true)).resolves.toBeFalsy(); expect(f).toHaveBeenCalled(); expect(JSON.stringify(rows)).not.toContain("SECRET"); expect(JSON.stringify(e.mock.calls)).not.toContain("SECRET"); f.mockRestore(); e.mockRestore(); delete process.env.RESEND_API_KEY; delete process.env.MAIL_FROM;
  });
});
