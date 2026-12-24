import { describe, expect, it } from "vitest";
import { ownFor, parseFeed, seasonHere, trendsFrom } from "../../src/lib/style/trends";
import type { Item } from "../../src/lib/items";
const s = (title: string, site = "A", date = "2026-12-10") => ({ title, site, date, link: `https://x.test/${title.length}${site}` });
describe("trends", () => {
  it("reads feeds safely", () => { const x = parseFeed(`<rss><item><title><![CDATA[The Best <b>Coats</b> &amp; Boots]]></title><link>https://a.test/1</link><pubDate>Thu, 10 Dec 2026 08:00:00 GMT</pubDate></item><item><title>Bad</title><link>javascript:alert(1)</link><pubDate>Thu, 10 Dec 2026 08:00:00 GMT</pubDate></item></rss>`, "A"); expect(x).toEqual([{ title: "The Best Coats & Boots", link: "https://a.test/1", site: "A", date: "2026-12-10" }]); });
  it("counts what several headlines share, for the season only", () => { const all = [s("How to wear a long coat"), s("The coats of winter", "B"), s("Linen for the beach"), s("Linen shirts again", "B"), s("One beanie")]; expect(trendsFrom(all, "winter", "2026-12-24").map(t => t.id)).toEqual(["coat"]); expect(trendsFrom(all, "summer", "2026-12-24").map(t => t.id)).toEqual(["linen"]); });
  it("ignores old stories and beauty", () => { expect(trendsFrom([s("Boots forever", "A", "2026-08-01"), s("Boots now", "B", "2026-08-02"), s("Brown hair boots"), s("Mascara for boots")], "winter", "2026-12-24")).toEqual([]); });
  it("matches only owned pieces", () => { const i = (subcategory: string, category = "tops") => ({ id: subcategory, subcategory, category, name: "", fabric: "", colour: "#7c2f2c", fit: "", pattern: "plain" }) as unknown as Item; expect(ownFor("coat", [i("Coat"), i("Shirt")]).map(x => x.id)).toEqual(["Coat"]); expect(ownFor("burgundy", [i("Shirt")])).toHaveLength(1); });
  it("knows the season from place and date", () => { expect(seasonHere("2026-12-24", "Asia/Kolkata")).toBe("winter"); expect(seasonHere("2026-07-24", "Asia/Calcutta")).toBe("monsoon"); expect(seasonHere("2026-12-24", "Australia/Sydney")).toBe("summer"); expect(seasonHere("2026-10-24", "Europe/London")).toBe("autumn"); });
});
