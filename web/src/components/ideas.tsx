"use client";
import Link from "next/link";
import { useMemo } from "react";
import type { Item } from "@/lib/items";
import { generate } from "@/lib/style/score";
import { Dressed } from "./dressed";
/** A few outfits from the wardrobe, for pages that would otherwise be empty. No two share both the top and the bottom. */
export function Ideas({ items, title, act }: { items: Item[]; title: string; act: string }) {
  const fits = useMemo(() => { const seen = new Set<string>(); return generate(items, { feels: null, facts: {}, activity: act }, { limit: 24 }).outfits.map(o => o.ids.map(id => items.find(i => i.id === id)!)).filter(on => { const k = on.filter(i => i.category === "tops" || i.category === "bottoms").map(i => i.id).join(); return !seen.has(k) && !!seen.add(k); }).slice(0, 4); }, [items, act]);
  if (!fits.length) return null;
  return <section className="mt-12"><h2 className="mb-5">{title}</h2><ul className="ideas">{fits.map(on => <li key={on.map(i => i.id).join()}><Link href={`/builder?items=${on.map(i => i.id).join(",")}`}><span className="ideas-pic"><Dressed items={on} photo className="h-full" /></span><b>{on.find(i => i.category === "tops")?.name}</b><span className="mid block text-[15px]">with {on.filter(i => i.category !== "tops").map(i => i.name).join(" and ")}</span></Link></li>)}</ul></section>;
}
