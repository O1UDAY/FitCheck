import { imageOf, slotOf, topOf, type Item } from "./items";
/** What a photo of an outfit shows. The outermost top hides the ones below it, so only that one is made. */
export function lookOf(items: Item[]) {
  const by = (s: string) => items.find(i => slotOf(i) === s && imageOf(i)), top = by("outer") ?? by("mid") ?? topOf(items.filter(i => imageOf(i))), bottom = by("bottom"), shoes = by("shoes");
  return top && bottom ? { top, bottom, shoes, on: [top, bottom, ...(shoes ? [shoes] : [])] } : null;
}
/** Changes when a piece gets another picture, and when the way photos are made changes. */
export const lookKey = (on: Item[]) => ["p1", ...on.map(i => `${slotOf(i) === "shoes" ? i.colour : (i.cutout_file || i.original_file || i.sample_key || "").slice(0, 13)}.${i.id.slice(0, 13)}`)].join("_");
