"use client";
import { usePathname } from "next/navigation";
import { Go } from "./go";
/** The four parts of a wardrobe: what you own, how you wear it, what you want and what inspires you. */
export function Rail() { const at = usePathname(); return <nav aria-label="Wardrobe" className="rail">{[["/wardrobe", "Clothes"], ["/lookbooks", "Outfits"], ["/wishlist", "Wishlist"], ["/moodboards", "Moodboards"]].map(([h, n]) => <Go key={h} href={h} aria-current={at === h ? "page" : undefined}>{n}</Go>)}</nav>; }
