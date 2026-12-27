import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { phoneOf } from "@/lib/install";
import { BACKS, backOf } from "@/lib/look";
test("each phone gets its own install steps", () => {
  expect(phoneOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", 5)).toBe("iphone"); expect(phoneOf("Mozilla/5.0 (Linux; Android 15; Pixel 9)", 5)).toBe("android");
  // An iPad says it is a Mac, but a Mac has no touch screen.
  expect(phoneOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe("iphone"); expect(phoneOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)).toBe("other"); expect(phoneOf("Mozilla/5.0 (Windows NT 10.0)", 10)).toBe("other");
});
test("the status bar has the page colour of every look", () => {
  const css = readFileSync("src/app/globals.css", "utf8"), found = Object.fromEntries([...css.matchAll(/\[data-theme="(\w+)"\] \{ --bg:(#\w+)/g)].map(m => [m[1], m[2]])); expect(BACKS).toEqual(found); expect(backOf(null)).toBe(BACKS.gallery);
});
